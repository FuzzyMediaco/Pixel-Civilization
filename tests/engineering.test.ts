import { Mesh, ShaderMaterial } from "three";
import { editedCoastline, sharesOceanSurface } from "../src/game/coastline";
import { GRID_SIZE, GRID_MIN, GRID_MAX, cellIndex, cellFromIndex } from "../src/game/mapBounds";
import { EngineeringView } from "../src/game/engineeringView";
import { OCEAN_MASK_MIXED } from "../src/game/oceanColumnMask";
import { SculptSession } from "../src/game/sculptEngine";
import { sampleVoxelColumn, syncVoxelPatchWaterFromCell, writeVoxelEditsToState, VOXELS_PER_TILE, type VoxelColumn } from "../src/game/voxelTerrain";
import { getTravelNetwork } from "../src/game/travelNetwork";
import { setEconomicControl } from "../src/game/cityEconomy";
import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialGameState,
  checkPlacementValid,
  recomputeConnectivityAndMetrics,
  getNetworkConnMask,
  type PlacedElement,
} from "../src/game/simulation";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import {
  applyInfrastructureStroke as draw,
  getTerrainCell,
  ensureInfrastructure,
  recordInfrastructureEdit,
  redoInfrastructure,
  tileKey,
  SEA,
  buildWaterNavigation,
  requestVesselPassage,
  roadTravelOpen,
  surfaceTravelHeight,
  hydraulics,
  undoInfrastructure,
  readWaterService,
  registerRoadDemand,
  hydroHead,
  roadPortOpen,
  commitSculpt,
} from "../src/game/terrain";
const p = (gx: number, gz: number) => ({ gx, gz });
test("a carved channel is navigable, persists below a bridge, and opens lift traffic in sequence", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "canal", depth: 2 }, [p(0, -3), p(0, 3)]).valid);
  assert.equal(getTerrainCell(s, 0, 0).depth, 2);
  assert.ok(checkPlacementValid(s, ELEMENT_BY_ID.boats, 0, 0, 1, 1).valid);
  assert.ok(draw(s, { kind: "bridge", shape: "arch", mode: "foot", height: 1 }, [p(-1, 0), p(1, 0)]).valid);
  const gondola = { draft: 0.24, beam: 1.35, height: 0.7 },
    mast = { ...gondola, height: 4 };
  assert.ok(buildWaterNavigation(s).canStep(0, -1, 0, 0, gondola));
  assert.ok(!buildWaterNavigation(s).canPass(0, 0, mast));
  assert.equal(s.elements.find((e) => e.gx === 0)?.defId, "walking_paths");
  assert.ok(draw(s, { kind: "bridge", mode: "foot", shape: "lift", height: 1 }, [p(0, 0)]).valid);
  assert.ok(buildWaterNavigation(s).canPass(0, 0, mast));
  assert.equal(requestVesselPassage(s, 0, 0, 4), false);
  assert.equal(roadTravelOpen(s, 0, 0, 1, 0), false);
  s.activePlaySec += 6;
  assert.equal(requestVesselPassage(s, 0, 0, 4), true);
  assert.ok(surfaceTravelHeight(s, 0, 0, "x", 0.5) > 4);
  s.activePlaySec += 11;
  assert.ok(roadTravelOpen(s, 0, 0, 1, 0));
  const copy = JSON.parse(JSON.stringify(s));
  assert.ok(undoInfrastructure(copy));
  assert.equal(copy.infrastructure.spans["0,0"].shape, "arch");
  assert.ok(undoInfrastructure(copy));
  assert.equal(copy.elements.length, 0);
  assert.equal(getTerrainCell(copy, 0, 0).depth, 2);
});
test("pressure, branch sharing, storage and caps agree with wet geometry", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "spring", depth: 1, flow: 12 }, [p(-1, 0)]);
  draw(s, { kind: "aqueduct", height: 2 }, [p(0, 0), p(4, 0)]);
  draw(s, { kind: "aqueduct", height: 2 }, [p(2, 0), p(2, 2)]);
  const farm = (id: string, gx: number, gz: number) => ({
    id,
    defId: "farms",
    gx,
    gz,
    spanX: 1,
    spanZ: 1,
    rotation: 0,
    level: 1,
    variant: 0,
    connected: true,
    hasPoliceCover: false,
    hasFireCover: false,
    nuisancePenalty: 0,
    maintTimerSec: 0,
    disrepair: false,
    onFire: false,
    animKind: "place" as const,
    animProgress: 0,
  });
  const a = farm("f1", 5, 0),
    b = farm("f2", 2, 3);
  s.elements.push(a, b);
  const result = hydraulics(s);
  assert.ok(result.runs.get("4,0")?.flow);
  assert.ok(result.runs.get("2,2")?.flow);
  const total = readWaterService(s, a).irrigation + readWaterService(s, b).irrigation;
  assert.ok(total > 0 && total <= 12);
  draw(s, { kind: "aqueduct", height: 9 }, [p(3, 0)]);
  assert.equal(hydraulics(s).runs.get("4,0")?.flow, 0);
  draw(s, { kind: "aqueduct", height: 2, outlet: "cap" }, [p(1, 0)]);
  assert.equal(hydraulics(s).runs.get("2,2")?.flow, 0);
});
test("an unaffordable or locked stroke never leaves a partial edit and undo refunds the full price", () => {
  const s = createInitialGameState("real");
  s.elements = [];
  s.money = 100;
  assert.equal(draw(s, { kind: "canal" }, [p(0, 0)]).valid, false);
  let before = s.money;
  const input = [p(0, 0), p(3, 0)];
  const paid = draw(s, { kind: "paint", material: "sand" }, input);
  assert.ok(paid.valid);
  assert.equal(s.money, before - paid.cost);
  assert.ok(undoInfrastructure(s));
  assert.equal(s.money, before);
  s.money = 1;
  assert.equal(draw(s, { kind: "paint" }, input).valid, false);
  assert.equal(Object.keys(s.infrastructure!.cells).length, 0);
});

