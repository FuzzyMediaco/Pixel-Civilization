import assert from "node:assert/strict";
import { test } from "node:test";
import { Raycaster, Vector3 } from "three";
import { EngineeringView } from "../src/game/engineeringView";
import { createInitialGameState, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell } from "../src/game/terrain";

test("a coarse roadbed meets the voxel cut at its physical height while adjacent legacy land keeps its slope", () => {
  const state = createInitialGameState("god"), infra = ensureInfrastructure(state);
  state.elements = [];
  for (const gx of [-2,1]) {
    for (const [gz,y] of [[2,2.2],[3,1.75]])
      infra.cells[gx+","+gz] = {...getTerrainCell(state,gx,gz),kind:"land", water:"dry",depth:0,elevation:y};
    (infra.voxels ??= {})[gx+",2"] = {v:1,cols:Object.fromEntries(Array.from({length:256},(_,i) =>
      [i,{y:i>=240 && i%16>=4 && i%16<12 ? 2 : 2.25,m:"rock"}]))};
  }
  const view = new EngineeringView();
  const ray = new Raycaster();
  const ground = (x:number,z:number) => {
    view.group.updateMatrixWorld(true);
    ray.set(new Vector3(x,12,z),new Vector3(0,-1,0));
    return ray.intersectObject(view.group.getObjectByName("Edited terrain")!,true)[0].point.y;
  };
  view.sync(state);
  const original = ground(-5.999,12.002);
  assert.ok(original > 2.025);
  const road: PlacedElement = {id:"road",defId:"roads",gx:-2,gz:3,spanX:1,spanZ:1,rotation:0,level:1,variant:0,
    connected:false,hasPoliceCover:false,hasFireCover:false,nuisancePenalty:0,maintTimerSec:0,disrepair:false,onFire:false,
    animProgress:0,animKind:"place",roadGrade:{center:1.775,edges:[2.025,1.775,1.775,1.775]}};
  state.elements.push(road);
  view.sync(state);
  for (const x of [-6.45,-5.999,-5.55]) assert.ok(Math.abs(ground(x,12.002)-1.75)<1e-6);
  assert.ok(Math.abs(ground(6.001,12.002)-original)<1e-6);
  state.elements = [];
  view.sync(state);
  assert.equal(ground(-5.999,12.002),original);
});
