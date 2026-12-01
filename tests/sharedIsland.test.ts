import assert from "node:assert/strict";
import test from "node:test";
import { applySharedCommand, sharedWorld } from "../src/game/sharedIsland";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { planConstruction } from "../src/game/simulation";
import { createExampleWorld } from "../src/game/exampleWorlds";
import { lineKey } from "../src/game/mobility";
import { trainFor } from "../src/game/railOperations";
import { aqueductRunAt, aqueductSelectionFingerprint, type AqueductScope } from "../src/game/terrain";
import { makeSharedPatch, applySharedPatch } from "../src/game/sharedPatch";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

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
    delete copy.cityHistory;
    delete copy.undoOrder;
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

test("shared aqueduct strokes compact 2D samples and check the actual tile route length", () => {
  const state = sharedWorld("god");
  const tool = { kind: "aqueduct", level: true, height: 3, style: 2, upgradeLevel: 3 } as const;
  const denseSamples = Array.from({ length: 193 }, (_, n) => ({
    gx: 4 + Math.floor(n / 16), gz: 8, vx: 64 + n, vz: 128,
  }));
  const result = applySharedCommand(state, { kind: "works", tool, points: denseSamples });
  assert.equal(result.undoKind, "terrain");
  assert.equal(Object.keys(result.state.infrastructure!.conduits).length, 13);
  assert.equal(result.state.infrastructure!.conduits["4,8"].upgradeLevel, 3);
  assert.equal(result.state.infrastructure!.undo.length, 1);
  assert.throws(() => applySharedCommand(state, {
    kind: "works", tool, points: [{ gx: -96, gz: -96 }, { gx: 95, gz: 95 }],
  }), /shorter aqueduct route/);
  assert.throws(() => applySharedCommand(state, {
    kind: "works", tool: { ...tool, height: -8 }, points: [{ gx: 0, gz: 0 }],
  }), /positive height/);
  assert.equal(state.infrastructure, undefined);
});

test("a shared aqueduct extension guards the inspected selection and preserves its saved fields", () => {
  const tool = { kind: "aqueduct", level: true, height: 3, style: 1, upgradeLevel: 3 } as const;
  const initial = applySharedCommand(sharedWorld("god"), {
    kind: "works", tool, points: [{ gx: 1, gz: 3 }, { gx: 3, gz: 3 }],
  }).state;
  const selected = (world: typeof initial, scope: AqueductScope, gx = 1, gz = 3) => {
    const keys = aqueductRunAt(world, gx, gz, scope)!;
    return { kind: "aqueduct", gx, gz, scope, expected: aqueductSelectionFingerprint(world, keys) } as const;
  };
  const original = selected(initial, "network");
  const extended = applySharedCommand(initial, {
    kind: "works", tool: { ...tool, aqueductAnchor: { gx: 3, gz: 3 }, height: undefined, style: 2, upgradeLevel: 2 },
    points: [{ gx: 4, gz: 3 }, { gx: 5, gz: 3 }],
  }).state;
  assert.equal(Object.keys(extended.infrastructure!.conduits).length, 5);
  assert.equal(extended.infrastructure!.conduits["3,3"].style, 1);
  assert.equal(extended.infrastructure!.conduits["5,3"].style, 2);
  assert.throws(() => applySharedCommand(extended, { ...original, action: "remove" }), /aqueduct changed/);
  const upgraded = applySharedCommand(extended, { ...selected(extended, "segment"), action: "level", delta: 1 }).state;
  assert.equal(upgraded.infrastructure!.conduits["1,3"].upgradeLevel, 4);
  assert.equal(upgraded.infrastructure!.conduits["2,3"].upgradeLevel, 3);

  const styled = applySharedCommand(upgraded, { ...selected(upgraded, "segment"), action: "style", style: 3 }).state;
  const shifted = applySharedCommand(styled, { ...selected(styled, "segment"), action: "shift", delta: 0.5 }).state;
  assert.equal(shifted.infrastructure!.conduits["1,3"].height, styled.infrastructure!.conduits["1,3"].height + 0.5);
  const capped = applySharedCommand(shifted, { ...selected(shifted, "segment"), action: "outlet", outlet: "cap" }).state;
  const committed = capped.infrastructure!.conduits["1,3"];
  assert.equal(committed.outlet, "cap");
  assert.equal(committed.style, 3);
  assert.equal(committed.upgradeLevel, 4);
  const before = (world: typeof capped) => {
    const { constructionHistory, ...copy } = world;
    return { ...copy, infrastructure: { ...copy.infrastructure!, undo: [], redo: undefined } };
  };
  const patch = JSON.parse(JSON.stringify(makeSharedPatch(before(extended), before(capped))));
  assert.deepEqual(applySharedPatch(before(extended), patch).infrastructure?.conduits, capped.infrastructure?.conduits);
  assert.deepEqual(readWorldFile(serializeWorld("Aqueduct", capped))[0].state.infrastructure?.conduits, capped.infrastructure?.conduits);
  assert.deepEqual(sharedWorld("god", capped).infrastructure?.conduits, capped.infrastructure?.conduits);

  const removed = applySharedCommand(capped, { ...selected(capped, "segment"), action: "remove" }).state;
  assert.equal(Object.keys(removed.infrastructure!.conduits).length, 4);
  assert.equal(removed.infrastructure!.conduits["1,3"], undefined);
  const undone = applySharedCommand(removed, { kind: "undo", scope: "terrain" }).state;
  assert.deepEqual(undone.infrastructure!.conduits, capped.infrastructure!.conduits);
  const redone = applySharedCommand(undone, { kind: "redo", scope: "terrain" }).state;
  assert.deepEqual(redone.infrastructure!.conduits, removed.infrastructure!.conduits);
});

