import assert from "node:assert/strict";
import { test } from "node:test";
import { getParcelEdges, roadSiteAccess } from "../src/game/parcelEdges";
import { getRoadTripNetwork } from "../src/game/roadTraffic";
import { corridorArt } from "../src/game/roadCorridors";
import { sampleRoadMeshHeight } from "../src/game/roadGrades";
import { buildOccupancyMap, createInitialGameState, getNetworkConnMask, recomputeConnectivityAndMetrics, type PlacedElement } from "../src/game/simulation";
import { planFirstStreetFacing } from "../src/game/streetFacing";
import { ensureInfrastructure, getTerrainCell, roadConnectionOpen, roadPavementAt, roadPortOpen, roadTravelOpen, surfaceTravelHeight } from "../src/game/terrain";
import { getTravelNetwork } from "../src/game/travelNetwork";

const fixture = () => {
  const state = createInitialGameState("real");
  state.elements = [];
  const infra = ensureInfrastructure(state);
  function place(defId: string, gx: number, gz: number, elevation = 0) {
    const item: PlacedElement = {
      id: `${gx},${gz}`, defId, gx, gz, spanX: 1, spanZ: 1, level: 1, rotation: 0, variant: 0,
      connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
      maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 0, animKind: "place",
    };
    infra.cells[item.id] = { ...getTerrainCell(state, gx, gz), elevation, depth: 0, kind: "land", water: "dry" };
    state.elements.push(item);
    return item;
  }
  return { state, place };
};

test("graded road joins match paved heights across traffic, transit, walking and City connections", () => {
  const { state, place } = fixture();
  place("roads", 0, 0);
  const hill = place("roads", 1, 0, .5);
  place("roads", 2, 0, .75);
  place("roads", 3, 0, .75);
  const house = place("house", 0, 1), shop = place("grocery_store", 3, 1, .75);
  hill.roadGrade = { center: .475, edges: [.475, .775, .475, .025] };
  recomputeConnectivityAndMetrics(state);
  let occupancy = buildOccupancyMap(state.elements);
  assert.equal(roadPavementAt(state, 0, 0, 1, .5, "x", occupancy), .025);
  assert.equal(surfaceTravelHeight(state, 1, 0, "x", .5), .475);
  assert.ok(roadConnectionOpen(state, 0, 0, 1, 0, occupancy));
  assert.ok(roadConnectionOpen(state, 1, 0, 1, 0, occupancy));
  assert.ok(getNetworkConnMask(state.elements, hill, occupancy, state) & 8);
  assert.ok(house.connected && shop.connected);
  assert.ok(getRoadTripNetwork(state).routes.length);
  const route = [[0, 0], [1, 0], [2, 0], [3, 0]];
  assert.deepEqual(getTravelNetwork(state).path([[0, 0]], [[3, 0]], "bus"), route);
  assert.deepEqual(getTravelNetwork(state).path([[0, 0]], [[3, 0]], "walk"), route);

  hill.roadGrade = { center: 2, edges: [2, 2, 2, 2] };
  recomputeConnectivityAndMetrics(state);
  occupancy = buildOccupancyMap(state.elements);
  assert.ok(roadPortOpen(state, 0, 0, 1, 0));
  assert.equal(roadConnectionOpen(state, 0, 0, 1, 0, occupancy), false);
  assert.equal(roadTravelOpen(state, 1, 0, 1, 0), false);
  assert.equal(getNetworkConnMask(state.elements, hill, occupancy, state) & 8, 0);
  assert.equal(house.connected, false);
  assert.equal(shop.connected, false);
  assert.equal(getRoadTripNetwork(state).routes.length, 0);
  assert.equal(getTravelNetwork(state).path([[0, 0]], [[3, 0]], "bus"), null);
  assert.equal(getTravelNetwork(state).path([[0, 0]], [[3, 0]], "taxi"), null);
  assert.equal(getTravelNetwork(state).path([[0, 0]], [[3, 0]], "walk"), null);
});

test("an unprofiled legacy cliff keeps existing links without inventing a driving ramp", () => {
  const { state, place } = fixture();
  place("roads", 0, 0);
  place("roads", 1, 0, 4);
  place("house", 0, 1);
  place("grocery_store", 1, 1, 4);
  recomputeConnectivityAndMetrics(state);
  assert.ok(roadConnectionOpen(state, 0, 0, 1, 0));
  assert.deepEqual(getTravelNetwork(state).path([[0, 0]], [[1, 0]], "bus"), [[0, 0], [1, 0]]);
  assert.equal(getRoadTripNetwork(state).routes.length, 0);
});

test("frontage follows a graded curb instead of the terrain under the road", () => {
  const { state, place } = fixture();
  const road = place("roads", 0, 0, 4), house = place("house", 0, -1);
  house.awaitingStreet = true;
  road.roadGrade = { center: .025, edges: [.025, .025, .025, .025] };
  const occupancy = buildOccupancyMap(state.elements);
  assert.ok(getParcelEdges(house, occupancy, state).some(edge => edge.kind === "drive"));
  assert.equal(roadSiteAccess(road, occupancy, state)[0]?.site, house);
  assert.equal(planFirstStreetFacing(road, occupancy, state)[0]?.site, house);

  road.roadGrade = { center: 4, edges: [4, 4, 4, 4] };
  assert.equal(getParcelEdges(house, occupancy, state).some(edge => edge.kind === "drive"), false);
  assert.equal(roadSiteAccess(road, occupancy, state).length, 0);
  assert.equal(planFirstStreetFacing(road, occupancy, state).length, 0);
});


test("lane-offset pavement samples use the same width taper as the road mesh", () => {
  const { state, place } = fixture();
  const highway = place("highways", 0, 0);
  highway.roadAxis = "x";
  highway.roadGrade = { center: .25, edges: [.15, .65, .15, .05] };
  place("roads", 1, 0);
  const occupancy = buildOccupancyMap(state.elements), corridor = corridorArt(highway, occupancy);
  assert.ok(corridor);
  const expected = sampleRoadMeshHeight(highway.roadGrade, 1, 1.25, corridor);
  assert.equal(roadPavementAt(state, 0, 0, .75, .8125, "x", occupancy), expected);
});
