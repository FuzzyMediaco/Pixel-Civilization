import assert from "node:assert/strict";
import test from "node:test";
import {
  ELEMENT_BY_ID, getMaxElementLevel, getStandardFootprintForLevel, styleCount,
} from "../src/game/catalog";
import { COURTYARD_VILLA_ID, VILLA_FOOTPRINTS, VILLA_STYLES } from "../src/game/courtyardVilla";
import { estateSite, estateTileClaimed, levelRects, rotateVec } from "../src/game/villaEstate";
import { sampleVoxelColumn } from "../src/game/voxelTerrain";
import { elementLevelStats } from "../src/game/cityDynamics";
import { hasAuthority } from "../src/game/cityEconomy";
import "../src/game/designs/index";
import { buildOccupancyMap, checkPlacementValid, planConstruction, createInitialGameState, recomputeConnectivityAndMetrics, removePlacedElements, upgradeElementDirect, perCapitaDemandScale, type GameState, type PlacedElement } from "../src/game/simulation";
import { buildDesignAsset, buildDesignVoxels } from "../src/game/voxelArchitect";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

const def = ELEMENT_BY_ID[COURTYARD_VILLA_ID];

function put(state: GameState, defId: string, gx: number, gz: number, level = 1): PlacedElement {
  const [spanX, spanZ] = getStandardFootprintForLevel(ELEMENT_BY_ID[defId], level);
  const site: PlacedElement = {
    id: defId + "@" + gx + "," + gz, defId, gx, gz, spanX, spanZ, level, variant: 0,
    rotation: 0, connected: false, disrepair: false, onFire: false, hasPoliceCover: false,
    hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, animKind: "place", animProgress: 0,
  };
  state.elements.push(site);
  return site;
}

test("an existing Lv.5 villa expands through five playable tiers and survives world export", () => {
  const state = createInitialGameState("god");
  const villa = put(state, COURTYARD_VILLA_ID, -2, -3, 5);
  villa.variant = 3;
  for (let x = -8; x <= 8; x++) put(state, "roads", x, 0);
  put(state, "house", 2, 1).rotation = 2;
  assert.deepEqual([villa.spanX, villa.spanZ], [3, 3]);
  for (let level = 6; level <= 10; level++) {
    const prior = { ...villa };
    assert.deepEqual(upgradeElementDirect(state, villa.id), { ok: true });
    assert.equal(villa.variant, 3);
    assert.equal(villa.level, level);
    assert.deepEqual([villa.spanX, villa.spanZ], VILLA_FOOTPRINTS[level - 1]);
    assert.ok(villa.gx <= prior.gx && villa.gz <= prior.gz);
    assert.ok(villa.gx + villa.spanX >= prior.gx + prior.spanX && villa.gz + villa.spanZ >= prior.gz + prior.spanZ);
    assert.ok(villa.connected);
  }
  assert.equal(getMaxElementLevel(villa.defId), 15);
  // Beyond Lv.10 the estate keeps growing only where it can without displacing its neighbours.
  upgradeElementDirect(state, villa.id);
  const occupancy = buildOccupancyMap(state.elements);
  for (const road of state.elements.filter(el => el.defId === "roads")) assert.equal(occupancy.get(road.gx + "," + road.gz)?.id, road.id);
  assert.equal(state.elements.filter(el => el.defId === "roads").length, 17);
  villa.variant = 7;
  recomputeConnectivityAndMetrics(state);
  const text = serializeWorld("Estate", state);
  const [roundTrip] = readWorldFile(text);
  // The save keeps the original island under the estate and rebuilds the sculpted ground on load.
  assert.ok(text.length < JSON.stringify(state).length);
  recomputeConnectivityAndMetrics(roundTrip.state);
  assert.deepEqual(roundTrip.state.elements.find(el => el.id === villa.id), villa);
  assert.deepEqual(roundTrip.state.infrastructure?.voxels, state.infrastructure?.voxels);
  assert.equal(planConstruction(createInitialGameState("god"), def, 0, 0, 10, 1, true).spanX, 8);
});

test("a crowded Sandbox estate upgrades within its original lot", () => {
  const state = createInitialGameState("god");
  const villa = put(state, COURTYARD_VILLA_ID, 0, 0, 5);
  for (let i = -1; i < 4; i++) {
    put(state, "roads", i, -1);
    put(state, "roads", i, 3);
  }
  for (let z = 0; z < 3; z++) {
    put(state, "roads", -1, z);
    put(state, "roads", 3, z);
  }
  const before = state.elements.slice(1).map(road => [road.id, road.gx, road.gz, road.level]);
  const funds = state.money;
  assert.ok(upgradeElementDirect(state, villa.id).ok);
  assert.equal(state.money, funds);
  assert.deepEqual([villa.level, villa.gx, villa.gz, villa.spanX, villa.spanZ], [6, 0, 0, 3, 3]);
  assert.deepEqual(state.elements.slice(1).map(road => [road.id, road.gx, road.gz, road.level]), before);
});

