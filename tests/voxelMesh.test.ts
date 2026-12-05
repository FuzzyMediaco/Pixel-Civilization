import assert from "node:assert/strict";
import test from "node:test";
import { BufferAttribute } from "three";
import "../src/game/designs/index";
import { getStandardFootprintForLevel, ELEMENT_BY_ID } from "../src/game/catalog";
import {
  buildDesignAsset, buildPlacedGroupFromAsset, invalidateVoxelAssetCache, peekElementAsset, releaseParcelGeometry,
  requestElementAsset, retainElementAsset, voxelMeshStats,
} from "../src/game/voxelArchitect";
import { hydrateVoxelAsset, packVoxelAsset, voxelAssetBytes } from "../src/game/voxelAssetBuffers";
import { VoxelMeshCache } from "../src/game/voxelMeshCache";
import { VoxelMeshPool } from "../src/game/voxelMeshPool";
import { meshAppearance, meshJobTransfers, packCustomModel, sampleMeshTerrain, unpackCustomModel, type VoxelMeshJob } from "../src/game/voxelMeshProtocol";
import { buildVoxelGeometry, PixelVox } from "../src/game/voxelCore";
import { buildDesignTemplate } from "../src/game/voxelAssetBuilder";
import { buildDesignVoxels } from "../src/game/voxelArchitect";
import { enforceModeBalance, registerCustomElement } from "../src/game/customElements";

const wait = () => new Promise(resolve => setTimeout(resolve, 20));

function smallMesh(color: string) {
  const voxels = new PixelVox();
  voxels.put(0, 0, 0, color);
  return { baseGeo: buildVoxelGeometry(voxels), topY: 1 };
}

function geometryData(geometry: ReturnType<typeof buildVoxelGeometry>) {
  return {
    attributes: Object.entries(geometry.attributes).map(([name, attribute]) =>
      [name, attribute.itemSize, attribute.normalized, Array.from(attribute.array)]),
    indices: geometry.index && Array.from(geometry.index.array),
    indexType: geometry.index?.array.constructor,
    box: geometry.boundingBox,
    sphere: geometry.boundingSphere,
  };
}

test("transferred mesh buffers reconstruct the authored geometry, extent and animated parts", () => {
  const model = ELEMENT_BY_ID.harbor_salvage_crane;
  const source = buildDesignAsset(model, 5, 3, ...getStandardFootprintForLevel(model, 5), 0);
  assert.ok(source.rotors?.[0].path);
  const expected = { base: geometryData(source.baseGeo), part: geometryData(source.rotors[0].geo) };
  const { buffers, transfer } = packVoxelAsset(source);
  assert.ok(transfer.length > 5);
  const received = structuredClone(buffers, { transfer });
  assert.ok(transfer.every(buffer => buffer.byteLength === 0));
  const hydrated = hydrateVoxelAsset(received);
  assert.deepEqual(geometryData(hydrated.baseGeo), expected.base);
  assert.deepEqual(geometryData(hydrated.rotors![0].geo), expected.part);
  assert.deepEqual(hydrated.rotors![0].pivot, source.rotors[0].pivot);
  assert.deepEqual(hydrated.rotors![0].path, source.rotors[0].path);
  assert.equal(hydrated.topY, source.topY);
});

