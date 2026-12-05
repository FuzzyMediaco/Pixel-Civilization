import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import "../src/game/designs";
import { ParcelGpuBudget } from "../src/game/parcelGpuBudget";
import { ParcelLayer } from "../src/game/parcelLayer";
import { geometryBufferBytes } from "../src/game/voxelAssetBuffers";
import { buildPlacedGroupFromAsset, getOrBuildElementAsset, releaseParcelGeometry } from "../src/game/voxelArchitect";

const opaque = new THREE.MeshStandardMaterial();
const translucent = new THREE.MeshStandardMaterial({ transparent: true });
const shape = new THREE.BoxGeometry(2, 2, 2);

const sceneLayer = (observe?: (geometry: THREE.BufferGeometry) => void) => {
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false;
  const layer = new ParcelLayer<string, { group: THREE.Group }>(observe);
  scene.add(layer);
  return layer;
};

const place = (group: THREE.Group, id: string, x: number, z: number, yaw = 0) => {
  group.userData.elementId = id;
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  group.updateMatrix();
  group.matrixAutoUpdate = false;
  return group;
};

function building(layer: ReturnType<typeof sceneLayer>, id: string, x: number, z: number, mayInstance = true) {
  const group = place(new THREE.Group(), id, x, z);
  const mesh = new THREE.Mesh(shape, opaque);
  mesh.userData.isVoxelMesh = true;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  layer.addParcel(group, mayInstance);
  layer.refreshParcel(group, false);
  return { group, mesh };
}

const topRay = (x: number, z: number) => new THREE.Raycaster(new THREE.Vector3(x, 45, z), new THREE.Vector3(0, -1, 0));
const hitKeys = (hits: THREE.Intersection[]) => hits.map(hit => [hit.object.id, hit.distance, hit.faceIndex]);

function poolMesh(layer: THREE.Group): THREE.InstancedMesh | undefined {
  let result: THREE.InstancedMesh | undefined;
  layer.traverse(node => {
    if (node instanceof THREE.InstancedMesh) result = node;
  });
  return result;
}

test("phone GPU residency keeps the current draw and can re-upload an evicted parcel with exact picks", () => {
  const offscreen = shape.clone();
  const bytes = geometryBufferBytes(shape);
  const budget = new ParcelGpuBudget(bytes);
  const layer = sceneLayer(geometry => budget.drew(geometry));
  const a = building(layer, "first", 3, 3);
  building(layer, "second", 5, 5);
  const camera = new THREE.PerspectiveCamera();
  layer.prepareFrame(camera);
  const mesh = poolMesh(layer)!;
  assert.equal(mesh.count, 2);
  budget.beginFrame(0);
  budget.drew(offscreen);
  budget.beginFrame(1600);
  mesh.onBeforeRender({} as THREE.WebGLRenderer, new THREE.Scene(), camera, mesh.geometry, opaque, null!);
  budget.trim();
  assert.deepEqual(budget.stats(), { bytes, geometries: 1, budget: bytes, evictions: 1 });
  assert.equal(layer.intersectParcels(topRay(3, 3))[0]?.object.parent, a.group);
  budget.beginFrame(3200);
  budget.drew(offscreen);
  budget.trim();
  assert.equal(budget.stats().evictions, 2);
  assert.deepEqual(offscreen.getAttribute("position").array, shape.getAttribute("position").array);
  budget.reset();
  assert.equal(budget.stats().bytes, 0);
  layer.dispose();
  offscreen.dispose();
});

test("exact opaque instances share original geometry, with stable picking ties and source lifetime", () => {
  const layer = sceneLayer();
  const a = building(layer, "first", 3, 3);
  const b = building(layer, "second", 3, 3);
  const hidden = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), translucent);
  hidden.visible = false;
  hidden.userData.isVoxelMesh = true;
  a.group.add(hidden);
  a.group.children.reverse();
  layer.refreshParcel(a.group);
  const camera = new THREE.PerspectiveCamera();
  layer.prepareFrame(camera);
  const mesh = poolMesh(layer)!;
  assert.equal(mesh.count, 2);
  assert.equal(mesh.geometry, shape);
  assert.equal(mesh.material, opaque);
  assert.equal(mesh.castShadow && mesh.receiveShadow, true);
  const saved = new THREE.Matrix4();
  mesh.getMatrixAt(0, saved);
  assert.ok(saved.equals(a.mesh.matrixWorld));
  const ray = topRay(3.25, 3);
  assert.deepEqual(hitKeys(layer.intersectParcels(ray)), hitKeys(ray.intersectObjects([a.group, b.group], true)));
  assert.ok(layer.intersectParcels(ray)[0]?.object.parent === a.group);
  let meshReleased = 0, geometryReleased = 0;
  const released = () => geometryReleased++;
  mesh.addEventListener("dispose", () => meshReleased++);
  shape.addEventListener("dispose", released);
  layer.removeParcel(a.group);
  layer.prepareFrame(camera);
  assert.equal(poolMesh(layer), undefined);
  assert.equal(layer.intersectParcels(ray)[0]?.object.parent, b.group);
  layer.dispose();
  shape.removeEventListener("dispose", released);
  hidden.geometry.dispose();
  assert.equal(meshReleased, 1);
  assert.equal(geometryReleased, 0);
});

