import assert from "node:assert/strict";
import { test } from "node:test";
import { ELEMENT_BY_ID, getElementUnlockStage, getStandardFootprintForLevel, getUpgradeCost } from "../src/game/catalog";
import { advanceEconomy, economyOf, setEconomicControl, siteOf } from "../src/game/cityEconomy";
import { runSimulationEdit } from "../src/game/simulationWorkerProtocol";
import {
  buildingLockReason, buildOccupancyMap, createInitialGameState, planConstruction,
  placedUpgradeCost, placedUpgradeLevels, recomputeConnectivityAndMetrics, upgradeElementDirect, type PlacedElement,
} from "../src/game/simulation";
import { AQUEDUCT_BRIDGE_CLEARANCE, applyInfrastructureStroke, toolStageAccess } from "../src/game/terrain";

function site(id: string, defId: string, gx: number, gz: number): PlacedElement {
  return {
    id, defId, gx, gz, spanX: 1, spanZ: 1, level: 1, rotation: gz > 0 ? 2 : 0, variant: 2,
    connected: false, hasFireCover: false, hasPoliceCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 0, animKind: "place",
  };
}

const modes = ["real", "survival", "god", "idle", "manager"] as const;

test("every mode checks funds and room, then accepts consecutive upgrades while paused", () => {
  for (const mode of modes) {
    let world = createInitialGameState(mode);
    if (mode === "god") setEconomicControl(world, "charge", 1, true);
    // Survival commerce is free. A farm exercises that mode's treasury check.
    const def = ELEMENT_BY_ID[mode === "survival" ? "farms" : "grocery_store"];
    const building = site("building", def.id, 0, 0);
    building.onFire = true;
    building.disrepair = true;
    const neighbors = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([x, z], i) => site("road-" + i, "roads", x, z));
    world.elements = [building, ...neighbors];
    world.playSpeed = 0;
    world.money = 0;
    const upgrade = { kind: "upgrade", id: building.id, label: "Upgrade site" } as const;
    assert.match(runSimulationEdit(world, upgrade).result.reason!, /Need \$/, mode);
    world.money = [1, 2, 3, 4].reduce((cost, level) => cost + getUpgradeCost(def, level), 0);
    const blocked = runSimulationEdit(world, upgrade);
    assert.match(blocked.result.reason!, /2×1 footprint/, mode);
    assert.equal(blocked.state, world);
    assert.equal(blocked.delta.changed.length, 0);
    assert.equal(building.level, 1);
    world.elements = [building];
    for (let level = 2; level <= 5; level++) {
      const before = world.money;
      const result = runSimulationEdit(world, upgrade);
      assert.equal(result.result.ok, true, `${mode} ${result.result.reason ?? ""}`);
      world = result.state;
      const current = world.elements.find(el => el.id === building.id)!;
      const [width, depth] = getStandardFootprintForLevel(def, level);
      assert.deepEqual([current.level, current.spanX, current.spanZ, current.variant], [level, width, depth, 2]);
      assert.equal(buildOccupancyMap(world.elements).get("0,0")?.id, building.id);
      assert.equal(world.money, before - getUpgradeCost(def, level - 1));
    }
    assert.equal(world.activePlaySec, 0);
    assert.equal(world.money, 0);
    assert.match(upgradeElementDirect(world, building.id).reason!, /maximum/);
  }
});

test("a bulk upgrade spends only on the sites that fit and one undo restores the lot and treasury", () => {
  const world = createInitialGameState("real");
  const crowded = site("crowded", "grocery_store", 0, 0);
  const open = site("open", "grocery_store", 6, 0);
  world.elements = [crowded, open, ...[[-1, 0], [0, -1], [1, 0], [0, 1]].map(([x, z], i) =>
    site("road-" + i, "roads", x, z))];
  const { result, state } = runSimulationEdit(world, { kind: "group-upgrade", ids: [crowded.id, open.id], label: "Bulk upgrade" });
  assert.equal(result.count, 1);
  assert.equal(result.skipped?.[0]?.[1], 1);
  assert.match(result.skipped?.[0]?.[0] ?? "", /2×1 footprint/);
  assert.equal(state.money, world.money - getUpgradeCost(ELEMENT_BY_ID.grocery_store, 1));
  assert.deepEqual(state.elements.slice(0, 2).map(el => [el.level, el.spanX, el.spanZ]), [[1, 1, 1], [2, 2, 1]]);
  const restored = runSimulationEdit(state, { kind: "undo", label: "Undo upgrade" });
  assert.equal(restored.result.ok, true);
  assert.equal(restored.state.money, world.money);
  assert.deepEqual(restored.state.elements.slice(0, 2).map(el => [el.level, el.spanX, el.spanZ]), [[1, 1, 1], [1, 1, 1]]);
});

function retailTown(mode: (typeof modes)[number] = "real", firstType = "grocery_store", secondType = "grocery_store") {
  const world = createInitialGameState(mode);
  world.population = 150;
  const first = site("first", firstType, 3, 1);
  const second = site("second", secondType, 4, 1);
  const third = site("other", "grocery_store", 14, 1);
  world.elements = [site("home", "house", 1, 1), first, second, third,
    ...[0, 1, 2, 3, 4, 5, 14, 15].map(x => site("road-" + x, "roads", x, 0))];
  recomputeConnectivityAndMetrics(world);
  return { world, first, second, third };
}

