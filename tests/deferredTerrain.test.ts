import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import * as THREE from "three";
import { EngineeringView } from "../src/game/engineeringView";
import { cellIndex } from "../src/game/mapBounds";
import { OCEAN_MASK_MIXED } from "../src/game/oceanColumnMask";
import { DEFAULT_BRUSH, landToolFor } from "../src/game/sculptTools";
import { createInitialGameState, type GameState } from "../src/game/simulation";
import { beginSculpt, ensureInfrastructure, getTerrainCell, SEA, tileKey } from "../src/game/terrain";
import { VOXELS_PER_TILE } from "../src/game/voxelTerrain";

const coastalX = 90, coastalZ = 91;

function coast(revision: number, wetColumn: number, barrier: number) {
  const state = createInitialGameState("god");
  state.islandId = "staged-terrain-review";
  const infra = ensureInfrastructure(state);
  infra.coastlineStamp = String(revision);
  // The tide mask is mixed. A second edited chunk across the 4-tile boundary owns its own skirts.
  for (const [x, z] of [[coastalX, coastalZ], [coastalX, coastalZ + 1]]) {
    const key = tileKey(x, z);
    infra.cells[key] = getTerrainCell(state, x, z);
    (infra.voxels ??= {})[key] = {v: 1, cols: {
      0: {y: barrier, m: "rock", w: "dry"},
      [wetColumn]: {y: -2, m: "sand", w: "salt", wl: SEA},
    }};
  }
  return state;
}

const terrain = (view: EngineeringView) => view.group.getObjectByName("Edited terrain")!;
const mask = (view: EngineeringView, x = coastalX, z = coastalZ) => {
  const i = cellIndex(x, z) * 4;
  return [...view.mask.image.data.slice(i, i + 4)];
};

function fingerprint(view: EngineeringView) {
  const objects: string[] = [];
  terrain(view).traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const hash = createHash("sha256");
    for (const key of ["position", "color", "normal"]) {
      const array = object.geometry.getAttribute(key).array;
      hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    }
    objects.push(hash.digest("hex"));
  });
  return objects.sort();
}

function drain(view: EngineeringView) {
  for (let frame = 0; frame < 120 && !view.isTerrainSettled(); frame++) view.processTerrainWork();
  assert.ok(view.isTerrainSettled(), "the latest terrain update must settle");
}

function workingPreview(view: EngineeringView, state: GameState, wetColumn: number) {
  const tool = landToolFor("lower", { ...DEFAULT_BRUSH, size: "fine" });
  const session = beginSculpt(state, tool, coastalX * VOXELS_PER_TILE, coastalZ * VOXELS_PER_TILE);
  assert.ok(!("reason" in session));
  const tile = session.tile(coastalX, coastalZ)!;
  tile.h[wetColumn] -= 1;
  tile.w[wetColumn] = 0;
  session.changedTiles.add(tile);
  view.previewSculpt(session, [tile]);
  view.animate(state, 0);
  assert.equal(mask(view)[3], 255);
  return view.group.getObjectByName("Sculpt preview")!;
}

test("a deferred sculpt retains the last working ground and masks until exact committed geometry is ready", () => {
  const prior = coast(1, 1, -2), next = coast(2, 5, 2);
  const view = new EngineeringView(true), direct = new EngineeringView(true);
  try {
    view.sync(prior);
    const previousGroups = [...terrain(view).children];
    const preview = workingPreview(view, prior, 1);
    const before = mask(view), bits = view.oceanColumns.readTile(coastalX, coastalZ);
    view.endSculptPreview(true);
    view.sync(next, "original", true);
    view.processTerrainWork();
    assert.equal(view.isTerrainSettled(), false);
    assert.deepEqual(terrain(view).children, previousGroups);
    assert.equal(preview.parent, view.group);
    assert.deepEqual(mask(view), before);
    assert.deepEqual(view.oceanColumns.readTile(coastalX, coastalZ), bits);

    for (let frame = 0; frame < 120; frame++) view.processTerrainWork(false);
    assert.equal(view.isTerrainSettled(), false, "a pending shore mask can hold a fully prepared mesh");
    assert.equal(preview.parent, view.group);
    assert.deepEqual(terrain(view).children, previousGroups);
    view.processTerrainWork();
    assert.equal(view.isTerrainSettled(), true);
    direct.sync(next);
    assert.equal(preview.parent, null);
    assert.equal(mask(view)[1], OCEAN_MASK_MIXED);
    assert.deepEqual(view.mask.image.data, direct.mask.image.data);
    assert.deepEqual(view.oceanColumns.readTile(coastalX, coastalZ), direct.oceanColumns.readTile(coastalX, coastalZ));
    assert.deepEqual(fingerprint(view), fingerprint(direct));
  } finally {
    view.dispose();
    direct.dispose();
  }
});

test("a superseded revision cannot publish and canceling a newer stroke reveals the latest base", () => {
  const prior = coast(1, 1, -2), superseded = coast(2, 5, 2), next = coast(3, 13, 4);
  const removed = tileKey(coastalX, coastalZ + 1);
  delete next.infrastructure!.cells[removed];
  delete next.infrastructure!.voxels![removed];
  const view = new EngineeringView(true), direct = new EngineeringView(true);
  try {
    view.sync(prior);
    const previousGroups = [...terrain(view).children];
    view.sync(superseded, "original", true);
    for (let frame = 0; frame < 120; frame++) view.processTerrainWork(false);
    assert.equal(view.isTerrainSettled(), false);

    const preview = workingPreview(view, prior, 1);
    const renderedMask = mask(view), renderedBits = view.oceanColumns.readTile(coastalX, coastalZ);
    view.sync(next, "original", true);
    assert.deepEqual(terrain(view).children, previousGroups);
    assert.deepEqual(mask(view), renderedMask);
    // Identical syncs can arrive while the geometry is being staged.
    view.processTerrainWork();
    view.sync(next, "original", true);
    drain(view);
    assert.equal(preview.parent, view.group);
    assert.deepEqual(mask(view), renderedMask);
    assert.deepEqual(view.oceanColumns.readTile(coastalX, coastalZ), renderedBits);
    view.endSculptPreview();

    direct.sync(next);
    assert.deepEqual(fingerprint(view), fingerprint(direct));
    assert.deepEqual(view.mask.image.data, direct.mask.image.data);
    assert.deepEqual(view.oceanColumns.readTile(coastalX, coastalZ), direct.oceanColumns.readTile(coastalX, coastalZ));
  } finally {
    view.dispose();
    direct.dispose();
  }
});

test("an accepted gesture with unchanged terrain releases its held preview", () => {
  const prior = coast(1, 1, -2);
  const view = new EngineeringView(true);
  try {
    view.sync(prior);
    const before = mask(view);
    const preview = workingPreview(view, prior, 1);
    view.endSculptPreview(true);
    assert.equal(view.isTerrainSettled(), false);
    view.sync(prior, "original", true);
    assert.equal(view.isTerrainSettled(), true);
    assert.equal(preview.parent, null);
    assert.deepEqual(mask(view), before);
  } finally {
    view.dispose();
  }
});