test("a dry viaduct accepts a later river and removing its deck leaves the carved channel intact", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "bridge", mode: "rail", shape: "truss", height: 2 }, [p(-2, 0), p(2, 0)]).valid);
  assert.ok(draw(s, { kind: "river", depth: 2 }, [p(0, -3), p(0, 3)]).valid);
  assert.equal(s.elements.find((e) => e.gx === 0)?.defId, "train_tracks");
  assert.ok(draw(s, { kind: "erase", eraseLayer: "deck" }, [p(0, 0)]).valid);
  assert.equal(s.elements.length, 0);
  assert.equal(getTerrainCell(s, 0, 0).form, "river");
});
test("salt at an outlet stays downstream; a closed lock cuts navigation and reopening restores it", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "river", depth: 2 }, [p(15, 0), p(31, 0)]).valid);
  assert.equal(getTerrainCell(s, 15, 0).water, "fresh");
  assert.equal(getTerrainCell(s, 30, 0).water, "salt");
  const hull = { draft: 0.25, beam: 1.5, height: 0.6 };
  assert.ok(buildWaterNavigation(s).canStep(16, 0, 17, 0, hull));
  assert.ok(draw(s, { kind: "lock", gate: "closed" }, [p(17, 0)]).valid);
  assert.ok(!buildWaterNavigation(s).canStep(16, 0, 17, 0, hull));
  assert.ok(draw(s, { kind: "lock", gate: "open" }, [p(17, 0)]).valid);
  assert.ok(buildWaterNavigation(s).canStep(16, 0, 17, 0, hull));
});
test("raising a bridge reserves additional approach tiles, and the interchange maintains separate through axes", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "canal" }, [p(0, -2), p(0, 2)]).valid);
  assert.ok(draw(s, { kind: "bridge", mode: "road", height: 1 }, [p(-1, 0), p(1, 0)]).valid);
  const run = s.infrastructure!.spans["0,0"].run;
  const bridge = draw(s, { kind: "bridge", mode: "road", height: 5 }, [p(0, 0)]);
  assert.equal(s.infrastructure!.spans["-3,0"].run, run);
  assert.ok(bridge.valid);
  assert.equal(bridge.points.length, 7);
  const ramp = s.infrastructure!.spans["-3,0"];
  assert.equal(ramp.startHeight, 0);
  assert.ok(ramp.endHeight < 2);
  const cross = draw(s, { kind: "interchange", layout: "diamond", orientation: 1 }, [p(10, 10)]);
  assert.ok(cross.valid);
  assert.equal(s.elements.find((e) => e.gx === 10 && e.gz === 10)?.crossingAxis, "z");
  assert.ok(cross.points.length > 13);
});

