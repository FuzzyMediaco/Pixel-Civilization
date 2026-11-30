import assert from "node:assert/strict";
import { test } from "node:test";
import { planNetworkStroke } from "../src/game/roadConstruction";
import { networkStrokeRingBox, skippedRoadGeometry } from "../src/game/roadStrokePreview";
import { createInitialGameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, tileKey } from "../src/game/terrain";

test("a clipped path marks only the two obstructed tiles and anchors confirmation to accepted pavement", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  const infra = ensureInfrastructure(state);
  const points = Array.from({length:6}, (_,gx) => ({gx,gz:0}));
  for (const {gx,gz} of points) {
    infra.cells[tileKey(gx,gz)] = {...getTerrainCell(state,gx,gz), kind:"land", water:"dry", depth:0, elevation:3 + gx};
  }
  for (const gx of [1,5]) {
    (infra.voxels ??= {})[tileKey(gx,0)] = {v:1, cols:{119:{y:3 + gx, m:"rock", o:[3.5 + gx, 6 + gx]}}};
  }
  const plan = planNetworkStroke(state, "paths", points, 1, 0);
  assert.ok(plan.valid);
  assert.deepEqual(plan.pieces.map(p => p.gx), [0,2,3,4]);
  assert.deepEqual(plan.skipped.map(p => p.gx), [1,5]);
  const anchor = networkStrokeRingBox(plan, () => assert.fail("The anchor must use its fitted grade"));
  assert.deepEqual(anchor, {gx:2, gz:0, spanX:1, spanZ:1, baseY:plan.grades["2,0"].center, topY:1.5});

  const marks = skippedRoadGeometry(plan.skipped, (x,z) => x + z);
  const positions = marks.getAttribute("position");
  assert.ok(marks.getIndex()!.count > 0);
  const markedTiles = new Set<string>();
  for (let i=0; i<positions.count; i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    markedTiles.add(tileKey(Math.floor(x/4), Math.floor(z/4)));
    assert.ok(Math.abs(y - (x + z)) < .6);
  }
  assert.deepEqual([...markedTiles], ["1,0","5,0"]);
  marks.dispose();

  const complete = planNetworkStroke(state, "paths", points.slice(2,5), 1, 0);
  assert.ok(complete.valid);
  assert.deepEqual(networkStrokeRingBox(complete, () => 0),
    {gx:3,gz:0,spanX:1,spanZ:1,baseY:complete.grades["3,0"].center,topY:1.5});
});
