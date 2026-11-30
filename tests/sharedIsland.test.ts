import assert from "node:assert/strict";
import test from "node:test";
import { applySharedCommand, sharedWorld } from "../src/game/sharedIsland";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { planConstruction } from "../src/game/simulation";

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