function site(defId: string, gx: number, gz: number, sx = 1, sz = 1, level = 1): PlacedElement {
  return {
    id: defId + "-" + gx + "-" + gz,
    defId,
    gx,
    gz,
    spanX: sx,
    spanZ: sz,
    level,
    variant: 0,
    rotation: 0,
    connected: true,
    hasPoliceCover: false,
    hasFireCover: false,
    nuisancePenalty: 0,
    maintTimerSec: 0,
    disrepair: false,
    onFire: false,
    animKind: "place",
    animProgress: 1,
  };
}
test("a working boat lift connects different water levels and the ocean ring keeps four approach berths", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "pond", depth: 2, waterLevel: 0 }, [p(0, -1)]).valid);
  assert.ok(draw(s, { kind: "pond", depth: 2, waterLevel: 3 }, [p(0, 2)]).valid);
  const lift = site("canal_boat_lift", 0, 0, 2, 2, 3),
    ring = site("ocean_habitat_ring", 27, 23, 3, 3, 3);
  s.elements.push(lift, ring);
  const nav = buildWaterNavigation(s),
    boat = { draft: 0.3, beam: 1.2, height: 1 };
  assert.ok(nav.canStep(0, -1, 0, 0, boat));
  assert.ok(nav.canStep(0, 0, 0, 1, boat));
  assert.ok(nav.canStep(0, 1, 0, 2, boat));
  assert.ok(!nav.canStep(0, 0, 1, 0, boat));
  assert.ok(!nav.canPass(0, 0, { ...boat, height: 10 }));
  assert.ok(!requestVesselPassage(s, 0, 0, boat.height));
  s.activePlaySec += 4;
  assert.ok(requestVesselPassage(s, 0, 0, boat.height));
  assert.ok(!nav.canPass(28, 24, boat));
  for (const [x, z] of [
    [27, 23],
    [29, 23],
    [27, 25],
    [29, 25],
  ])
    assert.ok(nav.canPass(x, z, boat), "berth " + x + "," + z);
  assert.equal(nav.cell(27, 23).ports, 9);
  assert.ok(!nav.canStep(27, 23, 28, 23, boat));
  s.mode = "real";
  s.metrics.powerSupply = 0;
  assert.ok(!buildWaterNavigation(s).canPass(0, 0, boat));
});
test("a fed channel delivers irrigation across its length and banks stop receiving when the gate shuts", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  assert.ok(draw(s, { kind: "canal", depth: 1.5 }, [p(-4, 0), p(4, 0)]).valid);
  const farm = site("farms", 4, -1);
  s.elements.push(farm);
  recomputeConnectivityAndMetrics(s);
  const baseline = s.metrics.waterSupply;
  assert.equal(readWaterService(s, farm).irrigation, 0);
  assert.ok(draw(s, { kind: "spring", depth: 1.5, flow: 10 }, [p(-4, 0)]).valid);
  recomputeConnectivityAndMetrics(s);
  assert.equal(readWaterService(s, farm).irrigation, 10);
  assert.equal(s.metrics.waterSupply, baseline);
  assert.ok(draw(s, { kind: "lock", gate: "closed" }, [p(0, 0)]).valid);
  recomputeConnectivityAndMetrics(s);
  assert.equal(readWaterService(s, farm).irrigation, 0);
  assert.equal(s.metrics.waterSupply, baseline);
  const pump = site("water_pumping_station", 2, 1);
  s.elements.push(pump);
  assert.equal(readWaterService(s, farm).irrigation, 12);
});
test("God works obey held stage and charge controls and traffic signals adapt to the approach queue", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  s.money = 500;
  setEconomicControl(s, "charge", 1, true);
  setEconomicControl(s, "stageRules", 1, true);
  assert.ok(!draw(s, { kind: "bridge", shape: "lift" }, [p(0, 0), p(4, 0)]).valid);
  const paid = draw(s, { kind: "paint" }, [p(3, 0)]);
  assert.ok(paid.valid && paid.cost > 0);
  assert.equal(s.money, 500 - paid.cost);
  assert.ok(s.economy?.ledger.some((e) => e.label === "Public works" && e.amount === paid.cost));
  assert.ok(undoInfrastructure(s));
  assert.equal(s.money, 500);
  assert.ok(s.economy?.ledger.some((e) => e.label === "Public works refund"));
  s.highestStageReached = 20;
  s.elements = [site("roads", 0, 0), site("roads", 1, 0), site("roads", 0, 1)];
  assert.ok(draw(s, { kind: "street", signal: "auto", period: 10, lanes: 2 }, [p(0, 0)]).valid);
  s.activePlaySec = 0;
  registerRoadDemand(s, 0, 0, 0, 1, 20);
  s.activePlaySec = 16;
  assert.ok(roadTravelOpen(s, 0, 0, 0, 1));
  assert.ok(!roadTravelOpen(s, 0, 0, 1, 0));
  s.activePlaySec = 17.8;
  assert.ok(roadTravelOpen(s, 0, 0, 1, 0));
});

test("lowering an adjoining outlet lets a pond spill with conserved volume and undo returns its original shoreline", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "pond", depth: 2, waterLevel: 0 }, [p(0, 0)]);
  draw(s, { kind: "lower", height: 1 }, [p(1, 0)]);
  const pond = getTerrainCell(s, 0, 0),
    outlet = getTerrainCell(s, 1, 0);
  assert.equal(pond.waterLevel, outlet.waterLevel);
  assert.ok(outlet.depth > 0 && pond.depth < 2);
  assert.equal(pond.depth + outlet.depth, 2);
  assert.equal(getTerrainCell(s, 2, 0).depth, 0);
  assert.ok(undoInfrastructure(s));
  assert.equal(getTerrainCell(s, 0, 0).depth, 2);
  assert.equal(getTerrainCell(s, 1, 0).depth, 0);
});

