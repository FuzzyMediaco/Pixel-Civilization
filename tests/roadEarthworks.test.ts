import assert from "node:assert/strict";
import { test } from "node:test";
import { rememberBuildingEdit, undoBuildingEdit } from "../src/game/constructionHistory";
import { applyRoadEarthworks, planRoadEarthworks } from "../src/game/roadEarthworks";
import { planRoadGrades, ROAD_GRADE_CUT, ROAD_GRADE_FILL, sampleRoadMeshHeight, type RoadGrade } from "../src/game/roadGrades";
import { createInitialGameState, type GameState, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, type Crossing } from "../src/game/terrain";
import { sampleVoxelColumn, type VoxelColumn } from "../src/game/voxelTerrain";

function road(defId = "roads", gx = 0, gz = 0): PlacedElement {
  return {id: defId + gx + "," + gz, defId, gx, gz, spanX:1, spanZ:1, rotation:0, level:1, variant:0, connected:false,
    hasPoliceCover:false, hasFireCover:false, nuisancePenalty:0, maintTimerSec:0, disrepair:false, onFire:false,
    animProgress:0, animKind:"place"};
}
function plateau(state: GameState, gx: number, gz: number, y: number) {
  const infra = ensureInfrastructure(state);
  infra.cells[gx + "," + gz] = {...getTerrainCell(state, gx, gz), elevation:y, material:"clay", kind:"land", water:"dry", depth:0, source:0};
}
function island() {
  const state = createInitialGameState("god");
  state.elements = [];
  return state;
}
function uniform(center: number): RoadGrade { return {center, edges:[center,center,center,center]}; }

test("graded cuts and fills match the pure preview, preserve painted strata and stop at the road", () => {
  const state = island(), site = road("roads", -1, -1);
  const grade = uniform(2.275), key = "-1,-1", profiles = {[key]:grade};
  plateau(state, -1, -1, 2.25);
  const infra = ensureInfrastructure(state);
  const cols: Record<number, VoxelColumn> = {};
  for (let i=0; i<256; i++) cols[i] = {y:i%16<8 ? 2.75 : 1.75, m:"clay", p:1, s:1};
  infra.voxels = {[key]:{v:1, cols}};
  const before = structuredClone(state);
  const edits = planRoadEarthworks(state, [site], profiles);
  assert.deepEqual(state, before);
  assert.equal(edits.length, 8 * 16);
  for (const {idx, col} of edits) {
    assert.ok(idx%16 >= 4 && idx%16 < 12);
    assert.deepEqual(col, {...cols[idx], y:2.25});
    assert.ok(col.y - cols[idx].y <= ROAD_GRADE_FILL && cols[idx].y - col.y <= ROAD_GRADE_CUT);
  }
  state.elements.push(Object.assign(site, {roadGrade:grade}));
  applyRoadEarthworks(state, [site]);
  assert.equal(infra.revision, before.infrastructure!.revision+1);
  for (let i=0; i<256; i++)
    assert.deepEqual(infra.voxels[key].cols[i], (i%16 >= 4 && i%16 < 12) ? {...cols[i],y:2.25} : cols[i]);
  const after = structuredClone(state);
  applyRoadEarthworks(state, [site]);
  assert.deepEqual(state, after);
  rememberBuildingEdit(before, state, "Grade street");
  assert.ok(undoBuildingEdit(state).ok);
  assert.deepEqual(infra.voxels, before.infrastructure!.voxels);
  assert.deepEqual(JSON.parse(JSON.stringify(infra.cells)), before.infrastructure!.cells);
});

test("roadbed edits keep water, native arches, beaches, extreme columns and engineered water controls intact", () => {
  const state = island(), site = road();
  const infra = ensureInfrastructure(state);
  plateau(state, 0, 0, 2);
  const cols: Record<number, VoxelColumn> = {
    7:{y:1.5, m:"rock", o:[3,5], s:1}, 23:{y:0, w:"fresh", wl:2},
    39:{y:2, wet:true}, 55:{y:-.5}, 71:{y:7}, 87:{y:.5}, 103:{y:2, w:"salt", wl:1},
    135:{y:2.75, m:"rock"}, 151:{y:1.75, m:"clay", p:1},
  };
  const beach: (number|null)[] = [];
  beach[119] = 200;
  infra.voxels = {"0,0":{v:1, cols, beach}};
  const profiles = {"0,0":uniform(2.275)};
  const edits = planRoadEarthworks(state,[site],profiles);
  assert.deepEqual(edits.filter(e => e.idx%16 === 7 && e.idx < 152).map(e => e.idx), [135,151]);
  applyRoadEarthworks(state,[site],profiles);
  for (const i of [7,23,39,55,71,87,103]) assert.deepEqual(infra.voxels["0,0"].cols[i],cols[i]);
  assert.equal(infra.voxels["0,0"].beach![119],200);
  for (const defId of ["bridges","over_passes","underpasses","boardwalks","stone_bridges","train_tracks"])
    assert.deepEqual(planRoadEarthworks(state,[road(defId)],profiles), []);
  assert.deepEqual(planRoadEarthworks(state,[{...site,overWater:true}],profiles), []);
  const dry = island(); plateau(dry,0,0,1.75);
  const works = ensureInfrastructure(dry);
  for (const patch of [{freeLevel:2.5}, {gate:"closed" as const}, {source:.1}, {water:"fresh" as const}]) {
    const original = works.cells["0,0"];
    works.cells["0,0"] = {...original,...patch};
    assert.deepEqual(planRoadEarthworks(dry,[site],profiles),[]);
    works.cells["0,0"] = original;
  }
  works.spans["0,0"] = {run:"test", mode:"foot", shape:"arch", axis:"x", deck:4, ramp:false} as Crossing;
  assert.deepEqual(planRoadEarthworks(dry,[site],profiles),[]);
  delete works.spans["0,0"];
  works.conduits["0,0"] = {height:2.5, outlet:"auto", style:0};
  assert.deepEqual(planRoadEarthworks(dry,[site],profiles),[]);
});

