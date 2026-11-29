import test from "node:test";
import assert from "node:assert/strict";
import { createInitialGameState, makeElementId, type GameState, type PlacedElement } from "../src/game/simulation";
import { styleCount } from "../src/game/catalog";
import { restyleGroup, selectionKinds, styleNamesFor } from "../src/game/bulkStyle";
import { rememberBuildingEdit, undoBuildingEdit } from "../src/game/constructionHistory";

function town(): GameState {
  const s = createInitialGameState("god");
  s.elements = [];
  const add = (defId: string, gx: number, gz: number, variant = 0) =>
    s.elements.push({ id: makeElementId(), defId, gx, gz, spanX: 1, spanZ: 1, rotation: 0, level: 1, variant, connected: true,
      hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, disrepair: false } as PlacedElement);
  for (let x = 0; x < 5; x++) add("house", x, 0, x % 2);
  for (let x = 0; x < 3; x++) add("cottages", x, 2);
  add("roads", 0, 1);
  return s;
}
const ids = (s: GameState, defId?: string) => s.elements.filter((e) => !defId || e.defId === defId).map((e) => e.id);

test("a selection groups by kind with each kind's named styles", () => {
  const s = town();
  const kinds = selectionKinds(s, ids(s));
  assert.deepEqual(kinds.map((k) => [k.defId, k.count]), [["house", 5], ["cottages", 3], ["roads", 1]]);
  assert.equal(kinds[0].shared, null, "houses start mixed");
  assert.equal(kinds[1].shared, 0);
  assert.equal(kinds[0].styles.length, styleCount("house"));
  assert.equal(styleNamesFor("house")[1], "Victorian");
});

test("setting one kind's style leaves the other kinds alone", () => {
  const s = town();
  const changed = restyleGroup(s, ids(s), { kind: "set", variant: 2, defId: "house" });
  assert.equal(changed, 5);
  assert.ok(s.elements.filter((e) => e.defId === "house").every((e) => e.variant === 2));
  assert.ok(s.elements.filter((e) => e.defId === "cottages").every((e) => e.variant === 0));
});

test("a style for every kind wraps to the styles each kind offers", () => {
  const s = town();
  restyleGroup(s, ids(s), { kind: "set", variant: 3 });
  for (const e of s.elements) assert.equal(e.variant, 3 % styleCount(e.defId));
});

test("Next steps every item on and Mix always changes each look", () => {
  const s = town();
  const before = new Map(s.elements.map((e) => [e.id, e.variant]));
  restyleGroup(s, ids(s, "house"), { kind: "next" });
  for (const e of s.elements.filter((e) => e.defId === "house")) assert.equal(e.variant, (before.get(e.id)! + 1) % styleCount("house"));
  const mid = new Map(s.elements.map((e) => [e.id, e.variant]));
  let seed = 0.1;
  restyleGroup(s, ids(s), { kind: "mix" }, () => (seed = (seed * 7.3) % 1));
  for (const e of s.elements) assert.notEqual(e.variant, mid.get(e.id));
});

test("a bulk restyle undoes in one step", () => {
  const s = town();
  const before = structuredClone(s);
  restyleGroup(s, ids(s), { kind: "set", variant: 1 });
  rememberBuildingEdit(before, s, "Bulk restyle");
  assert.ok(undoBuildingEdit(s).ok);
  assert.deepEqual(s.elements.map((e) => e.variant), before.elements.map((e) => e.variant));
});
