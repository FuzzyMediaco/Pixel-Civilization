import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { undoBuildingEdit } from "../src/game/constructionHistory";
import { applyRoadRoute, planRoadRegrade, planRoadRoute } from "../src/game/roadConstruction";
import { applySharedCommand } from "../src/game/sharedIsland";
import { createInitialGameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, tileKey } from "../src/game/terrain";

function roadFixture(heights: readonly number[], mode: "god" | "real" = "god") {
  const state = createInitialGameState(mode);
  const cells = ensureInfrastructure(state).cells;
  const points = heights.map((elevation, gx) => {
    cells[tileKey(gx, 0)] = {...getTerrainCell(state, gx, 0), elevation, depth: 0};
    return {gx, gz: 0};
  });
  return {state, points};
}

test("a gentle road route shares paved mouths, reuses existing pieces, and pays once for each new tile", () => {
  const {state, points} = roadFixture([0, .4, .8], "real");
  const first = applyRoadRoute(state, "roads", points.slice(0, 1), 1, 0, false, undefined, () => "old");
  assert.equal(first.placed.length, 1);
  const old = structuredClone(first.placed[0]);
  const before = structuredClone(state);
  const preview = planRoadRoute(state, "roads", points, 1, 0);
  assert.equal(preview.valid, true, preview.reason);
  assert.equal(preview.gradeCritical, true);
  assert.equal(preview.reused[0]?.id, "old");
  assert.equal(preview.cost, 2 * ELEMENT_BY_ID.roads.cost);
  assert.deepEqual(state, before);
  assert.equal(preview.grades["1,0"].edges[1], preview.grades["2,0"].edges[3]);

  let n = 0;
  const built = applySharedCommand(state, {kind: "place", defId: "roads", points, level: 1, rotation: 0}, () => `new-${++n}`);
  assert.equal(built.state.money, before.money - preview.cost);
  assert.equal(built.state.elements.length, 3);
  assert.deepEqual(built.state.elements[0].roadGrade, old.roadGrade);
  assert.deepEqual(built.state.elements[1].roadGrade, preview.grades["1,0"]);
  assert.deepEqual(built.state.elements[2].roadGrade, preview.grades["2,0"]);
  assert.equal(undoBuildingEdit(built.state).ok, true);
  assert.equal(built.state.money, before.money);
  assert.deepEqual(built.state.infrastructure?.voxels ?? {}, before.infrastructure?.voxels ?? {});
  assert.deepEqual(built.state.infrastructure?.cells, before.infrastructure?.cells);
});

test("steep and underfunded graded routes are atomic on both entry points", () => {
  const steep = roadFixture([0, 5, 5]);
  const poor = roadFixture([0, .4, .8], "real");
  poor.state.money = ELEMENT_BY_ID.roads.cost;

  for (const [{state, points}, reason] of [[steep, /steep/i], [poor, /Need \$/]] as const) {
    const before = structuredClone(state);
    const preview = planRoadRoute(state, "roads", points, 1, 0);
    assert.equal(preview.valid, false);
    assert.equal(preview.gradeCritical, true);
    assert.match(preview.reason ?? "", reason);
    assert.equal(applyRoadRoute(state, "roads", points, 1, 0).placed.length, 0);
    assert.throws(() => applySharedCommand(state, {kind: "place", defId: "roads", points, level: 1, rotation: 0}), reason);
    assert.deepEqual(state, before);
  }
});

test("Shared regrade validates the reviewed network before recording a building edit", () => {
  const {state, points} = roadFixture([0, 0, 0]);
  const road = applyRoadRoute(state, "roads", points, 1, 0, false, undefined, (() => {
    let n = 0;
    return () => `legacy-${++n}`;
  })()).placed[0];
  const cells = ensureInfrastructure(state).cells;
  cells["1,0"] = {...cells["1,0"], elevation: .4};
  cells["2,0"] = {...cells["2,0"], elevation: .8};
  const preview = planRoadRegrade(state, road.id, "connected");
  assert.equal(preview.valid, true, preview.reason);
  const command = {kind: "regrade-road", id: road.id, scope: "connected", expected: preview.expected} as const;
  assert.throws(() => applySharedCommand(state, {...command, expected: "1:old"}), /selection changed/);
  const built = applySharedCommand(state, command);
  assert.equal(built.undoKind, "building");
  assert.equal(built.undoable, true);
  assert.ok(built.state.elements.some(element => element.roadGrade));
  const fitted = built.state.elements.find(element => element.roadGrade)!;
  assert.equal(planRoadRegrade(built.state, fitted.id, "connected").valid, false);
  assert.equal(undoBuildingEdit(built.state).ok, true);
  assert.ok(built.state.elements.every(element => !element.roadGrade));
});

test("a route can retrace a tile without duplicating construction or breaking continuity", () => {
  const {state, points} = roadFixture([0, 0, 0]);
  const bends = [...points, points[1], {gx:1,gz:1}];
  const plan = applyRoadRoute(state, "roads", bends, 1, 0);
  assert.equal(plan.valid, true, plan.reason);
  assert.equal(plan.placed.length, 4);
});
