import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canBenchRoad, getRoadGrade, isGradeRoad, planRoadGrades, ROAD_PAVEMENT_CLEARANCE, roadEarthworkLimits,
  roadMaxHalfRise, roadSubgradeHeight, sampleRoadGrade, validRoadGrade,
} from "../src/game/roadGrades";
import { buildOccupancyMap, createInitialGameState, getNetworkConnMask, type GameState, type PlacedElement } from "../src/game/simulation";
import { applyLandformPlacement, beginSculpt, commitSculpt, ensureInfrastructure, getTerrainCell, markInfrastructureChanged, roadPavementEdge } from "../src/game/terrain";
import { sampleVoxelColumn, VOXELS_PER_TILE } from "../src/game/voxelTerrain";
import { applyRoadRoute, planRoadRoute } from "../src/game/roadConstruction";
import { suggestSwitchback } from "../src/game/roadSwitchbacks";
import { getTravelNetwork } from "../src/game/travelNetwork";
import { getParcelEdges } from "../src/game/parcelEdges";
import { DEFAULT_BRUSH, landToolFor } from "../src/game/sculptTools";

const road = (gx: number, gz = 0, defId = "roads") => ({ gx, gz, defId });
const placed = (gx: number, gz = 0, defId = "roads"): PlacedElement => ({
  ...road(gx,gz,defId), id: gx + "," + gz, rotation: 0, spanX: 1, spanZ: 1, level: 1, variant: 0,
  connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0,
  disrepair: false, onFire: false, animProgress: 0, animKind: "place",
});
const city = () => createInitialGameState("god");
const cell = (state: GameState, gx: number, gz: number, elevation: number) => {
  const terrain = ensureInfrastructure(state);
  terrain.cells[gx + "," + gz] = { ...getTerrainCell(state,gx,gz), elevation, water: "dry", depth: 0, kind: "land" };
};
const strip = (state: GameState, gx: number, elevation: number) => {
  for (let gz = -2; gz <= 2; gz++) cell(state,gx,gz,elevation);
};

test("native flat grades need no stored profile or terrain writes", () => {
  const state = city();
  const before = JSON.stringify(state);
  assert.deepEqual(planRoadGrades(state, [road(0), road(1), road(2,0,"dirt_roads")]), { valid: true, profiles: {} });
  assert.equal(JSON.stringify(state), before);
});

test("one seam aligns the pavement across the whole mouth on a hill", () => {
  const state = city();
  const route = [road(0), road(1), road(2,0,"dirt_roads"), road(3)];
  for (const [index, site] of route.entries()) strip(state,site.gx,index * .45);
  const plan = planRoadGrades(state,route);
  assert.ok(plan.valid,plan.reason);
  for (const [index, site] of route.entries()) {
    const grade = plan.profiles[site.gx + ",0"];
    assert.ok(grade && grade.edges.every(edge=>Math.abs(edge-grade.center) <= roadMaxHalfRise(site.defId) + 1e-6));
    if (index === 0) continue;
    const previous = plan.profiles[(site.gx - 1) + ",0"];
    assert.ok(grade.center > previous.center,"the grade climbs the hill");
    for (const across of [.15,.35,.5,.65,.85])
      assert.equal(sampleRoadGrade(previous,1,across),sampleRoadGrade(grade,0,across));
  }
  assert.deepEqual(planRoadGrades(state,[...route].reverse()).profiles,plan.profiles);
});

test("an impossible cliff rejects a stroke as a whole", () => {
  const state = city();
  strip(state,1,4);
  const before = JSON.stringify(state);
  const plan = planRoadGrades(state,[road(0),road(1)]);
  assert.equal(plan.valid,false);
  assert.match(plan.reason!,/steep/);
  assert.ok(plan.blocked);
  assert.deepEqual(plan.profiles,{});
  assert.equal(JSON.stringify(state),before);
});

test("an extension ties into the retained pavement and preserves a reachable driveway", () => {
  const state = city();
  const existing = placed(0);
  Object.assign(existing,{ roadGrade: { center: .15, edges: [.15,.25,.15,.15] } });
  state.elements.push(existing,placed(1,1,"house"));
  strip(state,1,.55);
  cell(state,1,1,.2);
  const plan = planRoadGrades(state,[road(1),road(2)]);
  assert.ok(plan.valid,plan.reason);
  assert.equal(plan.profiles["1,0"].edges[3],.25);
  assert.ok(Math.abs(plan.profiles["1,0"].edges[2]-.225) < 1.25);
  assert.deepEqual(getRoadGrade(state,0,0),{ center:.15,edges:[.15,.25,.15,.15] });
});

