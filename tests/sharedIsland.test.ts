import assert from "node:assert/strict";
import test from "node:test";
import { applySharedCommand, sharedWorld } from "../src/game/sharedIsland";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { planConstruction } from "../src/game/simulation";
import { createExampleWorld } from "../src/game/exampleWorlds";
import { lineKey } from "../src/game/mobility";
import { trainFor } from "../src/game/railOperations";

test("two players cannot occupy the same parcel and rejected edits leave the accepted city intact", () => {
  const original=sharedWorld("god");
  const point=[...Array(15)].map((_,i)=>({gx:i,gz:0})).find(p=>planConstruction(original,ELEMENT_BY_ID.house,p.gx,p.gz,1,0).valid)!;
  assert.ok(point);
  const command={kind:"place" as const,defId:"house",level:1,rotation:0,points:[point]};
  const created=applySharedCommand(original,command,()=>"house-one");
  assert.equal(created.state.elements.length,original.elements.length+1);
  assert.throws(()=>applySharedCommand(created.state,command,()=>"house-two"));
  assert.equal(created.state.elements.at(-1)?.id,"house-one");
  assert.ok(created.undoable);
  const sculpted=applySharedCommand(created.state,{kind:"sculpt",tool:"raise",points:[{gx:4,gz:4}],radius:0});
  assert.equal(sculpted.undoable,true);
  assert.equal(sculpted.undoKind,"terrain");
  assert.equal(applySharedCommand(sculpted.state,{kind:"undo",scope:"terrain"}).state.elements.length,created.state.elements.length);
  assert.equal(applySharedCommand(created.state,{kind:"undo"}).state.elements.length,original.elements.length);
});

test("an invalid second road tile cannot commit the first tile", () => {
  const island=sharedWorld("god");
  const initial=island.elements.length;
  assert.throws(()=>applySharedCommand(island,{kind:"place",defId:"roads",level:1,rotation:0,points:[{gx:0,gz:0},{gx:45,gz:45}]}));
  assert.equal(island.elements.length,initial);
});

test("copying preserves the original world and the shared mode", () => {
  const original=sharedWorld("survival");
  const copied=sharedWorld("survival",structuredClone(original));
  assert.equal(copied.mode,"survival");
  assert.equal(copied.money,original.money);
  assert.throws(()=>sharedWorld("real",original),/unsupported game data/);
  const paused=applySharedCommand(copied,{kind:"speed",value:0}).state;
  assert.equal(paused.playSpeed,0);
  assert.notEqual(original,paused);
});

test("a room copies expanded Villa variants with a separate island identity", () => {
  const original = sharedWorld("god");
  const point = { gx: 4, gz: 4 };
  const villa = applySharedCommand(original, {
    kind: "place", defId: "courtyard_villa", level: 15, rotation: 0, variant: 7, points: [point],
  }).state;
  const copy = sharedWorld("god", villa);
  assert.notEqual(copy.islandId, villa.islandId);
  assert.deepEqual(copy.elements.map(el => [el.defId, el.level, el.variant]), [["courtyard_villa", 15, 7]]);
  assert.equal(copy.constructionHistory?.length, 0);
  const reskinned = applySharedCommand(copy, { kind: "style", ids: [copy.elements[0]!.id], choice: { kind: "set", variant: 5 } });
  assert.equal(reskinned.state.elements[0]!.variant, 5);
  assert.equal(copy.elements[0]!.variant, 7);
});

test("a Real room starter builds a street and a connected house using its starting treasury", () => {
  const blank = sharedWorld("real");
  const started = sharedWorld("real", undefined, "starter");
  assert.equal(blank.elements.length, 0);
  assert.ok(started.money < blank.money);
  assert.equal(started.elements.filter(el => el.defId === "roads").length, 3);
  assert.ok(started.elements.find(el => el.defId === "house")?.connected);
  assert.throws(() => applySharedCommand(started, { kind: "weather", patch: { weather: "storm" } }), /God mode/);
});

test("stale or hostile settings cannot bypass validated terrain operations", () => {
  const room = sharedWorld("real");
  assert.throws(() => applySharedCommand(room, { kind: "works", tool: { kind: "mountain", voxelRadius: 64 }, points: [{ gx: 0, gz: 0 }] }), /stage/i);
  assert.throws(() => applySharedCommand(room, { kind: "works", tool: { kind: "bridge", height: -10 }, points: [{ gx: 0, gz: 0 }] }), /positive/);
  assert.throws(() => applySharedCommand(room, { kind: "works", tool: { kind: "paint", voxelRadius: 1024 }, points: [{ gx: 0, gz: 0 }] }), /settings/);
  assert.throws(() => applySharedCommand(room, { kind: "works", tool: { kind: "paint", precision: "voxel" }, points: [{ gx: 0, gz: 0, vx: 1 }] }), /sculpt point/);
  assert.equal(room.infrastructure, undefined);
});