test("dirt follows its bend while a freeway tapers inside its reservation and spares an adjoining lot", () => {
  const state = island(), dirt = road("dirt_roads");
  state.elements = [road("dirt_roads",0,-1), road("dirt_roads",1,0)];
  plateau(state,0,0,1.5);
  const edits = planRoadEarthworks(state,[dirt],{"0,0":uniform(2.025)});
  assert.ok(edits.some(e=>e.vx===10 && e.vz===5));
  assert.ok(!edits.some(e=>e.vx===6 && e.vz===9)); // grass on the outside of the bend
  assert.ok(!edits.some(e=>e.vx===15 && e.vz===0)); // grass inside its curve
  const freeway = {...road("freeways"),roadAxis:"x" as const};
  state.elements = [road("roads",1,0), road("house",0,-1)];
  for (const z of [-2,-1,0,1,2]) plateau(state,0,z,1.5);
  const profiles = {"0,0":uniform(2.025)};
  const wide = planRoadEarthworks(state,[freeway],profiles);
  assert.deepEqual(new Set(wide.map(e=>e.tileKey)),new Set(["0,0","0,1"]));
  assert.ok(wide.some(e=>e.vx===8 && e.vz===27));
  assert.ok(!wide.some(e=>e.vx===15 && e.vz===25));
  assert.ok(!wide.some(e=>e.vz>=29));
  const before = structuredClone(state);
  state.elements.push(freeway);
  applyRoadEarthworks(state,[freeway],profiles);
  assert.equal(sampleVoxelColumn(state,8,27).elevation,2);
  assert.equal(sampleVoxelColumn(state,8,29).elevation,1.5);
  assert.equal(sampleVoxelColumn(state,8,-1).elevation,1.5);
  rememberBuildingEdit(before,state,"Grade freeway");
  assert.ok(undoBuildingEdit(state).ok);
  assert.deepEqual(state.infrastructure!.cells,before.infrastructure!.cells);
  assert.equal(Object.keys(state.infrastructure!.voxels ?? {}).length,0);
});

test("flats, missing profiles and infeasible fills remain free of automatic terrain edits on retry", () => {
  const state = island(), site = road();
  applyRoadEarthworks(state,[site]);
  assert.equal(state.infrastructure,undefined);
  plateau(state,0,0,2.13);
  const before = structuredClone(state);
  for (const profiles of [{}, {"0,0":uniform(2.255)}, {"0,0":uniform(4.525)}, {"0,0":uniform(.025)}])
    for (let i=0;i<2;i++) applyRoadEarthworks(state,[site],profiles);
  assert.deepEqual(state,before);
});

test("a fitted hillside route keeps the road above its terrain at every edited voxel corner", () => {
  const state = island();
  const roads = [road(), road("roads",1,0), road("roads",2,0), road("roads",3,0)];
  for (const {gx} of roads) plateau(state,gx,0,1 + gx*.65);
  const plan = planRoadGrades(state,roads);
  assert.ok(plan.valid,plan.reason);
  assert.equal(Object.keys(plan.profiles).length,roads.length);
  const edits = planRoadEarthworks(state,roads,plan.profiles);
  const delta = edits.map(e => e.col.y - sampleVoxelColumn(state,e.vx,e.vz).elevation);
  assert.ok(delta.some(v => v < 0) && delta.some(v => v > 0));
  state.elements.push(...roads);
  applyRoadEarthworks(state,roads,plan.profiles);
  for (const {idx,gx,gz,vx,vz,tileKey} of edits) {
    const ground = sampleVoxelColumn(state,vx,vz).elevation;
    for (const dx of [0,1]) for (const dz of [0,1]) {
      const localX = (idx%16 + dx)*.25 - 2;
      const localZ = (Math.floor(idx/16) + dz)*.25 - 2;
      assert.ok(ground <= sampleRoadMeshHeight(plan.profiles[tileKey],localX,localZ) - .025 + 1e-6);
    }
    assert.equal(sampleVoxelColumn(state,gx*16,gz*16).elevation,1 + gx*.65);
  }
  assert.deepEqual(planRoadEarthworks(state,roads,plan.profiles),[]);
});

test("a narrow bump on a flat street receives a localized bench without excavating the flat block", () => {
  const state = island(), site = road();
  plateau(state,0,0,2);
  const infra = ensureInfrastructure(state);
  const tuft = 7 + 3 * 16, verge = 1 + 3 * 16;
  const cols = Object.fromEntries(Array.from({length:256},(_,i) => [i, {y:i===tuft || i===verge ? 2.5 : 2, m:"clay" as const}]));
  infra.voxels = {"0,0":{v:1, cols}};
  const plan = planRoadGrades(state,[site]);
  assert.ok(plan.valid,plan.reason);
  const edits = planRoadEarthworks(state,[site],plan.profiles);
  assert.deepEqual(edits.map(e => [e.idx,e.col.y]), [[tuft,2]]);
  state.elements.push(site);
  applyRoadEarthworks(state,[site],plan.profiles);
  assert.equal(sampleVoxelColumn(state,7,3).elevation,2);
  assert.equal(sampleVoxelColumn(state,1,3).elevation,2.5);
});
