import { ELEMENT_BY_ID, getMaxElementLevel, styleCount } from "./catalog";
import { getDesign } from "./designs/registry";
import { loadEraArt } from "./eraArtLoader";
import { normalizeEra } from "./eraStyles";
import { buildRoadBank } from "./gradedRoadMesh";
import { PHONE_MESH_CACHE_BYTES, usesPhoneGraphics } from "./phoneGraphics";
import type { ParcelAppearance } from "./parcelGeometry";
import { studioVoxels } from "./studioClient";
import { buildDesignAsset, buildDesignVoxels, type BuiltVoxelAsset } from "./voxelAssetBuilder";
import { modelLotFit } from "./measuredFootprints";
import { hydrateVoxelAsset } from "./voxelAssetBuffers";
import { PixelVox, buildVoxelGeometry } from "./voxelCore";
import { VoxelWorkerUnavailable, VoxelMeshPool, type MeshPriority } from "./voxelMeshPool";
import { publishElementAsset, VoxelMeshCache } from "./voxelMeshCache";
import { packCustomModel, sampleMeshTerrain, type MeshTerrainSamples, type VoxelMeshJob } from "./voxelMeshProtocol";

export interface MeshRequestOptions {
  signal?: AbortSignal;
  priority?: MeshPriority;
}

const phone = usesPhoneGraphics();
const cache = new VoxelMeshCache(phone ? PHONE_MESH_CACHE_BYTES : 48 * 1024 * 1024);
const pool = new VoxelMeshPool(phone ? 1 : undefined);
const callbackKeys = new WeakMap<Function, number>();
const revisions = new Map<string, number>();
let nextCallback = 0;
let jobs = 0, workerBuilds = 0, customWorkerBuilds = 0, workerMs = 0, localBuilds = 0, deduplicated = 0;
let retryWorkerAt = 0;

const pending = new Map<string, {
  id: string;
  controller: AbortController;
  promise: Promise<BuiltVoxelAsset>;
  promote: () => void;
  borrowers: number;
  settled: boolean;
}>();

function callbackKey(callback?: Function) {
  if (!callback) return 0;
  let value = callbackKeys.get(callback);
  if (value === undefined) callbackKeys.set(callback, value = ++nextCallback);
  return value;
}

function prepareRequest(
  id: string, level: number, variant: number, spanX: number, spanZ: number, connMask: number, appearance: ParcelAppearance,
) {
  const def = ELEMENT_BY_ID[id];
  const stage = Math.max(1, Math.min(getMaxElementLevel(id), level | 0));
  const styles = styleCount(id), slot = ((variant | 0) % styles + styles) % styles;
  const { roadGround, shoreHeight, outdoorGround, wallGround, ...fields } = appearance;
  const era = normalizeEra(fields.era);
  const known = {
    studio: fields.studio === false ? false : undefined,
    era, eraActivity: era === "original" ? "idle" : fields.eraActivity ?? "idle",
    corridor: fields.corridor, roadGrade: fields.roadGrade, roadAprons: fields.roadAprons,
    footbridge: fields.footbridge, wallGate: fields.wallGate,
    edges: fields.edges?.length ? fields.edges : undefined, soils: fields.soils?.length ? fields.soils : undefined,
    christmasDecorated: fields.christmasDecorated === true, lighting: fields.lighting ?? "auto",
    worldSculpted: fields.worldSculpted === true, shoreSeaLevel: shoreHeight ? fields.shoreSeaLevel : undefined,
  } satisfies VoxelMeshJob["appearance"];
  const localTerrain = Boolean(shoreHeight || outdoorGround || wallGround);
  const siteSpecific = localTerrain || Boolean(known.roadGrade || known.footbridge || known.edges || known.soils || known.lighting !== "auto");
  const mask = def?.isNetwork || siteSpecific ? connMask : 0;
  const studioEdits = def?.domain === "land" && !def.isNetwork && !def.isWaterFeature && known.studio !== false
    ? studioVoxels(id, stage, slot) : [];
  const key = JSON.stringify([id, stage, slot, spanX, spanZ, mask, known, studioEdits]);
  const keyWithCallbacks = localTerrain ? key + `|${callbackKey(shoreHeight)}/${callbackKey(outdoorGround)}/${callbackKey(wallGround)}` : key;
  const job: VoxelMeshJob = { id, level: stage, variant: slot, spanX, spanZ, connMask: mask, appearance: known, studioEdits, compact: phone };
  return { job, def, localTerrain, siteSpecific, key, keyWithCallbacks, roadGround };
}

