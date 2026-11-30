import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { undoBuildingEdit } from "../src/game/constructionHistory";
import { applyNetworkStroke, planNetworkStroke } from "../src/game/roadConstruction";
import { applySharedCommand, MAX_SHARED_ROUTE_LENGTH, packNetworkStroke } from "../src/game/sharedIsland";
import { buildOccupancyMap, createInitialGameState, type GameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, tileKey, type GridPoint } from "../src/game/terrain";

function levelGround(state: GameState, points: GridPoint[]) {
  const { cells } = ensureInfrastructure(state);
  for (const {gx,gz} of points) cells[tileKey(gx,gz)] = {
    ...getTerrainCell(state,gx,gz), kind:"land", water:"dry", depth:0, elevation:1,
  };
}

function build(state: GameState, defId: string, point: GridPoint, id: string) {
  return applySharedCommand(state,{kind:"place",defId,points:[point],rotation:0,level:1,faceManually:true},()=>id).state;
}

test("all catalog network strokes skip buildings at the start, middle and finish", () => {
  const points = Array.from({length:13},(_,gx)=>({gx,gz:0}));
  let city = createInitialGameState("god");
  levelGround(city,points.flatMap(({gx})=>[-1,0,1].map(gz=>({gx,gz}))));
  city = build(city,"house",points[0],"start");
  city = build(city,"courtyard_villa",points[5],"villa");
  city = build(city,"house",points[12],"finish");
  const occupied = buildOccupancyMap(city.elements);
  const before = structuredClone(city);
  for (const def of Object.values(ELEMENT_BY_ID).filter(def=>def.isNetwork)) {
    // The repeated stretch is intentional. The same tile only places and charges once.
    const samples = [...points.slice(0,5),points[3],...points.slice(4)];
    const expected = points.filter(({gx,gz})=>!occupied.has(tileKey(gx,gz)));
    const preview = planNetworkStroke(city,def.id,samples,1,0);
    assert.ok(preview.valid,def.id);
    assert.equal(preview.reason,undefined);
    assert.deepEqual(preview.pieces.map(({gx,gz})=>({gx,gz})),expected,def.id);
    const solo = applyNetworkStroke(structuredClone(city),def.id,samples,1,0);
    assert.deepEqual(solo.placed.map(({gx,gz})=>({gx,gz})),expected,def.id);
    const shared = applySharedCommand(city,{kind:"place",defId:def.id,level:1,rotation:0,...packNetworkStroke(samples)});
    assert.deepEqual(shared.state.elements.filter(site=>site.defId===def.id).map(({gx,gz})=>({gx,gz})),expected,def.id);
    assert.deepEqual(shared.state.elements.slice(0,3).map(site=>site.id),["start","villa","finish"]);
    const undo = undoBuildingEdit(shared.state);
    assert.ok(undo.ok,def.id + " " + undo.reason);
    assert.deepEqual(shared.state.elements.map(site=>site.id),["start","villa","finish"],def.id);
  }
  assert.deepEqual(city,before);
});

test("a winding railway preview and a stale shared edit retain every still-open tile", () => {
  const points = [
    {gx:0,gz:0},{gx:1,gz:0},{gx:2,gz:0},{gx:2,gz:1},{gx:2,gz:2},
    {gx:3,gz:2},{gx:4,gz:2},{gx:4,gz:1},{gx:3,gz:1},{gx:2,gz:1},{gx:1,gz:1},
  ];
  let city = createInitialGameState("god");
  levelGround(city,points);
  city = build(city,"house",points[0],"house");
  city = build(city,"paths",points[3],"existing-path");
  city = build(city,"train_tracks",points[6],"existing-track");
  const plan = planNetworkStroke(city,"train_tracks",points,1,0);
  assert.ok(plan.valid);
  assert.deepEqual(plan.reused.map(site=>site.id),["existing-track"]);
  const expected = [1,2,4,5,7,8,10].map(index=>points[index]);
  assert.deepEqual(plan.pieces.map(({gx,gz})=>({gx,gz})),expected);
  assert.deepEqual(plan.skipped.map(({gx,gz})=>({gx,gz})),[points[0],points[3]]);

  city = build(city,"house",points[5],"later-house");
  const command = {kind:"place",defId:"train_tracks",level:1,rotation:0,maxSpend:plan.cost,...packNetworkStroke(points)} as const;
  const result = applySharedCommand(city,command);
  const rails = result.state.elements.filter(site=>site.defId==="train_tracks" && site.id!=="existing-track");
  assert.deepEqual(rails.map(({gx,gz})=>({gx,gz})),expected.filter(point=>point!==points[5]));
  assert.equal(result.state.elements.find(site=>site.id==="existing-path")?.defId,"paths");
  assert.equal(result.state.elements.find(site=>site.id==="later-house")?.defId,"house");
  assert.equal(result.undoable,true);
});

