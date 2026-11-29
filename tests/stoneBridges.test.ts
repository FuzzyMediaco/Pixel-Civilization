import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { buildBridgeBay } from "../src/game/bridgeBay";
import { bridgeRunProfile, bridgeRunProfiles, crossingPieces } from "../src/game/bridgeWorks";
import { catalogBridgeStyle, restyleCatalogBridge } from "../src/game/catalogBridge";
import { rememberBuildingEdit, undoBuildingEdit } from "../src/game/constructionHistory";
import { getNetworkConnMask, recomputeConnectivityAndMetrics, upgradeElementDirect } from "../src/game/simulation";
import { buildWaterNavigation, getTerrainCell, surfaceTravelHeight, type Crossing } from "../src/game/terrain";
import { packVoxKey, VOXEL_SIZE } from "../src/game/voxelCore";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";
import { pitchedBridge, savedCoastalStoneBridge, type BridgeStudy } from "../src/review/bridgeRunFixtures";

const study: BridgeStudy = { label: "Stone Bridge", shape: "arch", catalogId: "stone_bridges",
  stoneApproaches: true, axis: "x", length: 6, tier: 1 };
const span: Crossing = { run: "stone", catalog: true, axis: "x", shape: "arch", mode: "road", tier: 11,
  startHeight: 3, endHeight: 3, deck: 3, direction: 1, end: false, ramp: false, lift: "closed" };

test("stone brushes join through their dry end tiles, independent of axis and stroke direction", () => {
  for (const axis of ["x", "z"] as const) for (const reverse of [false, true]) {
    const { state, left, right } = pitchedBridge({ ...study, axis, reverse });
    const coord = (u: number) => axis === "x" ? [u, 0] as const : [0, u] as const;
    const spans = state.infrastructure!.spans;
    const profile = bridgeRunProfiles(state).get(coord(left).join(","));
    assert.equal(profile?.family, "masonry");
    assert.equal(profile.length, 6);
    assert.deepEqual(profile.towers, [1, 4]);
    for (let u = left - 1; u <= right; u++) {
      assert.equal(surfaceTravelHeight(state, ...coord(u), axis, 1), surfaceTravelHeight(state, ...coord(u + 1), axis, 0));
    }
    const selected = state.elements.find(e => e.gx === coord(left)[0] && e.gz === coord(left)[1])!;
    assert.equal(getNetworkConnMask(state.elements, selected, undefined, state) & 15, axis === "x" ? 10 : 5);
    const original = JSON.stringify(spans);
    recomputeConnectivityAndMetrics(state);
    assert.equal(JSON.stringify(spans), original);
    state.elements = state.elements.filter(e => e.gx !== coord(left - 1)[0] || e.gz !== coord(left - 1)[1]);
    recomputeConnectivityAndMetrics(state);
    assert.equal(bridgeRunProfiles(state).size, 0);
  }
});

test("bends and branches keep their individual bridge tiles", () => {
  const { state, left } = pitchedBridge(study);
  state.elements.push({ ...state.elements[1], id: "branch", gx: left, gz: 1 });
  recomputeConnectivityAndMetrics(state);
  assert.equal(bridgeRunProfiles(state).size, 0);
});

test("old Level 11 coastal saves rebuild the entire span without additional approach roads", () => {
  for (const stopOnWetSand of [false, true]) {
    const { state, left, right, gz } = savedCoastalStoneBridge(stopOnWetSand);
    const [copy] = readWorldFile(serializeWorld("Ocean crossing", state));
    const city = copy.state;
    const original = city.elements.map(e => [e.id, e.defId, e.gx, e.gz, e.level, e.variant, e.overWater]);
    assert.ok(city.elements.every(e => e.overWater));
    for (const x of [left, right]) {
      const shore = getTerrainCell(city, x, gz);
      assert.equal(shore.kind, "coast");
      assert.equal(shore.depth > 0, stopOnWetSand);
    }
    recomputeConnectivityAndMetrics(city);
    const spans = city.infrastructure?.spans;
    const middle = city.elements[Math.floor(city.elements.length / 2)];
    const profile = bridgeRunProfiles(city).get(`${middle.gx},${gz}`);
    assert.equal(profile?.family, "masonry");
    assert.equal(profile.length, right - left - 1);
    assert.equal(profile.tier, 11);
    assert.equal(profile.variant, 3);
    assert.deepEqual(city.elements.map(e => [e.id, e.defId, e.gx, e.gz, e.level, e.variant, e.overWater]), original);
    assert.equal(crossingPieces(city, middle).length, city.elements.length);
    assert.ok(spans?.[`${left},${gz}`].ramp && spans?.[`${right},${gz}`].ramp);
    for (let x = left; x < right; x++) {
      assert.equal(surfaceTravelHeight(city, x, gz, "x", 1), surfaceTravelHeight(city, x + 1, gz, "x", 0));
    }
    restyleCatalogBridge(city, middle, 2);
    assert.ok(city.elements.every(e => e.variant === 2));
  }
});

