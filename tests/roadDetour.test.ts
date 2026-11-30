import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRoadRoute, planRoadRoute } from "../src/game/roadConstruction";
import { suggestRoadDetour } from "../src/game/roadDetour";
import { applySharedCommand } from "../src/game/sharedIsland";
import { createInitialGameState, type GameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, type GridPoint } from "../src/game/terrain";

const direct = [{gx:0,gz:0}, {gx:1,gz:0}, {gx:2,gz:0}];
function setGround(state: GameState, x: number, z: number, elevation: number) {
  ensureInfrastructure(state).cells[x+","+z] = {...getTerrainCell(state,x,z), elevation, water:"dry", kind:"land", depth:0, source:0};
}
const preview = (state: GameState, points: GridPoint[]) =>
  planRoadRoute(state,"roads",points,1,0,false,{requireComplete:true});

test("detour review goes around an occupied lot and can still cross an abrupt incline", () => {
  const terrain = createInitialGameState("god");
  terrain.elements = [];
  for (let x=-3; x<=5; x++) for (let z=-3; z<=3; z++) setGround(terrain,x,z,x<=0 ? 1 : 5);
  const state = applySharedCommand(terrain, {kind:"place",defId:"house",points:[direct[1]],level:1,rotation:0}, () => "house").state;
  assert.match(preview(state,direct).reason!,/House blocks this route/);
  const saved = JSON.stringify(state);
  assert.equal(suggestRoadDetour(state,"roads",direct,1,0,false,3),undefined);
  const detour = suggestRoadDetour(state,"roads",direct,1,0,false,7);
  assert.ok(detour && detour.length > direct.length);
  assert.deepEqual(detour[0],direct[0]);
  assert.deepEqual(detour.at(-1),direct.at(-1));
  for(let i=1;i<detour.length;i++)
    assert.equal(Math.abs(detour[i].gx-detour[i-1].gx)+Math.abs(detour[i].gz-detour[i-1].gz),1);
  const plan = preview(state,detour);
  assert.ok(plan.valid, plan.reason);
  assert.ok(Object.values(plan.grades).some(grade => grade.terrain));
  assert.equal(JSON.stringify(state),saved);
  assert.equal(applyRoadRoute(state,"roads",detour,1,0).placed.length,detour.length);
  assert.equal(state.elements.find(site => site.id === "house")?.defId,"house");
});

test("detour review keeps a natural arch intact while finding a clear neighboring lane", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  for(let x=-1;x<=3;x++) for(let z=-2;z<=2;z++) setGround(state,x,z,1);
  ensureInfrastructure(state).voxels = {"1,0":{v:1,cols:{[7+7*16]:{y:1,m:"rock",o:[1.5,4]}}}};
  assert.match(preview(state,direct).reason!,/arch|overhang/i);
  const detour = suggestRoadDetour(state,"roads",direct,1,0);
  assert.ok(detour && preview(state,detour).valid);
  assert.ok(!detour.some(point => point.gx === 1 && point.gz === 0));
});