test("an entirely blocked stroke is a silent no-op that leaves the previous undo available", () => {
  const points = [{gx:0,gz:0},{gx:1,gz:0}];
  let city = createInitialGameState("god");
  levelGround(city,points);
  city = build(city,"courtyard_villa",points[0],"villa");
  assert.deepEqual([...buildOccupancyMap(city.elements).keys()],["0,0","1,0"]);
  for (const defId of ["roads","paths","train_tracks"]) {
    const before = structuredClone(city);
    const result = applyNetworkStroke(city,defId,points,1,0);
    assert.ok(!result.valid);
    assert.equal(result.reason,undefined);
    assert.equal(result.skipped.length,2);
    assert.deepEqual(city,before);
    const shared = applySharedCommand(city,{kind:"place",defId,level:1,rotation:0,...packNetworkStroke(points)});
    assert.equal(shared.state,city);
    assert.equal(shared.label,"");
    assert.ok(!shared.undoable);
  }
  assert.ok(undoBuildingEdit(city).ok);
  assert.equal(city.elements.length,0);
});

test("long shared strokes keep their legal tail and use one undo", () => {
  const points = Array.from({length:216},(_,index)=>{
    const gz = Math.floor(index / 18), column = index % 18;
    return {gx:gz % 2 ? 17 - column : column,gz};
  });
  let city = createInitialGameState("god");
  levelGround(city,points);
  city = build(city,"house",points[1],"house");
  const command = {kind:"place",defId:"train_tracks",level:1,rotation:0,...packNetworkStroke(points)} as const;
  assert.ok(points.length > MAX_SHARED_ROUTE_LENGTH);
  assert.equal(command.steps?.length,points.length-1);
  assert.throws(()=>applySharedCommand(city,{...command,steps:"021X"}),/continuous route/);
  const result = applySharedCommand(city,command);
  const tracks = result.state.elements.filter(site=>site.defId==="train_tracks");
  assert.equal(tracks.length,points.length-1);
  assert.deepEqual({gx:tracks.at(-1)?.gx,gz:tracks.at(-1)?.gz},points.at(-1));
  assert.ok(undoBuildingEdit(result.state).ok);
  assert.deepEqual(result.state.elements.map(site=>site.id),["house"]);
});

test("paid route confirmation clips to the approved spend and never consumes a slot on a conflict", () => {
  const points = Array.from({length:6},(_,gx)=>({gx,gz:0}));
  let city = createInitialGameState("god");
  levelGround(city,points);
  city = build(city,"house",points[1],"house");
  city.mode = "real";
  city.highestStageReached = 100;
  const cost = ELEMENT_BY_ID.train_tracks.cost;
  const plan = planNetworkStroke(city,"train_tracks",points,1,0,false,{maxSpend:2*cost,elementLimit:3});
  assert.ok(plan.valid);
  assert.equal(plan.cost,2*cost);
  assert.deepEqual(plan.pieces.map(({gx})=>gx),[0,2]);
  const result = applySharedCommand(city,{kind:"place",defId:"train_tracks",level:1,rotation:0,maxSpend:plan.cost,...packNetworkStroke(points)});
  assert.equal(result.state.money,city.money-plan.cost);
  assert.deepEqual(result.state.elements.filter(site=>site.defId==="train_tracks").map(({gx})=>gx),[0,2]);
});