test("opening a dam releases the raised pool; exposed banks limit retained head", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "river", depth: 2, waterLevel: -1.5 }, [p(0, -3), p(0, 3)]);
  const natural = getTerrainCell(s, 0, -1).waterLevel,
    down = getTerrainCell(s, 0, 1).waterLevel;
  const site = { gx: 0, gz: 0, spanX: 1, spanZ: 1 };
  assert.ok(draw(s, { kind: "dam", height: 4, gate: "closed" }, [p(0, 0)]).valid);
  assert.equal(getTerrainCell(s, 0, -1).waterLevel, 0);
  assert.equal(getTerrainCell(s, 0, 1).waterLevel, down);
  assert.ok(hydroHead(s, site) > 1 && hydroHead(s, site) < 2);
  assert.ok(draw(s, { kind: "dam", gate: "open" }, [p(0, 0)]).valid);
  assert.equal(getTerrainCell(s, 0, -1).waterLevel, natural);
  assert.ok(hydroHead(s, site) < 0.2);
});
test("even a fully open lift rejects a mast higher than the raised deck", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "canal", depth: 2 }, [p(0, -3), p(0, 3)]);
  draw(s, { kind: "bridge", shape: "lift", height: 1, mode: "road" }, [p(-1, 0), p(1, 0)]);
  const c = buildWaterNavigation(s).cell(0, 0),
    height = c.clearance + 0.01;
  assert.ok(c.clearance > 5 && c.clearance < 7);
  assert.equal(requestVesselPassage(s, 0, 0, height), false);
  assert.equal(s.infrastructure!.spans["0,0"].requestedAt, undefined);
  assert.ok(!buildWaterNavigation(s).canPass(0, 0, { draft: 0.3, beam: 1.2, height }));
});
test("interchange ramps join the main road only at painted merge points, including when rotated", () => {
  for (const r of [0, 1]) {
    const s = createInitialGameState("god");
    s.elements = [];
    assert.ok(draw(s, { kind: "interchange", layout: "diamond", lanes: 4, orientation: r }, [p(0, 0)]).valid);
    const [x, z] = r ? [-1, 1] : [1, 1],
      [dx, dz] = r ? [1, 0] : [0, -1];
    const axis = r ? "z" : "x",
      rx = r ? 0 : -1,
      rz = r ? -1 : 0;
    const near = surfaceTravelHeight(s, rx, rz, axis, 0.99),
      far = surfaceTravelHeight(s, rx, rz, axis, 0.01);
    assert.ok(near - far > 1.2);
    assert.ok(Math.abs(near - surfaceTravelHeight(s, 0, 0, axis, 0.01)) < 0.3);
    assert.ok(!roadPortOpen(s, x, z, dx, dz));
    assert.ok(roadPortOpen(s, x, z, -dx, -dz));
    const e = s.elements.find((e) => e.gx === x && e.gz === z)!;
    const mask = getNetworkConnMask(s.elements, e, undefined, s);
    assert.equal(mask & 15, r ? 12 : 6);
    assert.equal(s.infrastructure!.streets[x + "," + z].signal, "yield");
    draw(s, { kind: "street", lanes: 2, signal: "east" }, [p(x, z)]);
    assert.ok(!roadPortOpen(s, x, z, dx, dz));
    assert.ok(!draw(s, { kind: "bridge", shape: "arch" }, [p(-3, 0), p(3, 0)]).valid);
  }
});
test("spring intake, bend and receiving drop use their actual neighboring ports", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "spring", depth: 1, flow: 12 }, [p(-1, 0)]);
  draw(s, { kind: "aqueduct", height: 2 }, [p(0, 0), p(2, 0), p(2, 1)]);
  s.elements.push(site("farms", 2, 2));
  const runs = hydraulics(s).runs;
  assert.equal(runs.get("0,0")?.inlet, 3);
  assert.ok(!runs.get("0,0")?.spill);
  assert.equal(runs.get("2,0")?.upstream, 3);
  assert.equal(runs.get("2,1")?.upstream, 0);
  assert.equal(runs.get("2,1")?.deliveries, 4);
  draw(s, { kind: "aqueduct", height: 2, outlet: "north" }, [p(1, 0)]);
  assert.ok(hydraulics(s).runs.get("1,0")?.spill);
});

