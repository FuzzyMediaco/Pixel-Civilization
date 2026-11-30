import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { undoBuildingEdit } from "../src/game/constructionHistory";
import { applyNetworkStroke, planRoadRegrade, planNetworkStroke } from "../src/game/roadConstruction";
import { applySharedCommand } from "../src/game/sharedIsland";
import { createInitialGameState, getNetworkConnMask } from "../src/game/simulation";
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
  const first = applyNetworkStroke(state, "roads", points.slice(0, 1), 1, 0, false, undefined, () => "old");
  assert.equal(first.placed.length, 1);
  const old = structuredClone(first.placed[0]);
  const before = structuredClone(state);
  const preview = planNetworkStroke(state, "roads", points, 1, 0);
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

test("direct steep road grades and affordable partial strokes match in solo and Shared Islands", () => {
  const steep = roadFixture([0, 5, 5]);
  const poor = roadFixture([0, .4, .8], "real");
  poor.state.money = ELEMENT_BY_ID.roads.cost;

  const route = planNetworkStroke(steep.state, "roads", steep.points, 1, 0);
  assert.ok(route.valid, route.reason);
  assert.deepEqual(route.points, steep.points);
  assert.ok(Object.values(route.grades).some(grade => grade.terrain));
  const solo = applyNetworkStroke(structuredClone(steep.state), "roads", steep.points, 1, 0);
  const shared = applySharedCommand(steep.state, {kind:"place",defId:"roads",points:steep.points,level:1,rotation:0});
  assert.equal(solo.placed.length, steep.points.length);
  assert.deepEqual(shared.state.elements.map(site => site.roadGrade), solo.placed.map(site => site.roadGrade));

  const before = structuredClone(poor.state);
  const preview = planNetworkStroke(poor.state, "roads", poor.points, 1, 0);
  assert.ok(preview.valid);
  assert.deepEqual(preview.pieces.map(({gx})=>gx),[0]);
  assert.equal(preview.skipped.length,2);
  assert.deepEqual(poor.state,before);
  const affordable = applyNetworkStroke(structuredClone(poor.state),"roads",poor.points,1,0);
  assert.deepEqual(affordable.placed.map(({gx})=>gx),[0]);
  const room = applySharedCommand(poor.state,{kind:"place",defId:"roads",points:poor.points,level:1,rotation:0});
  assert.deepEqual(room.state.elements.map(({gx})=>gx),[0]);
  assert.equal(room.state.money,0);
  assert.deepEqual(poor.state,before);
});