test("an older neighboring road pair derives only feasible local seams without changing its save", () => {
  const state = city();
  state.elements.push(placed(0),placed(1));
  cell(state,1,0,.8);
  const before=JSON.stringify(state), occupancy=buildOccupancyMap(state.elements);
  const first=getRoadGrade(state,0,0,occupancy), second=getRoadGrade(state,1,0,occupancy);
  assert.ok(first && second);
  assert.equal(first.edges[1],second.edges[3]);
  assert.equal(JSON.stringify(state),before);
  cell(state,1,0,4);
  markInfrastructureChanged(ensureInfrastructure(state));
  assert.equal(getRoadGrade(state,0,0),undefined);
  assert.equal(getRoadGrade(state,1,0),undefined);
});

test("wide roads check their reserved shoulders and intentional bridge or boardwalk tiles stay untouched", () => {
  const state = city();
  for (const gx of [0,1]) cell(state,gx,1,4);
  const highway={...road(0,0,"highways"),roadAxis:"x" as const};
  assert.equal(planRoadGrades(state,[highway]).valid,false);
  assert.equal(planRoadGrades(state,[road(0)]).valid,true);
  const bridge={...road(0,0,"bridges"),overWater:true};
  assert.equal(isGradeRoad(state,bridge),false);
  assert.equal(isGradeRoad(state,road(0,0,"boardwalks")),false);
  assert.deepEqual(planRoadGrades(state,[bridge,road(0,0,"boardwalks")]),{valid:true,profiles:{}});
});

test("sparse voxel shoulders find wet obstruction even when the coarse field is dry", () => {
  const state=city(), infra=ensureInfrastructure(state);
  const pitch=VOXELS_PER_TILE;
  infra.voxels={
    "0,0":{cols:{[pitch*8+4]:{y:-.9,w:"fresh",wl:.25}}},
  };
  assert.equal(getTerrainCell(state,0,0).depth,0);
  const plan=planRoadGrades(state,[road(0)]);
  assert.equal(plan.valid,false);
  assert.match(plan.reason!,/dry ground/);
  assert.equal(ROAD_PAVEMENT_CLEARANCE,.025);
});

test("a dry coarse tile still verifies terrain between its centre and mouths", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const pitch = VOXELS_PER_TILE;
  infra.voxels = {"0,0":{cols:{[pitch*3+7]:{y:-.8,w:"fresh",wl:.15}}}};
  const plan = planRoadGrades(state,[road(0)]);
  assert.equal(plan.valid,false);
  assert.match(plan.reason!,/dry ground/);
});

test("road profile validation rejects malformed, implausibly tall, or impossibly steep saved values", () => {
  assert.equal(validRoadGrade({center:2,edges:[1.6,2,2.2,2.4]}),true);
  assert.equal(validRoadGrade({center:2,edges:[1.6,2,2.2,2.9]}),false);
  assert.equal(validRoadGrade({center:2,edges:[1.6,2,2.2]}),false);
  assert.equal(validRoadGrade({center:1000,edges:[1000,1000,1000,1000]}),false);
  assert.equal(validRoadGrade({center:2,edges:[2,2,2,Infinity]}),false);
  assert.equal(validRoadGrade({center:2,edges:Array(4)}),false);
});

test("a rock obstruction anywhere on the carriageway blocks, but a wet far verge remains undisturbed", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const pitch = VOXELS_PER_TILE;
  const point = "0,0";
  infra.voxels = {[point]:{cols:{[pitch*3+7]:{y:0,o:[.3,1.7]}}}};
  const blocked = planRoadGrades(state,[road(0)]);
  assert.equal(blocked.valid,false);
  assert.match(blocked.reason!,/rock overhang/);
  infra.voxels = {[point]:{cols:{[pitch*3+1]:{y:-.8,w:"fresh",wl:.15}}}};
  const before = JSON.stringify(infra.voxels);
  assert.deepEqual(planRoadGrades(state,[road(0)]),{valid:true,profiles:{}});
  assert.equal(JSON.stringify(infra.voxels),before);
});

