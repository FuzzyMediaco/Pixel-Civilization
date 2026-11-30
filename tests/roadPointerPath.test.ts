import assert from "node:assert/strict";
import { test } from "node:test";
import { roadPointerPath } from "../src/game/roadPointerPath";

test("fast road drags follow the finger's diagonal instead of drawing an L through adjacent lots", () => {
  const start = { gx: -2, gz: 4 }, end = { gx: 3, gz: 1 };
  const steps = roadPointerPath(start, end, () => false);
  assert.deepEqual(steps, [
    { gx: -1, gz: 4 }, { gx: -1, gz: 3 }, { gx: 0, gz: 3 }, { gx: 1, gz: 3 },
    { gx: 1, gz: 2 }, { gx: 2, gz: 2 }, { gx: 2, gz: 1 }, end,
  ]);
  assert.deepEqual(roadPointerPath(start, start, () => false), []);
  assert.equal(roadPointerPath(start, { gx: -2, gz: -65 }, () => false).length, 69);
});

test("a diagonal corner skips a house only when an equally direct open cell exists", () => {
  const from = { gx: 0, gz: 0 }, to = { gx: -1, gz: 1 };
  const house = { gx: -1, gz: 0 };
  assert.deepEqual(roadPointerPath(from, to, ({ gx, gz }) => gx === house.gx && gz === house.gz),
    [{ gx: 0, gz: 1 }, to]);
  assert.deepEqual(roadPointerPath(from, to, () => true), [house, to]);
});