test("Shared regrade validates the reviewed network before recording a building edit", () => {
  const {state, points} = roadFixture([0, 0, 0]);
  const road = applyNetworkStroke(state, "roads", points, 1, 0, false, undefined, (() => {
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
  const plan = applyNetworkStroke(state, "roads", bends, 1, 0);
  assert.equal(plan.valid, true, plan.reason);
  assert.equal(plan.placed.length, 4);
});

test("drawing from a cottage stops at its open driveway in both local and Shared Islands", () => {
  const {state, points} = roadFixture([.8, .4, 0]);
  const driveway = {gx:0,gz:-1};
  const city = applySharedCommand(state, {kind:"place", defId:"cottages", points:[driveway], level:1, rotation:0}, () => "cottage").state;
  const before = structuredClone(city);
  const samples = [driveway, ...points];
  const preview = planNetworkStroke(city, "dirt_roads", samples, 1, 0);
  assert.equal(preview.valid, true, preview.reason);
  assert.deepEqual(preview.points, points);
  assert.deepEqual(planNetworkStroke(city, "dirt_roads", [...samples].reverse(), 1, 0).points, [...points].reverse());
  assert.deepEqual(city, before);
  const shared = applySharedCommand(city, {kind:"place", defId:"dirt_roads", points:samples, level:1, rotation:0});
  assert.equal(shared.state.elements.length, 4);
  assert.equal(shared.state.elements.find(site => site.id === "cottage")?.gz, -1);
  assert.equal(shared.state.elements.some(site => site.defId === "dirt_roads" && site.gz === -1), false);

  city.elements.find(site => site.id === "cottage")!.edgeOverrides = {front:"closed"};
  const closed = planNetworkStroke(city, "dirt_roads", samples, 1, 0);
  assert.ok(closed.valid,closed.reason);
  assert.deepEqual(closed.pieces.map(({gx,gz})=>({gx,gz})),points);
  assert.match(closed.skipped[0].reason, /Cottage/);

  delete city.elements.find(site => site.id === "cottage")!.edgeOverrides;
  ensureInfrastructure(city).streets["0,0"] = {lanes:2, signal:"yield", period:15, ports:10};
  const closedPort = planNetworkStroke(city, "dirt_roads", samples, 1, 0);
  assert.ok(closedPort.valid,closedPort.reason);
  assert.deepEqual(closedPort.pieces.map(({gx,gz})=>({gx,gz})),points);
  assert.match(closedPort.skipped[0].reason, /Cottage/);
});

test("a steep road stroke skips a lot, grades both sides, and charges only the open tiles in Shared Islands", () => {
  const {state, points} = roadFixture([.5, 9, 14, 7, .5], "real");
  const city = applySharedCommand(state, {kind:"place",defId:"house",points:[points[2]],level:1,rotation:0}, () => "house").state;
  const before = structuredClone(city);
  const preview = planNetworkStroke(city,"roads",points,1,0);
  assert.ok(preview.valid,preview.reason);
  assert.deepEqual(preview.pieces.map(({gx})=>gx),[0,1,3,4]);
  assert.deepEqual(preview.skipped.map(({gx,gz})=>({gx,gz})),[points[2]]);
  assert.match(preview.skipped[0].reason,/House/);
  assert.ok(preview.grades["0,0"]?.terrain && preview.grades["3,0"]?.terrain);
  assert.equal(preview.grades["2,0"],undefined);
  assert.equal(preview.cost,4*ELEMENT_BY_ID.roads.cost);
  assert.deepEqual(city,before);

  const solo = applyNetworkStroke(structuredClone(city),"roads",points,1,0);
  const shared = applySharedCommand(city,{kind:"place",defId:"roads",points,level:1,rotation:0});
  const roads = shared.state.elements.filter(site=>site.defId==="roads");
  assert.deepEqual(roads.map(site=>site.gx),[0,1,3,4]);
  assert.deepEqual(roads.map(site=>site.roadGrade),solo.placed.map(site=>site.roadGrade));
  assert.equal(getNetworkConnMask(shared.state.elements,roads[1],undefined,shared.state)&2,0);
  assert.equal(getNetworkConnMask(shared.state.elements,roads[2],undefined,shared.state)&8,0);
  assert.equal(shared.state.money,before.money-preview.cost);
  assert.equal(shared.state.elements.find(site=>site.id==="house")?.gx,2);
  assert.equal(undoBuildingEdit(shared.state).ok,true);
  assert.deepEqual(shared.state.elements.map(site=>site.id),["house"]);
  assert.deepEqual(shared.state.infrastructure?.voxels??{},before.infrastructure?.voxels??{});
  assert.equal(shared.state.money,before.money);
});

test("a path ignores an occupied Spring House endpoint and a single blocked tap is refused", () => {
  const {state, points} = roadFixture([.5, 7, 12]);
  const city = applySharedCommand(state,{kind:"place",defId:"spring_house",points:[points[2]],level:1,rotation:0},()=>"spring").state;
  for (const samples of [points,[...points].reverse()]) {
    const plan = planNetworkStroke(city,"paths",samples,1,0);
    assert.ok(plan.valid,plan.reason);
    assert.deepEqual(plan.pieces.map(({gx})=>gx).sort(),[0,1]);
    assert.deepEqual(plan.skipped.map(({gx})=>gx),[2]);
  }
  const before=structuredClone(city);
  const blocked = applyNetworkStroke(city,"paths",[points[2]],1,0);
  assert.equal(blocked.valid,false);
  assert.equal(blocked.reason,undefined);
  assert.match(blocked.skipped[0].reason,/Artisan Spring House/);
  assert.deepEqual(city,before);
});

test("a divided road skips an occupied shoulder on a steep stroke", () => {
  const {state, points} = roadFixture([1, 6, 10, 14]);
  const city = applySharedCommand(state,{kind:"place",defId:"house",points:[{gx:1,gz:1}],level:1,rotation:0},()=>"shoulder-house").state;
  const plan = applyNetworkStroke(city,"highways",points,1,0);
  assert.ok(plan.valid,plan.reason);
  assert.deepEqual(plan.placed.map(({gx})=>gx),[0,2,3]);
  assert.match(plan.skipped[0].reason,/shoulder/i);
  assert.equal(city.elements.find(site=>site.id==="shoulder-house")?.gz,1);
});
