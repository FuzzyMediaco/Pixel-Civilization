import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import "../src/game/designs/index";
import { ELEMENT_BY_ID, getStandardFootprintForLevel, styleCount } from "../src/game/catalog";
import { makeCtx } from "../src/game/designs/kit";
import { getDesign } from "../src/game/designs/registry";
import { rememberBuildingEdit, undoBuildingEdit } from "../src/game/constructionHistory";
import { expansionFootprints } from "../src/game/islandExpansionCatalog";
import { skyline } from "../src/game/islandExpansionData";
import { NAMED_TOWERS } from "../src/game/namedTowerDimensions";
import { migrateCompactSiteLots } from "../src/game/compactSiteLots";
import { cellBeyondEdge, getParcelEdges } from "../src/game/parcelEdges";
import { cloneGameStateSnapshot } from "../src/game/saveSlots";
import { applySharedCommand, sharedWorld } from "../src/game/sharedIsland";
import { buildOccupancyMap, createInitialGameState, planConstruction, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell } from "../src/game/terrain";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

function towerVoxels(id: string, level: number, variant: number) {
  const [spanX, spanZ] = getStandardFootprintForLevel(ELEMENT_BY_ID[id], level);
  const model = makeCtx(id, level, variant, spanX, spanZ);
  getDesign(id)!.build(model);
  return model.v.v;
}

function height(voxels: ReadonlyMap<number, unknown>) {
  let top = 0;
  for (const key of voxels.keys()) top = Math.max(top, ((key >>> 10) & 1023) - 511);
  return top;
}

function site(id: string, defId: string, gx: number, gz: number, size = 1): PlacedElement {
  return { id, defId, gx, gz, spanX: size, spanZ: size, rotation: 0, level: 1, variant: 0,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 0, animKind: "place" };
}

test("commercial landmarks keep small lots at all levels and Burj matches the highest Mega spire", () => {
  assert.equal(Object.keys(NAMED_TOWERS).length, 20);
  const tallest = new Map(Array.from({ length: 5 }, (_, index) => {
    const level = index + 1;
    return [level, Math.max(...Array.from({ length: styleCount("mega_skyscraper") },
      (_, variant) => height(towerVoxels("mega_skyscraper", level, variant))))];
  }));
  for (const [id, dimensions] of Object.entries(NAMED_TOWERS)) {
    const old = expansionFootprints(skyline.find(entry => entry.id === id)!.baseSpan, true);
    const prior = Array<number>(styleCount(id)).fill(0);
    for (let level = 1; level <= 5; level++) {
      const [x, z] = getStandardFootprintForLevel(ELEMENT_BY_ID[id], level);
      const [oldX, oldZ] = old[level - 1];
      assert.deepEqual([x, z], dimensions.footprint, id);
      assert.ok(x <= oldX && z <= oldZ && x * z < oldX * oldZ, id);
      const shapes = new Set<string>();
      for (let variant = 0; variant < prior.length; variant++) {
        const voxels = towerVoxels(id, level, variant);
        const top = height(voxels);
        assert.ok(top > prior[variant], `${id}/${level}/${variant} should grow upward`);
        if (id === "burj_khalifa") assert.equal(top, tallest.get(level));
        else assert.ok(top < tallest.get(level)!);
        prior[variant] = top;
        const shape = new Uint32Array([...voxels.keys()].sort((a, b) => a - b));
        const signature = createHash("sha256").update(shape).digest("hex");
        assert.ok(!shapes.has(signature), `${id}/${level}/${variant} should keep distinct geometry`);
        shapes.add(signature);
      }
    }
  }
});

test("tower lots shrink inside saved bounds while keeping the original rotated street entrance", () => {
  const world = createInitialGameState("god");
  const tower = { ...site("saved-empire", "empire_state_building", 0, 0, 4), spanZ: 3, rotation: 1,
    level: 5, variant: 2, maintTimerSec: 37, autoDrive: { side: "front", slot: 1 } as const };
  const road = site("main-street", "roads", 4, 1);
  const gate = cellBeyondEdge(tower, tower.autoDrive.side, tower.autoDrive.slot);
  const neighbor = site("adjacent-house", "house", -1, 0);
  world.elements = [road, neighbor];
  const before = structuredClone(world);
  world.elements.push(tower);
  assert.deepEqual(gate, [road.gx, road.gz]);
  rememberBuildingEdit(before, world, "Place Empire State Building");

  const reopened = cloneGameStateSnapshot(world);
  const built = reopened.elements.find(e => e.id === tower.id)!;
  assert.deepEqual([built.gx, built.gz, built.spanX, built.spanZ], [2, 1, 2, 1]);
  assert.deepEqual(built.autoDrive, { side: "front", slot: 0 });
  assert.deepEqual(cellBeyondEdge(built, built.autoDrive!.side, built.autoDrive!.slot), gate);
  assert.equal(built.variant, tower.variant);
  assert.equal(built.maintTimerSec, tower.maintTimerSec);
  assert.equal(built.rotation, tower.rotation);
  assert.deepEqual(reopened.elements.map(e => e.id), world.elements.map(e => e.id));
  assert.ok(getParcelEdges(built, buildOccupancyMap(reopened.elements), reopened).some(edge => edge.kind === "drive" && edge.neighbor === road.defId));
  assert.equal(migrateCompactSiteLots(reopened), false);
  assert.ok(planConstruction(reopened, ELEMENT_BY_ID.the_rookery, 0, 1, 1, 0).valid, "the old setback should be buildable");

  const guarded = structuredClone(reopened);
  ensureInfrastructure(guarded).cells["2,1"] = { ...getTerrainCell(guarded, 2, 1), elevation: 1 };
  assert.match(undoBuildingEdit(guarded).reason ?? "", /later public works/i);
  assert.ok(undoBuildingEdit(reopened).ok);
  assert.deepEqual(reopened.elements.map(e => e.id), [road.id, neighbor.id]);

  const imported = readWorldFile(serializeWorld("Skyline district", world))[0].state;
  assert.equal(imported.elements.find(e => e.id === tower.id)?.spanZ, 1);
  assert.equal(sharedWorld("god", world).elements.find(e => e.id === tower.id)?.spanZ, 1);
});

test("adjacent compact tower lots stay fixed when built and upgraded through shared game commands", () => {
  let world = createInitialGameState("god");
  world = applySharedCommand(world, { kind: "place", defId: "the_shard", points: [{ gx: 0, gz: 0 }], rotation: 1,
    faceManually: true, level: 1 }, () => "shard").state;
  world = applySharedCommand(world, { kind: "place", defId: "chrysler_building", points: [{ gx: 0, gz: 1 }], rotation: 0,
    level: 5 }, () => "chrysler").state;
  assert.equal(world.elements.length, 2);
  const original = world.elements[0];
  assert.deepEqual([original.spanX, original.spanZ], [2, 1]);
  for (let level = 2; level <= 5; level++) {
    world = applySharedCommand(world, { kind: "upgrade", id: original.id }).state;
    const upgraded = world.elements.find(e => e.id === original.id)!;
    assert.deepEqual([upgraded.gx, upgraded.gz, upgraded.spanX, upgraded.spanZ, upgraded.level], [0, 0, 2, 1, level]);
  }
  assert.deepEqual(world.elements.map(e => e.id), ["shard", "chrysler"]);
});