test("a compact Real estate upgrades without touching neighboring ground and reopens at its paid level", () => {
  const state = createInitialGameState("real");
  const villa = put(state, COURTYARD_VILLA_ID, 0, 0);
  state.money = 20_000;
  for (let x = -1; x <= 2; x++) {
    put(state, "roads", x, -1);
    put(state, "roads", x, 1);
  }
  put(state, "roads", -1, 0);
  put(state, "roads", 2, 0);
  recomputeConnectivityAndMetrics(state);
  const adjacentGround = sampleVoxelColumn(state, 16, -1);
  const before = [villa.gx, villa.gz, villa.spanX, villa.spanZ];
  for (let level = 2; level <= 3; level++) {
    assert.equal(upgradeElementDirect(state, villa.id).ok, true);
    assert.deepEqual([villa.gx, villa.gz, villa.spanX, villa.spanZ], before);
    assert.equal(villa.level, level);
  }
  assert.deepEqual(sampleVoxelColumn(state, 16, -1), adjacentGround);
  assert.ok(Object.keys(villa.estate?.tiles ?? {}).length > 0);
  const design = buildDesignAsset(def, villa.level, villa.variant, villa.spanX, villa.spanZ, 0, { worldSculpted: true });
  assert.ok(design.baseGeo.getAttribute("position").count > 500);
  assert.ok(design.baseGeo.boundingBox!.max.x <= villa.spanX * 2);
  assert.ok(design.baseGeo.boundingBox!.max.z <= villa.spanZ * 2);
  design.baseGeo.dispose();
  const [backup] = readWorldFile(serializeWorld("Small estate", state));
  recomputeConnectivityAndMetrics(backup.state);
  const restored = backup.state.elements.find(el => el.id === villa.id);
  assert.equal(restored?.level, 3);
  assert.deepEqual(restored?.estate, villa.estate);
  assert.deepEqual(backup.state.infrastructure?.voxels, state.infrastructure?.voxels);
});

test("the working estate provides housing, harvest, reachable jobs, parks and capped civic relief", () => {
  const state = createInitialGameState("real");
  state.progression!.peakPopulation = 280_000;
  for (let x = -12; x < 16; x++) put(state, "roads", x, 0);
  const villa = put(state, COURTYARD_VILLA_ID, -4, -8, 10);
  put(state, "house", 3, 1).rotation = 2;
  recomputeConnectivityAndMetrics(state);
  assert.ok(villa.connected);
  assert.ok(state.population > 10_000);
  assert.ok(state.metrics.jobsAvailable >= 3600);
  assert.ok(state.metrics.recreationSupply >= 1000);
  assert.ok(state.metrics.foodSupply > 1000);
  assert.equal(state.metrics.govSupply, 0);
  assert.equal(hasAuthority(state), false);
  assert.equal(state.diagnostics.find(item => item.id === "villa_happiness")?.deltaHappiness, 10);
  const usualDemand = Math.ceil(Math.ceil(state.population / 5 * perCapitaDemandScale(state.metrics.civicTierReached)) * 1.5);
  assert.ok(state.metrics.govDemand < usualDemand);
  assert.ok(state.metrics.govDemand >= Math.floor(usualDemand * .65));
  villa.onFire = true;
  recomputeConnectivityAndMetrics(state);
  assert.equal(state.metrics.jobsAvailable, 0);
  assert.equal(state.metrics.foodSupply, 0);
  assert.equal(state.metrics.recreationSupply, 0);
  assert.ok(!state.diagnostics.some(item => item.id === "villa_happiness"));
  // Same population basis elsewhere in town confirms civic relief is a real reduction.
  const civic = elementLevelStats(def, 10);
  assert.equal(civic.civicRelief, 540);

});

test("all eight estate styles build at every level and fit their own parcels", () => {
  assert.equal(styleCount(def.id), 8);
  const signatures = new Set<string>();
  for (let variant = 0; variant < VILLA_STYLES.length; variant++) {
    let lastSize = 0;
    for (let level = 1; level <= 15; level++) {
      const [spanX, spanZ] = getStandardFootprintForLevel(def, level);
      const { v, hx, hz } = buildDesignVoxels(def, level, variant, spanX, spanZ, 0);
      let signature = 0;
      for (const [key, style] of v.v) {
        const x = (key >>> 20) - 512, z = (key & 1023) - 512;
        assert.ok(x >= -hx && x < hx && z >= -hz && z < hz);
        // Nothing stands on a tile the estate leaves to its neighbours.
        assert.ok(estateTileClaimed(spanX, spanZ, Math.floor((x + hx) / 16), Math.floor((z + hz) / 16)));
        signature = (signature + Math.imul(key, style + 1)) | 0;
      }
      assert.ok(v.size > 500 && v.size < 260_000, VILLA_STYLES[variant] + " Lv." + level + " has " + v.size + " voxels");
      if (level > 5) assert.ok(v.size > lastSize, VILLA_STYLES[variant] + " Lv." + level + " should grow");
      lastSize = v.size;
      if (level === 15) signatures.add(String(signature));
    }
  }
  assert.equal(signatures.size, VILLA_STYLES.length);
});