test("compact phone meshes keep exact positions, grid normals, picking indices and motion", () => {
  const def = ELEMENT_BY_ID.harbor_salvage_crane;
  const source = buildDesignAsset(def, 5, 3, ...getStandardFootprintForLevel(def, 5), 0);
  const { buffers } = packVoxelAsset(source, true);
  const compact = hydrateVoxelAsset(buffers);
  assert.ok(voxelAssetBytes(compact) < voxelAssetBytes(source) * .7, "phone buffers should save at least 30% of authored geometry bytes");
  const compare = (before: typeof source.baseGeo, after: typeof compact.baseGeo) => {
    assert.deepEqual(after.index?.array, before.index?.array);
    assert.deepEqual(after.boundingBox, before.boundingBox);
    assert.deepEqual(after.boundingSphere, before.boundingSphere);
    for (const [name, src] of Object.entries(before.attributes)) {
      assert.ok(src instanceof BufferAttribute);
      const result = after.getAttribute(name) as BufferAttribute;
      assert.equal(result.count, src.count);
      for (let i = 0; i < src.count; i++) for (let j = 0; j < src.itemSize; j++) {
        const error = Math.abs(result.getComponent(i, j) - src.getComponent(i, j));
        assert.ok(error <= (name === "color" ? .000008 : 0), name);
      }
    }
  };
  compare(source.baseGeo, compact.baseGeo);
  for (let i = 0; i < (source.rotors?.length ?? 0); i++) {
    const { geo: before, ...motion } = source.rotors![i];
    const { geo: after, ...restored } = compact.rotors![i];
    assert.deepEqual(restored, motion);
    compare(before, after);
  }
  const graded = smallMesh("wood");
  const gradedUV = graded.baseGeo.getAttribute("uv");
  gradedUV.setX(0, 10.75);
  assert.equal(hydrateVoxelAsset(packVoxelAsset(graded, true).buffers).baseGeo.getAttribute("uv").getX(0), 10.75);
});

test("a byte-budget eviction waits for staged and attached borrowers", async () => {
  const first = smallMesh("white"), second = smallMesh("wood");
  const cache = new VoxelMeshCache(voxelAssetBytes(first) + 20);
  cache.remember("white", "white", first);
  const releaseStage = retainElementAsset(first);
  let disposals = 0;
  first.baseGeo.addEventListener("dispose", () => disposals++);
  cache.remember("wood", "wood", second);
  assert.equal(cache.get("white"), undefined);
  assert.equal(cache.get("wood"), second);
  assert.ok(cache.stats().bytes <= cache.stats().budget);
  await wait();
  assert.equal(disposals, 0);
  const placed = buildPlacedGroupFromAsset(first);
  const ghost = buildPlacedGroupFromAsset(first, true);
  releaseStage();
  releaseParcelGeometry(placed);
  releaseParcelGeometry(placed);
  await wait();
  assert.equal(disposals, 0);
  releaseParcelGeometry(ghost);
  await wait();
  assert.equal(disposals, 1);
});

test("preview requests deduplicate and never return an invalidated mesh", async () => {
  const id = "viking_longship", footprint = getStandardFootprintForLevel(ELEMENT_BY_ID[id], 2);
  const args = [id, 2, 1, ...footprint, 0, { studio: false }] as const;
  invalidateVoxelAssetCache(id);
  const cancel = new AbortController();
  const discarded = requestElementAsset(...args, { signal: cancel.signal, priority: "background" });
  const retained = requestElementAsset(...args);
  cancel.abort();
  assert.equal(await discarded, undefined);
  const result = await retained;
  assert.ok(result);
  assert.equal(peekElementAsset(...args), result);
  assert.equal(peekElementAsset(id, 2, 1, ...footprint, 0, { studio: false, shoreSeaLevel: -2, eraActivity: "active" }), result);
  assert.ok(voxelMeshStats().deduplicated > 0);
  const dark = await requestElementAsset(id, 2, 1, ...footprint, 0, { lighting: "dark", studio: false });
  assert.notEqual(dark, result);
  const cached = requestElementAsset(...args);
  invalidateVoxelAssetCache(id);
  assert.equal(await cached, undefined);
  const pending = requestElementAsset(...args);
  invalidateVoxelAssetCache(id);
  assert.equal(await pending, undefined);
  assert.equal(peekElementAsset(...args), undefined);
});