test("room delta updates terrain tiles and site order, leaving the prior snapshot intact", async () => {
  const { makeSharedPatch, applySharedPatch } = await import("../src/game/sharedPatch");
  const publicSnapshot = (state: ReturnType<typeof sharedWorld>) => {
    const copy = structuredClone(state);
    delete copy.constructionHistory;
    if (copy.infrastructure) {
      copy.infrastructure.undo = [];
      delete copy.infrastructure.redo;
    }
    return JSON.parse(JSON.stringify(copy)) as typeof copy;
  };
  const before = publicSnapshot(sharedWorld("god", undefined, "starter"));
  const after = publicSnapshot(applySharedCommand(before, {
    kind: "works",
    tool: { kind: "raise", precision: "voxel", voxelRadius: 2 },
    points: [{ gx: 4, gz: 4, vx: 71, vz: 71 }],
  }).state);
  assert.ok(after.infrastructure?.voxels);
  const patch = makeSharedPatch(before, after);
  assert.ok(patch.infrastructure?.tables.voxels);
  assert.equal(patch.elements, undefined);
  const received = applySharedPatch(before, JSON.parse(JSON.stringify(patch)));
  assert.deepEqual(received, after);
  assert.deepEqual(applySharedPatch(received, makeSharedPatch(after, before)), before);
  const shortened = publicSnapshot(applySharedCommand(received, { kind: "demolish", id: received.elements[0]!.id }).state);
  const demolition = makeSharedPatch(received, shortened);
  assert.deepEqual(demolition.elements?.remove, [received.elements[0]!.id]);
  assert.deepEqual(applySharedPatch(received, demolition), shortened);
});

test("live room Sculpt uses the guarded solo gesture and restores it as one terrain edit", () => {
  const island = sharedWorld("god");
  const result = applySharedCommand(island, {
    kind: "live-sculpt", tool: { kind: "raise", voxelRadius: 8, strength: 1, live: true },
    dabs: Array.from({ length: 30 }, () => ({ path: [{ vx: 72, vz: 72 }], dt: 0.1 })),
  });
  assert.ok(Object.keys(result.state.infrastructure?.voxels ?? {}).length > 0);
  assert.equal(result.state.infrastructure?.undo.length, 1);
  assert.equal(result.undoKind, "terrain");
  assert.equal(island.infrastructure, undefined);
  const undone = applySharedCommand(result.state, { kind: "undo", scope: "terrain" });
  assert.equal(Object.keys(undone.state.infrastructure?.voxels ?? {}).length, 0);
  assert.equal(applySharedCommand(undone.state, { kind: "redo", scope: "terrain" }).state.infrastructure?.undo.length, 1);

  const poor = sharedWorld("real");
  poor.money = 4;
  assert.throws(() => applySharedCommand(poor, {
    kind: "live-sculpt", tool: { kind: "raise", voxelRadius: 8 },
    dabs: [{ path: [{ vx: 72, vz: 72 }], dt: 0.3 }],
  }), /money/i);
  assert.equal(poor.money, 4);
  assert.equal(poor.infrastructure, undefined);
});

test("a God room preserves the View slider range and exact inspector levels", () => {
  const state = sharedWorld("god", undefined, "starter");
  const edited = applySharedCommand(state, {
    kind: "weather", patch: { weather: "storm", weatherIntensity: 1.5, windSpeed: 2.5, timeOfDay: 21 },
  }).state;
  assert.equal(edited.weatherIntensity, 1.5);
  assert.equal(edited.windSpeed, 2.5);
  assert.equal(edited.timeOfDay, 21);
  const id = edited.elements.find(el => el.defId === "house")!.id;
  const raised = applySharedCommand(edited, { kind: "level", id, level: 2 }).state;
  assert.equal(raised.elements.find(el => el.id === id)?.level, 2);
  assert.equal(applySharedCommand(raised, { kind: "level", id, level: 1 }).state.elements.find(el => el.id === id)?.level, 1);
});

test("shared rail editing updates the saved service through the solo rail rules", () => {
  const city = createExampleWorld("switchyard-city", "god");
  const train = city.mobility?.lines.find(line => line.mode === "rail");
  assert.ok(train);
  const formation = { ...trainFor(train), name: "Shared valley express" };
  const edit = { kind: "rail-edit" as const, line: lineKey(train), stops: train.stops, formation };
  const result = applySharedCommand(city, edit);
  assert.equal(result.label, "Updated railway service");
  assert.equal(result.state.mobility!.lines.find(line => line.id === train.id)?.rail?.name, formation.name);
  assert.notEqual(train.rail?.name, formation.name);
  assert.throws(() => applySharedCommand(city, { ...edit, formation: { ...formation, frequency: -5 } }), /valid train formation/);
});
