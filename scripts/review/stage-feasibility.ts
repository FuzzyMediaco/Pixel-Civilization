// Approximate fully upgraded lots needed before each population milestone.
// Usage: node --import tsx scripts/review/stage-feasibility.ts [level] [cost|tiles] [mode]
import {
  ELEMENTS, STAGES, getMaxElementLevel, getStandardFootprintForLevel, getUpgradeCost,
  isRealModeChristmas, type CivElementDef, type GameMode,
} from "../../src/game/catalog";
import { elementLevelStats } from "../../src/game/cityDynamics";
import { CITY_MILESTONE, legacyTierForPopulation, populationThreshold } from "../../src/game/progression";
import { perCapitaDemandScale } from "../../src/game/simulation";

const requestedLevel = Number(process.argv[2] ?? 5);
const sortBy = process.argv[3] ?? "tiles";
const mode = (process.argv[4] ?? "real") as GameMode;
if (!Number.isInteger(requestedLevel) || requestedLevel < 1 ||
    !["cost", "tiles"].includes(sortBy) ||
    !["god", "real", "survival", "idle", "manager"].includes(mode)) {
  throw Error("Use an integer level, cost or tiles, and a valid game mode.");
}

function record(def: CivElementDef) {
  const level = Math.min(requestedLevel, getMaxElementLevel(def.id));
  const [width, height] = getStandardFootprintForLevel(def, level);
  let cost = def.cost;
  for (let current = 1; current < level; current++) cost += getUpgradeCost(def, current);
  return { def, cost, tiles: width * height, stats: elementLevelStats(def, level) };
}

const entries = ELEMENTS.filter(def => !def.isNetwork && !def.wealthThreshold).map(record);
for (const stage of STAGES.slice(1)) {
  const pop = populationThreshold(stage.minPop, mode);
  const tier = legacyTierForPopulation(pop, mode);
  const perCapita = perCapitaDemandScale(tier);
  const canBuild = entries.filter(({ def }) => def.stage < stage.stage || isRealModeChristmas(def, mode));
  const demands = {
    population: pop / (mode === "god" ? 31 : 21),
    jobs: pop * 0.5,
    food: (pop / 5) * perCapita * (mode === "survival" ? 1.6 : 1.4),
    waste: (pop / 5) * perCapita * 0.8,
    water: pop * perCapita / 30,
    power: pop * perCapita / 35,
    education: (pop / 5) * perCapita * 1.3,
    recreation: (pop / 5) * perCapita * 1.2,
    government: tier >= CITY_MILESTONE.civicServices ? (pop / 5) * perCapita * 1.5 : 0,
  } as const;
  let totalCost = 0;
  let totalTiles = 0;
  const selections: string[] = [];
  for (const key of Object.keys(demands) as (keyof typeof demands)[]) {
    const demand = demands[key];
    if (!demand) continue;
    const best = canBuild
      .filter(entry => entry.stats[key] > 0)
      .sort((a, b) => b.stats[key] / Math.max(1, b[sortBy]) - a.stats[key] / Math.max(1, a[sortBy]))[0];
    if (!best) { selections.push(key + ": unavailable"); continue; }
    const count = Math.ceil(demand / best.stats[key]);
    totalCost += count * best.cost;
    totalTiles += count * best.tiles;
    selections.push(`${key}: ${count} × ${best.def.name}`);
  }
  console.log(`Stage ${stage.stage} · ${pop} residents · $${Math.round(totalCost)} · ${totalTiles} tiles · ${selections.join(", ")}`);
}
