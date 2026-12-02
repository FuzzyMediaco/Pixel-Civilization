import assert from "node:assert/strict";
import test from "node:test";
import { validSavedFootprints } from "../src/game/islandSnapshot";

test("save loading admits legacy footprints without newer runtime state", () => {
  const oldHouse = { id: "old-house", defId: "house", gx: -10, gz: 4, spanX: 1, spanZ: 1 };
  assert.ok(validSavedFootprints([]));
  assert.ok(validSavedFootprints([oldHouse]));
  for (const site of [
    null,
    { ...oldHouse, gx: Infinity },
    { ...oldHouse, gx: Number.MAX_SAFE_INTEGER },
    { ...oldHouse, spanZ: 0 },
    { ...oldHouse, spanX: 2 ** 32 },
  ]) assert.equal(validSavedFootprints([site]), false);
  const underlay = { id: "river", defId: "rivers", gx: -10, gz: 4, spanX: 1, spanZ: 1 };
  assert.ok(validSavedFootprints([{ ...oldHouse, waterUnderlay: underlay }]));
  assert.equal(validSavedFootprints([{ ...oldHouse, waterUnderlay: { ...underlay, spanX: Infinity } }]), false);
});
