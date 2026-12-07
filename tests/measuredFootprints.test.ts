import assert from "node:assert/strict";
import test from "node:test";
import "../src/game/designs/index";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../src/game/catalog";
import { rememberBuildingEdit, undoBuildingEdit } from "../src/game/constructionHistory";
import { mobilityOf } from "../src/game/mobility";
import { cloneGameStateSnapshot } from "../src/game/saveSlots";
import { buildOccupancyMap, createInitialGameState, planConstruction, type PlacedElement } from "../src/game/simulation";
import { GRID_MIN } from "../src/game/mapBounds";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";
import { buildDesignAsset } from "../src/game/voxelAssetBuilder";

function site(id: string, defId: string, gx: number, gz: number, spanX: number, spanZ: number, level = 1, rotation = 0): PlacedElement {
  return { id, defId, gx, gz, spanX, spanZ, level, rotation, variant: 2, connected: false,
    hasPoliceCover: false, hasFireCover: false, disrepair: false, onFire: false, nuisancePenalty: 0,
    maintTimerSec: 0, animKind: "place", animProgress: 0 };
}

test("saved compactable lots retain their road frontage and free occupied tiles for neighboring construction", () => {
  const world = createInitialGameState("god");
  const previous = site("temple", "san_diego_temple", 0, 0, 4, 4, 5);
  previous.autoDrive = { side: "front", slot: 1 };
  world.elements = [site("street-1", "roads", 1, 4, 1, 1), site("street-2", "roads", 2, 4, 1, 1)];
  assert.deepEqual(getStandardFootprintForLevel(ELEMENT_BY_ID[previous.defId], 5), [3, 3]);
  const before = structuredClone(world);
  world.elements.push(previous);
  rememberBuildingEdit(before, world, "Place temple");
  const restored = cloneGameStateSnapshot(world);
  const temple = restored.elements.find(el => el.id === previous.id)!;
  assert.equal(temple.variant, previous.variant);
  assert.deepEqual([temple.level, temple.spanX, temple.spanZ, temple.gz], [5, 3, 3, 1]);
  assert.ok(temple.autoDrive);
  assert.equal(buildOccupancyMap(restored.elements).get("0,0"), undefined);
  assert.ok(planConstruction(restored, ELEMENT_BY_ID.house, 0, 0, 1, 0).valid);
  assert.equal(readWorldFile(serializeWorld("Smaller temple lot", restored))[0].state.elements.at(-1)?.spanX, 3);
  assert.ok(undoBuildingEdit(restored).ok);
  assert.deepEqual(restored.elements.map(el => el.id), before.elements.map(el => el.id));
});

test("a narrower berth restores the position of docked hulls and keeps an active voyage intact", () => {
  const world = createInitialGameState("god");
  for (const [id, offset] of [["berthed", 2], ["sailing", 8]] as const) {
    const ship = site(id, "party_boat", GRID_MIN + offset, GRID_MIN + 2, 2, 2);
    world.elements.push(ship);
    const home: [number, number] = [ship.gx + .5, ship.gz + .5];
    mobilityOf(world).voyages[id] = { origin: id, heading: 0, position: home,
      path: id === "sailing" ? [home, [home[0] + 4, home[1]]] : [],
      progress: 0, dwell: 0, returnHome: false, moored: id === "berthed", sequence: 0, status: "At berth" };
  }
  const reopened = cloneGameStateSnapshot(world);
  const berth = reopened.elements[0];
  assert.deepEqual([berth.spanX, berth.spanZ], [1, 2]);
  assert.deepEqual(reopened.mobility!.voyages.berthed.position, [berth.gx, berth.gz + .5]);
  assert.deepEqual(reopened.mobility!.voyages.sailing, world.mobility!.voyages.sailing);
});

test("a smaller lot keeps the full structure and places the driveway at its new boundary", () => {
  const def = ELEMENT_BY_ID.casa_batllo;
  const [spanX, spanZ] = getStandardFootprintForLevel(def, 5);
  const authored = buildDesignAsset(def, 5, 2, 2, 2, 0);
  const compact = buildDesignAsset(def, 5, 2, spanX, spanZ, 0);
  assert.equal(compact.topY, authored.topY);
  assert.deepEqual(compact.baseGeo.getAttribute("position").array, authored.baseGeo.getAttribute("position").array);
  const joined = buildDesignAsset(def, 5, 2, spanX, spanZ, 0,
    { edges: [{ kind: "drive", side: "right", slot: 0, neighbor: "roads" }] });
  assert.ok(joined.baseGeo.boundingBox!.max.x <= spanX * 2);
  assert.equal(joined.baseGeo.boundingBox!.max.x, spanX * 2);
  for (const asset of [authored, compact, joined]) {
    asset.baseGeo.dispose();
    for (const part of asset.rotors ?? []) part.geo.dispose();
  }
});
