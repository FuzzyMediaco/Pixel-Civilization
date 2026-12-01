import assert from "node:assert/strict";
import test from "node:test";
import { createInitialGameState, recomputeConnectivityAndMetrics, type GameState, type PlacedElement } from "../src/game/simulation";
import { applyInfrastructureStroke } from "../src/game/terrain";
import { dispatchVessel, stepMobility, transitReadout } from "../src/game/mobility";
import { getTravelNetwork } from "../src/game/travelNetwork";
import { economyOf } from "../src/game/cityEconomy";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

function placed(state: GameState, defId: string, gx: number, gz: number) {
  const site: PlacedElement = {
    id: defId + ":" + gx + "," + gz, defId, gx, gz, level:1, variant:0, rotation:0, spanX:1, spanZ:1,
    connected:true, hasPoliceCover:false, hasFireCover:false, nuisancePenalty:0,
    maintTimerSec:0, disrepair:false, onFire:false, animProgress:0, animKind:"place",
  };
  state.elements.push(site);
  return site;
}
function step(state: GameState, seconds: number) {
  for(let i=0;i<seconds*2;i++){ state.activePlaySec+=.5; stepMobility(state,.5); }
}
function harbor() {
  const state=createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(state,{kind:"pond",depth:4,radius:9},[{gx:0,gz:0}]).valid);
  state.population=300; state.timeOfDay=12;
  economyOf(state).households=20000;
  return state;
}
test("a real ferry shuttles as soon as it has two landings in either build order",()=>{
  for(const boatFirst of [true,false]){
    const state=harbor();
    const first=placed(state,"ferry_landings",-4,0);
    const boat=boatFirst?placed(state,"venetian_waterbus",0,0):undefined;
    step(state,3);
    assert.equal(state.mobility?.lines.length??0,0);
    const second=placed(state,"ferry_landings",4,0);
    step(state,2);
    if(!boatFirst) assert.equal(state.mobility?.lines.length??0,0);
    const passenger=boat??placed(state,"venetian_waterbus",0,0);
    placed(state,"naval_patrol_cutter",3,-2);
    step(state,70);
    const lines=state.mobility!.lines.filter(line=>line.automatic);
    assert.equal(lines.length,1);
    const line=lines[0];
    assert.equal(line.vesselId,passenger.id);
    assert.deepEqual(new Set(line.stops),new Set([first.id,second.id]));
    assert.ok(line.departures>2,!line.departures ? line.status : "Boat never made a round trip");
    assert.ok(line.delivered>0);
    assert.equal(line.fareRevenue,line.delivered*2);
    assert.ok(transitReadout(state).served>0);
    assert.deepEqual(state.mobility!.voyages[passenger.id].position,line.position);
    const reload=readWorldFile(serializeWorld("Shuttle",state))[0].state;
    const served=reload.mobility!.lines[0].delivered, fares=reload.mobility!.lines[0].fareRevenue;
    step(reload,20);
    assert.equal(reload.mobility!.lines[0].fareRevenue!-(fares??0),(reload.mobility!.lines[0].delivered-served)*2);
    dispatchVessel(reload,passenger.id,"moor");
    step(reload,2);
    assert.ok(!reload.mobility?.lines.some(line=>line.vesselId===passenger.id));
    dispatchVessel(reload,passenger.id,"auto");
    step(reload,2);
    assert.ok(reload.mobility?.lines.some(line=>line.vesselId===passenger.id));
    reload.elements=reload.elements.filter(site=>site.id!==second.id);
    step(reload,2);
    assert.ok(!reload.mobility?.lines.some(line=>line.vesselId===passenger.id));
  }
});

test("the actual canal provides job access before a waterbus starts bank service",()=>{
  const state=createInitialGameState("god");
  const points=Array.from({length:15},(_,i)=>({gx:i-7,gz:0}));
  assert.ok(applyInfrastructureStroke(state,{kind:"canal",depth:2,radius:0},points).valid);
  const a=placed(state,"house",-5,1), b=placed(state,"businesses",5,1);
  recomputeConnectivityAndMetrics(state);
  const nav=getTravelNetwork(state);
  assert.equal(nav.waterfront.sites.get(a.id),nav.waterfront.sites.get(b.id));
  assert.ok(a.connected && b.connected);
  const boat=placed(state,"venetian_waterbus",0,0);
  state.population=50;
  economyOf(state).households=200;
  step(state,70);
  const service=state.mobility?.lines.find(line=>line.vesselId===boat.id);
  assert.ok(service?.shore && service.delivered>0);
  assert.equal(service.fareRevenue,service.delivered);
});

test("a moving ferry picks up new landings at the next berth and a second boat adds service", () => {
  const state = harbor();
  const basin = [-8,-4,0,4,8].flatMap(gx => [-8,-4,0,4,8].map(gz => ({gx,gz})));
  assert.ok(applyInfrastructureStroke(state,{kind:"pond",depth:4,radius:4},basin).valid);
  const ports = [placed(state, "ferry_landings", -6, 0), placed(state, "ferry_landings", 6, 0)];
  const first = placed(state, "venetian_waterbus", 0, 0);
  step(state, 6);
  const service = state.mobility!.lines.find(line => line.vesselId === first.id)!;
  assert.ok(service.path.length > 1);
  const originalPosition = [...service.position!];

  const sites = [[-5,-4],[-3,-6],[2,-6],[5,-4],[5,4],[2,6],[-3,6],[-5,4]];
  for (const [x,z] of sites) ports.push(placed(state,"ferry_landings",x,z));
  const second = placed(state,"venetian_waterbus",1,3);
  step(state, .5);
  assert.equal(service.stops.length, 2, "The boat finishes its current leg before changing course");
  assert.ok(Math.hypot(service.position![0]-originalPosition[0],service.position![1]-originalPosition[1]) <= .6);

  const calls = [new Set<string>(), new Set<string>()];
  for (let i=0; i<650; i++) {
    step(state, .5);
    [first,second].forEach((boat,index) => {
      const line = state.mobility!.lines.find(run => run.vesselId === boat.id)!;
      if (line.at) calls[index].add(line.at);
    });
  }
  const lines = state.mobility!.lines.filter(line => line.automatic);
  assert.equal(lines.length,2);
  for (const line of lines) {
    assert.deepEqual(new Set(line.stops), new Set(ports.map(port => port.id)));
    assert.ok(!line.blocked && line.delivered > 0);
    assert.equal(line.fareRevenue,line.delivered*2);
  }
  assert.deepEqual(calls.map(visited => visited.size), [10,10]);
});
