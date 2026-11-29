// Courtyard Villa estates sculpt the island's real voxel ground. The terrain follows the same
// deterministic recipe the model stands on, and every change is reversible: the original tiles
// are kept on the element and restored before each re-sculpt and on demolition.
import { COURTYARD_VILLA_ID, VILLA_FOOTPRINTS } from "./courtyardVilla";
import { withinMap } from "./mapBounds";
import type { GameState, PlacedElement } from "./simulation";
import { SEA, ensureInfrastructure, markInfrastructureChanged, tileKey, type Material, type TerrainCell } from "./terrain";
import { ESTATE_MATS, ESTATE_VOX, estateSite, estateTileClaimed, fbm, worldVoxelToLocal } from "./villaEstate";
import {
  sampleVoxelColumn,
  syncTileCellFromVoxels,
  voxelToTileLocal,
  writeVoxelEditsToState,
  type VoxelColumnEdit,
  type VoxelTilePatch,
} from "./voxelTerrain";
import "./estates/index";

export interface EstateGround {
  /** Placement, level and style the ground was last sculpted for. */
  sig: string;
  /** Estate base elevation in metres: model height 0 sits here. */
  base: number;
  /** Original layers of every tile the estate edited, restored before re-sculpting. */
  tiles: Record<string, { v?: VoxelTilePatch; c?: TerrainCell }>;
}

export const isEstate = (el: Pick<PlacedElement, "defId">) => el.defId === COURTYARD_VILLA_ID;
const sigOf = (el: PlacedElement) => [el.gx, el.gz, el.spanX, el.spanZ, el.rotation % 4, el.level, el.variant].join(",");
const localSpans = (el: Pick<PlacedElement, "spanX" | "spanZ" | "rotation">): [number, number] =>
  el.rotation % 2 ? [el.spanZ, el.spanX] : [el.spanX, el.spanZ];

/** Tiles of a w×d world parcel an estate claims. Symmetric, so world spans are enough. */
export function estateClaimsTile(spanX: number, spanZ: number, dx: number, dz: number) {
  if (!VILLA_FOOTPRINTS.some(([w, d]) => (w === spanX && d === spanZ) || (w === spanZ && d === spanX))) return true;
  return estateTileClaimed(spanX, spanZ, dx, dz);
}

/** Put back the island exactly as it was before this estate shaped it. */
export function restoreEstateGround(state: GameState, el: PlacedElement): void {
  const record = el.estate;
  if (!record) return;
  const infra = ensureInfrastructure(state);
  infra.voxels ??= {};
  for (const [tk, original] of Object.entries(record.tiles)) {
    if (original.v) infra.voxels[tk] = structuredClone(original.v);
    else delete infra.voxels[tk];
    if (original.c) infra.cells[tk] = structuredClone(original.c);
    else delete infra.cells[tk];
  }
  delete el.estate;
  markInfrastructureChanged(infra, true);
}

/** Bring every estate's ground in line with its placement, level and style. */
export function syncEstateGrounds(state: GameState): boolean {
  let changed = false;
  for (const el of state.elements) {
    if (!isEstate(el) || el.estate?.sig === sigOf(el)) continue;
    sculptEstate(state, el);
    changed = true;
  }
  return changed;
}