test("the expanded mainland and outer islands coexist with the exact original coast in older cities", () => {
  const fresh = createInitialGameState("god"),
    legacy = { ...fresh, terrainVersion: undefined };
  const old = [0, 0, 0],
    big = [0, 0, 0];
  const region = new Set<string>(),
    q = [[0, 0]];
  region.add("0,0");
  for (let j = 0; j < q.length; j++) {
    const [x, z] = q[j];
    for (const [u, v] of [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ]) {
      const k = u + "," + v;
      if (!region.has(k) && getTerrainCell(fresh, u, v).kind === "land") {
        region.add(k);
        q.push([u, v]);
      }
    }
  }
  for (let x = GRID_MIN; x <= GRID_MAX; x++)
    for (let z = GRID_MIN; z <= GRID_MAX; z++) {
      const kind = getTerrainCell(fresh, x, z).kind;
      big[kind === "land" ? 0 : kind === "coast" ? 1 : 2]++;
      if (x >= -32 && x < 32 && z >= -32 && z < 32) {
        const c = getTerrainCell(legacy, x, z);
        old[c.kind === "land" ? 0 : c.kind === "coast" ? 1 : 2]++;
        const X = (x + 0.5) * 4,
          Z = (z + 0.5) * 4,
          angle = Math.atan2(Z, X);
        const edge =
          108 *
          (1 +
            0.045 * Math.sin(angle * 3 + 0.7) +
            0.03 * Math.cos(angle * 5 - 1.1) +
            0.02 * Math.sin(angle * 7 + 2.2) -
            (Math.abs(X / 108) ** 3.6 + Math.abs(Z / 108) ** 3.6) ** (1 / 3.6));
        assert.equal(c.kind, edge >= 2.2 ? "land" : edge >= -6.5 ? "coast" : "water");
      }
    }
  assert.equal(GRID_SIZE, 192);
  assert.ok(region.size > 2 * old[0]);
  assert.ok(big[0] > old[0] * 3 && big[2] > old[2] * 10);
  assert.deepEqual(cellFromIndex(cellIndex(-95, 92)), [-95, 92]);
  const nav = getTravelNetwork(fresh),
    route = nav.path([[90, 70]], [[90, 90]], "ferry", { beam: 5, draft: 1, height: 2 });
  assert.equal(route?.length, 21);
  assert.ok(draw(fresh, { kind: "paint", material: "clay" }, [p(-60, -18)]).valid);
});
test("a mountain catchment delivers fresh water down an aqueduct directly into a pond and its bank farm", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  draw(s, { kind: "mountain", height: 3 }, [p(-2, 0)]);
  draw(s, { kind: "pond", depth: 2 }, [p(2, 0), p(3, 0)]);
  draw(s, { kind: "aqueduct", height: 2, style: 1 }, [p(-1, 0), p(1, 0)]);
  const farm = site("farms", 4, 0);
  s.elements.push(farm);
  const h = hydraulics(s);
  assert.equal(h.runs.get("-1,0")?.inlet, 3);
  assert.equal(h.runs.get("1,0")?.waterOutlets, 2);
  assert.ok(!h.runs.get("1,0")?.spill);
  assert.ok(h.channels.get("3,0")! > 0);
  assert.ok(readWaterService(s, farm).irrigation > 0);
  draw(s, { kind: "aqueduct", height: 9 }, [p(0, 0)]);
  assert.equal(readWaterService(s, farm).irrigation, 0);
});
test("ocean hydro never generates; a fresh river and two banks provide a working site", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  setEconomicControl(s, "access", 1, true);
  const d = ELEMENT_BY_ID.hydro_electric_power_plants;
  const e = site(d.id, 92, 92);
  assert.ok(!checkPlacementValid(s, d, e.gx, e.gz, 1, 1).valid);
  s.elements = [e];
  recomputeConnectivityAndMetrics(s);
  assert.equal(s.metrics.powerSupply, 0);
  s.elements = [];
  draw(s, { kind: "bay", depth: 3 }, [p(90, 92), p(94, 92)]);
  assert.ok(!draw(s, { kind: "dam" }, [p(92, 92)]).valid);
  assert.ok(!checkPlacementValid(s, d, e.gx, e.gz, 1, 1).valid);
  draw(s, { kind: "river", depth: 2, waterLevel: -1.75 }, [p(0, -4), p(0, 4)]);
  draw(s, { kind: "dam", gate: "closed", height: 2 }, [p(0, 0)]);
  assert.ok(checkPlacementValid(s, d, 0, 0, 1, 1).valid);
  e.gx = 0;
  e.gz = 0;
  s.elements = [e];
  recomputeConnectivityAndMetrics(s);
  assert.ok(s.metrics.powerSupply > 0);
});