test("two grocers share real meal sales and imports in the same district", () => {
  const { world, first, second, third } = retailTown();
  siteOf(world, first).food = 30;
  const account = economyOf(world);
  account.businesses = account.households = 1000;
  assert.ok(first.connected && second.connected);
  assert.equal(third.connected, false);
  advanceEconomy(world, 1);
  assert.ok(siteOf(world, first).served > 0 && siteOf(world, second).served > 0);
  assert.equal(siteOf(world, first).served, siteOf(world, second).served);
  assert.equal(siteOf(world, third).served, 0);
  assert.ok(account.report.imports > 0);
  const counted = siteOf(world, first).served + siteOf(world, second).served;
  assert.ok(Math.abs(counted - account.report.consumed) < 1e-8);
});

test("bakeries and coffee shops share real customers across all modes regardless of placement order", () => {
  for (const mode of modes) {
    const sales = (reverse: boolean) => {
      const { world, first, second, third } = retailTown(mode, "artisan_bakery", "coffee_roastery");
      if (reverse) world.elements.reverse();
      const account = economyOf(world);
      account.businesses = account.households = 200;
      recomputeConnectivityAndMetrics(world);
      assert.ok(siteOf(world, first).yieldRate > 0, "artisan bakery keeps its food production");
      advanceEconomy(world, 1);
      const baked = siteOf(world, first).served;
      const coffee = siteOf(world, second).served;
      assert.ok(baked > 0, mode);
      assert.equal(baked, coffee, mode);
      assert.equal(siteOf(world, third).served, 0, mode);
      assert.ok(Math.abs(baked + coffee - account.report.consumed) < 1e-8, mode);
      return [baked, coffee];
    };
    assert.deepEqual(sales(true), sales(false), mode);
  }
});

test("Real Mode opens Stone Bridge and the Works arch at Stage 10 and offers local commerce earlier", () => {
  const world = createInitialGameState("real");
  const { stone_bridges: bridge, roads: road, artisan_bakery: bakery, recycling_center: recycling } = ELEMENT_BY_ID;
  world.highestStageReached = 2;
  assert.match(buildingLockReason(bakery, world)!, /Stage 3/);
  world.highestStageReached = 3;
  assert.equal(buildingLockReason(bakery, world), undefined);
  world.highestStageReached = 9;
  const arch = { kind: "bridge", mode: "road", shape: "arch" } as const;
  assert.equal(getElementUnlockStage(bridge, world.mode), 10);
  assert.equal(toolStageAccess(world, arch), 10);
  world.elements.push(site("river", "rivers", 0, 0));
  const locked = planConstruction(world, road, 0, 0, 1, 0);
  assert.equal(locked.valid, false);
  assert.match(locked.reason!, /Stage 10/);
  world.highestStageReached = 10;
  assert.equal(buildingLockReason(bridge, world), undefined);
  assert.equal(toolStageAccess(world, arch), 0);
  assert.ok(toolStageAccess(world, { ...arch, shape: "suspension" }) > 10);
  const crossing = planConstruction(world, road, 0, 0, 1, 0);
  assert.ok(crossing.valid && crossing.overWater);
  assert.equal(crossing.def.id, bridge.id);
  assert.equal(crossing.replaceId, "river");
  assert.equal(getElementUnlockStage(bridge, "survival"), bridge.stage);
  assert.equal(getElementUnlockStage(recycling, "real"), 12);
});

test("a Works arch needs clearance for the full deck rise before it can upgrade", () => {
  const world = createInitialGameState("real");
  world.highestStageReached = 10;
  world.money = 30_000;
  const works = applyInfrastructureStroke(world, { kind: "bridge", mode: "road", shape: "arch", height: 2 },
    [{ gx: -3, gz: 0 }, { gx: 3, gz: 0 }]);
  assert.ok(works.valid, works.reason);
  const bridge = world.elements.find(el => el.gx === 0 && el.gz === 0)!;
  const middle = world.infrastructure!.spans["0,0"];
  const startDeck = middle.deck;
  const aqueduct = { height: startDeck + AQUEDUCT_BRIDGE_CLEARANCE, outlet: "auto" as const, style: 0 };
  world.infrastructure!.conduits["0,0"] = aqueduct;
  const funds = world.money;
  const spans = structuredClone(world.infrastructure!.spans);
  assert.match(upgradeElementDirect(world, bridge.id).reason!, /Raise the aqueduct/);
  assert.equal(world.money, funds);
  assert.deepEqual(world.infrastructure!.spans, spans);
  aqueduct.height += 10 * .125;
  for (let level = 2; level <= 11; level++) {
    const money = world.money;
    const cost = placedUpgradeCost(world, bridge);
    assert.equal(upgradeElementDirect(world, bridge.id, false).ok, true);
    assert.equal(placedUpgradeLevels(world, bridge).level, level);
    assert.equal(world.money, money - cost);
    assert.ok(Math.abs(middle.deck - startDeck - (level - 1) * .125) < 1e-8);
    assert.deepEqual(world.infrastructure!.conduits["0,0"], aqueduct);
  }
  assert.match(upgradeElementDirect(world, bridge.id).reason!, /maximum/);
});

test("a town can increase its waste cap by upgrading the landfill at its current stage", () => {
  const world = createInitialGameState("real");
  const landfill = site("landfill", "landfill", 0, -1);
  world.elements = [site("home", "house", 0, 1), landfill,
    ...[-1, 0, 1].map(x => site("road-" + x, "roads", x, 0))];
  recomputeConnectivityAndMetrics(world);
  const needed = world.metrics.wasteCapacity;
  assert.ok(needed > 0);
  assert.equal(upgradeElementDirect(world, landfill.id).ok, true);
  assert.ok(world.metrics.wasteCapacity > needed);
  assert.equal(world.highestStageReached, 1);
});