test("shared God facility controls retain their existing target and range rules", () => {
  const original = sharedWorld("god");
  const room = applySharedCommand(original, {
    kind: "place", defId: "wells", level: 1, points: [{ gx: 4, gz: 4 }], rotation: 0,
  }, () => "well").state;
  const result = applySharedCommand(room, { kind: "facility", id: "well", key: "pressure", value: 17.5 });
  assert.equal(result.state.infrastructure?.facilities?.well?.pressure, 17.5);
  assert.equal(result.undoKind, "city");
  const restored = applySharedCommand(result.state, {kind: "undo"}).state;
  assert.equal(restored.infrastructure?.facilities?.well?.pressure, undefined);
  assert.throws(() => applySharedCommand(room, { kind: "facility", id: "well", key: "pressure", value: 45 }), /0 to 40/);
  assert.throws(() => applySharedCommand(room, { kind: "facility", id: "well", key: "fill", value: 20 }), /storage amount/);
  assert.throws(() => applySharedCommand(sharedWorld("real"), { kind: "facility", id: "well", key: "pressure", value: 10 }), /God mode/);
});

test("bulk aqueduct edits apply to exactly the reviewed tiles and undo as one edit", () => {
  const tool = {kind:"aqueduct", level:true, height:4, style:1} as const;
  const original = applySharedCommand(sharedWorld("god"), {
    kind:"works", tool, points:[{gx:1,gz:3},{gx:5,gz:3}],
  }).state;
  const keys = ["2,3","4,3"];
  const selected = (world: typeof original) => ({
    kind:"aqueduct" as const, keys, expected:aqueductSelectionFingerprint(world,keys),
  });
  const before = structuredClone(original.infrastructure!.conduits);
  const styled = applySharedCommand(original, {...selected(original),action:"style",style:3});
  assert.equal(styled.undoKind,"terrain");
  for (const [key,duct] of Object.entries(styled.state.infrastructure!.conduits)) {
    assert.deepEqual(duct, keys.includes(key) ? {...before[key],style:3} : before[key]);
  }
  assert.throws(() => applySharedCommand(styled.state, {...selected(original),action:"remove"}), /aqueduct changed/);
  assert.throws(() => applySharedCommand(styled.state, {...selected(styled.state),keys:["02,3"],action:"remove"}), /existing aqueduct tiles/);
  const shifted = applySharedCommand(styled.state, {...selected(styled.state),action:"shift",delta:.5});
  for (const key of keys) assert.equal(shifted.state.infrastructure!.conduits[key].height,before[key].height+.5);
  const upgraded = applySharedCommand(shifted.state, {...selected(shifted.state),action:"level",delta:1}).state;
  assert.equal(upgraded.infrastructure!.conduits["2,3"].upgradeLevel,2);
  assert.equal(upgraded.infrastructure!.conduits["4,3"].upgradeLevel,2);
  assert.equal(upgraded.infrastructure!.conduits["3,3"].upgradeLevel,1);
  const removed = applySharedCommand(upgraded, {...selected(upgraded),action:"remove"});
  assert.equal(removed.undoable,true);
  assert.deepEqual(Object.keys(removed.state.infrastructure!.conduits),["1,3","3,3","5,3"]);
  assert.equal(removed.state.infrastructure!.conduits["3,3"].ports,0);
  const restored = applySharedCommand(removed.state,{kind:"undo",scope:"terrain"}).state;
  assert.deepEqual(restored.infrastructure!.conduits,upgraded.infrastructure!.conduits);
  assert.deepEqual(original.infrastructure!.conduits,before);
});

test("manual aqueduct connections survive room patches, exact-selection guards and world transfer", () => {
  const original = applySharedCommand(sharedWorld("god"), {kind:"works",
    tool:{kind:"aqueduct", height:3, level:true, aqueductIntake:{end:"start", setting:{kind:"tile", side:3}}},
    points:[{gx:1,gz:3},{gx:5,gz:3}],
  }).state;
  const keys = ["5,3"];
  const selected = {kind:"aqueduct", keys, expected:aqueductSelectionFingerprint(original, keys), action:"connection"} as const;
  assert.throws(() => applySharedCommand(original, {...selected, role:"intake", setting:"cap"}), /valid aqueduct action/);
  const outlet = {kind:"spill", side:1} as const;
  const changed = applySharedCommand(original, {...selected, role:"discharge", setting:outlet});
  assert.equal(changed.undoKind, "terrain");
  const patched = applySharedPatch(original, makeSharedPatch(original, changed.state));
  assert.deepEqual(patched.infrastructure!.conduits["5,3"].discharge, outlet);
  assert.throws(() => applySharedCommand(patched, {...selected, role:"discharge", setting:"closed"}), /aqueduct changed/);
  const [copy] = readWorldFile(serializeWorld("Aqueduct connections", patched));
  assert.deepEqual(copy.state.infrastructure!.conduits["1,3"].intake, {kind:"tile", side:3});
  assert.deepEqual(copy.state.infrastructure!.conduits["5,3"].discharge, outlet);
  const house = applySharedCommand(changed.state, {kind:"undo", scope:"terrain"});
  assert.deepEqual(house.state.infrastructure!.conduits, original.infrastructure!.conduits);
});
