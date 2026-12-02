/** Synthetic and authored game worlds for architecture benchmarks. No player saves are used. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ELEMENT_BY_ID, type GameMode } from "../../src/game/catalog";
import { createExampleWorld } from "../../src/game/exampleWorlds";
import {
  createInitialGameState, planConstruction, recomputeConnectivityAndMetrics,
  type GameState, type PlacedElement,
} from "../../src/game/simulation";

const out = process.argv[2];
if (!out) throw Error("Supply a directory for the benchmark worlds.");
mkdirSync(out, { recursive: true });

let seed = 0x50495845;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
Date.now = () => 1800000000000;

function stressCity() {
  const world = createInitialGameState("god");
  const occupancy = new Map<string, PlacedElement>();
  const place = (id: string, x: number, z: number, level = 1) => {
    const plan = planConstruction(world, ELEMENT_BY_ID[id], x, z, level, 0, true, undefined, occupancy);
    if (!plan.valid) return;
    const site: PlacedElement = {
      id: id + "/" + x + "," + z,
      defId: id, gx: x, gz: z, spanX: plan.spanX, spanZ: plan.spanZ, level: plan.level,
      variant: ((x + z) % 4 + 4) % 4, rotation: plan.rotation,
      connected: false, onFire: false, disrepair: false,
      hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
      maintTimerSec: 0, animKind: "place", animProgress: 0,
      overWater: plan.overWater, roadAxis: plan.roadAxis, pedestrianDeck: plan.pedestrianDeck,
    };
    world.elements.push(site);
    for (let dx = 0; dx < site.spanX; dx++) {
      for (let dz = 0; dz < site.spanZ; dz++) occupancy.set((x + dx) + "," + (z + dz), site);
    }
  };
  // Roads first, so every subsequent placement is checked against the finished grid.
  for (let x = -48; x <= 48; x++) {
    for (let z = -48; z <= 48; z++) {
      if (x % 5 === 0 || z % 5 === 0) place("roads", x, z);
    }
  }
  const catalog = ["house", "house", "shops", "medium_sized_homes", "fields", "trees", "apartments", "solar_panels"];
  for (let x = -48; x <= 48 && world.elements.length < 5000; x++) {
    for (let z = -48; z <= 48 && world.elements.length < 5000; z++) {
      if (occupancy.has(x + "," + z)) continue;
      const first = ((Math.imul(x, 97) + Math.imul(z, 139)) % catalog.length + catalog.length) % catalog.length;
      place(Math.abs((x + z) % 31) === 5 ? "water_treatment_plant" : catalog[first], x, z, 1 + Math.abs((x - z) % 3));
    }
  }
  if (world.elements.length !== 5000) throw Error("Expected 5,000 valid placements, got " + world.elements.length);
  world.population = 8400;
  recomputeConnectivityAndMetrics(world);
  return world;
}

function persist(name: string, state: GameState, mode: GameMode = state.mode) {
  delete state.exampleWorldId;
  delete state.exampleViewpoint;
  delete state.exampleReturnMode;
  delete state.cameraView;
  state.islandId = "architecture-" + name;
  state.mode = mode;
  state.timeOfDay = 12;
  state.weather = "clear";
  state.timeLocked = state.weatherLocked = true;
  state.toasts = [];
  writeFileSync(join(out, name + ".json"), JSON.stringify(state));
  console.log(name, state.elements.length, state.population);
}

persist("town", createExampleWorld("rome-starter"));
persist("city", createExampleWorld("switchyard-city"));
persist("developed", createExampleWorld("meridian-fair"));
persist("stress", stressCity());
