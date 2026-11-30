import assert from "node:assert/strict";
import { test } from "node:test";
import { MapTerrainRaster, paintMapTilePixels } from "../src/game/mapTerrainRaster";
import { createInitialGameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell } from "../src/game/terrain";
import { readTileColumns } from "../src/game/voxelTerrain";
import { GRID_MIN, GRID_SIZE } from "../src/game/mapBounds";
import { VOXELS_PER_TILE as N } from "../src/game/voxelCore";

test("the 2D raster paints water and dry ground separately inside an edited parcel", () => {
  const state = createInitialGameState("god");
  ensureInfrastructure(state).voxels = { "0,0": { v: 1, cols: {
    0: { y: -1, w: "fresh", wl: 0, m: "sand" },
    1: { y: 0.25, w: "dry", m: "sand" },
    2: { y: -1, w: "fresh", wl: 0, m: "sand", o: [0.5, 2] },
  } } };
  const pixels = new Uint8ClampedArray(N * N * 4);
  paintMapTilePixels(readTileColumns(state, 0, 0), pixels);
  const [waterR, , waterB, waterA, dryR, , dryB, dryA, archR, , archB] = pixels;
  assert.equal(waterA, 255);
  assert.equal(dryA, 255);
  assert.ok(waterR < waterB, "a submerged voxel is blue");
  assert.ok(dryR > dryB, "the adjoining raised voxel stays sand");
  assert.ok(archR > archB, "an exposed rock span shows above the water");
});

test("unchanged map frames reuse rasters and a local edit repaints only its parcel", () => {
  let allocations = 0, coarseWrites = 0, fineWrites = 0, fineClears = 0;
  const mockCanvas = () => {
    allocations++;
    return {
      width: 0, height: 0,
      getContext: () => ({
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        fillRect: () => { coarseWrites++; },
        putImageData: () => { fineWrites++; },
        clearRect: () => { fineClears++; },
      }),
    };
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: mockCanvas } });
  try {
    const state = createInitialGameState("god");
    const infrastructure = ensureInfrastructure(state);
    infrastructure.coastlineStamp = "coast-1";
    infrastructure.voxels = {
      "0,0": { v: 1, cols: { 0: { y: -1, w: "fresh", wl: 0 } } },
      "1,0": { v: 1, cols: { 0: { y: -1, w: "fresh", wl: 0 } } },
      "80,80": { v: 1, cols: { 0: { y: -1, w: "fresh", wl: 0 } } },
    };
    const raster = new MapTerrainRaster();
    const ctx = { drawImage: () => {} } as unknown as CanvasRenderingContext2D;
    const paint = () => raster.draw(ctx, state, GRID_MIN * 22, GRID_MIN * 22, 22, 390, 844, 1);
    paint();
    assert.equal(allocations, 2, "the overview and the one visible edited chunk");
    assert.equal(coarseWrites, GRID_SIZE * GRID_SIZE);
    assert.equal(fineWrites, 2);

    paint();
    assert.equal(coarseWrites, GRID_SIZE * GRID_SIZE);
    assert.equal(fineWrites, 2);

    infrastructure.cells = { "0,0": { ...getTerrainCell(state, 0, 0), elevation: 1 } };
    infrastructure.voxels["0,0"] = { v: 1, cols: { 0: { y: 1, w: "dry" } } };
    infrastructure.coastlineStamp = "coast-2";
    paint();
    assert.equal(coarseWrites, GRID_SIZE * GRID_SIZE + 1);
    assert.equal(fineWrites, 3);
    assert.equal(fineClears, 1);

    delete infrastructure.voxels["0,0"];
    infrastructure.cells = {};
    infrastructure.coastlineStamp = "coast-3";
    paint();
    assert.equal(coarseWrites, GRID_SIZE * GRID_SIZE + 2);
    assert.equal(fineWrites, 3);
    assert.equal(fineClears, 2, "undo removes the obsolete parcel image");
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
