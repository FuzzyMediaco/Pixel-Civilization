import assert from "node:assert/strict";
import { test } from "node:test";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { createInitialGameState, planConstruction, planRelocation, type PlacedElement } from "../src/game/simulation";
import { worksToolFor } from "../src/game/sculptTools";
import {
  AQUEDUCT_TILE_COST, applyAqueductEdit, applyInfrastructureStroke, aqueductEndpoints,
  aqueductPorts, aqueductRunAt, aqueductRunInfo, aqueductSelectionFingerprint, conduitLevel, hydraulics,
  planAqueductEdit, planInfrastructureStroke, redoInfrastructure, toolStageAccess, undoInfrastructure,
} from "../src/game/terrain";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

const point = (gx: number, gz = 0) => ({ gx, gz });
const channel = worksToolFor("aqueduct");

test("adjacent channels at unrelated heights stay separate and removal preserves the other channel", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city, { ...channel, height: 2 }, [point(-2), point(1)]).valid);
  assert.ok(applyInfrastructureStroke(city, { ...channel, height: 9 }, [point(5), point(2)]).valid);
  const selected = aqueductRunAt(city, 1, 0, "network")!;
  assert.equal(selected.length, 4);
  assert.equal(aqueductPorts(city.infrastructure!.conduits, 1, 0), 8);
  assert.ok(applyAqueductEdit(city, selected, { kind: "remove" }).valid);
  assert.equal(Object.keys(city.infrastructure!.conduits).length, 4);
  assert.ok(city.infrastructure!.conduits["2,0"].height > 8);
  assert.ok(undoInfrastructure(city));
  assert.equal(Object.keys(city.infrastructure!.conduits).length, 8);
});

test("junctions separate editable sections, and only true endpoints can anchor Extend", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city, channel, [point(-2), point(2)]).valid);
  assert.ok(applyInfrastructureStroke(city, channel, [point(0), point(0,2)]).valid);
  assert.deepEqual(aqueductRunAt(city, 0, 0, "section"), ["0,0"]);
  assert.deepEqual(aqueductRunAt(city, 1, 0, "section"), ["1,0","2,0"]);
  assert.deepEqual(aqueductEndpoints(city, ["1,0"]), []);
  assert.deepEqual(aqueductEndpoints(city, ["1,0","2,0"]), [point(2)]);
  const anchored = planInfrastructureStroke(city, { ...channel, aqueductAnchor: point(0) }, [point(0),point(0,-2)]);
  assert.match(anchored.reason, /endpoint/);
  const remote = planInfrastructureStroke(city, { ...channel, aqueductAnchor: point(2) }, [point(5),point(7)]);
  assert.match(remote.reason, /Start on or beside/);
});

test("extension preserves its anchor datum, finish, level and outlet and charges only additions", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city, { ...channel, upgradeLevel: 4, style: 2, outlet: "south" }, [point(-2),point(2)]).valid);
  const before = { ...city.infrastructure!.conduits["2,0"] };
  city.mode = "real";
  city.highestStageReached = 100;
  const balance = city.money;
  const plan = applyInfrastructureStroke(city, { ...channel, height: 9, aqueductAnchor: point(2) }, [point(3),point(4)]);
  assert.equal(plan.valid,true,plan.reason);
  assert.equal(plan.aqueduct?.newTiles,2);
  assert.equal(plan.aqueduct?.reusedTiles,1);
  assert.equal(plan.cost,2*AQUEDUCT_TILE_COST);
  assert.equal(city.money,balance-plan.cost);
  const anchor = city.infrastructure!.conduits["2,0"];
  assert.deepEqual({ ...anchor, ports: before.ports },before);
  const addition = city.infrastructure!.conduits["3,0"];
  assert.equal(addition.height,Number((anchor.height-.04).toFixed(3)));
  assert.equal(addition.style,2);
  assert.equal(addition.upgradeLevel,1);
  assert.ok(undoInfrastructure(city));
  assert.equal(city.money,balance);
  assert.deepEqual(city.infrastructure!.conduits["2,0"],before);
});

test("upgrades validate funds, change only selected tiers, and can round-trip with undo and paid redo", () => {
  const city = createInitialGameState("real");
  city.highestStageReached = 100;
  assert.ok(applyInfrastructureStroke(city,channel,[point(0),point(2)]).valid);
  city.money = AQUEDUCT_TILE_COST-1;
  const before = structuredClone(city.infrastructure!.conduits);
  const stalled = applyAqueductEdit(city, ["1,0"], { kind: "level", delta: 1 });
  assert.equal(stalled.valid,false);
  assert.equal(stalled.cost,AQUEDUCT_TILE_COST);
  assert.deepEqual(city.infrastructure!.conduits,before);
  city.money++;
  assert.ok(applyAqueductEdit(city, ["1,0"], { kind: "level", delta: 1 }).valid);
  assert.equal(city.money,0);
  assert.deepEqual(Object.values(city.infrastructure!.conduits).map(conduitLevel),[1,2,1]);
  assert.ok(undoInfrastructure(city));
  assert.equal(city.money,AQUEDUCT_TILE_COST);
  const reopened = readWorldFile(serializeWorld("Upgrade",city))[0].state;
  assert.ok(redoInfrastructure(reopened));
  assert.equal(reopened.money,0);
  assert.equal(conduitLevel(reopened.infrastructure!.conduits["1,0"]),2);
  assert.ok(applyAqueductEdit(reopened, ["1,0"], { kind: "level", delta: -1 }).valid);
  assert.equal(reopened.money,0);
});

