import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeLayout, SYNERGY_RULES } from "../src/game/cityDynamics";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import type { PlacedElement } from "../src/game/simulation";

function site(id: string, defId: string, gx: number, gz: number, spanX = 1, spanZ = 1): PlacedElement {
  return {
    id, defId, gx, gz, spanX, spanZ, rotation: 0, level: 1, variant: 0, connected: false,
    hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0,
    disrepair: false, onFire: false, animProgress: 0, animKind: "place",
  };
}

test("a wide neighbor counts once across bucket edges and ceases to count while on fire", () => {
  const shop = site("store", "shops", -8, -1);
  const mall = site("mall", "malls", -7, -4, 9, 10);
  const store = site("second", "grocery_store", -12, -1);
  const near = (sites: PlacedElement[]) => analyzeLayout(sites, () => false).synergies.get(shop.id) ?? [];
  assert.ok(!near([shop, mall]).includes("shopping_district"));
  assert.ok(near([shop, mall, store]).includes("shopping_district"));
  store.onFire = true;
  assert.ok(!near([shop, mall, store]).includes("shopping_district"));
});

test("spatial synergies match the full edge-distance search on mixed sites and slanted corners", () => {
  const ids = ["house", "farms", "farm_houses", "school", "park", "aqueduct", "roads",
    "shops", "factories", "train_stops", "water_towers", "restaurants", "docks", "banks", "lakes"];
  const sites = Array.from({ length: 240 }, (_, index) => {
    const defId = ids[index % ids.length];
    const x = (index * 23) % 109 - 54, z = (index * 41) % 127 - 63;
    const item = site(String(index), defId, x, z, (index % 8) + 1, (index % 5) + 1);
    item.onFire = index % 13 === 0;
    return item;
  });
  const coast = (x: number, z: number) => (x + z) % 11 === 0;
  const indexed = analyzeLayout(sites, coast, "mixed layout comparison").synergies;
  const expected = new Map<string, string[]>();
  for (const a of sites) {
    const def = ELEMENT_BY_ID[a.defId];
    assert.ok(def, a.defId);
    if (def.isNetwork) continue;
    const active = SYNERGY_RULES.filter(rule => {
      if (!rule.who(def)) return false;
      if (rule.coastal && coast(Math.floor(a.gx + a.spanX / 2), Math.floor(a.gz + a.spanZ / 2))) return true;
      const nearby = sites.filter(b => {
        const other = ELEMENT_BY_ID[b.defId];
        if (a === b || b.onFire || (other.isNetwork && !other.isWaterFeature && !other.isRailNetwork) || !rule.near(other)) return false;
        const dx = Math.max(0, a.gx - b.gx - b.spanX, b.gx - a.gx - a.spanX);
        const dz = Math.max(0, a.gz - b.gz - b.spanZ, b.gz - a.gz - a.spanZ);
        return Math.hypot(dx, dz) <= rule.radius;
      });
      return nearby.length >= (rule.min ?? 1);
    }).map(rule => rule.id);
    if (active.length) expected.set(a.id, active);
  }
  assert.deepEqual(indexed, expected);
});
