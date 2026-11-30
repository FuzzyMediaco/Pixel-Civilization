import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRoadRoute, planRoadRoute } from "../src/game/roadConstruction";
import { suggestSwitchback } from "../src/game/roadSwitchbacks";
import { createInitialGameState, type GameState } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, type GridPoint } from "../src/game/terrain";

const direct = [{gx:0,gz:0}, {gx:1,gz:0}, {gx:2,gz:0}];
function setGround(state: GameState, x: number, z: number, elevation: number) {
  ensureInfrastructure(state).cells[x+","+z] = {...getTerrainCell(state,x,z), elevation, water:"dry", kind:"land", depth:0, source:0};
}
const preview = (state: GameState, points: GridPoint[]) =>
  planRoadRoute(state,"roads",points,1,0,false,{requireComplete:true});

test("switchback review finds an affordable continuous approach around a cliff without changing the island", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  // Four metres of cliff across x=0; the upper shelf descends gradually to the south.
  for (let x=-10; x<=12; x++) for (let z=-10; z<=10; z++)
    setGround(state,x,z,x<=0 ? 1 : 1 + Math.max(0,4 - Math.max(z,0)*.65));
  assert.match(preview(state,direct).reason!,/too steep/i);
  const saved = JSON.stringify(state);
  assert.equal(suggestSwitchback(state,"roads",direct,1,0,false,3),undefined);
  const detour = suggestSwitchback(state,"roads",direct,1,0,false,32);
  assert.ok(detour && detour.length > direct.length && detour.length <= 32);
  assert.deepEqual(detour[0],direct[0]);
  assert.deepEqual(detour.at(-1),direct.at(-1));
  for(let i=1;i<detour.length;i++)
    assert.equal(Math.abs(detour[i].gx-detour[i-1].gx)+Math.abs(detour[i].gz-detour[i-1].gz),1);
  const plan = preview(state,detour);
  assert.ok(plan.valid && Object.keys(plan.grades).length > 0,plan.reason);
  assert.ok(saved === JSON.stringify(state),"road suggestions must keep the current game state byte-equivalent");
  let id=0;
  assert.equal(applyRoadRoute(state,"roads",detour,1,0,false,0,()=>String(++id),true).placed.length,detour.length);
});

test("a switchback avoids an interior sculpted ledge even when adjoining tile centers have the same elevation", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  for(let x=-1;x<=3;x++) for(let z=-2;z<=2;z++) setGround(state,x,z,1);
  // A rock in the lane beside the centre probe. The short road one tile north stays level.
  ensureInfrastructure(state).voxels = {"1,0":{v:1,cols:Object.fromEntries(Array.from({length:256},(_,i) =>
    [i,{y:i===7+7*16 ? 4.75 : 1, m:"rock"}]))}};
  assert.match(preview(state,direct).reason!,/too steep/i);
  const north = [direct[0], {gx:0,gz:-1}, {gx:1,gz:-1}, {gx:2,gz:-1}, direct[2]];
  assert.ok(preview(state,north).valid);
  const detour = suggestSwitchback(state,"roads",direct,1,0);
  assert.ok(detour && preview(state,detour).valid,"there is a valid road around the obstructed tile");
  assert.ok(!detour.some(point => point.gx === 1 && point.gz === 0));
});
