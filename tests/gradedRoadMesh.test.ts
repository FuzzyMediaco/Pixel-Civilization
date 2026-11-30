import assert from "node:assert/strict";
import test from "node:test";
import { Raycaster, Vector3 } from "three";
import "../src/game/designs/networks";
import { buildPlacedGroupFromAsset, getOrBuildElementAsset, releaseParcelGeometry } from "../src/game/voxelArchitect";
import { sampleRoadMeshHeight } from "../src/game/gradedRoadMesh";
import type { RoadGrade } from "../src/game/roadGrades";
import { VOXEL_SIZE } from "../src/game/voxelCore";

const lower: RoadGrade = { center: 3, edges: [2, 3, 4, 3] };
const upper: RoadGrade = { center: 5, edges: [4, 5, 6, 5] };
const road = (id: string, grade: RoadGrade, ground: number) => getOrBuildElementAsset(id, 1, 0, 1, 1, 5, {
  roadGrade: grade, roadGround: () => ground,
});

test("paved and rutted road mouths meet across the full lane without exposing a square of turf", () => {
  for (const id of ["roads", "dirt_roads"]) {
    for (const [grade, edgeZ] of [[lower, 2], [upper, -2]] as const) {
      const asset = road(id, grade, 1);
      const group = buildPlacedGroupFromAsset(asset);
      group.position.y = grade.center - VOXEL_SIZE;
      group.updateMatrixWorld(true);
      for (const x of [-0.4, 0.125, 0.4]) {
        const ray = new Raycaster(new Vector3(x, 20, edgeZ), new Vector3(0, -1, 0));
        assert.ok(Math.abs(ray.intersectObject(group.children[0])[0].point.y - 4) < 1e-5);
      }
      const gravel = new Raycaster(new Vector3(1.875, 20, 0.125), new Vector3(0, -1, 0));
      assert.equal(gravel.intersectObject(group.children[0]).length, 0);
      releaseParcelGeometry(group);
    }
  }
});

test("masonry reaches the lower bank, and no skirt is generated against higher terrain", () => {
  const supported = road("roads", upper, 1);
  assert.ok(supported.roadBank);
  supported.roadBank.computeBoundingBox();
  assert.ok(supported.roadBank.boundingBox!.min.y + upper.center - VOXEL_SIZE < 1);
  assert.equal(road("roads", upper, 6.2).roadBank, undefined);
});

test("islands and previews own their graded buffers; the flat template survives their disposal", () => {
  const flat = getOrBuildElementAsset("roads", 1, 0, 1, 1, 5);
  const original = flat.baseGeo.getAttribute("position").array.slice();
  const first = road("roads", lower, 0), next = road("roads", upper, 0);
  assert.notEqual(first.baseGeo, next.baseGeo);
  const released = new Set<string>();
  for (const [name, geo] of [["first", first.baseGeo], ["bank", first.roadBank!], ["next", next.baseGeo], ["flat", flat.baseGeo]] as const) {
    geo.addEventListener("dispose", () => { released.add(name); });
  }
  releaseParcelGeometry(buildPlacedGroupFromAsset(first, true));
  assert.deepEqual([...released].sort(), ["bank", "first"]);
  assert.equal(flat, getOrBuildElementAsset("roads", 1, 0, 1, 1, 5));
  assert.deepEqual(flat.baseGeo.getAttribute("position").array, original);
});

test("wide tapered shoulders use the same normalized surface as the centerline tile", () => {
  const corridor = { axis: "z" as const, width: 3, minus: 1, plus: 3, station: 0 };
  const grade: RoadGrade = { center: 8, edges: [8, 9, 8, 7] };
  assert.equal(sampleRoadMeshHeight(grade, 3, 0, corridor), sampleRoadMeshHeight(grade, 1, 0));
  assert.equal(sampleRoadMeshHeight(grade, 1, -2, corridor), sampleRoadMeshHeight(grade, 1, -2));
});
