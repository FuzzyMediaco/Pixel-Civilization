import assert from "node:assert/strict";
import test from "node:test";
import "../src/game/designs/index";
import briefs from "../docs/redesign/element-art/design-briefs.json";
import progress from "../docs/redesign/element-art/status.json";
import { ELEMENT_BY_ID, getMaxElementLevel, getStandardFootprintForLevel, styleCount } from "../src/game/catalog";
import { loadEraArt } from "../src/game/eraArtLoader";
import { eraElementSpec } from "../src/game/eraStyles";
import { ISLAND_EXPANSION, newFaithSites, newRealBuildings, newWonders } from "../src/game/islandExpansionCatalog";
import { OUTDOOR_IDS } from "../src/game/outdoorCatalog";
import { makeCtx } from "../src/game/designs/kit";
import { PRODUCTION_ERAS } from "../src/game/designs/periodArtCatalog";
import { getDesign } from "../src/game/designs/registry";
import { buildDesignVoxels } from "../src/game/voxelArchitect";
import { packVoxKey } from "../src/game/voxelCore";
import styleNames from "../src/game/designStyles.json";

test("the overhaul brief covers both cohorts and preserves playable levels and saved variant slots", () => {
  const expected = new Set([...ISLAND_EXPANSION.map(def => def.id), ...OUTDOOR_IDS]);
  for (const brief of briefs.elements) {
    assert.ok(expected.delete(brief.id), brief.id);
    assert.deepEqual(brief.levels.map(entry => entry.level),
      Array.from({ length: getMaxElementLevel(brief.id) }, (_, index) => index + 1), brief.id);
    assert.deepEqual(brief.variants.map(entry => entry.saved_index),
      Array.from({ length: styleCount(brief.id) }, (_, index) => index), brief.id);
  }
  assert.equal(expected.size, 0);
  assert.deepEqual(new Set(progress.modeled), new Set(briefs.elements.map(brief => brief.id)));
});

test("rebuilt Original models have ground contact, a clear lot perimeter, and bounded geometry", () => {
  const ids = new Set(briefs.elements.map(brief => brief.id));
  for (const id of progress.modeled) {
    assert.ok(ids.delete(id), id);
    const def = ELEMENT_BY_ID[id], design = getDesign(id)!;
    for (let level = 1; level <= getMaxElementLevel(id); level++) {
      const [spanX, spanZ] = getStandardFootprintForLevel(def, level);
      for (let variant = 0; variant < styleCount(id); variant++) {
        const label = `${id}/${level}/${variant}`;
        const c = makeCtx(id, level, variant, spanX, spanZ);
        design.build(c);
        assert.ok(c.v.size > 0 && c.v.size <= 20_000, label);
        const keys = [...c.v.v.keys()];
        assert.ok(keys.every(key => {
          const x = ((key >>> 20) & 1023) - 512, z = (key & 1023) - 512;
          return x >= -c.hx && x < c.hx && z >= -c.hz && z < c.hz;
        }), label + " would be clipped by the renderer");
        assert.ok(keys.some(key => ((key >>> 10) & 1023) - 512 === 0), label + " floats above ground or water");
        for (const [x, z] of [[-c.hx, -c.hz], [-c.hx, c.hz - 1], [c.hx - 1, -c.hz], [c.hx - 1, c.hz - 1]]) {
          assert.equal(c.v.v.has(packVoxKey(x, 0, z)), false, label + " fills a lot corner");
        }
      }
    }
  }
});

test("production eras preserve named landmarks, ancient reconstructions, and named temple variants", async () => {
  const historical = [...newRealBuildings, ...newWonders,
    ...Array.from(newFaithSites.values()).filter(site => site.temple).map(site => site.id)];
  const level = 5;
  for (const era of PRODUCTION_ERAS) {
    await loadEraArt(era);
    for (const id of historical) {
      const def = ELEMENT_BY_ID[id], span = getStandardFootprintForLevel(def, level);
      const named = newFaithSites.get(id);
      assert.equal(eraElementSpec(id, era)?.name, def.name);
      assert.deepEqual(eraElementSpec(id, era)?.variants, named?.temple ? named.styles : styleNames[id as keyof typeof styleNames]);
      for (let variant = 0; variant < styleCount(id); variant++) {
        const original = buildDesignVoxels(def, level, variant, ...span, 0).v.v;
        const themed = buildDesignVoxels(def, level, variant, ...span, 0, { era }).v.v;
        assert.deepEqual(themed, original, `${id}/${era}/${variant}`);
      }
    }
  }
});
