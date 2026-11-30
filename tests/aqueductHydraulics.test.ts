import assert from "node:assert/strict";
import test from "node:test";
import { computeHeatmapCells, createInitialGameState, recomputeConnectivityAndMetrics, type PlacedElement } from "../src/game/simulation";
import { advanceReservoirs, applyAqueductEdit, applyInfrastructureStroke, aqueductIntakeReader, aqueductIntakesAt, ensureInfrastructure, getTerrainCell, hydraulics, hydroHead, markInfrastructureChanged, readWaterService, redoInfrastructure, setFacilityControl, undoInfrastructure } from "../src/game/terrain";

const point = (gx: number, gz = 0) => ({ gx, gz });
const city = () => {
  const state = createInitialGameState("god");
  state.elements = [];
  state.weather = "sunny";
  return state;
};
const site = (defId: string, gx: number, gz = 0): PlacedElement => ({
  id: defId, defId, gx, gz, spanX: 1, spanZ: 1, level: 1, variant: 0, rotation: 0, connected: true,
  hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, disrepair: false,
  onFire: false, animProgress: 0, animKind: "place",
});

test("manual terminals take only the picked source and send all flow to the picked destination", () => {
  const state = city();
  const well = site("wells", -1), other = {...site("wells", 0, -1), id: "other-well", level: 2};
  const farm = site("farms", 4), otherFarm = {...site("farms", 2, -1), id: "other-farm"};
  state.elements = [well, other, farm, otherFarm];
  assert.ok(applyInfrastructureStroke(state, {kind:"aqueduct", height: 2, level: true}, [point(0), point(3)]).valid);
  const change = (key: string, edit: Parameters<typeof applyAqueductEdit>[2]) => {
    const result = applyAqueductEdit(state, [key], edit);
    assert.ok(result.valid, result.reason);
  };
  change("0,0", {kind:"connection", role:"intake", setting:{kind:"facility", side:3, id:well.id}});
  change("3,0", {kind:"connection", role:"discharge", setting:{kind:"facility", side:1, id:farm.id}});
  assert.deepEqual([...hydraulics(state).withdrawals], [[well.id, 12]]);
  assert.equal(readWaterService(state, farm).irrigation, 12);
  assert.equal(readWaterService(state, otherFarm).irrigation, 0);
  assert.equal(hydraulics(state).runs.get("0,0")?.inlet, 3);
  assert.equal(hydraulics(state).runs.get("3,0")?.target, farm.id);
  change("3,0", {kind:"connection", role:"discharge", setting:"closed"});
  assert.equal(readWaterService(state, farm).irrigation, 0);
  assert.ok(undoInfrastructure(state));
  assert.equal(readWaterService(state, farm).irrigation, 12);
  assert.ok(redoInfrastructure(state));
  assert.equal(readWaterService(state, farm).irrigation, 0);
  assert.ok(undoInfrastructure(state));
  state.elements = [well, other, otherFarm];
  assert.equal(hydraulics(state).withdrawals.size, 0);
  assert.match(hydraulics(state).runs.get("3,0")?.reason ?? "", /destination is no longer here/);
  change("3,0", {kind:"connection", role:"discharge", setting:{kind:"spill", side:2}});
  assert.equal(hydraulics(state).runs.get("3,0")?.target, "spill:3,1");
  change("0,0", {kind:"connection", role:"intake", setting:"auto"});
  assert.ok(hydraulics(state).withdrawals.has(other.id));
});

test("a picked side can use a basin that the automatic intake deduplicated from another side", () => {
  const state = city();
  const infra = ensureInfrastructure(state);
  for (const [gx, gz, source] of [[0,-1,9],[1,-1,0],[1,0,0]]) {
    infra.cells[`${gx},${gz}`] = {...getTerrainCell(state, gx, gz), water:"fresh", form:"river", depth: 1,
      elevation: 1.5, waterLevel: 2.5, source};
  }
  const read = aqueductIntakeReader(state);
  assert.equal(read(0, 0).find(candidate => candidate.rate > 0)?.side, 0);
  assert.equal(read(0, 0, {kind:"water", side:1}).find(candidate => candidate.rate > 0)?.side, 1);
});

