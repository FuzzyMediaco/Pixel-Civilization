import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../src/game/catalog";
import { cloneEditableGameState, rememberBuildingEdit } from "../src/game/constructionHistory";
import { COURTYARD_VILLA_ID } from "../src/game/courtyardVilla";
import { editIsland, islandEditDelta, islandSpatialLookup } from "../src/game/islandEdit";
import { rememberCityEdit, undoIslandEdit } from "../src/game/islandHistory";
import { ParcelOccupancy } from "../src/game/parcelOccupancy";
import { buildOccupancyMap, createInitialGameState, getTrafficLoadMap, planGroupRelocation, planRelocation,
  recomputeConnectivityAndMetrics, removePlacedElements, type GameState, type PlacedElement } from "../src/game/simulation";
import { beginSculpt, commitSculpt, commitSculptReplay, ensureInfrastructure, getTerrainCell, markInfrastructureChanged } from "../src/game/terrain";

test("off-thread sculpt replay matches the exact live samples, cost and undo", () => {
  const base = createInitialGameState("god");
  const tool = { kind: "raise", voxelRadius: 8, strength: 1, live: true } as const;
  const start = { vx: 8, vz: 8 };
  const session = beginSculpt(base, tool, start.vx, start.vz);
  if ("reason" in session) assert.fail(session.reason);
  const dabs = [
    { path: [start], dt: .12, limit: 4 },
    { path: [start, { vx: 11, vz: 12 }, { vx: 15, vz: 14 }], dt: .15, limit: 4 },
    { path: [{ vx: 15, vz: 14 }, { vx: 16, vz: 15 }], dt: .12, limit: 4 },
  ];
  for (const { path, dt, limit } of dabs) session.dab(path, dt, limit);
  const replay = structuredClone(session.replay(start, dabs));
  const local = structuredClone(base), worker = structuredClone(base);
  const cost = commitSculpt(local, session);
  assert.ok(cost >= 0);
  assert.deepEqual(commitSculptReplay(worker, replay), { ok: true, cost });
  const withoutStamps = (state: GameState) => {
    const { stamp, coastlineStamp, ...terrain } = state.infrastructure!;
    assert.ok(stamp && coastlineStamp);
    return { ...state, infrastructure: terrain };
  };
  assert.deepEqual(withoutStamps(worker), withoutStamps(local));
  assert.deepEqual(undoIslandEdit(worker), undoIslandEdit(local));
  assert.deepEqual(withoutStamps(worker), withoutStamps(local));
});

function site(id: string, defId: string, gx: number, gz: number): PlacedElement {
  const [spanX, spanZ] = getStandardFootprintForLevel(ELEMENT_BY_ID[defId], 1);
  return {id, defId, gx, gz, spanX, spanZ, rotation: 0, level: 1, variant: 0, connected: false,
    hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, disrepair: false,
    onFire: false, animProgress: 0, animKind: "place"};
}

test("parcel lookup preserves last-winner overlap, excluded villa corners and canonical order", () => {
  const villa = site("villa", COURTYARD_VILLA_ID, 4, 4);
  const ground = {...site("water", "canals", 8, 1), spanX: 3};
  const deck = site("deck", "bridges", 8, 1);
  const house = site("home", "house", 3, 4);
  let current = [villa, ground, deck, house];
  const index = new ParcelOccupancy(current);
  assert.deepEqual([...index.occupancy()], [...buildOccupancyMap(current)]);
  const ignore = new Set([deck.id]);
  assert.equal(index.occupancy(ignore).get("8,1"), ground);
  assert.deepEqual([...index.occupancy(ignore)], [...buildOccupancyMap(current, ignore)]);

  deck.gx = 5;
  index.upsert(deck);
  index.remove(house.id);
  const added = site("work", "shops", 1, 0);
  index.upsert(added);
  current = [villa, ground, deck, added];
  assert.deepEqual([...index.occupancy()], [...buildOccupancyMap(current)]);
  assert.equal(index.byId("deck"), deck);
  assert.equal(index.occupancy().get("8,1"), ground);
});

