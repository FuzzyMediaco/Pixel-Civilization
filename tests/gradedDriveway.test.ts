import assert from "node:assert/strict";
import { test } from "node:test";
import "../src/game/designs/index";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { sampleGradedPavement } from "../src/game/gradedDriveway";
import { roadDrivewayAprons } from "../src/game/renderLayout";
import { sampleRoadMeshHeight, type RoadGrade } from "../src/game/roadGrades";
import { buildOccupancyMap, createInitialGameState, getNetworkConnMask, worldToGrid, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell } from "../src/game/terrain";
import { buildDesignAsset } from "../src/game/voxelArchitect";
import { VOXEL_SIZE } from "../src/game/voxelCore";

function site(defId: string, gx: number, gz: number): PlacedElement {
  return {
    id: defId, defId, gx, gz, level: 1, spanX: 1, spanZ: 1, rotation: 0, variant: 0,
    connected: true, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0,
    disrepair: false, onFire: false, animProgress: 0, animKind: "place",
  };
}

test("the graded road lifts its driveway apron to the actual lot while keeping through lanes level with the road", () => {
  const state = createInitialGameState("god");
  const house = site("house", 0, -1), road = site("roads", 0, 0);
  const grade = road.roadGrade = { center: 6.6, edges: [6.525, 6.75, 6.65, 6.45] };
  state.elements = [house, road, site("roads", -1, 0), site("roads", 1, 0)];
  const infra = ensureInfrastructure(state);
  for (const [key, x, z, elevation] of [["0,-1", 0, -1, 7.75], ["0,0", 0, 0, 6.5]] as const)
    infra.cells[key] = { ...getTerrainCell(state, x, z), elevation, water: "dry", kind: "land", depth: 0 };
  const ground = (_: unknown, x: number, z: number) => getTerrainCell(state, ...worldToGrid(x, z)).elevation + 0.025 - VOXEL_SIZE;
  const occ = buildOccupancyMap(state.elements);
  const before = JSON.stringify(state.infrastructure);
  const aprons = roadDrivewayAprons(state, road, grade, occ, ground);
  assert.equal(aprons?.length, 1);
  assert.equal(aprons[0].side, 0);
  assert.ok(Math.abs(sampleGradedPavement(grade, 0, -2, undefined, aprons) - 7.775) < 0.00001);
  assert.equal(sampleGradedPavement(grade, 0, -0.5, undefined, aprons), sampleRoadMeshHeight(grade, 0, -0.5));
  assert.equal(sampleGradedPavement(grade, 1.25, -2, undefined, aprons), sampleRoadMeshHeight(grade, 1.25, -2));
  assert.ok(sampleGradedPavement(grade, 0, -1.5, undefined, aprons) < 7.775);
  const mask = getNetworkConnMask(state.elements, road, occ, state);
  const { baseGeo } = buildDesignAsset(ELEMENT_BY_ID.roads, 1, 0, 1, 1, mask, { roadGrade: grade, roadAprons: aprons });
  try {
    const pos = baseGeo.getAttribute("position");
    const heights: number[] = [];
    for (let vertex = 0; vertex < pos.count; vertex++) {
      if (pos.getZ(vertex) === -2 && Math.abs(pos.getX(vertex)) < 0.5)
        heights.push(pos.getY(vertex) + grade.center - VOXEL_SIZE);
    }
    assert.ok(Math.abs(Math.max(...heights) - 7.775) < 0.001);
  } finally {
    baseGeo.dispose();
  }
  assert.equal(JSON.stringify(state.infrastructure), before);
  house.edgeOverrides = { front: "closed" };
  assert.equal(roadDrivewayAprons(state, road, grade, occ, ground), undefined);
});


test("a benched road apron reaches the cottage's higher voxel pad when simulation permits the drive", () => {
  const state = createInitialGameState("god");
  const cottage = site("cottages", 0, 0), road = site("dirt_roads", 0, 1);
  const grade: RoadGrade = { center: 15.775, edges: [17.275, 14.275, 15.775, 15.775], bench: true };
  road.roadGrade = grade;
  state.elements = [cottage, road];
  const infra = ensureInfrastructure(state);
  infra.cells["0,0"] = { ...getTerrainCell(state, 0, 0), elevation: 18.5, depth: 0, water: "dry", kind: "land" };
  const ground = () => 18.775 - VOXEL_SIZE, occ = buildOccupancyMap(state.elements);
  const aprons = roadDrivewayAprons(state, road, grade, occ, ground);
  assert.deepEqual(aprons, [{ side: 0, height: 18.775 }]);
  assert.equal(sampleGradedPavement(grade, 0, -2, undefined, aprons), 18.775);
  const levelRoad: RoadGrade = { center: 17.275, edges: [17.275, 17.275, 17.275, 17.275] };
  assert.equal(roadDrivewayAprons(state, road, levelRoad, occ, ground), undefined);
});