test("route review can reverse auto grade and connect a well to the exact chosen spill tile", () => {
  const state = city();
  const well = site("wells", 4);
  state.elements = [well];
  const route = applyInfrastructureStroke(state, {kind:"aqueduct", level:true,
    aqueductIntake:{end:"finish", setting:{kind:"facility", side:1, id:well.id}},
    aqueductDischarge:{end:"start", setting:{kind:"spill", side:3}},
  }, [point(0), point(3)]);
  assert.ok(route.valid, route.reason);
  assert.ok(state.infrastructure!.conduits["3,0"].height > state.infrastructure!.conduits["0,0"].height);
  assert.equal(hydraulics(state).runs.get("0,0")?.target, "spill:-1,0");
  assert.equal(hydraulics(state).withdrawals.get(well.id), 12);
});

test("fit restores flow downhill on an existing reversed run and can be undone in one edit", () => {
  const state = city();
  const well = site("wells", 4);
  state.elements = [well];
  assert.ok(applyInfrastructureStroke(state, {kind:"aqueduct", level:true, height:3}, [point(0), point(3)]).valid);
  const ducts = state.infrastructure!.conduits, original = Object.values(ducts).map(duct => duct.height);
  assert.ok(applyAqueductEdit(state, ["3,0"], {kind:"connection", role:"intake", setting:{kind:"facility", side:1, id:well.id}}).valid);
  assert.ok(applyAqueductEdit(state, ["0,0"], {kind:"connection", role:"discharge", setting:{kind:"spill", side:3}}).valid);
  assert.equal(hydraulics(state).withdrawals.size, 0);
  const fit = applyAqueductEdit(state, Object.keys(ducts), {kind:"fit"});
  assert.ok(fit.valid, fit.reason);
  assert.equal(hydraulics(state).withdrawals.get(well.id), 12);
  assert.equal(hydraulics(state).runs.get("0,0")?.target, "spill:-1,0");
  assert.ok(undoInfrastructure(state));
  assert.deepEqual(Object.values(ducts).map(duct => duct.height), original);
  assert.deepEqual(ducts["0,0"].discharge, {kind:"spill", side:3});
});

for (const length of [3, 12]) test(`a closed ${length}-tile run retains water at the intake without creating drinking water`, () => {
  const state = city();
  assert.ok(applyInfrastructureStroke(state, { kind: "spring", depth: 1, flow: 12 }, [point(-1)]).valid);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2, level: true }, [point(0), point(length - 1)]).valid);
  const last = `${length - 1},0`;
  const infra = state.infrastructure!;
  infra.conduits[last].outlet = "cap";
  markInfrastructureChanged(infra);
  recomputeConnectivityAndMetrics(state);
  const h = hydraulics(state);
  assert.equal(h.runs.get("0,0")?.filled, true);
  assert.equal(h.runs.get(last)?.flow, 0);
  assert.equal(h.withdrawals.size, 0);
  assert.equal(h.potableDelivery, 0);
  assert.equal(state.metrics.waterSupply, 0);
  const layer = computeHeatmapCells(state, "flow");
  assert.ok(layer.find(tile => tile.gx === 0 && tile.gz === 0)!.score > 0);
  assert.equal(layer.find(tile => tile.gx === length - 1 && tile.gz === 0)!.score, -1);
});

