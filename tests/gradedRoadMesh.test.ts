import assert from "node:assert/strict";
import test from "node:test";
import { Raycaster, Vector3 } from "three";
import "../src/game/designs/networks";
import { buildPlacedGroupFromAsset, getOrBuildElementAsset, releaseParcelGeometry } from "../src/game/voxelArchitect";
import { buildRoadBank, gradedLaneOutline, sampleRoadMeshHeight, type RoadRim } from "../src/game/gradedRoadMesh";
import type { RoadGrade } from "../src/game/roadGrades";
import { roadBeneathConduit, roadGradeRenderKey } from "../src/game/renderLayout";
import { createInitialGameState } from "../src/game/simulation";
import { ensureInfrastructure } from "../src/game/terrain";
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

test("mountain cuts face the lane and tall fills and cuts have a bounded face count", () => {
  const rim: RoadRim = {points:[{x:0,z:0,nx:0,nz:-1},{x:.25,z:0,nx:0,nz:-1}],edges:[[0,1]]};
  const grade: RoadGrade = {center:30,edges:[30,30,30,30],terrain:true};
  for (const target of [1, 62]) {
    const geometry = buildRoadBank(rim, grade, () => target)!;
    assert.ok(geometry.getIndex()!.count <= 60);
    const positions = geometry.getAttribute("position"), normals = geometry.getAttribute("normal");
    const ys = Array.from({length: positions.count}, (_,i) => positions.getY(i) + grade.center - VOXEL_SIZE);
    assert.ok(ys.some(y => Math.abs(y - target) < 0.03));
    for (let i = 0; i < normals.count; i++) {
      assert.ok(target > grade.center ? normals.getZ(i) > 0.99 : normals.getZ(i) < -0.99);
    }
    geometry.dispose();
  }
});

test("steep road previews trace the actual connected shoulders and turning path across its grade", () => {
  const grade: RoadGrade = {center:17,edges:[1,24,31,5],terrain:true};
  for (const id of ["roads", "paths", "dirt_roads", "highways"]) {
    const highway = id === "highways";
    const corridor = highway ? {axis:"z" as const, width:2, minus:1, plus:2, station:1} : undefined;
    const mask = id === "paths" ? 3 : 5;
    const asset = getOrBuildElementAsset(id,1,0,1,1,mask,{roadGrade:grade,corridor});
    const rim = asset.roadRim!, outline = gradedLaneOutline(rim,grade,corridor);
    const positions = outline.getAttribute("position");
    assert.equal(positions.count,rim.points.length);
    assert.equal(outline.getIndex()!.count,rim.edges.length * 2);
    for (let i=0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i);
      assert.ok(Math.abs(positions.getY(i) - sampleRoadMeshHeight(grade,x,z,corridor) - .09) < .0001);
    }
    assert.ok(rim.edges.every(([i,j]) => rim.points[i].z !== -2 || rim.points[j].z !== -2));
    if (id === "paths") assert.ok(rim.points.some(p => p.x < 1.9 && p.z > -1.9));
    if (highway) assert.ok(rim.points.some(p => Math.abs(p.x) >= 4));
    outline.dispose();
    releaseParcelGeometry(buildPlacedGroupFromAsset(asset));
  }
});

test("a channel over either divided-road shoulder occludes its preview and a newly selected terrain grade rebuilds the bank", () => {
  const s=createInitialGameState("god"), ducts=ensureInfrastructure(s).conduits;
  const site={defId:"highways",gx:0,gz:0,spanX:1,spanZ:1,roadAxis:"z" as const};
  assert.equal(roadBeneathConduit(s, site),false);
  ducts["-1,0"]={height:9,style:0,outlet:"south"};
  assert.equal(roadBeneathConduit(s, site),true);
  assert.equal(roadBeneathConduit(s, {...site,defId:"paths",roadAxis:undefined}),false);
  assert.notEqual(roadGradeRenderKey(s,site,upper),roadGradeRenderKey(s,site,{...upper,terrain:true}));
});

test("mountain stepping stones share a continuous walking bed over an uncut valley", () => {
  const grade: RoadGrade = {center:8,edges:[4,8,12,8]};
  const hitCounts = [grade, {...grade,terrain:true as const}].map(profile => {
    const asset = road("paths",profile,1);
    const group = buildPlacedGroupFromAsset(asset);
    group.position.y = grade.center - VOXEL_SIZE;
    group.updateMatrixWorld(true);
    const ray = new Raycaster(), down = new Vector3(0,-1,0), origin = new Vector3();
    let hits = 0;
    for (let x = -.375; x < .5; x += VOXEL_SIZE) for (let z = -1.875; z < 2; z += VOXEL_SIZE) {
      ray.set(origin.set(x,20,z),down);
      if (ray.intersectObject(group.children[0]).length) hits++;
    }
    releaseParcelGeometry(group);
    return hits;
  });
  assert.ok(hitCounts[0] > 0 && hitCounts[0] < 64);
  assert.equal(hitCounts[1],64);
});