test("drafts keep a plain published snapshot and describe revisions against their exact base", () => {
  const initial = createInitialGameState("god");
  initial.elements = [site("house", "house", 0, 0), site("near", "shops", 3, 0), site("road", "roads", 1, 0)];
  const first = editIsland(initial, draft => { draft.timeOfDay = 14; });
  assert.equal(first.state.elements, initial.elements);
  assert.equal(first.state.economy, initial.economy);
  assert.deepEqual(first.delta.changed, []);
  assert.equal(islandEditDelta(first.state, initial), first.delta);
  assert.equal(islandEditDelta(first.state, structuredClone(initial)), undefined);
  assert.deepEqual(structuredClone(first.state), first.state);
  assert.equal(Object.hasOwn(Object.getOwnPropertyDescriptor(first.state, "elements")!, "value"), true);

  const second = editIsland(first.state, draft => {
    const house = draft.elements[0];
    house.gx = 2;
    house.variant = 2;
    house.christmasDecorated = true;
    house.exteriorLighting = "lit";
    draft.elements.pop();
    const infra = ensureInfrastructure(draft);
    infra.cells["2,0"] = {...getTerrainCell(draft, 2, 0), elevation: 2};
    markInfrastructureChanged(infra, true);
  });
  assert.equal(first.state.elements[0].gx, 0);
  assert.equal(second.state.elements[1], first.state.elements[1]);
  assert.deepEqual(second.delta.changed.map(el => el.id), ["house"]);
  assert.deepEqual(second.delta.removed, ["road"]);
  assert.deepEqual(second.delta.workTiles, ["2,0"]);
  assert.ok(second.delta.tiles.includes("0,0") && second.delta.tiles.includes("1,0"));
  assert.ok(second.delta.neighbors.includes("near"));
  assert.equal(second.delta.terrainChanged, true);
  assert.equal(second.delta.networkChanged, true);
  assert.equal(second.delta.global, false);
  assert.equal(islandEditDelta(second.state, initial), undefined);
  assert.equal(islandSpatialLookup(second.state).byId("house"), second.state.elements[0]);

  const terrainBefore = structuredClone(second.state.infrastructure);
  assert.throws(() => editIsland(second.state, draft => {
    draft.elements[0].edgeOverrides = {left: "closed"};
    draft.infrastructure!.cells["2,0"].elevation = 12;
    throw new Error("cancel edit");
  }), /cancel edit/);
  assert.equal(second.state.elements[0].edgeOverrides, undefined);
  assert.deepEqual(second.state.infrastructure, terrainBefore);

  const reordered = editIsland(second.state, draft => { draft.elements.unshift(site("restored", "canals", 0, 0)); });
  assert.equal(reordered.delta.global, true);
  assert.equal(reordered.delta.networkChanged, true);
  const restyled = editIsland(second.state, draft => { draft.elements[0].variant = 0; });
  assert.equal(restyled.delta.networkChanged, false);
  assert.deepEqual(restyled.delta.workTiles, []);
});

test("indexed group and individual placement produce the same results as full occupancy", () => {
  const world = createInitialGameState("god");
  const home = site("home", "house", 0, 0), store = site("shop", "shops", 2, 0);
  world.elements = [home, store, site("road", "roads", 1, 0), site("park", "park", 4, 1)];
  const lookup = new ParcelOccupancy(world.elements);
  for (let gx = -2; gx <= 5; gx++) for (let gz = -2; gz <= 4; gz++) {
    assert.deepEqual(planRelocation(world, home, gx, gz, lookup), planRelocation(world, home, gx, gz));
    assert.deepEqual(planGroupRelocation(world, [store.id, home.id], gx, gz, lookup),
      planGroupRelocation(world, [store.id, home.id], gx, gz));
  }
});

test("randomized edits, network splits, earthworks and undo preserve full city math and charges", context => {
  context.mock.method(Date, "now", () => 1_800_000_000_000);
  context.mock.method(Math, "random", () => .25);
  let seed = 173;
  const random = (size: number) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % size;
  let current = createInitialGameState("god");
  current.population = 475;
  const lots = ["house", "shops", "gardens", "wells", "farm_houses", "fields", "police_departments", "small_townhouses", "coal_powerplants"].filter(id => ELEMENT_BY_ID[id]);
  for (let x = -10; x <= 10; x++) {
    current.elements.push(site("road-" + x, "roads", x, 0));
    if (x % 2 === 0) current.elements.push(site("lot-" + x, lots[Math.abs(x) % lots.length], x, 1));
    if (x % 3 === 0) current.elements.push(site("field-" + x, "fields", x, -2));
  }
  recomputeConnectivityAndMetrics(current);
  const journal = (before: GameState, after: GameState, label: string) => {
    rememberBuildingEdit(before, after, label);
    rememberCityEdit(before, after, label);
  };
  for (let step = 0; step < 72; step++) {
    const target = current.elements[random(current.elements.length)]?.id;
    const action = Math.floor(random(200) / 25), x = random(21) - 10, z = random(7) - 3;
    const type = lots[random(lots.length)], label = `Edit ${step}`;
    const operation = (draft: GameState, full: boolean) => {
      const el = draft.elements.find(site => site.id === target);
      const removedRoad = "road-" + x;
      if (action === 0 && el) el.rotation = (el.rotation + 1) % 4;
      if (action === 1 && el) { el.gx = x; el.gz = z; }
      if (action === 2 && el) { el.level = 2; el.variant = (el.variant + 1) % 4; }
      if (action === 3) {
        if (draft.elements.some(el => el.id === removedRoad)) removePlacedElements(draft, new Set([removedRoad]));
        else draft.elements.push(site(removedRoad, "roads", x, 0));
      }
      if (action === 4 && el) { el.edgeOverrides = {front: "closed"}; el.disrepair = !el.disrepair; }
      if (action === 5) {
        draft.elements.push(site(`new-${step}`, type, x, z));
        draft.money -= 5;
      }
      if (action === 6) {
        const infra = ensureInfrastructure(draft), cell = getTerrainCell(draft, x, z);
        infra.cells[`${x},${z}`] = {...cell, elevation: cell.elevation + .25};
        markInfrastructureChanged(infra, true);
      }
      if (action === 7 && step % 2 === 0) undoIslandEdit(draft, "building");
      recomputeConnectivityAndMetrics(draft, {forceFullLayout: full});
    };
    const before = structuredClone(current);
    const expected = cloneEditableGameState(current);
    const optimized = editIsland(current, draft => operation(draft, false), {journal: (old, next) => journal(old, next, label)});
    const actualTraffic = [...getTrafficLoadMap(optimized.state)];
    operation(expected, true);
    journal(current, expected, label);
    assert.deepEqual(current, before, `base changed during ${label}`);
    assert.deepEqual(optimized.state, expected, label);
    assert.deepEqual(actualTraffic, [...getTrafficLoadMap(expected)], `traffic for ${label}`);
    current = optimized.state;
  }
});