test("a standing pond requires a powered pump and uphill segments stop its pressurized delivery", () => {
  const state = city();
  assert.ok(applyInfrastructureStroke(state, { kind: "pond", depth: 1 }, [point(-1, 1)]).valid);
  const infra = ensureInfrastructure(state);
  infra.conduits = { "0,0": { height: 2, outlet: "auto", style: 0, ports: 2 }, "1,0": { height: 2, outlet: "east", style: 0, ports: 8 } };
  assert.ok(aqueductIntakesAt(state, -1, 0).some(intake => intake.rate === 0 && intake.reason?.includes("Standing water")));
  assert.equal(hydraulics(state).runs.get("0,0")?.flow, 0);
  state.elements.push(site("water_pumping_station", -1));
  assert.equal(hydraulics(state, false).runs.get("0,0")?.flow, 0);
  assert.equal(hydraulics(state, true).runs.get("0,0")?.flow, 12);
  infra.conduits["1,0"].height = 3;
  markInfrastructureChanged(infra);
  assert.equal(hydraulics(state).runs.get("0,0")?.flow, 0);
  assert.equal(hydraulics(state).runs.get("1,0")?.flow, 0);
});

test("adjacent irrigation and treatment divide a finite spring without counting raw water as potable", () => {
  const state = city();
  assert.ok(applyInfrastructureStroke(state, { kind: "spring", depth: 1, flow: 12 }, [point(-1)]).valid);
  const infra = ensureInfrastructure(state);
  infra.conduits = {
    "0,0": { height: 2, outlet: "auto", style: 0, ports: 6 },
    "1,0": { height: 1, outlet: "east", style: 0, ports: 8 },
    "0,1": { height: 1, outlet: "south", style: 0, ports: 1 },
  };
  const farm = site("farms", 0, 2), plant = site("water_treatment_plant", 2);
  state.elements.push(farm, plant);
  recomputeConnectivityAndMetrics(state);
  const hydro = hydraulics(state);
  assert.equal(readWaterService(state, farm).irrigation, 6);
  assert.equal(readWaterService(state, farm).potable, 0);
  assert.equal(readWaterService(state, plant).potable, 6);
  assert.equal(hydro.potableDelivery, plant.connected ? 6 : 0);
  assert.equal(hydro.runs.get("0,0")?.downstream, 6);
  assert.equal([...hydro.withdrawals.values()].reduce((sum, rate) => sum + rate, 0), 12);
});

test("higher receiving water stays dry at the outlet and disconnected reaches cannot give dam head", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const pool = (x: number, z: number, elevation: number, source = 0) => {
    infra.cells[`${x},${z}`] = { ...getTerrainCell(state, x, z), form: "river", water: "fresh", kind: "water", elevation, depth: 1, waterLevel: elevation + 1, source };
  };
  pool(-1, 0, 4, 12);
  pool(-1, 1, 4);
  pool(1, 0, 0);
  pool(1, 1, 0);
  assert.equal(hydroHead(state, site("hydro_electric_power_plants", 0)), 0);
  pool(3, 0, 4);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2 }, [point(0), point(2)]).valid);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2, outlet: "east" }, [point(2)]).valid);
  assert.equal(hydraulics(state).runs.get("2,0")?.waterOutlets, undefined);
  assert.equal(hydraulics(state).channels.get("3,0"), undefined);
});

test("withdrawal lowers a reservoir by the delivered volume and stops when it runs out", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const reservoir = site("municipal_reservoir", -1), farm = site("farms", 3);
  state.elements.push(reservoir, farm);
  infra.storage[reservoir.id] = 2;
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2 }, [point(0), point(2)]).valid);
  assert.equal(readWaterService(state, farm).irrigation, 12);
  advanceReservoirs(state, 2);
  assert.equal(infra.storage[reservoir.id], 1.4);
  advanceReservoirs(state, 10);
  assert.equal(infra.storage[reservoir.id], 0);
  assert.equal(readWaterService(state, farm).irrigation, 0);
  assert.equal(hydraulics(state).potableDelivery, 0);
});