test("adjacent reclaimed parcels support land and coastal works, and undo protects their foundations", () => {
  const s = createInitialGameState("god");
  s.elements = [];
  // Find a genuine edge and follow the seaward normal, which also tests new-game geography.
  let coastX = 0;
  while (coastX < GRID_MAX && getTerrainCell(s, coastX, 2).kind !== "water") coastX++;
  assert.ok(coastX < GRID_MAX - 4);
  const x = coastX + 1,
    z = 2,
    home = ELEMENT_BY_ID.house,
    harbor = ELEMENT_BY_ID.ferry_landings;
  assert.ok(!checkPlacementValid(s, home, x, z, 1, 1).valid);
  const dry = draw(s, { kind: "peninsula", height: 2, material: "sand" }, [p(x, z), p(x + 1, z)]);
  assert.ok(dry.valid, dry.reason);
  assert.equal(getTerrainCell(s, x, z).kind, "land");
  assert.ok(checkPlacementValid(s, home, x, z, 1, 1).valid);
  assert.ok(checkPlacementValid(s, harbor, x + 1, z, 1, 1).valid);
  assert.ok(getTerrainCell(s, x + 1, z + 1).depth > 0);
  s.elements.push(site(home.id, x, z));
  assert.equal(undoInfrastructure(s), false);
  s.elements = [];
  assert.equal(undoInfrastructure(s), true);
  assert.ok(getTerrainCell(s, x, z).depth > 0);
});

test("a dredged tidal bay shares the open ocean surface even beyond the original beach", () => {
  const s = createInitialGameState("god");
  const bg = new Uint8Array(GRID_SIZE * GRID_SIZE).fill(235);
  const points = [p(16, 2), p(37, 2)];
  assert.ok(draw(s, { kind: "bay", radius: 2, depth: 4 }, points).valid);
  const basin = getTerrainCell(s, 17, 2);
  assert.equal(basin.form, "bay");
  assert.ok(sharesOceanSurface(basin));
  assert.ok(sharesOceanSurface(getTerrainCell(s, 40, 2)));
  const coast = editedCoastline(s, bg);
  assert.ok(coast[cellIndex(17, 2)] < bg[cellIndex(17, 2)]);
  assert.equal(coast[cellIndex(-72, -43)], bg[cellIndex(-72, -43)]);
  assert.ok(draw(s, { kind: "pond", waterLevel: 2, depth: 2 }, [p(3, 4)]).valid);
  assert.ok(!sharesOceanSurface(getTerrainCell(s, 3, 4)));
});

test("the ocean mask follows individual sculpted columns and restores with undo and redo", () => {
  const s = createInitialGameState("god"), gx = 90, gz = 91, key = tileKey(gx, gz);
  const n = VOXELS_PER_TILE;
  recordInfrastructureEdit(s, [key], 0, () => {
    const edits = Array.from({ length: n * n }, (_, idx) => {
      const lx = idx % n, lz = Math.floor(idx / n);
      const col: VoxelColumn = lx < 6
        ? { y: -4, m: "sand", w: "salt", wl: SEA }
        : lx < 9 ? { y: -1.5, m: "clay", w: "dry" }
        : lx < 12 ? { y: -2, m: "sand", w: "fresh", wl: -1 }
        : lx < 14 ? { y: -2, m: "sand", w: "fresh", wl: SEA }
        : { y: 0.75, m: "grass", w: "dry" };
      return { gx, gz, idx, tileKey: key, vx: gx * n + lx, vz: gz * n + lz, col };
    });
    writeVoxelEditsToState(s, edits);
  });
  const view = new EngineeringView(true);
  const mode = () => view.mask.image.data[cellIndex(gx, gz) * 4 + 1];
  const packed = () => [...view.oceanColumns.readTile(gx, gz)];
  view.sync(s);
  assert.equal(mode(), OCEAN_MASK_MIXED);
  assert.deepEqual(packed(), Array.from({ length: 2 * n }, (_, i) => i % 2 ? 0xcf : 0xc0));
  assert.ok(undoInfrastructure(s));
  view.sync(s);
  assert.equal(mode(), 0);
  assert.ok(redoInfrastructure(s));
  view.sync(s);
  assert.equal(mode(), OCEAN_MASK_MIXED);
  assert.deepEqual(packed().slice(0, 2), [0xc0, 0xcf]);
  view.dispose();
});

