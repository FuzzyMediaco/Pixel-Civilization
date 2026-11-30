import assert from "node:assert/strict";
import test from "node:test";
import { pickSculptPointer } from "../src/game/sculptPointer";

test("flat sculpt pointer returns the continuous ray hit inside the selected voxel", () => {
  const hit = pickSculptPointer({ x: -1.08, y: 3, z: 0.19 }, { x: 0.1, y: -1, z: 0.05 }, (_, __, column) => {
    column[0] = 0.75;
  });
  assert.deepEqual(hit, { x: -0.8550000000000001, y: 0.75, z: 0.3025, vx: -4, vz: 1 });
});

test("oblique rays hit a cliff wall before the floor and a lowered wall reveals the floor", () => {
  const origin = { x: 0.125, y: 3.125, z: 0.125 }, direction = { x: 1, y: -0.5, z: 0 };
  const wall = pickSculptPointer(origin, direction, (vx, _, column) => { column[0] = vx === 2 ? 3 : 0; });
  const floor = pickSculptPointer(origin, direction, (_, __, column) => { column[0] = 0; });
  assert.deepEqual(wall, { x: 0.5, y: 2.9375, z: 0.125, vx: 2, vz: 0 });
  assert.deepEqual(floor, { x: 6.375, y: 0, z: 0.125, vx: 25, vz: 0 });
});

test("an arch roof is picked before the ground only when the reader exposes it", () => {
  const origin = { x: 0.1, y: 3, z: 0.1 }, direction = { x: 0, y: -1, z: 0 };
  const roof = pickSculptPointer(origin, direction, (_, __, column) => { column[1] = 1; column[2] = 2; });
  const ground = pickSculptPointer(origin, direction, (_, __, column) => { column[0] = 0; });
  assert.equal(roof?.y, 2);
  assert.equal(ground?.y, 0);
});
