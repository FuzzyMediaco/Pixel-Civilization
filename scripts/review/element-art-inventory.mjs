// node --import tsx scripts/review/element-art-inventory.mjs [output.json]
// Counts reachable runtime appearances. An appearance can reuse another model.
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import briefs from "../../docs/redesign/element-art/design-briefs.json" with { type: "json" };
import "../../src/game/designs/index.ts";
import { ELEMENT_BY_ID, getMaxElementLevel, getStandardFootprintForLevel, styleCount } from "../../src/game/catalog.ts";
import { ISLAND_EXPANSION } from "../../src/game/islandExpansionCatalog.ts";
import { OUTDOOR_IDS } from "../../src/game/outdoorCatalog.ts";
import { DESIGNS } from "../../src/game/designs/registry.ts";
import { PRODUCTION_ERAS } from "../../src/game/designs/periodArtCatalog.ts";
import { isEraArtReady, loadEraArt } from "../../src/game/eraArtLoader.ts";

const expected = new Set([...ISLAND_EXPANSION.map(def => def.id), ...OUTDOOR_IDS]);
const eras = ["original", ...PRODUCTION_ERAS];
for (const era of eras) {
  await loadEraArt(era);
  if (!isEraArtReady(era)) throw new Error(`Art pack unavailable: ${era}`);
}

const elements = briefs.elements.map(({ id, levels, variants }) => {
  if (!expected.delete(id)) throw new Error(`Unexpected or repeated element: ${id}`);
  const def = ELEMENT_BY_ID[id];
  if (!def || !DESIGNS[id]) throw new Error(`Missing definition or builder: ${id}`);
  const playableLevels = Array.from({ length: getMaxElementLevel(id) }, (_, index) => index + 1);
  const savedVariants = Array.from({ length: styleCount(id) }, (_, index) => index);
  if (!isDeepStrictEqual(levels.map(item => item.level), playableLevels) ||
      !isDeepStrictEqual(variants.map(item => item.saved_index), savedVariants)) {
    throw new Error(`Brief disagrees with runtime limits: ${id}`);
  }
  const footprints = playableLevels.map(level => getStandardFootprintForLevel(def, level));
  const originalKeys = playableLevels.flatMap(level =>
    savedVariants.map(index => `${id}:L${level}:V${index + 1}`));
  return { id, category: def.category, domain: def.domain, footprints, savedVariants, originalKeys };
});
if (expected.size) throw new Error(`Missing from brief: ${[...expected].join(", ")}`);
const originalCells = elements.reduce((count, item) => count + item.originalKeys.length, 0);
const report = {
  elements: elements.length,
  originalCells,
  eraCells: originalCells * (eras.length - 1),
  eras,
  inventory: elements,
};
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + "\n");
else console.log(JSON.stringify(report, null, 2));