test("any joined stone tile edits the whole crossing, with undo and old grades preserved on reload", () => {
  const { state, left, right } = pitchedBridge({ ...study, tier: 7, stoneApproaches: false });
  const edge = state.elements.find(el => el.gx === left)!;
  const middle = state.elements.find(el => el.gx === 0)!;
  middle.variant = 2;
  assert.equal(catalogBridgeStyle(state, edge), 2);
  const before = structuredClone(state);
  restyleCatalogBridge(state, edge);
  rememberBuildingEdit(before, state, "Change Stone Bridge style");
  assert.ok(state.elements.filter(el => el.defId === "stone_bridges").every(el => el.variant === 3));
  assert.ok(state.elements.filter(el => el.defId === "roads").every(el => el.variant === 0));
  assert.equal(undoBuildingEdit(state).ok, true);
  const restored = state.elements.find(el => el.gx === left)!;
  assert.equal(catalogBridgeStyle(state, restored), 2);
  assert.equal(restored.variant, 0);
  assert.equal(upgradeElementDirect(state, restored.id).ok, true);
  assert.equal(crossingPieces(state, restored).length, right - left + 3);
  const [copy] = readWorldFile(serializeWorld("Crossing", state));
  recomputeConnectivityAndMetrics(copy.state);
  assert.deepEqual(copy.state.infrastructure!.spans, JSON.parse(JSON.stringify(state.infrastructure!.spans)));
  assert.equal(bridgeRunProfiles(copy.state).get(left + ",0")!.tier, 8);
});

test("all 176 stone models have distinct voxels, safe deck lanes and continuous bay seams", () => {
  const models = new Set<string>();
  for (const length of [3, 6, 9, 12]) for (let variant = 0; variant < 4; variant++) for (let tier = 1; tier <= 11; tier++) {
    const tag = [length, variant, tier].join("/");
    const run = bridgeRunProfile({ ...span, tier }, 0, length, variant, true);
    const hash = createHash("sha256");
    for (let i = 0; i < length; i++) {
      const bay = buildBridgeBay(run, i, 2.8, -5.5);
      const cells = [...bay.fixed.v].sort(([a], [b]) => a - b);
      hash.update(new Int32Array(cells.flat()));
      for (const [key] of cells) {
        const x = (key >>> 20) - 512;
        const y = ((key >>> 10) & 1023) - 512;
        const z = (key & 1023) - 512;
        assert.ok(x >= -8 && x < 8, tag + " extends beyond its bay");
        assert.ok(y < 0 || y >= 8 || Math.abs(z + .5) >= bay.halfWidth - 1, tag + " blocks the deck");
      }
      assert.ok(bay.fixed.v.has(packVoxKey(-8, 0, bay.halfWidth - 1)));
      assert.ok(bay.fixed.v.has(packVoxKey(7, 0, bay.halfWidth - 1)));
    }
    const id = hash.digest("hex");
    assert.ok(!models.has(id), "duplicate art " + tag);
    models.add(id);
  }
  assert.equal(models.size, 176);
});

test("boat routes use the actual stone opening and cannot run through masonry", () => {
  const ferry = { draft: .8, beam: 4.25, height: 2.1 };
  for (const axis of ["x", "z"] as const) for (const length of [3, 6, 9, 12]) for (let variant = 0; variant < 4; variant++) {
    const { state, left } = pitchedBridge({ ...study, axis, tier: 11, length, variant });
    const nav = buildWaterNavigation(state);
    const [cx, cz] = axis === "x" ? [0, 1] : [1, 0];
    const tag = [axis, length, variant].join("/");
    assert.ok(nav.canStep(-cx, -cz, 0, 0, ferry) && nav.canStep(0, 0, cx, cz, ferry), tag + " ferry route");
    assert.equal(nav.canPass(0, 0, { ...ferry, height: nav.cell(0, 0).clearance + VOXEL_SIZE }), false, tag);
    assert.equal(nav.canPass(0, 0, { ...ferry, beam: nav.cell(0, 0).width + VOXEL_SIZE }), false, tag);
    const water = nav.cell(0, 0).waterLevel;
    const run = bridgeRunProfiles(state).get("0,0")!;
    const bay = buildBridgeBay(run, -left, 2.8, -6.7);
    const deck = state.infrastructure!.spans["0,0"].deck;
    for (let y = Math.ceil((water - deck) / VOXEL_SIZE); y < (water + ferry.height - deck) / VOXEL_SIZE; y++) {
      assert.ok(!bay.fixed.v.has(packVoxKey(0, y, 0)), tag + " hull center intersects stone");
    }
  }
});
