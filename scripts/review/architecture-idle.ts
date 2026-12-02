/** Repeatable automation and progression exercise using the same simulation and Idle turns as App. */
import { createHash } from "node:crypto";
import { createAutoCivProfile, runAutoCivStep } from "../../src/game/autoCivilization";
import { ELEMENT_BY_ID } from "../../src/game/catalog";
import { createInitialGameState, stepSimulation } from "../../src/game/simulation";
import { STAGE_COUNT } from "../../src/game/progression";

const turns = Number(process.env.IDLE_TURNS ?? 360);
const seeds = process.argv.slice(2).map(Number);
let now: number, rng: number;
Date.now = () => now;
Math.random = () => {
  rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
  return rng / 2 ** 32;
};

for (const seed of seeds.length ? seeds : [1021, 6008791, 8724013]) {
  now = 1800000000000;
  rng = seed;
  const profile = createAutoCivProfile(seed);
  const island = createInitialGameState("idle");
  const outcomes = new Map<string, number>();
  const started = performance.now();
  const accessLosses = new Map<string, { turn: number; element: string; action: string }>();
  let longestStall = 0, consecutiveStalls = 0;
  for (let turn = 1; turn <= turns && !island.gameOver && island.highestStageReached < STAGE_COUNT; turn++) {
    for (let slice = 0; slice < 6; slice++) {
      now += 250;
      stepSimulation(island, .25, true);
    }
    const outcome = runAutoCivStep(island, profile, turn);
    for (const site of island.elements) {
      const def = ELEMENT_BY_ID[site.defId];
      if (site.connected || !def || def.isNetwork || def.passiveNature || def.domain === "water") accessLosses.delete(site.id);
      else if (!accessLosses.has(site.id)) accessLosses.set(site.id, { turn, element: site.defId, action: outcome.summary });
    }
    const type = outcome.summary.split(" ").slice(0, 2).join(" ");
    outcomes.set(type, (outcomes.get(type) ?? 0) + 1);
    consecutiveStalls = outcome.didAct ? 0 : consecutiveStalls + 1;
    longestStall = Math.max(longestStall, consecutiveStalls);
  }
  const layout = island.elements.map(e => [e.defId, e.gx, e.gz, e.level, e.variant]);
  console.log(JSON.stringify({
    seed, style: profile.districtStyle, layout: profile.layoutStyle, turns: island.autoCiv?.turn ?? 0,
    activePlaySec: island.activePlaySec, reachedStage: island.highestStageReached,
    population: island.population, happiness: Math.round(island.happiness), money: Math.round(island.money),
    sites: layout.length, roads: island.elements.filter(e => ELEMENT_BY_ID[e.defId]?.isRoadNetwork).length,
    upgrades: island.elements.filter(e => !ELEMENT_BY_ID[e.defId]?.isNetwork && e.level > 1).length,
    lines: island.mobility?.lines.map(line => line.mode) ?? [],
    disconnected: [...accessLosses.values()], longestStall, gameOver: island.gameOver, gameOverReason: island.gameOverReason,
    diagnostics: island.diagnostics.filter(d => d.severity === "critical" || d.severity === "warning").map(d => d.title),
    topActions: [...outcomes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
    layoutHash: createHash("sha256").update(JSON.stringify(layout)).digest("hex").slice(0, 16),
    wallMs: Math.round(performance.now() - started),
  }));
}