function sculptEstate(state: GameState, el: PlacedElement): void {
  const site = estateSite(el.variant, el.level);
  const [w, d] = localSpans(el);
  if (!site || site.w !== w || site.d !== d) {
    restoreEstateGround(state, el);
    return;
  }
  const keptBase = el.estate?.base;
  const keptTiles = el.estate?.tiles ?? {};
  if (el.estate) {
    // Restore, but keep the originals so tiles shared with the new footprint are still known.
    const record = el.estate;
    restoreEstateGround(state, el);
    el.estate = { sig: "", base: record.base, tiles: {} };
  }
  const infra = ensureInfrastructure(state);
  infra.voxels ??= {};

  // Tiles held by other elements keep their ground untouched.
  const others = new Set<string>();
  for (const other of state.elements) {
    if (other.id === el.id) continue;
    if (other.gx > el.gx + el.spanX || other.gz > el.gz + el.spanZ || other.gx + other.spanX < el.gx || other.gz + other.spanZ < el.gz) continue;
    for (let x = other.gx; x < other.gx + other.spanX; x++) for (let z = other.gz; z < other.gz + other.spanZ; z++) others.add(tileKey(x, z));
  }
  const editable = (gx: number, gz: number) => withinMap(gx, gz) && !others.has(tileKey(gx, gz)) && !infra.spans?.[tileKey(gx, gz)] && !infra.conduits?.[tileKey(gx, gz)];

  const W = el.spanX * ESTATE_VOX;
  const D = el.spanZ * ESTATE_VOX;
  const vx0 = el.gx * ESTATE_VOX, vz0 = el.gz * ESTATE_VOX;
  const n = W * D;
  const baseline = new Float32Array(n), wet = new Uint8Array(n), local = new Int32Array(n).fill(-1), free = new Uint8Array(n);
  let sum = 0, count = 0;
  for (let ox = 0; ox < W; ox++) for (let oz = 0; oz < D; oz++) {
    const i = ox * D + oz, vx = vx0 + ox, vz = vz0 + oz;
    const s = sampleVoxelColumn(state, vx, vz);
    baseline[i] = s.elevation;
    wet[i] = s.water !== "dry" ? 1 : 0;
    const { gx, gz } = voxelToTileLocal(vx, vz);
    if (!editable(gx, gz) || wet[i]) continue;
    free[i] = 1;
    const [lx, lz] = worldVoxelToLocal(el.rotation, site.hx, site.hz, ox, oz);
    if (site.has(lx, lz)) {
      local[i] = site.idx(lx, lz);
      sum += s.elevation;
      count++;
    }
  }
  const base = keptBase ?? Math.max(SEA + 0.75, Math.round((count ? sum / count : 1) * 4) / 4);

  // Slope-limited blend between the estate and the untouched island around it.
  const up = new Float32Array(n).fill(-1e9), down = new Float32Array(n).fill(1e9);
  for (let i = 0; i < n; i++) if (local[i] >= 0) up[i] = down[i] = base + site.h[local[i]] * 0.25;
  for (let pass = 0; pass < 2; pass++) for (const dir of [1, -1]) {
    const start = dir > 0 ? 0 : W - 1;
    for (let ox = start; ox >= 0 && ox < W; ox += dir) for (let oz = dir > 0 ? 0 : D - 1; oz >= 0 && oz < D; oz += dir) {
      const i = ox * D + oz;
      if (local[i] >= 0 || !free[i]) continue;
      const s = 0.25 * (0.5 + 0.5 * fbm(vx0 + ox, vz0 + oz, 47));
      for (const [a, b, dd] of [[-dir, 0, 1], [0, -dir, 1], [-dir, -dir, 1.414], [-dir, dir, 1.414]] as const) {
        const x = ox + a, z = oz + b;
        if (x < 0 || z < 0 || x >= W || z >= D) continue;
        const j = x * D + z;
        if (up[j] - s * dd > up[i]) up[i] = up[j] - s * dd;
        if (down[j] + s * dd < down[i]) down[i] = down[j] + s * dd;
      }
    }
  }

  const edits: VoxelColumnEdit[] = [];
  const touched = new Set<string>();
  for (let ox = 0; ox < W; ox++) for (let oz = 0; oz < D; oz++) {
    const i = ox * D + oz;
    if (!free[i]) continue;
    const vx = vx0 + ox, vz = vz0 + oz;
    const loc = voxelToTileLocal(vx, vz);
    const tk = tileKey(loc.gx, loc.gz);
    let col: VoxelColumnEdit["col"];
    if (local[i] >= 0) {
      const li = local[i], y = base + site.h[li] * 0.25, water = site.w8[li];
      const m = ESTATE_MATS[site.m[li]] as Material;
      col = water !== -32768
        ? { y, m: "sand", w: "fresh", wl: base + water * 0.25, wet: true, form: "lake" }
        : { y, m };
    } else {
      const target = Math.round(Math.min(down[i], Math.max(up[i], baseline[i])) * 4) / 4;
      if (Math.abs(target - baseline[i]) < 0.01) continue;
      const s = sampleVoxelColumn(state, vx, vz);
      col = { y: target, m: s.material === "snow" ? "grass" : s.material };
    }
    if (!touched.has(tk)) {
      touched.add(tk);
      const keep = keptTiles[tk];
      el.estate ??= { sig: "", base, tiles: {} };
      const original: EstateGround["tiles"][string] = {};
      if (infra.voxels[tk]) original.v = structuredClone(infra.voxels[tk]);
      if (infra.cells[tk]) original.c = structuredClone(infra.cells[tk]);
      el.estate.tiles[tk] = keep ?? original;
    }
    edits.push({ vx, vz, gx: loc.gx, gz: loc.gz, idx: loc.idx, tileKey: tk, col });
  }
  // Tiles the previous footprint edited but this one does not stay restored; drop them from the record.
  el.estate = { sig: sigOf(el), base, tiles: el.estate?.tiles ?? {} };
  if (!edits.length) return;
  // Fill whole tiles so neighbouring columns keep their coarse elevation consistently.
  for (const tk of touched) {
    const patch = infra.voxels[tk];
    if (patch) continue;
    const [gx, gz] = tk.split(",").map(Number);
    const fresh: VoxelTilePatch = { v: 1, cols: {} };
    for (let idx = 0; idx < ESTATE_VOX * ESTATE_VOX; idx++) {
      const s = sampleVoxelColumn(state, gx * ESTATE_VOX + (idx % ESTATE_VOX), gz * ESTATE_VOX + Math.floor(idx / ESTATE_VOX));
      fresh.cols[idx] = { y: s.elevation, m: s.material, w: s.water, wl: s.water === "dry" ? undefined : s.waterLevel, wet: s.wet, form: s.form };
    }
    infra.voxels[tk] = fresh;
  }
  writeVoxelEditsToState(state, edits);
  for (const tk of touched) {
    const [gx, gz] = tk.split(",").map(Number);
    syncTileCellFromVoxels(state, gx, gz);
  }
  markInfrastructureChanged(infra, true);
}

/**
 * Saves keep the island as it was under each estate; the sculpted ground is rebuilt from the same
 * recipe when the city loads. Estate edits stay out of the saved undo journal for the same reason.
 */
export function slimEstateSave(state: GameState): GameState {
  const estates = state.elements.filter(el => isEstate(el) && el.estate);
  const infra = state.infrastructure;
  if (!estates.length || !infra) return state;
  const voxels = { ...(infra.voxels ?? {}) }, cells = { ...infra.cells };
  for (const el of estates) for (const [tk, original] of Object.entries(el.estate!.tiles)) {
    if (original.v) voxels[tk] = original.v; else delete voxels[tk];
    if (original.c) cells[tk] = original.c; else delete cells[tk];
  }
  return {
    ...state,
    infrastructure: { ...infra, voxels, cells },
    elements: state.elements.map(el => (isEstate(el) && el.estate ? { ...el, estate: { ...el.estate, sig: "" } } : el)),
    constructionHistory: state.constructionHistory?.filter(edit => !edit.sites.some(site => (site.before ?? site.after)?.defId === COURTYARD_VILLA_ID)),
  };
}
