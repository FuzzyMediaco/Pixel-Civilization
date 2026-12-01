import assert from "node:assert/strict";
import test from "node:test";
import { buildOccupancyMap, createInitialGameState, getNetworkConnMask } from "../src/game/simulation";
import { applySharedCommand } from "../src/game/sharedIsland";
import { applyNetworkStroke, planNetworkStroke, previewWallConversion } from "../src/game/roadConstruction";
import { applyInfrastructureStroke } from "../src/game/terrain";
import { makeCtx } from "../src/game/designs/kit";
import { buildGreatWallSegment, greatWallGateAt, greatWallGround, greatWallRun } from "../src/game/greatWall";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";
import { packVoxKey } from "../src/game/voxelCore";

test("a wall follows the real ridge, connects at corners and skips an occupied site",()=>{
  let state=createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(state,{kind:"mountain",height:8,radius:2},[{gx:0,gz:0}]).valid);
  state=applySharedCommand(state,{kind:"place",defId:"house",level:1,variant:0,rotation:0,points:[{gx:3,gz:0}]},()=>"home").state;
  const points=[{gx:-2,gz:0},{gx:-1,gz:0},{gx:0,gz:0},{gx:1,gz:0},{gx:2,gz:0},{gx:3,gz:0},{gx:4,gz:0},{gx:4,gz:1},{gx:4,gz:2}];
  const plan=planNetworkStroke(state,"great_wall",points,3,0);
  assert.ok(plan.valid);
  assert.deepEqual(plan.skipped.map(p=>[p.gx,p.gz]),[[3,0]]);
  let id=0;
  const next=applySharedCommand(state,{kind:"place",defId:"great_wall",level:3,variant:2,rotation:0,points},()=> "wall-"+ ++id).state;
  const walls=next.elements.filter(e=>e.wallSegment);
  const corner=walls.find(e=>e.gx===4&&e.gz===1)!;
  assert.equal(walls.length,points.length-1);
  assert.ok(next.elements.some(e=>e.id==="home"));
  assert.equal(getNetworkConnMask(next.elements,corner),5);
  const context=makeCtx("great_wall",3,2,1,1,10);
  buildGreatWallSegment(context,greatWallGround(next,2,2,0));
  assert.ok(context.v.size>60);
  const first=makeCtx("great_wall",3,2,1,1,2), second=makeCtx("great_wall",3,2,1,1,8);
  buildGreatWallSegment(first,(x)=>x/2+1);
  buildGreatWallSegment(second,(x)=>x/2+3);
  for(let z=-2;z<=2;z++) {
    assert.ok(first.v.v.has(packVoxKey(7,13,z)));
    assert.ok(second.v.v.has(packVoxKey(-8,13,z)));
  }
  const reloaded=readWorldFile(serializeWorld("Ridge wall",next))[0].state;
  assert.equal(reloaded.elements.filter(e=>e.wallSegment).length,walls.length);
  assert.ok(!applySharedCommand(next,{kind:"undo"}).state.elements.some(e=>e.wallSegment));
});

test("a wall joins across a narrow road and keeps its travel lane open under the derived arch",()=>{
  const state=createInitialGameState("god");
  const positions = [-2,-1,0,1,2];
  const paving=applyNetworkStroke(state,"roads",positions.map(gz=>({gx:0,gz})),1,0).placed;
  assert.equal(paving.length,5);
  const wall=applyNetworkStroke(state,"great_wall",positions.map(gx=>({gx,gz:0})),3,0).placed;
  assert.equal(wall.length,4);
  const occ=buildOccupancyMap(state.elements);
  assert.equal(occ.get("0,0")?.defId,"roads");
  const gate=greatWallGateAt(occ,{gx:0,gz:0},state);
  assert.equal(gate?.axis,"x");
  assert.equal(getNetworkConnMask(state.elements,wall[1],occ,state)&15,10);
  assert.deepEqual(new Set(greatWallRun(wall[0],occ,state)),new Set(wall));
  const c=makeCtx("great_wall",3,0,1,1,10);
  buildGreatWallSegment(c,()=>0,{axis:"x",roadHeight:.125});
  assert.ok(c.v.v.has(packVoxKey(0,12,0)));
  assert.ok(c.v.v.has(packVoxKey(-8,5,0)));
  for(let y=1;y<10;y++) assert.ok(!c.v.v.has(packVoxKey(0,y,0)));
});

test("a steep sculpted edge has stepped wall supports and matching treads across a tile boundary",()=>{
  const first=makeCtx("great_wall",3,0,1,1,10);
  const next=makeCtx("great_wall",3,0,1,1,10);
  const profile=(x:number)=> x>=2 ? 5.25 : 0;
  buildGreatWallSegment(first,x=>profile(x));
  buildGreatWallSegment(next,x=>profile(x+4));
  const top=(c:ReturnType<typeof makeCtx>,x:number) =>
    Array.from({length:64},(_,i)=>63-i).find(y=>c.v.v.has(packVoxKey(x,y,0)))!;
  assert.equal(top(first,7),top(next,-8));
  assert.ok(top(first,1)>top(first,-4));
  assert.ok(first.v.v.has(packVoxKey(6,1,0)));
});

test("conversion preserves saved style and level and Undo restores the legacy footprint",()=>{
  const state=createInitialGameState("god");
  state.elements.push({id:"legacy",defId:"great_wall",spanX:3,spanZ:1,gx:0,gz:0,rotation:0,variant:2,
    level:2,connected:true,hasPoliceCover:false,hasFireCover:false,nuisancePenalty:0,maintTimerSec:0,
    disrepair:false,onFire:false,animProgress:0,animKind:"place"});
  const plan=previewWallConversion(state,"legacy");
  assert.ok(plan);
  const next=applySharedCommand(state,{kind:"convert-wall",id:"legacy",expected:plan.expected}).state;
  assert.ok(next.elements.every(e=>e.variant===2&&e.level===2&&e.wallSegment));
  assert.equal(next.elements.length,3);
  assert.equal(applySharedCommand(next,{kind:"undo"}).state.elements.find(e=>e.id==="legacy")?.spanX,3);
});