test("queued sculpt preview replaces saved ranges on its first frame and reconciles cancel and commit", () => {
  const s = createInitialGameState("god"), infra = ensureInfrastructure(s);
  s.elements = [];
  for (let gz = 0; gz < 4; gz++) for (let gx = 0; gx < 4; gx++) {
    infra.cells[tileKey(gx, gz)] = {...getTerrainCell(s, gx, gz), elevation:.25};
  }
  infra.voxels = {"1,1": {cols:{0:{y:-1.5, m:"sand", w:"salt", wl:SEA}}}};
  const view = new EngineeringView(true);
  try {
    view.sync(s);
    const seaStart = view.oceanColumns.readTile(1,1);
    const maskStart = (view.mask.image.data as Uint8Array).slice();
    const saved = view.group.getObjectByName("Edited terrain")!
      .getObjectsByProperty("isMesh", true).filter((object): object is Mesh => object instanceof Mesh);
    const preview = () => view.group.getObjectByName("Sculpt preview");
    const previewStroke = () => {
      const session = new SculptSession(s, {kind:"hill", live:true, voxelRadius:6}, 24, 24);
      const dirty = session.dab([{vx:24,vz:24}], .06);
      assert.ok(dirty.some(tile => tile.key === "1,1"));
      view.previewSculpt(session, dirty);
      assert.equal(preview()?.children.length, 0, "a dab queues only the visual work");
      assert.deepEqual(view.mask.image.data, maskStart);
      view.animate(s, 0);
      assert.ok(preview()!.children.length > 0 && preview()!.children.length <= 6);
      assert.equal(view.mask.image.data[cellIndex(1,1) * 4 + 3], 255);
      const clipped = saved.filter(mesh => Array.isArray(mesh.material));
      assert.ok(clipped.length > 0);
      assert.ok(saved.some(mesh => mesh.visible && mesh.geometry.getAttribute("position").count > 0), "other ground stays visible");
      return session;
    };

    previewStroke();
    view.endSculptPreview();
    view.animate(s, 0);
    assert.equal(preview(), undefined);
    assert.ok(saved.every(mesh => mesh.visible && !Array.isArray(mesh.material) && !mesh.geometry.groups.length));
    assert.deepEqual(view.mask.image.data, maskStart);
    assert.deepEqual(view.oceanColumns.readTile(1,1), seaStart);

    const committed = previewStroke();
    assert.ok(commitSculpt(s, committed) >= 0);
    view.sync(s);
    view.animate(s, 0);
    assert.equal(preview(), undefined);
    const fresh = new EngineeringView(true);
    try {
      fresh.sync(s);
      assert.deepEqual(view.mask.image.data, fresh.mask.image.data);
      assert.deepEqual(view.oceanColumns.readTile(1,1), fresh.oceanColumns.readTile(1,1));
    } finally {
      fresh.dispose();
    }
  } finally {
    view.dispose();
  }
});

test("a saved river mouth meets the sea plane even when the voxel grade dips below the tide", () => {
  const s = createInitialGameState("god"), gx = 90, gz = 91, key = tileKey(gx, gz), n = VOXELS_PER_TILE;
  const infra = ensureInfrastructure(s);
  infra.cells[key] = { ...getTerrainCell(s, gx, gz), form: "river", water: "fresh", waterLevel: SEA, source: 5 };
  infra.voxels = {
    [key]: { v: 1, cols: Object.fromEntries(Array.from({length: n * n}, (_, idx): [number, VoxelColumn] => [
      idx, {y: -2, m: "sand", w: "fresh", wl: -0.98, form: idx % n < 8 ? "river" : "lake"},
    ])) },
  };
  const view = new EngineeringView(true);
  try {
    view.sync(s);
    assert.equal(view.mask.image.data[cellIndex(gx, gz) * 4 + 1], OCEAN_MASK_MIXED);
    assert.deepEqual([...view.oceanColumns.readTile(gx, gz)], Array.from({length: 2*n}, (_, i) => i % 2 ? 0xff : 0));
    const water = view.group.getObjectByName("Edited terrain")!.getObjectsByProperty("isMesh", true)
      .filter((m): m is Mesh => m instanceof Mesh && m.material instanceof ShaderMaterial);
    assert.equal(water.length, 1);
    const surface = water[0].geometry.getAttribute("position");
    let joins = 0, lower = 0;
    for (let i = 0; i < surface.count; i++) {
      assert.ok(surface.getX(i) >= gx * 4 + 2, "only the isolated lake needs a lower surface");
      if (Math.abs(surface.getY(i) - SEA) < 0.0001) joins++;
      else {
        assert.ok(Math.abs(surface.getY(i) + 0.98) < 0.0001);
        lower++;
      }
    }
    assert.ok(joins > 0 && lower > 0, "the surface joins the adjacent tide without lifting the lake");
    const saved = sampleVoxelColumn(s, gx*n, gz*n);
    assert.equal(saved.water, "fresh");
    assert.equal(saved.waterLevel, -0.98);
  } finally {
    view.dispose();
  }
});

