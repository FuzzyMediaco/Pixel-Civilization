/** Build a synthetic island of the remodeled assets using the regular placement rules. */
import { writeFileSync } from "node:fs";
import { ELEMENT_BY_ID, getMaxElementLevel, styleCount } from "../../src/game/catalog";
import { GRID_MAX, GRID_MIN } from "../../src/game/mapBounds";
import { createInitialGameState, recomputeConnectivityAndMetrics } from "../../src/game/simulation";
import { getTerrainCell } from "../../src/game/terrain";
import briefs from "../../docs/redesign/element-art/design-briefs.json";
import { place } from "./cityKit";

const [out, group] = process.argv.slice(2);
if (!out) throw Error("Usage: node --import tsx scripts/review/element-art-fixture.ts OUT.json [GROUP]");
const elements = briefs.elements.filter(brief => !group || group === brief.group);
if (!elements.length) throw Error(`Unknown element art group ${group}`);
const state = createInitialGameState("god");
state.islandId = "element-art-review";
state.timeOfDay = 12;
state.weather = "clear";
state.timeLocked = state.weatherLocked = true;
state.toasts = [];
type Point = [number, number];
const land: Point[] = [], coast: Point[] = [], water: Point[] = [];
for (let z = GRID_MIN + 3; z <= GRID_MAX - 4; z += 4) {
  for (let x = GRID_MIN + 3; x <= GRID_MAX - 4; x += 4) {
    const kind = getTerrainCell(state, x, z).kind;
    (kind === "water" ? water : kind === "coast" ? coast : land).push([x, z]);
  }
}
const cursors = new Map<typeof land, number>();
const centerFirst = (a: [number, number], b: [number, number]) => Math.hypot(...a) - Math.hypot(...b);
land.sort(centerFirst);
coast.sort(centerFirst);
water.sort(centerFirst);
const waterfront = [...coast, ...water];
for (const [index, { id }] of elements.entries()) {
  const def = ELEMENT_BY_ID[id];
  const candidates = def.domain === "land" ? land : def.domain === "water" ? water : waterfront;
  for (let variant = 0; variant < styleCount(id); variant++) {
    const level = 1 + (variant + index) % getMaxElementLevel(id);
    const rotation = (variant + index) % 4;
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
