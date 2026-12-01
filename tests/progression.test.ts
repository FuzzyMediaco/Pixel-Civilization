import assert from "node:assert/strict";
import { test } from "node:test";
import { ELEMENT_BY_ID, ELEMENTS, STAGES, type GameMode } from "../src/game/catalog";
import { advanceProgression, economyOf, migrateProgression, setEconomicControl } from "../src/game/cityEconomy";
import { payEarnedGrants } from "../src/game/cityGrants";
import { CITY_MILESTONE, legacyPopulationThreshold, populationThreshold, stageForLegacyTier, stageForPopulation } from "../src/game/progression";
import { ORIGINAL_UNLOCKS, STAGE_CATALOG } from "../src/game/stageCatalog";
import { buildingLockReason, createInitialGameState, recomputeConnectivityAndMetrics } from "../src/game/simulation";
import { toolStageAccess } from "../src/game/terrain";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

const modes: GameMode[] = ["god", "real", "survival", "idle", "manager"];

test("100 stages contain every catalog item once, retain the ten starters, and use monotone mode curves", () => {
  const groups = STAGE_CATALOG.map(([, ids]) => ids);
  assert.deepEqual(groups[0], ["house", "businesses", "roads", "solar_panels", "grocery_store", "school", "water_treatment_plant", "landfill", "park", "shops"]);
  // Aqueduct access moved to its existing Works tier without changing any other unlock.
  assert.equal(ORIGINAL_UNLOCKS[26].length, 5);
  assert.ok(groups[26].includes("aqueduct"));
  assert.equal(ORIGINAL_UNLOCKS[75].length, 2);
  assert.ok(groups.slice(1).every(ids => ids.length >= 2 && ids.length <= 6));
  for (let index = 0; index < 100; index++) {
    assert.deepEqual(groups[index].slice(0, ORIGINAL_UNLOCKS[index].length), ORIGINAL_UNLOCKS[index]);
  }
  assert.equal(new Set(groups.flat()).size, 551);
  assert.ok(groups[1].includes("earth_berm_house") && groups[1].includes("potato_ridge_farm"));
  assert.ok(groups[33].includes("ferry_landings") && groups[33].includes("venetian_waterbus"));
  assert.deepEqual(new Set(groups.flat()), new Set(ELEMENTS.map(def => def.id)));
  for (const mode of modes) {
    let last = -1;
    for (const item of STAGES) {
      const threshold = populationThreshold(item.minPop, mode);
      assert.ok(threshold > last, mode + " at " + item.stage);
      assert.equal(stageForPopulation(threshold, mode), item.stage);
      assert.equal(stageForPopulation(threshold - 1, mode), Math.max(1, item.stage - 1));
      last = threshold;
    }
    assert.equal(last, mode === "idle" ? 100_000 : 10_000_000);
  }
});

test("legacy saves migrate current and peak progress in every mode and keep every old earned tier", () => {
  for (const mode of modes) {
    for (let tier = 1; tier <= 20; tier++) {
      const state = createInitialGameState(mode);
      delete state.progression;
      state.highestStageReached = tier;
      state.currentStage = 1;
      state.population = 0;
      migrateProgression(state);
      assert.equal(state.currentStage, 1);
      assert.equal(state.highestStageReached, stageForPopulation(legacyPopulationThreshold(tier, mode), mode));
      assert.equal(state.progression!.legacyUnlockTier, tier);
      assert.ok(!buildingLockReason(ELEMENT_BY_ID.preschool, state));
    }
  }
});

test("new cities have both wealth and stage gates, existing wealth projects keep earned access", () => {
  const project = ELEMENT_BY_ID.skybridge_university;
  const state = createInitialGameState("real");
  assert.match(buildingLockReason(project, state)!, /^Unlocks at Stage /);
  state.highestStageReached = project.stage;
  assert.match(buildingLockReason(project, state)!, /^Reach \$/);
  delete state.progression;
  state.currentStage = state.highestStageReached = 3;
  economyOf(state).peak = project.wealthThreshold!;
  const loaded = readWorldFile(serializeWorld("old city", state))[0].state;
  assert.ok(loaded.highestStageReached < project.stage);
  assert.equal(buildingLockReason(project, loaded), undefined);
  assert.ok(!buildingLockReason(ELEMENT_BY_ID.christmas_carousel, createInitialGameState("real")));
});

test("Mountain keeps the same capability tier and old saves keep the tool immediately", () => {
  const state = createInitialGameState("real");
  assert.equal(toolStageAccess(state, { kind: "mountain" }), 47);
  state.highestStageReached = 47;
  assert.equal(toolStageAccess(state, { kind: "mountain" }), 0);
  delete state.progression;
  state.highestStageReached = 12;
  migrateProgression(state);
  assert.equal(toolStageAccess(state, { kind: "mountain" }), 0);
});

test("new degree of catalog progress leaves city simulation milestones and paid grants intact", () => {
  const state = createInitialGameState("survival");
  state.progression!.peakPopulation = legacyPopulationThreshold(CITY_MILESTONE.defense, state.mode);
  state.awardedGrants = ["stage_2", "stage_3"];
  recomputeConnectivityAndMetrics(state);
  assert.equal(state.metrics.civicTierReached, CITY_MILESTONE.defense);
  assert.ok(state.metrics.defenseUnlocked);
  assert.equal(state.metrics.stageAttackSeverity, 1);
  const grants = payEarnedGrants(state);
  assert.ok(grants.some(grant => grant.id === "stage_10"));
  assert.ok(grants.every(grant => grant.id !== "stage_2" && grant.id !== "stage_3"));
  assert.equal(payEarnedGrants(state).length, 0);
});

test("current stage falls after population loss, while earned progress and ten million exports persist", () => {
  const state = createInitialGameState("real");
  state.population = 10_000_000;
  advanceProgression(state);
  assert.equal(state.currentStage, 100);
  const loaded = readWorldFile(serializeWorld("new city", state))[0].state;
  loaded.population = 1_000;
  advanceProgression(loaded);
  assert.equal(loaded.highestStageReached, 100);
  assert.equal(loaded.currentStage, 3);
  assert.equal(loaded.progression!.peakPopulation, 10_000_000);
});

test("a legacy God-mode stage override preserves its era band while current overrides go up to 100", () => {
  const state = createInitialGameState("god");
  setEconomicControl(state, "stage", 20, true);
  delete state.progression;
  migrateProgression(state);
  assert.equal(state.currentStage, stageForLegacyTier(20, "god"));
  setEconomicControl(state, "stage", 100, true);
  advanceProgression(state);
  assert.equal(state.currentStage, 100);
});