test("a flat route keeps an explicit profile to bench a small authored hump within the road", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const pitch = VOXELS_PER_TILE;
  infra.voxels = {"0,0":{cols:{[pitch*3+7]:{y:.5}}}};
  const plan = planRoadGrades(state,[road(0)]);
  assert.equal(plan.valid,true,plan.reason);
  const grade = plan.profiles["0,0"];
  assert.ok(grade && Math.abs(grade.center-.025) < 1e-6);
  assert.equal(roadSubgradeHeight(.249),0);
  assert.equal(roadSubgradeHeight(.275),.25);
});

test("normal road approaches anchor to a catalog bridge's actual ramp pavement", () => {
  const state = city();
  state.elements.push(placed(0,0,"over_passes"),placed(0,-1));
  strip(state,1,.6);
  strip(state,2,.9);
  const route = [placed(1),placed(2)];
  const forecast = planRoadGrades(state,route);
  assert.ok(forecast.valid,forecast.reason);
  const built = {...state,elements:[...state.elements,...route]};
  const occupied = buildOccupancyMap(built.elements);
  const bridgeMouth = roadPavementEdge(built,0,0,1,0,occupied);
  assert.equal(forecast.profiles["1,0"].edges[3],bridgeMouth);
});

test("one stroke joins graded roads on both sides of a new automatic bridge", () => {
  const state = city();
  [.9, .5, -2, .5, .9].forEach((height, gx) => cell(state,gx,0,height));
  const { cells } = ensureInfrastructure(state);
  cells["2,0"] = {...cells["2,0"], water: "salt", waterLevel: -.25, depth: 2, kind: "water"};
  const points = Array.from({length: 5}, (_, gx) => ({gx, gz: 0}));
  const plan = planRoadRoute(state,"roads",points,1,0);
  assert.ok(plan.valid,plan.reason);
  let id = 0;
  const built = applyRoadRoute(state,"roads",points,1,0,false,undefined,()=>`river-road-${id++}`);
  assert.equal(built.valid,true,built.reason);
  assert.deepEqual(built.placed.map(road => road.defId),["roads","roads","bridges","roads","roads"]);
  assert.deepEqual(built.grades,plan.grades);
  const occupied = buildOccupancyMap(state.elements);
  assert.equal(built.grades["1,0"].edges[1],roadPavementEdge(state,2,0,-1,0,occupied));
  assert.equal(built.grades["3,0"].edges[3],roadPavementEdge(state,2,0,1,0,occupied));
  assert.deepEqual(built.placed.map(road => getNetworkConnMask(state.elements,road,occupied,state) & 15),[2,10,10,10,8]);
  assert.deepEqual(getTravelNetwork(state).path([[0,0]],[[4,0]],"bus"),points.map(({gx,gz}) => [gx,gz]));
});


test("a road ignores a high unpaved arm beside its contour", () => {
  const state = city(), infra = ensureInfrastructure(state);
  infra.voxels = {"0,0":{cols:{[8]:{y:5}}}};
  const route = [road(-1),road(0),road(1)];
  const original = JSON.stringify(infra.voxels);
  assert.deepEqual(planRoadGrades(state,route),{valid:true,profiles:{}});
  assert.equal(JSON.stringify(infra.voxels),original);
});

test("ordinary and dirt roads bench into a mountain made by the live Sculpt tool", () => {
  const state = city(), session = beginSculpt(state, landToolFor("mountain", {...DEFAULT_BRUSH,size:"l",strength:1}),8,8);
  assert.ok(!("reason" in session));
  session.dab([{vx:8,vz:8}],1/30);
  commitSculpt(state,session);
  const ridge = sampleVoxelColumn(state,8,8).elevation;
  assert.ok(ridge > 6);
  const points = Array.from({length: 11}, (_, i) => ({gx:i-5,gz:-1}));
  const original = JSON.stringify(state.infrastructure);
  for (const defId of ["roads","dirt_roads"]) {
    const plan = planRoadRoute(state,defId,points,1,0);
    assert.ok(plan.valid,plan.reason);
    const profiles = Object.entries(plan.grades).filter(([, grade]) => grade.bench);
    assert.ok(profiles.length > 0);
    for (const [key, grade] of profiles) {
      const [gx,gz] = key.split(",").map(Number);
      assert.ok(canBenchRoad(state,road(gx,gz,defId)));
      assert.ok(validRoadGrade(grade));
      assert.ok(grade.edges.every(edge => Math.abs(edge-grade.center) <= roadMaxHalfRise(defId,grade) + 1e-5));
    }
  }
  assert.equal(JSON.stringify(state.infrastructure),original,"preview does not cut terrain");
  assert.equal(sampleVoxelColumn(state,8,8).elevation,ridge);
  assert.equal(canBenchRoad(state,road(0,-1,"highways")),false);
  assert.deepEqual(roadEarthworkLimits({bench:true}),{cut:2.25,fill:1.75});
});

