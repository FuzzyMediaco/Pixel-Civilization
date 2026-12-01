import type { GameMode } from "./catalog";
import { STAGE_CATALOG } from "./stageCatalog";

export interface CivStage {
  stage: number;
  name: string;
  minPop: number;
  note: string;
}

const MAX_POPULATION = 10_000_000;
export const STAGE_COUNT = STAGE_CATALOG.length;
const LEGACY_POPULATION = [
  0, 1_000, 15_000, 45_000, 85_000, 135_000, 200_000, 280_000, 380_000, 500_000,
  650_000, 820_000, 900_000, 980_000, 1_060_000, 1_150_000, 1_240_000, 1_340_000, 1_440_000, 1_550_000,
] as const;
export const LEGACY_STAGE_COUNT = LEGACY_POPULATION.length;

/** Simulation thresholds stay tied to the original population bands. */
export const CITY_MILESTONE = {
  starterGraceEnds: 2,
  civicServices: 3,
  fireCalls: 4,
  crime: 5,
  defense: 10,
} as const;

export const STAGES: readonly CivStage[] = STAGE_CATALOG.map(([name, unlocks], index) => {
  const t = index / (STAGE_COUNT - 1);
  return {
    stage: index + 1,
    name,
    minPop: Math.round(MAX_POPULATION * (0.003 * t + 0.997 * t ** 3.2) / 10) * 10,
    note: index === 0 ? "10 starter elements" : `${unlocks.length} catalog additions`,
  };
});

export const CATALOG_STAGE_BY_ID = new Map<string, number>(
  STAGE_CATALOG.flatMap(([, ids], index) => ids.map(id => [id, index + 1] as const)),
);

export function clampStage(stage: number, max: number = STAGE_COUNT) {
  return Math.max(1, Math.min(max, Math.trunc(stage) || 1));
}

export function legacyPopulationThreshold(tier: number, mode: GameMode) {
  const population = LEGACY_POPULATION[clampStage(tier, LEGACY_STAGE_COUNT) - 1];
  if (mode === "idle" || mode === "manager") return Math.ceil(population * 0.01);
  if (mode !== "survival") return population;
  const survivalScale = population <= 15_000 ? 0.5 : population <= 85_000 ? 0.6 : 0.7;
  return Math.ceil(population * survivalScale);
}

export function legacyTierForPopulation(population: number, mode: GameMode) {
  for (let tier = LEGACY_STAGE_COUNT; tier > 1; tier--) {
    if (population >= legacyPopulationThreshold(tier, mode)) return tier;
  }
  return 1;
}

function scaledPopulation(minimum: number, index: number, mode: GameMode, scale?: number) {
  if (scale !== undefined) return Math.ceil(minimum * scale / 100);
  // Idle develops at the established autoplay scale throughout the whole catalog ladder.
  if (mode === "idle") return Math.ceil(minimum * 0.01);
  if (mode === "real" || mode === "god" || minimum === MAX_POPULATION) return minimum;
  const t = index / (STAGE_COUNT - 1);
  const multiplier = mode === "survival" ? 0.55 : 0.01;
  return Math.ceil(minimum * (multiplier + (1 - multiplier) * t * t));
}

const STAGE_INDEX_BY_POPULATION = new Map(STAGES.map((item, index) => [item.minPop, index]));

export function populationThreshold(minimum: number, mode: GameMode, scale?: number) {
  const index = STAGE_INDEX_BY_POPULATION.get(minimum) ?? stageForPopulation(minimum, "real") - 1;
  return scaledPopulation(minimum, index, mode, scale);
}

export function stageForPopulation(population: number, mode: GameMode, scale?: number) {
  // Mode- and experiment-scaled thresholds are monotone and share the same lookup.
  let first = 0;
  let last = STAGES.length - 1;
  while (first < last) {
    const middle = (first + last + 1) >>> 1;
    const min = STAGES[middle].minPop;
    const threshold = scaledPopulation(min, middle, mode, scale);
    if (population >= threshold) first = middle;
    else last = middle - 1;
  }
  return first + 1;
}

/** Show the first new stage at or above the old threshold, without renumbering existing earned access. */
export function stageForLegacyTier(tier: number, mode: GameMode, scale?: number) {
  const threshold = legacyPopulationThreshold(tier, mode);
  const before = stageForPopulation(threshold, mode, scale);
  const min = STAGES[before - 1].minPop;
  return Math.min(STAGE_COUNT, before + Number(populationThreshold(min, mode, scale) < threshold));
}

export interface SavedProgression {
  version: 2;
  peakPopulation: number;
  /** Permanent access carried from a world originally played with the twenty-stage ladder. */
  legacyUnlockTier?: number;
  legacyWealthPeak?: number;
}