test("worker terrain input preserves authored coordinates, fractional elevations and old saved spans", async () => {
  const ground = (x: number, z: number) => x * .123 - z * .107;
  const outdoor = (x: number, z: number) => ({ ground: ground(x, z), water: ground(x, z) + .63 });
  const samples = await sampleMeshTerrain(
    { shoreHeight: ground, outdoorGround: outdoor, wallGround: ground }, 2, 2, 1, 2, new AbortController().signal,
  );
  assert.ok(samples);
  const job: VoxelMeshJob = {
    id: "sacred_grove", spanX: 1, spanZ: 2, level: 5, variant: 0, connMask: 0,
    appearance: {}, studioEdits: [], terrain: samples,
  };
  const lookup = meshAppearance(job);
  for (const [x, z] of [[-1.9375, 1.9375], [.0625, -.0625], [-1.1875, 1.1875]]) {
    assert.equal(lookup.shoreHeight!(x, z), ground(x, z));
    assert.deepEqual(lookup.outdoorGround!(x, z), outdoor(x, z));
  }
  assert.equal(lookup.wallGround!(-5, 3.5), ground(-5, 3.5));
});

test("a queued mesh keeps the appearance it had when requested", async () => {
  const id = "plank_footbridge", def = ELEMENT_BY_ID[id], footprint = getStandardFootprintForLevel(def, 2);
  const endHeights: [number, number] = [-.34, .78];
  const pending = requestElementAsset(id, 2, 0, ...footprint, 0, { footbridge: endHeights });
  endHeights[1] = .25;
  const expected = buildDesignAsset(def, 2, 0, ...footprint, 0, { footbridge: [-.34, .78] });
  const mesh = await pending;
  assert.ok(mesh);
  assert.deepEqual(geometryData(mesh.baseGeo), geometryData(expected.baseGeo));
});

test("custom blueprint transfer preserves emission, fitted geometry, position and motion", () => {
  const { spec } = enforceModeBalance({
    name: "Worker fixture", category: "housing", domain: "land", footprintCells: 2,
    boxes: [
      { x0: -7, y0: 1, z0: -7, x1: 6, y1: 13, z1: 7, color: "#355e95" },
      { x0: -4, y0: 5, z0: -8, x1: 5, y1: 8, z1: -7, color: "#355e95", emit: .78 },
    ],
    rotors: [{ px: 0, py: 14, pz: 0, axis: "y", speed: 2, radius: 3, color: "amber" }],
    smoke: [{ x: 1, y: 12, z: 1, kind: "steam" }],
  }, "god", "custom_worker_fixture");
  const def = registerCustomElement(spec, false);
  const appearance = { lighting: "lit" } as const;
  const args = [def, 4, 2, 1, 2, 0, appearance] as const;
  const before = buildDesignAsset(...args);
  const job: VoxelMeshJob = {
    id: def.id, level: 4, variant: 2, spanX: 1, spanZ: 2, connMask: 0, appearance, studioEdits: [],
    custom: packCustomModel(def, buildDesignVoxels(...args)),
  };
  const received = structuredClone(job, { transfer: meshJobTransfers(job) });
  const after = buildDesignTemplate(...args, [], unpackCustomModel(received));
  assert.deepEqual(geometryData(after.baseGeo), geometryData(before.baseGeo));
  assert.deepEqual(geometryData(after.rotors![0].geo), geometryData(before.rotors![0].geo));
  assert.deepEqual(after.rotors![0].pivot, before.rotors![0].pivot);
  assert.deepEqual(after.smokePoints, before.smokePoints);
});

test("the pool caps active mesh work and dispatches interaction before background warming", async () => {
  const pool = new VoxelMeshPool(8);
  const controller = new AbortController();
  const started: string[] = [];
  let allowCompletion!: () => void;
  const gate = new Promise<void>(resolve => { allowCompletion = resolve; });
  const schedule = (id: string, priority: "interactive" | "background") => pool.schedule(async () => {
    started.push(id);
    await gate;
  }, controller.signal, priority).promise;
  const jobs = [schedule("warm 1", "background"), schedule("warm 2", "background"), schedule("cursor", "interactive")];
  await wait();
  assert.equal(pool.active, 2);
  assert.equal(pool.pending, 1);
  assert.deepEqual(started, ["cursor", "warm 1"]);
  allowCompletion();
  await Promise.all(jobs);
  assert.deepEqual(started, ["cursor", "warm 1", "warm 2"]);
});