test("a connected tidal shelf keeps its voxel water even when the parcel summary is dry", () => {
  const s = createInitialGameState("god"), gx = 90, gz = 91, n = VOXELS_PER_TILE, key = tileKey(gx, gz);
  const i = ensureInfrastructure(s);
  i.cells[key] = { ...getTerrainCell(s, gx, gz), elevation: 0.8, water: "dry", depth: 0, kind: "land" };
  i.voxels = {
    [key]: { v: 1, cols: Object.fromEntries(Array.from({ length: n * n }, (_, idx): [number, VoxelColumn] => {
      if (idx === 8 * n + 12) return [idx, { y: -2, m: "sand", w: "fresh", wl: -1 }];
      if (idx === 12 * n + 12) return [idx, { y: -2, m: "rock", w: "dry" }];
      if (Math.floor(idx / n) === 5 && idx % n < 7) return [idx, { y: -2, m: "sand", w: "dry" }];
      return [idx, { y: 1, m: "grass", w: "dry" }];
    })) },
  };
  assert.equal(sampleVoxelColumn(s, gx * n - 1, gz * n + 5).water, "salt");
  const before = i.voxels[key];
  syncVoxelPatchWaterFromCell(s, gx, gz, i.cells[key], { level: SEA, water: "salt" });
  assert.equal(sampleVoxelColumn(s, gx * n + 6, gz * n + 5).water, "salt");
  assert.equal(sampleVoxelColumn(s, gx * n + 7, gz * n + 5).water, "dry");
  assert.equal(sampleVoxelColumn(s, gx * n + 12, gz * n + 8).water, "fresh");
  assert.equal(sampleVoxelColumn(s, gx * n + 12, gz * n + 12).water, "dry");
  assert.equal(before.cols[5 * n].w, "dry", "voxel history snapshots remain unmodified");
  assert.equal(i.cells[key].water, "dry", "tile-based simulation still uses the parcel summary");
});

test("edited open water cannot retain the former foam outline in the shore transition", () => {
  const s = createInitialGameState("god");
  const key = tileKey(75, 73), highRes = GRID_SIZE * 4;
  const before = new Uint8Array(highRes * highRes);
  const tide = new Uint8Array(highRes * highRes).fill(1);
  const previousShore = ((73 - GRID_MIN) * 4 + 1) * highRes + (81 - GRID_MIN) * 4 + 1;
  before[previousShore] = Math.round((36 - 2.2) * 255 / 48);
  const farShore = ((73 - GRID_MIN) * 4 + 1) * highRes + (90 - GRID_MIN) * 4 + 1;
  before[farShore] = before[previousShore];
  ensureInfrastructure(s).voxels = { [key]: { v: 1, cols: { 0: { y: -3, m: "sand", w: "salt", wl: SEA } } } };
  const after = editedCoastline(s, before, tide);
  assert.equal(after[previousShore], 0, "drowned foam uses the new open ocean distance");
  assert.equal(after[farShore], before[farShore], "untouched shores keep their existing surf");
});

test("shore distance stays in open water across a change of water type and height", () => {
  const s = createInitialGameState("god"), gx = 90, gz = 91, key = tileKey(gx, gz);
  const n = GRID_SIZE * 4, ocean = new Uint8Array(n*n), tide = new Uint8Array(n*n).fill(1);
  ensureInfrastructure(s).voxels = {
    [key]: {v: 1, cols: Object.fromEntries(Array.from({length: VOXELS_PER_TILE ** 2}, (_, idx) =>
      [idx, {y: -2, m: "sand", w: "fresh", wl: -0.98, form: "river"}]))},
  };
  const distance = editedCoastline(s, ocean, tide);
  const row = ((gz - GRID_MIN) * 4 + 1) * n;
  const first = (gx - GRID_MIN)*4;
  assert.deepEqual([...distance.slice(row + first - 1, row + first + 5)], [0, 0, 0, 0, 0, 0]);
});

test("tidal shelves do not draw deep grid walls below the visible seabed", () => {
  const s = createInitialGameState("god"), gx = 90, gz = 91, key = tileKey(gx, gz);
  ensureInfrastructure(s);
  writeVoxelEditsToState(s, [{
    gx, gz, idx: 0, tileKey: key, vx: gx * VOXELS_PER_TILE, vz: gz * VOXELS_PER_TILE,
    col: { y: -1, m: "sand", w: "salt", wl: SEA },
  }]);
  const view = new EngineeringView(true);
  view.sync(s);
  let minimum = Infinity;
  view.group.getObjectByName("Edited terrain")?.traverse(object => {
    if (object instanceof Mesh) {
      const positions = object.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++) minimum = Math.min(minimum, positions.getY(i));
    }
  });
  assert.ok(minimum >= -2.251 && minimum < -1, `shallow skirts remain and do not extend to ${minimum}`);
  view.dispose();
});
