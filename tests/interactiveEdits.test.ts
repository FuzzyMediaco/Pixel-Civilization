import test from "node:test";
import assert from "node:assert/strict";
import type { Group } from "three";
import { cloneEditableGameState } from "../src/game/constructionHistory";
import { EngineeringView } from "../src/game/engineeringView";
import { createInitialGameState } from "../src/game/simulation";
import { applyInfrastructureStroke, ensureInfrastructure, getTerrainCell, tileKey, undoInfrastructure } from "../src/game/terrain";
import { sampleVoxelColumn, syncVoxelPatchWaterFromCell, VOXELS_PER_TILE } from "../src/game/voxelTerrain";

function raise(state: ReturnType<typeof createInitialGameState>, gx: number) {
  const pitch = VOXELS_PER_TILE;
  const result = applyInfrastructureStroke(state, { kind: "raise", precision: "voxel", voxelRadius: 0 }, [
    { gx, gz: 0, vx: gx * pitch + pitch - 1, vz: pitch / 2 },
  ]);
  assert.equal(result.valid, true, result.reason);
}

test("edit drafts share untouched voxel patches and isolate sculpt, hydraulic changes and undo", () => {
  const before = createInitialGameState("god");
  raise(before, 3);
  raise(before, 12);
  const original = structuredClone(before);
  const draft = cloneEditableGameState(before);
  const saved = ensureInfrastructure(before), edits = ensureInfrastructure(draft);
  const near = tileKey(3, 0), far = tileKey(12, 0);
  assert.equal(edits.voxels?.[near], saved.voxels?.[near]);
  raise(draft, 3);
  assert.notEqual(edits.voxels?.[near], saved.voxels?.[near]);
  assert.equal(edits.voxels?.[far], saved.voxels?.[far]);

  const cell = getTerrainCell(draft, 12, 0);
  syncVoxelPatchWaterFromCell(draft, 12, 0, {
    ...cell, depth: 2, water: "fresh", waterLevel: cell.elevation + 2,
  });
  assert.notEqual(edits.voxels?.[far], saved.voxels?.[far]);
  assert.notEqual(
    sampleVoxelColumn(draft, 12 * VOXELS_PER_TILE, 0).water,
    sampleVoxelColumn(before, 12 * VOXELS_PER_TILE, 0).water,
  );
  assert.ok(undoInfrastructure(draft));
  assert.deepEqual(edits.voxels?.[near], saved.voxels?.[near]);
  assert.deepEqual(before, original);
});

test("engineering keeps unrelated terrain and invalidates the neighboring chunk across a seam", () => {
  const before = createInitialGameState("god");
  raise(before, 3);
  raise(before, 4);
  raise(before, 12);
  const view = new EngineeringView(true);
  try {
    view.sync(before);
    const edited = view.group.getObjectByName("Edited terrain") as Group;
    const [west, east, distant] = edited.children;
    assert.equal(edited.children.length, 3);
    const draft = cloneEditableGameState(before);
    draft.weather = "rain";
    view.sync(draft);
    assert.deepEqual(edited.children, [west, east, distant]);

    raise(draft, 3);
    view.sync(draft);
    assert.equal(edited.children.length, 3);
    assert.ok(edited.children.includes(distant));
    assert.ok(!edited.children.includes(west));
    assert.ok(!edited.children.includes(east));
  } finally {
    view.dispose();
  }
});
