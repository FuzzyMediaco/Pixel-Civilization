import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNaturalTerrainGeometry } from "../src/game/naturalTerrainGeometry";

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