// Keep exact bytes in the key so distinct saved elevations never alias, including fractional terrain.
function terrainKey(samples?: MeshTerrainSamples) {
  let key = "";
  for (const field of [samples?.shore, samples?.outdoor, samples?.wall]) {
    if (!field) { key += "0:"; continue; }
    const data = new Uint8Array(field.buffer, field.byteOffset, field.byteLength);
    key += `${data.length}:`;
    for (let i = 0; i < data.length; i += 4096) key += String.fromCharCode(...data.subarray(i, i + 4096));
  }
  return key;
}

function withoutBank(appearance: ParcelAppearance) {
  const { roadGround: _roadGround, ...template } = appearance;
  return template;
}

function withRoadBank(asset: BuiltVoxelAsset, appearance: ParcelAppearance): BuiltVoxelAsset {
  const { roadGround, roadGrade, roadAprons, corridor } = appearance;
  if (!asset.roadRim || !roadGround || !roadGrade) return asset;
  return publishElementAsset({
    ...asset, siteSpecific: true,
    roadBank: buildRoadBank(asset.roadRim, roadGrade, roadGround, corridor, roadAprons),
  });
}

/** Cache probing is safe inside input and rendering handlers. No terrain or mesh work runs here. */
export function peekElementAsset(
  id: string, level: number, variant: number, spanX: number, spanZ: number, connMask = 0, appearance: ParcelAppearance = {},
): BuiltVoxelAsset | undefined {
  const request = prepareRequest(id, level, variant, spanX, spanZ, connMask, appearance);
  return request.localTerrain || request.roadGround ? undefined : cache.get(request.key);
}

function waitForIdle(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const done = () => { signal.removeEventListener("abort", cancel); resolve(); };
    const browserIdle = typeof requestIdleCallback === "function";
    const id = browserIdle ? requestIdleCallback(done) : setTimeout(done, 32);
    const cancel = () => {
      if (browserIdle) cancelIdleCallback(id as number);
      else clearTimeout(id);
      reject(signal.reason);
    };
    signal.addEventListener("abort", cancel, { once: true });
  });
}

async function buildLocal(request: ReturnType<typeof prepareRequest>, appearance: ParcelAppearance, signal: AbortSignal) {
  // A disabled or failed worker can still draw the saved design outside an input callback.
  await loadEraArt(request.job.appearance.era);
  await waitForIdle(signal);
  signal.throwIfAborted();
  localBuilds++;
  if (!request.def) {
    const vox = new PixelVox(1);
    vox.box(-5, 0, -5, 5, 8, 5, "brick");
    return { baseGeo: buildVoxelGeometry(vox), topY: 2.2 };
  }
  const { level, variant, spanX, spanZ, connMask } = request.job;
  return buildDesignAsset(request.def, level, variant, spanX, spanZ, connMask, withoutBank(appearance));
}

