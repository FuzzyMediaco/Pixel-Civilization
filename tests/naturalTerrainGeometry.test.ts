import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { buildNaturalTerrainChunks, buildNaturalTerrainGeometry } from "../src/game/naturalTerrainGeometry";

test("base terrain packs colors and axis normals without reducing position precision", () => {
  const terrain = buildNaturalTerrainGeometry(2);
  try {
    const position = terrain.getAttribute("position");
    const normal = terrain.getAttribute("normal");
    const color = terrain.getAttribute("color");
    assert.ok(position.array instanceof Float32Array);
    assert.ok(normal.array instanceof Int8Array && normal.normalized);
    assert.ok(color.array instanceof Uint8Array && color.normalized);
    assert.equal(normal.count, position.count);
    assert.equal(color.count, position.count);
    assert.equal(position.count % 6, 0);
    assert.ok(terrain.boundingSphere?.radius);
    const originalBytes = (position.array.byteLength + normal.count * 12 + color.count * 12);
    const packedBytes = position.array.byteLength + normal.array.byteLength + color.array.byteLength;
    assert.equal(packedBytes, originalBytes / 2);
    for (let i = 0; i < position.count; i += 97) {
      assert.equal(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)), 1);
    }
  } finally {
    terrain.dispose();
  }
});

test("terrain chunks preserve every colored triangle and cull invisible island sections", () => {
  const whole = buildNaturalTerrainGeometry(2);
  const chunks = buildNaturalTerrainChunks(2);
  const attributes = (geo: THREE.BufferGeometry) => ["position", "normal", "color"].map(key => geo.getAttribute(key).array);
  const faceChunk = (pos: ArrayLike<number>, normal: ArrayLike<number>, start: number) => {
    // A vertical skirt on the partition boundary belongs to the terrain behind its outward normal.
    const x = (pos[start] + pos[start + 3] + pos[start + 6]) / 3 - normal[start] * .0001;
    const z = (pos[start + 2] + pos[start + 5] + pos[start + 8]) / 3 - normal[start + 2] * .0001;
    return `${Math.floor(x / 64)},${Math.floor(z / 64)}`;
  };
  try {
    const full = attributes(whole);
    const byCell = new Map(chunks.map(geo => {
      const data = attributes(geo);
      return [faceChunk(data[0], data[1], 0), { data, offset: 0 }];
    }));
    assert.equal(byCell.size, chunks.length);
    for (let face = 0; face < full[0].length; face += 9) {
      const target = byCell.get(faceChunk(full[0], full[1], face));
      assert.ok(target);
      for (let attr = 0; attr < full.length; attr++) for (let i = 0; i < 9; i++) {
        if (target.data[attr][target.offset + i] !== full[attr][face + i]) {
          assert.equal(target.data[attr][target.offset + i], full[attr][face + i]);
        }
      }
      target.offset += 9;
    }
    for (const { data, offset } of byCell.values()) assert.equal(offset, data[0].length);

    const camera = new THREE.PerspectiveCamera(44, 1050 / 690, .5, 2000);
    camera.position.set(18, 34, 25);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const visible = chunks.filter(geo => frustum.intersectsSphere(geo.boundingSphere!));
    const visibleVertices = visible.reduce((count, geo) => count + geo.getAttribute("position").count, 0);
    assert.ok(visibleVertices > 0 && visibleVertices < whole.getAttribute("position").count / 2);
  } finally {
    whole.dispose();
    for (const geo of chunks) geo.dispose();
  }
});