test("a near-vertical summit still blocks the road at the obstruction", () => {
  const state = city(), session = beginSculpt(state, landToolFor("mountain", {...DEFAULT_BRUSH,size:"xl",strength:3}),8,8);
  assert.ok(!("reason" in session));
  session.dab([{vx:8,vz:8}],1/30);
  commitSculpt(state,session);
  const points = Array.from({length: 11}, (_, i) => ({gx:i-5,gz:0}));
  const plan = planRoadRoute(state,"dirt_roads",points,1,0);
  assert.equal(plan.valid,false);
  assert.match(plan.reason!,/too steep/);
  assert.ok(plan.blocked && Math.abs(plan.blocked.gx) <= 2,JSON.stringify(plan.blocked));
  assert.deepEqual(plan.grades,{});
});


test("a contoured dirt road reaches the driveway of a cottage on the native Strong mountain", () => {
  const state = city(), session = beginSculpt(state, landToolFor("mountain", {...DEFAULT_BRUSH,size:"xl",strength:3}),8,8);
  assert.ok(!("reason" in session));
  session.dab([{vx:8,vz:8}],1/30);
  commitSculpt(state,session);
  const cottage = {...placed(0,0,"cottages"),awaitingStreet:true};
  state.elements.push(cottage);
  applyLandformPlacement(state,cottage);
  assert.deepEqual(Array.from({length:5},(_,gz) => sampleVoxelColumn(state,8,gz*VOXELS_PER_TILE+8).elevation),
    [18.75,15.75,10.5,5.5,.25]);

  const direct = [3,2,1,0].map(gz => ({gx:0,gz}));
  const unsafe = planRoadRoute(state,"dirt_roads",direct,1,0);
  assert.equal(unsafe.valid,false);
  assert.match(unsafe.reason!,/too steep/);
  assert.deepEqual(unsafe.points,direct.slice(0,-1));
  assert.equal(planRoadRoute(state,"dirt_roads",direct.slice(0,-1),1,0).valid,false);

  const close = [[0,3],[1,3],[1,2],[1,1],[0,1]].map(([gx,gz]) => ({gx,gz}));
  const far = [[0,4],[1,4],[1,3],[2,3],[2,2],[2,1],[1,1],[0,1]].map(([gx,gz]) => ({gx,gz}));
  for (const path of [close, far]) {
    const reviewed = planRoadRoute(state,"dirt_roads",path,1,0,false,{requireComplete:true});
    assert.ok(reviewed.valid,reviewed.reason);
    assert.ok(reviewed.grades["0,1"].bench);
    assert.deepEqual(planRoadRoute(state,"dirt_roads",[...path].reverse(),1,0,false,{requireComplete:true}).grades,reviewed.grades);
  }

  for (const destination of [3,4]) {
    const drawn = Array.from({length:destination+1},(_,gz) => ({gx:0,gz}));
    const review = planRoadRoute(state,"dirt_roads",drawn,1,0);
    const suggested = suggestSwitchback(state,"dirt_roads",review.points,1,0,false,192,96);
    assert.ok(suggested,"the automatic preview finds a contour on the drawn mountain");
    assert.deepEqual(suggested[0],{gx:0,gz:1});
    assert.deepEqual(suggested.at(-1),{gx:0,gz:destination});
    assert.ok(planRoadRoute(state,"dirt_roads",suggested,1,0,false,{requireComplete:true}).valid);
  }

  const summit = JSON.stringify(state.infrastructure?.voxels?.["0,0"]);
  const applied = applyRoadRoute(state,"dirt_roads",close,1,0);
  assert.ok(applied.valid,applied.reason);
  const occupied = buildOccupancyMap(state.elements);
  assert.equal(occupied.get("0,0")?.id,cottage.id);
  assert.ok(getParcelEdges(cottage,occupied,state).some(edge => edge.kind === "drive" && edge.neighbor === "dirt_roads"));
  assert.equal(JSON.stringify(state.infrastructure?.voxels?.["0,0"]),summit);
});