test("connected surfaces skip instancing while keeping spatially indexed original picks", () => {
  const layer = sceneLayer();
  const first = building(layer, "road-1", 1, 1, false);
  const second = building(layer, "road-2", 3, 1, false);
  layer.prepareFrame(new THREE.PerspectiveCamera());
  assert.equal(layer.getDiagnostics().batches, 0);
  assert.equal(layer.getDiagnostics().dynamicOrCustom, 0);
  const ray = topRay(2.5, 1);
  assert.deepEqual(hitKeys(layer.intersectParcels(ray)), hitKeys(ray.intersectObjects([first.group, second.group], true)));
  assert.equal(layer.getDiagnostics().lastPickCandidates, 1);
  layer.dispose();
});

test("static chunks cull safely, and material, curb visibility and preview transforms refresh", () => {
  const layer = sceneLayer();
  const near = building(layer, "near", 3, 3);
  const second = building(layer, "second", 7, 3);
  const far = building(layer, "far", 112, 3);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 28);
  camera.position.set(3, 15, 3);
  camera.lookAt(3, 0, 3);
  layer.prepareFrame(camera, false);
  assert.equal(layer.getDiagnostics().visibleChunks, 1);
  assert.equal(layer.getDiagnostics().instances, 2);
  assert.equal(layer.intersectParcels(topRay(112.2, 3))[0]?.object.parent, far.group);
  assert.equal(layer.getDiagnostics().lastPickCandidates, 1);
  layer.prepareFrame(camera, true);
  assert.equal(layer.getDiagnostics().visibleChunks, 2);

  near.mesh.material = translucent;
  layer.refreshParcel(near.group);
  layer.prepareFrame(camera);
  assert.equal(layer.getDiagnostics().instances, 0);
  near.mesh.material = opaque;
  layer.refreshParcel(near.group);
  layer.prepareFrame(camera);
  assert.equal(layer.getDiagnostics().instances, 2);
  second.group.visible = false;
  layer.refreshParcel(second.group);
  layer.prepareFrame(camera);
  assert.equal(layer.getDiagnostics().instances, 0);
  second.group.visible = true;
  second.group.position.x = 28;
  second.group.position.y = 2.5;
  second.group.updateMatrix();
  layer.refreshParcel(second.group);
  assert.equal(layer.intersectParcels(topRay(7.2, 3)).length, 0);
  const moved = layer.intersectParcels(topRay(28.2, 3))[0];
  assert.equal(moved?.object.parent, second.group);
  assert.equal(moved?.point.y, 3.5);
  layer.dispose();
});

test("rotated authored bridges and cabins, moved vessels and custom lift-deck proxies keep exact picks", () => {
  const layer = sceneLayer();
  const tall = building(layer, "underneath", 2, 5).group;
  const bridge = place(buildPlacedGroupFromAsset(getOrBuildElementAsset("plank_footbridge", 4, 3, 1, 1, 0,
    { studio: false, footbridge: [1.5, .25] })), "covered-bridge", 18, 4, Math.PI / 2);
  const cabin = place(buildPlacedGroupFromAsset(getOrBuildElementAsset("a_frame_cabin", 3, 1, 1, 1)), "rotated-cabin", 27, 11, Math.PI / 2);
  const boat = place(buildPlacedGroupFromAsset(getOrBuildElementAsset("double_ended_island_ferry", 3, 1, 2, 2)), "moving-voyage", 51, 9, .41);
  const deck = place(new THREE.Group(), "lift-deck", 2, 5);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(4, .08, 4), opaque);
  proxy.visible = false;
  proxy.userData.crossingDeckPick = true;
  proxy.raycast = (ray, hits) => {
    proxy.position.y = 4.5;
    proxy.updateWorldMatrix(true, false);
    THREE.Mesh.prototype.raycast.call(proxy, ray, hits);
  };
  deck.add(proxy);
  const sources = [tall, bridge, cabin, boat, deck];
  for (const group of sources.slice(1)) {
    layer.addParcel(group, true);
    layer.refreshParcel(group, group === boat);
  }
  layer.animated.set("moving-voyage", { el: "moving-voyage", entry: { group: boat } });
  boat.position.x += 23;
  boat.rotation.y += .62;
  boat.updateMatrix();
  layer.updateMatrixWorld();
  for (const [x, z] of [[2.2, 5.1], [18, 4.15], [27, 11.15], [74, 9.15], [51, 9], [200, 200]]) {
    const ray = topRay(x, z);
    assert.deepEqual(hitKeys(layer.intersectParcels(ray)), hitKeys(ray.intersectObjects(sources, true)), `${x}, ${z}`);
  }
  const lift = layer.intersectParcels(topRay(2.2, 5.1))[0];
  assert.equal(lift?.object, proxy);
  assert.ok(!lift.object.visible && lift.object.userData.crossingDeckPick);
  assert.equal(layer.intersectParcels(topRay(74, 9))[0]?.object.parent, boat);
  layer.dispose();
  for (const group of sources) releaseParcelGeometry(group);
  proxy.geometry.dispose();
});