test("level rectangles nest, and every style keeps its estate on claimed tiles with a natural edge", () => {
  for (let variant = 0; variant < VILLA_STYLES.length; variant++) {
    const rects = levelRects(estateSite(variant, 1)!.style);
    for (let level = 1; level <= 15; level++) {
      const r = rects[level - 1], [w, d] = VILLA_FOOTPRINTS[level - 1];
      assert.deepEqual([r[2] - r[0], r[3] - r[1]], [w * 16, d * 16]);
      assert.ok(r.every(n => n % 16 === 0));
      if (level > 1) {
        const p = rects[level - 2];
        assert.ok(r[0] <= p[0] && r[1] <= p[1] && r[2] >= p[2] && r[3] >= p[3], VILLA_STYLES[variant] + " Lv." + level);
      }
    }
    const site = estateSite(variant, 15)!;
    // Ground meets the island at the outline: nothing on the edge stands more than a step proud.
    for (let x = -site.hx; x < site.hx; x++) for (let z = -site.hz; z < site.hz; z++) {
      if (!site.has(x, z)) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !site.has(x + a, z + b));
      if (edge) assert.ok(Math.abs(site.H(x, z)) <= 1, VILLA_STYLES[variant] + " edge at " + x + "," + z + " is " + site.H(x, z));
    }
  }
  const claimed = Array.from({ length: 16 * 18 }, (_, i) => estateTileClaimed(16, 18, Math.floor(i / 18), i % 18)).filter(Boolean).length;
  assert.ok(claimed < 16 * 18 && claimed > 16 * 18 * 0.8);
});

test("an estate sculpts the island, grows around its house in every rotation and restores the ground when removed", () => {
  for (const rotation of [0, 1, 2, 3]) {
    const state = createInitialGameState("god");
    state.elements = [];
    const [w, d] = getStandardFootprintForLevel(def, 9);
    const villa = put(state, COURTYARD_VILLA_ID, -4, -4, 9);
    villa.rotation = rotation;
    if (rotation % 2) [villa.spanX, villa.spanZ] = [d, w];
    const before = structuredClone(state.infrastructure);
    recomputeConnectivityAndMetrics(state);
    assert.ok(villa.estate, "sculpted");
    const site = estateSite(0, 9)!;
    // The house terrace stands on real ground at the recipe's height.
    const houseCentre = (s: typeof site, el: PlacedElement): [number, number] => {
      const [lx, lz] = s.toLocal(24, -16);
      const [ox, oz] = rotateVec(el.rotation, lx, lz);
      return [el.gx * 16 + el.spanX * 8 + ox, el.gz * 16 + el.spanZ * 8 + oz];
    };
    const [hx, hz] = houseCentre(site, villa);
    assert.equal(sampleVoxelColumn(state, hx, hz).elevation, villa.estate!.base + site.H(...site.toLocal(24, -16)) * 0.25);
    // Upgrades keep the house where it is.
    for (let level = 10; level <= 12; level++) {
      assert.deepEqual(upgradeElementDirect(state, villa.id), { ok: true });
      const next = estateSite(0, level)!;
      assert.deepEqual(houseCentre(next, villa), [hx, hz], "rotation " + rotation + " Lv." + level);
      assert.equal(sampleVoxelColumn(state, hx, hz).elevation, villa.estate!.base + next.H(...next.toLocal(24, -16)) * 0.25);
    }
    const pools = Object.values(state.infrastructure!.voxels!).flatMap(p => Object.values(p.cols)).filter(c => c.w === "fresh");
    assert.ok(pools.length > 200, "the water parterre holds real water");
    removePlacedElements(state, new Set([villa.id]));
    assert.deepEqual(state.infrastructure?.voxels ?? {}, before?.voxels ?? {});
    assert.deepEqual(state.infrastructure?.cells ?? {}, before?.cells ?? {});
  }
});

test("estates leave their rounded-off corners to neighbours and never reshape a neighbour's ground", () => {
  const state = createInitialGameState("god");
  state.elements = [];
  const villa = put(state, COURTYARD_VILLA_ID, -8, -9, 15);
  // A cottage in the estate's free corner.
  const cottage = put(state, "house", -8, -9);
  assert.ok(checkPlacementValid(state, ELEMENT_BY_ID.house, -8, -9, cottage.spanX, cottage.spanZ, new Set([cottage.id])).valid);
  recomputeConnectivityAndMetrics(state);
  assert.ok(villa.estate);
  assert.equal(state.infrastructure!.voxels?.["-8,-9"], undefined);
  assert.equal(buildOccupancyMap(state.elements).get("-8,-9")?.id, cottage.id);
  assert.equal(buildOccupancyMap(state.elements).get("0,0")?.id, villa.id);
});