test("an explicit reservoir outlet keeps filling instead of reversing its own flow", () => {
  const state = city();
  const reservoir = site("municipal_reservoir", 3);
  state.elements.push(reservoir);
  assert.ok(applyInfrastructureStroke(state, { kind: "spring", depth: 1, flow: 12 }, [point(-1)]).valid);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2, level: true, outlet: "east" }, [point(0), point(2)]).valid);
  advanceReservoirs(state, 2);
  assert.ok(Math.abs(readWaterService(state, reservoir).stored - 0.6) < 0.000001);
  assert.equal(readWaterService(state, reservoir).freshwater, 12);
  assert.equal(hydraulics(state).withdrawals.has(reservoir.id), false);
  advanceReservoirs(state, 2);
  assert.ok(Math.abs(readWaterService(state, reservoir).stored - 1.2) < 0.000001);
});

test("branches rejoining a narrower outlet only withdraw the delivered flow", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const storage = site("municipal_reservoir", -1, 0), farm = site("farms", 2, 2);
  storage.level = 5;
  state.elements.push(storage, farm);
  infra.storage[storage.id] = 50;
  infra.conduits = {
    "0,0": {height: 4, ports: 6, style: 0, outlet: "auto", upgradeLevel: 5},
    "1,0": {height: 3, ports: 12, style: 0, outlet: "auto", upgradeLevel: 5},
    "0,1": {height: 3, ports: 3, style: 0, outlet: "auto", upgradeLevel: 5},
    "1,1": {height: 2, ports: 13, style: 0, outlet: "auto"},
    "1,2": {height: 1, ports: 1, style: 0, outlet: "east"},
  };
  const water = hydraulics(state);
  assert.equal(readWaterService(state, farm).irrigation, 12);
  assert.equal(water.runs.get("0,0")?.flow, 12);
  assert.equal(water.runs.get("1,1")?.flow, 12);
  assert.equal(water.withdrawals.get(storage.id), 12);
  advanceReservoirs(state, 2);
  assert.ok(Math.abs(infra.storage[storage.id] - 49.4) < 0.000001);
});


test("stable works reuse the solver across snapshots but power, fire and occupancy still invalidate flow", () => {
  const state = city(), infra = ensureInfrastructure(state);
  const pump = site("water_pumping_station", -1), farm = site("farms", 3);
  state.elements.push(pump, farm);
  assert.ok(applyInfrastructureStroke(state, { kind: "pond", depth: 1 }, [point(-1, 1)]).valid);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2 }, [point(0), point(2)]).valid);
  const before = hydraulics(state);
  const view = { ...state, elements: state.elements.map(element => ({ ...element })) };
  assert.equal(hydraulics(view), before);
  assert.equal(before.services.get(farm.id)?.irrigation, 12);
  assert.equal(hydraulics(view, false).runs.get("0,0")?.flow, 0);
  view.elements[0].onFire = true;
  assert.equal(hydraulics(view).runs.get("0,0")?.flow, 0);
  view.elements[0].onFire = false;
  view.elements[1].gx += 1;
  assert.equal(hydraulics(view).services.get(farm.id), undefined);
  const copiedWorks = { ...view, infrastructure: { ...infra, conduits: {} } };
  assert.equal(hydraulics(copiedWorks).runs.size, 0);
});

test("the shared solver reflects exact storage and changes to a God-mode held volume", () => {
  const state = city();
  const reservoir = site("municipal_reservoir", 3);
  state.elements.push(reservoir);
  assert.ok(applyInfrastructureStroke(state, { kind: "spring", depth: 1, flow: 12 }, [point(-1)]).valid);
  assert.ok(applyInfrastructureStroke(state, { kind: "aqueduct", height: 2, level: true, outlet: "east" }, [point(0), point(2)]).valid);
  setFacilityControl(state, reservoir.id, "heldStorage", 10.25);
  advanceReservoirs(state, 2);
  const first = hydraulics(state);
  assert.equal(first.services.get(reservoir.id)?.stored, 10.25);
  setFacilityControl(state, reservoir.id, "heldStorage", 10.3);
  advanceReservoirs(state, 2);
  const next = { ...state, elements: state.elements.map(element => ({ ...element })) };
  const second = hydraulics(next);
  assert.notEqual(second, first);
  assert.equal(second.services.get(reservoir.id)?.stored, 10.3);
});
