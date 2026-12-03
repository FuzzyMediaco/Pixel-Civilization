/** Build a synthetic island of the remodeled assets using the regular placement rules. */
import { writeFileSync } from "node:fs";
import { ELEMENT_BY_ID } from "../../src/game/catalog";
import { createInitialGameState, recomputeConnectivityAndMetrics } from "../../src/game/simulation";
import { getTerrainCell } from "../../src/game/terrain";
import progress from "../../docs/redesign/element-art/status.json";
import { place } from "./cityKit";

const out = process.argv[2];
if (!out) throw Error("Usage: node --import tsx scripts/review/element-art-fixture.ts OUT.json");
const state = createInitialGameState("god");
state.islandId = "element-art-review";
state.timeOfDay = 12;
state.weather = "clear";
state.timeLocked = state.weatherLocked = true;
state.toasts = [];
const land: [number, number][] = [], water: [number, number][] = [];
for (let z = -45; z <= 45; z += 5) {
  for (let x = -45; x <= 45; x += 5) {
    (getTerrainCell(state, x, z).kind !== "land" ? water : land).push([x, z]);
  }
}
const cursors = new Map<typeof land, number>();
const centerFirst = (a: [number, number], b: [number, number]) => Math.hypot(...a) - Math.hypot(...b);
land.sort(centerFirst);
water.sort(centerFirst);
for (const [index, id] of progress.modeled.entries()) {
  const def = ELEMENT_BY_ID[id];
  const candidates = def.domain === "land" ? land : water;
  for (let variant = 0; variant < 4; variant++) {
    const level = 2 + variant;
    const rotation = ((variant + index) % 4);
    let cursor = cursors.get(candidates) ?? 0;
    let site: ReturnType<typeof place> = null;
    while (!site && cursor < candidates.length) {
      const [x, z] = candidates[cursor++];
      site = place(state, id, x, z, level, rotation);
    }
    if (!site) throw Error(`No legal placement found for ${id}/${level}/${variant}/${rotation} in ${def.domain}`);
    cursors.set(candidates, cursor);
    site.variant = variant;
    site.animProgress = 1;
  }
}
recomputeConnectivityAndMetrics(state);
writeFileSync(out, JSON.stringify(state));
console.log("Wrote", state.elements.length, "placements to", out);