function enqueue(request: ReturnType<typeof prepareRequest>, appearance: ParcelAppearance, priority: MeshPriority) {
  const controller = new AbortController(), { signal } = controller;
  jobs++;
  const scheduled = pool.schedule(async build => {
    const { job, def, localTerrain, siteSpecific, key } = request;
    let resolved = key;
    if (localTerrain) {
      const design = getDesign(job.id);
      const [designX, designZ] = design && !appearance.wallGround
        ? design.footprints[Math.max(0, Math.min(job.level - 1, design.footprints.length - 1))] : [1, 1];
      const fit = modelLotFit(job.id, job.level, job.spanX, job.spanZ, designX, designZ);
      job.terrain = await sampleMeshTerrain(appearance, designX, designZ, job.spanX, job.spanZ, signal, fit);
      resolved += terrainKey(job.terrain);
    }
    signal.throwIfAborted();
    const ready = cache.get(resolved);
    if (ready) return ready;

    let built: BuiltVoxelAsset | undefined;
    if (typeof Worker !== "undefined" && def && performance.now() >= retryWorkerAt) {
      try {
        if (job.id.startsWith("custom_")) {
          await loadEraArt(job.appearance.era);
          await waitForIdle(signal);
          signal.throwIfAborted();
          const { level, variant, spanX, spanZ, connMask, studioEdits } = job;
          job.custom = packCustomModel(def, buildDesignVoxels(def, level, variant, spanX, spanZ, connMask, appearance, studioEdits));
        }
        const reply = await build(job);
        if ("error" in reply) throw new Error(reply.error);
        signal.throwIfAborted();
        workerBuilds++;
        if (job.custom) customWorkerBuilds++;
        workerMs += reply.buildMs;
        built = hydrateVoxelAsset(reply.buffers);
      } catch (error) {
        if (!(error instanceof VoxelWorkerUnavailable)) throw error;
        retryWorkerAt = performance.now() + 10_000;
      }
    }
    const asset = built ?? await buildLocal(request, appearance, signal);
    signal.throwIfAborted();
    if (siteSpecific) asset.siteSpecific = true;
    return cache.remember(job.id, resolved, asset);
  }, signal, priority);
  const entry = { id: request.job.id, controller, promise: scheduled.promise, promote: scheduled.promote, borrowers: 0, settled: false };
  pending.set(request.keyWithCallbacks, entry);
  const settled = () => {
    entry.settled = true;
    if (pending.get(request.keyWithCallbacks) === entry) pending.delete(request.keyWithCallbacks);
  };
  void entry.promise.then(settled, settled);
  return entry;
}

export function requestElementAsset(
  id: string, level: number, variant: number, spanX: number, spanZ: number, connMask = 0, appearance: ParcelAppearance = {},
  { signal, priority = "interactive" }: MeshRequestOptions = {},
): Promise<BuiltVoxelAsset | undefined> {
  if (signal?.aborted) return Promise.resolve(undefined);
  const request = prepareRequest(id, level, variant, spanX, spanZ, connMask, appearance);
  // Deferred work must use the same appearance that produced this request's key.
  request.job.appearance = structuredClone(request.job.appearance);
  if (request.job.studioEdits.length) request.job.studioEdits = structuredClone(request.job.studioEdits);
  const input = { ...request.job.appearance, roadGround: appearance.roadGround, wallGround: appearance.wallGround,
    shoreHeight: appearance.shoreHeight, outdoorGround: appearance.outdoorGround };
  const asset = request.localTerrain ? undefined : cache.get(request.key);
  if (asset) {
    // The bank is owned by this parcel and samples its current ground, even when the deck is shared.
    const revision = revisions.get(id);
    return Promise.resolve().then(() => signal?.aborted || revisions.get(id) !== revision ? undefined : withRoadBank(asset, input));
  }
  const existing = pending.get(request.keyWithCallbacks);
  const entry = existing && !existing.controller.signal.aborted ? existing : enqueue(request, input, priority);
  if (entry === existing) {
    deduplicated++;
    if (priority === "interactive") entry.promote();
  }
  entry.borrowers++;
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = () => {
      if (done) return false;
      done = true;
      signal?.removeEventListener("abort", abort);
      if (--entry.borrowers === 0 && !entry.settled) entry.controller.abort();
      return true;
    };
    const abort = () => { if (finish()) resolve(undefined); };
    signal?.addEventListener("abort", abort, { once: true });
    void entry.promise.then(asset => {
      if (!finish()) return;
      if (entry.controller.signal.aborted) { resolve(undefined); return; }
      try { resolve(withRoadBank(asset, input)); }
      catch (error) { reject(error); }
    }, error => {
      if (!finish()) return;
      if (entry.controller.signal.aborted) resolve(undefined);
      else reject(error);
    });
  });
}

export function invalidateElementMeshes(id: string) {
  revisions.set(id, (revisions.get(id) ?? 0) + 1);
  cache.invalidate(id);
  for (const entry of pending.values()) if (entry.id === id) entry.controller.abort();
}

export function voxelMeshStats() {
  return { ...cache.stats(), jobs, deduplicated, workerBuilds, customWorkerBuilds, workerMs, localBuilds, pending: pool.pending, active: pool.active };
}
