// Run with node --import tsx scripts/review/element-footprint-audit.mjs > footprint-audit.json
import "../../src/game/designs/index.ts";
import { ELEMENTS, getAuthoredFootprintForLevel, getMaxElementLevel, getStandardFootprintForLevel, styleCount } from "../../src/game/catalog.ts";
import { loadEraArt } from "../../src/game/eraArtLoader.ts";
import { ERA_LABELS } from "../../src/game/eraStyles.ts";
import { VOXELS_PER_TILE } from "../../src/game/voxelCore.ts";
import { buildDesignVoxels } from "../../src/game/voxelAssetBuilder.ts";
import { isLandformElement, stripsFlatGroundSlabInWorld } from "../../src/game/terrainInteraction.ts";

const eras = Object.keys(ERA_LABELS);
const levels = ELEMENTS.flatMap(def => Array.from({ length: getMaxElementLevel(def.id) }, (_, index) => ({
  def, level: index + 1, authored: getAuthoredFootprintForLevel(def, index + 1),
  smallestModelArea: 1, extentX: 0, extentZ: 0,
})));
let measuredModels = 0;

function addBounds(bounds, voxels, shiftX = 0, shiftZ = 0) {
  for (const key of voxels.v.keys()) {
    const x = ((key >>> 20) & 1023) - 512 + shiftX;
    const z = (key & 1023) - 512 + shiftZ;
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x + 1);
    bounds.minZ = Math.min(bounds.minZ, z);
    bounds.maxZ = Math.max(bounds.maxZ, z + 1);
  }
}

for (const era of eras) {
  await loadEraArt(era);
  for (const active of [false, true]) {
    for (const item of levels) {
      const { def, level, authored: [width, depth] } = item;
      for (let variant = 0; variant < styleCount(def.id); variant++) {
        const model = buildDesignVoxels(def, level, variant, width, depth, 0, {
          era, eraActivity: active ? "active" : "idle", christmasDecorated: active,
          worldSculpted: stripsFlatGroundSlabInWorld(def.id), studio: false,
        });
        const bounds = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
        addBounds(bounds, model.v);
        for (const part of model.rotors) addBounds(bounds, part.vox, part.pivot[0], part.pivot[2]);
        measuredModels++;
        if (bounds.maxX < bounds.minX) continue;
        const fit = Math.min(1, width / model.spanX, depth / model.spanZ);
        const pitch = fit / VOXELS_PER_TILE;
        item.extentX = Math.max(item.extentX, Math.abs(bounds.minX) * pitch, Math.abs(bounds.maxX) * pitch);
        item.extentZ = Math.max(item.extentZ, Math.abs(bounds.minZ) * pitch, Math.abs(bounds.maxZ) * pitch);
        const modelArea = (bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ) * pitch * pitch;
        item.smallestModelArea = Math.min(item.smallestModelArea, modelArea / (width * depth));
      }
    }
  }
  process.stderr.write(`Measured ${ERA_LABELS[era]}\n`);
}

const records = levels.map(({ def, level, authored, smallestModelArea, extentX, extentZ }) => {
  const centered = extent => Math.max(1, Math.ceil(2 * extent - 1e-8));
  const minimum = [centered(extentX), centered(extentZ)];
  const current = getStandardFootprintForLevel(def, level);
  // Routes, terrain and estates define their geometry in part through the occupied ground.
  const fixed = def.isNetwork || isLandformElement(def.id) || def.id === "courtyard_villa";
  const recommendation = !fixed && minimum.every((size, axis) => size <= authored[axis]) ? minimum : authored;
  return { id: def.id, name: def.name, category: def.category, level, authored, current, recommendation,
    smallestModelCoveragePct: Math.round(smallestModelArea * 100) };
});
console.log(JSON.stringify({ eras, elements: ELEMENTS.length, levelRecords: levels.length, measuredModels, records }, null, 2));
