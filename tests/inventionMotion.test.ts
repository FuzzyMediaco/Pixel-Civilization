import assert from "node:assert/strict";
import test from "node:test";
import "../src/game/designs/index";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../src/game/catalog";
import { INVENTION_ELEMENTS } from "../src/game/inventionsCatalog";
import { restingPath, samplePath, stepParts, type MovingPart } from "../src/game/partMotion";
import { buildDesignAsset, buildDesignVoxels, buildPlacedGroupFromAsset, visibleModelBounds } from "../src/game/voxelArchitect";
import { VOXEL_SIZE } from "../src/game/voxelCore";

const designs = [...INVENTION_ELEMENTS.map(({ id }) => id), "spaceport"];

test("all 755 invention displays have valid keyframes and at least one visibly animated part", () => {
  let count = 0;
  for (const id of designs) for (let lv = 1; lv <= 5; lv++) {
    const def = ELEMENT_BY_ID[id];
    const [x, z] = getStandardFootprintForLevel(def, lv);
    for (let style = id === "spaceport" ? 4 : 0; style < 5; style++) {
      const ctx = buildDesignVoxels(def, lv, style, x, z, 0);
      const tag = id + "/" + lv + "/" + style;
      assert.ok(ctx.v.size > 0, tag);
      assert.ok(ctx.rotors.length > 0, tag);
      for (const part of ctx.rotors) {
        assert.ok(part.vox.size > 0, tag);
        if (!part.path) {
          assert.notEqual(part.speed, 0, tag);
          continue;
        }
        const { period, keys } = part.path;
        assert.ok(Number.isFinite(period) && period > 0 && keys.length > 0, tag);
        for (const [i, key] of keys.entries()) {
          assert.ok(key.every(Number.isFinite), tag);
          assert.ok(key[0] >= 0 && key[0] <= 1 && (i === 0 || key[0] > keys[i - 1][0]), tag);
        }
        const samples = Array.from({ length: 60 }, (_, i) => samplePath(part.path!, i * period / 60));
        assert.ok(samples.some(({ show }) => show), tag);
        assert.ok(samples.every(({ offset }) => offset.every(Number.isFinite)), tag);
      }
      count++;
    }
  }
  assert.equal(count, 755);
});

test("resting and reduced-motion cameras show exactly one picture per drive-in screen", () => {
  const def = ELEMENT_BY_ID.drive_in_theater;
  const ctx = buildDesignVoxels(def, 5, 0, ...getStandardFootprintForLevel(def, 5), 0);
  const screens = ctx.rotors.filter((part) => part.path?.period === 9);
  assert.equal(screens.length, 6);
  for (const frames of [screens.slice(0, 3), screens.slice(3)]) {
    assert.equal(frames.filter(({ path }) => restingPath(path).show).length, 1);
    for (const time of [0, 1, 2.9999, 3, 4, 5.9999, 6, 7, 8.9999, 9]) {
      assert.equal(frames.filter(({ path }) => samplePath(path!, time).show).length, 1, String(time));
    }
  }
});

test("motion respects the fit of an undersized saved Spaceport and returns to its parked model", () => {
  const def = ELEMENT_BY_ID.spaceport;
  const asset = buildDesignAsset(def, 5, 4, 2, 2, 0);
  try {
    const group = buildPlacedGroupFromAsset(asset);
    const parts = group.userData.rotorList as MovingPart[];
    const [stack, flame, , returnBooster] = parts;
    assert.ok(stack.pivot.visible);
    assert.equal(flame.pivot.visible, false);
    assert.equal(returnBooster.pivot.visible, false);
    assert.ok(stack.unit! < VOXEL_SIZE);
    const parkedHeight = visibleModelBounds(group).max.y;
    // A hidden booster is parked high above the view, ready to enter after lift-off.
    assert.ok(returnBooster.pivot.position.y > parkedHeight);
    stepParts(parts, 0.1, 6.2);
    const rise = samplePath(stack.path!, 6.2).offset[1] * stack.unit!;
    assert.ok(rise > 0);
    assert.ok(Math.abs(stack.pivot.position.y - stack.home![1] - rise) < 1e-8);
    assert.ok(flame.pivot.visible);
    stepParts(parts, 0, 0, { reduced: true });
    assert.equal(stack.pivot.position.y, stack.home![1]);
    assert.equal(flame.pivot.visible, false);
    assert.equal(returnBooster.pivot.visible, false);
    assert.equal(visibleModelBounds(group).max.y, parkedHeight);
  } finally {
    asset.baseGeo.dispose();
    for (const part of asset.rotors ?? []) part.geo.dispose();
  }
});