test("shifting a route respects bridge clearance without changing the grade", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city,{kind:"bridge",mode:"road",shape:"arch",height:4},[point(-3),point(3)]).valid);
  assert.ok(applyInfrastructureStroke(city,{...channel,height:9},[point(0,-2),point(0,2)]).valid);
  const route = aqueductRunAt(city,0,0)!;
  const ducts = city.infrastructure!.conduits;
  const original = route.map(key=>ducts[key].height);
  const forecast = planAqueductEdit(city,route,{kind:"shift",delta:-20});
  assert.ok(forecast.valid,forecast.reason);
  assert.ok(applyAqueductEdit(city,route,{kind:"shift",delta:-20}).valid);
  const offsets = route.map((key,index)=>Number((ducts[key].height-original[index]).toFixed(3)));
  assert.equal(new Set(offsets).size,1);
  assert.ok(ducts["0,0"].height > city.infrastructure!.spans["0,0"].deck+.8);
  assert.equal(ducts["0,0"].height,forecast.changes.get("0,0")?.height);
});

test("redo refuses an aqueduct through a newly built House and keeps the edit recoverable", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city,channel,[point(0)]).valid);
  assert.ok(undoInfrastructure(city));
  assert.ok(planConstruction(city,ELEMENT_BY_ID.house,0,0,1,0).valid);
  const house: PlacedElement = {
    id:"roof-blocker",defId:"house",gx:0,gz:0,spanX:1,spanZ:1,rotation:0,level:1,variant:0,
    connected:false,hasPoliceCover:false,hasFireCover:false,nuisancePenalty:0,maintTimerSec:0,
    disrepair:false,onFire:false,animProgress:1,animKind:"place",
  };
  city.elements.push(house);
  assert.equal(redoInfrastructure(city),false);
  assert.equal(city.infrastructure!.conduits["0,0"],undefined);
  city.elements.pop();
  assert.ok(redoInfrastructure(city));
});

test("construction and relocation respect the same clearance as aqueduct placement", () => {
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city,channel,[point(0)]).valid);
  assert.match(planConstruction(city,ELEMENT_BY_ID.house,0,0,1,0).reason ?? "",/aqueduct/);
  assert.ok(planConstruction(city,ELEMENT_BY_ID.roads,0,0,1,0).valid);
  assert.ok(planConstruction(city,ELEMENT_BY_ID.wells,0,0,1,0).valid);
  const house = {id:"moving-house",defId:"house",gx:3,gz:0,spanX:1,spanZ:1,rotation:0} as PlacedElement;
  city.elements.push(house);
  assert.match(planRelocation(city,house,0,0).reason ?? "",/aqueduct/);
  assert.ok(planRelocation(city,house,4,0).valid);
});

test("Auto grades away from the active well, and the scope counts only delivered city water", () => {
  const city = createInitialGameState("god");
  const site = (defId: string, gx: number): PlacedElement => ({
    id: defId, defId, gx, gz: 0, spanX: 1, spanZ: 1, level: 1, variant: 0, rotation: 0, connected: true,
    hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, disrepair: false,
    onFire: false, animProgress: 0, animKind: "place",
  });
  const house = site("house", -1);
  city.elements = [site("wells", 3), house];
  const preview = planInfrastructureStroke(city, channel, [point(0), point(2)]);
  assert.ok(preview.valid, preview.reason);
  assert.ok(preview.aqueduct!.heights[2] > preview.aqueduct!.heights[0]);
  assert.ok(applyInfrastructureStroke(city, channel, preview.aqueduct!.route).valid);
  const keys = aqueductRunAt(city, 2, 0, "network")!;
  const run = aqueductRunInfo(city, keys);
  assert.equal(run.flowingTiles, 3);
  assert.equal(run.water, 12);
  assert.equal(run.water, hydraulics(city).potableDelivery);
  assert.equal(aqueductRunInfo(city, ["2,0"]).water, 0, "intake flow counts as delivery only at the outlet");
  house.connected = false;
  assert.equal(aqueductRunInfo(city, keys).water, 0, "unconnected recipients do not contribute to city water");
  assert.equal(aqueductRunInfo(city, keys).flowingTiles, 3);
});

test("legacy ports remain discoverable, fingerprints are stable, and the build gate stays at Stage 27", () => {
  for (const mode of ["real","survival","idle","manager"] as const)
    assert.equal(toolStageAccess(createInitialGameState(mode),channel),27);
  const city = createInitialGameState("god");
  assert.ok(applyInfrastructureStroke(city,channel,[point(0),point(3)]).valid);
  const ducts = city.infrastructure!.conduits;
  for (const duct of Object.values(ducts)) {
    delete duct.ports;
    delete duct.upgradeLevel;
  }
  const keys = aqueductRunAt(city,0,0)!;
  assert.equal(keys.length,4);
  const fingerprint = aqueductSelectionFingerprint(city,keys);
  assert.equal(aqueductSelectionFingerprint(city,[...keys].reverse()),fingerprint);
  assert.ok(fingerprint.length < 48);
  assert.ok(applyAqueductEdit(city,["1,0"],{kind:"outlet",outlet:"east"}).valid);
  assert.notEqual(aqueductSelectionFingerprint(city,keys),fingerprint);
});

test("the canonical replay path preserves explicit edges when a drawing revisits a tile", () => {
  const city = createInitialGameState("god");
  const sketch = [point(0),point(2),point(2,2),point(0,2),point(0),point(-1)];
  const preview = planInfrastructureStroke(city,channel,sketch);
  assert.ok(preview.valid,preview.reason);
  assert.ok(preview.aqueduct!.route.length > preview.points.length);
  assert.ok(applyInfrastructureStroke(city,channel,preview.aqueduct!.route).valid);
  assert.equal(city.infrastructure!.conduits["0,0"].ports,2|4|8);
});
