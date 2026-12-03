import assert from "node:assert/strict";
import test from "node:test";
import { modeSaveRecords } from "../src/game/activeIsland";
import {
  IslandCheckpointDecoder, IslandCheckpointEncoder, type AutosaveSnapshot,
} from "../src/game/islandAutosaveProtocol";
import { namedIslandSaveRecords } from "../src/game/saveSlots";
import { createInitialGameState, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure } from "../src/game/terrain";

function site(id: string): PlacedElement {
  return {
    id, defId: "house", gx: 0, gz: 0, spanX: 1, spanZ: 1, level: 1, variant: 0, rotation: 0,
    connected: false, onFire: false, disrepair: false, hasPoliceCover: false, hasFireCover: false,
    nuisancePenalty: 0, maintTimerSec: 0, animKind: "place", animProgress: 0,
  };
}

function send(encoder: IslandCheckpointEncoder, decoder: IslandCheckpointDecoder, sequence: number, snapshot: AutosaveSnapshot) {
  const checkpoint = encoder.prepare(snapshot);
  assert.equal(decoder.receive(structuredClone({ kind: "begin", sequence, base: encoder.base, header: checkpoint.header })), undefined);
  for (const entry of checkpoint.delta) {
    assert.equal(decoder.receive(structuredClone({ kind: "entries", sequence, entries: [entry] })), undefined);
  }
  const result = decoder.receive({ kind: "encode", sequence });
  assert(result?.kind === "saved");
  encoder.accept(sequence, checkpoint.next);
  return { result, delta: checkpoint.delta };
}

function terrain(y: number) {
  return { v: 1 as const, cols: { 1: { y, m: "rock" as const, w: "dry" as const } } };
}

function stroke(order: number, label: string) {
  return { order, label, before: [], after: [], removed: [], added: [], cost: 0 };
}

test("checkpoint deltas preserve the existing mode and named-island save formats", context => {
  context.mock.method(Date, "now", () => 1800000000000);
  const state = createInitialGameState("god");
  state.elements = [site("one"), site("two")];
  const works = ensureInfrastructure(state);
  works.voxels = { "2,3": terrain(.25), "0,0": terrain(.5) };
  works.undo = [stroke(1, "First")];
  works.redo = [stroke(2, "Second")];
  const encoder = new IslandCheckpointEncoder();
  const decoder = new IslandCheckpointDecoder();
  const original = send(encoder, decoder, 1, { state });
  const mode = modeSaveRecords(state);
  assert.equal(original.result.data, JSON.stringify(mode.value));
  assert.deepEqual(original.result.pointers, mode.pointers);
  assert.equal(original.result.key, mode.key);
  assert.equal(original.delta.length, 6);

  state.elements[1].animProgress = .5;
  delete works.voxels["2,3"];
  works.voxels["9,8"] = terrain(.75);
  works.undo = [works.redo[0]];
  works.redo = [];
  const named = { index: 0, name: "Harbor study" };
  const next = send(encoder, decoder, 2, { state, named });
  const slot = namedIslandSaveRecords(named.index, named.name, state);
  assert.equal(next.result.data, JSON.stringify(slot.value));
  assert.deepEqual(next.result.pointers, slot.pointers);
  assert.equal(next.result.key, slot.key);
  assert.deepEqual(next.delta.map(([key]) => key), ["element/1", "voxel/9,8"]);

  delete works.voxels;
  const removed = send(encoder, decoder, 3, { state });
  assert.equal(removed.delta.length, 0);
  assert.equal(removed.result.data, JSON.stringify(modeSaveRecords(state).value));
});

test("mutable records are captured with the header, even if they change while patches travel", () => {
  const state = createInitialGameState("god");
  state.elements = [site("flat"), { ...site("nested"), waterUnderlay: site("foundation") }];
  const works = ensureInfrastructure(state);
  works.voxels = { "0,0": terrain(1) };
  const encoder = new IslandCheckpointEncoder();
  const decoder = new IslandCheckpointDecoder();
  const before = JSON.parse(JSON.stringify(modeSaveRecords(state).value));
  const checkpoint = encoder.prepare({ state });
  decoder.receive(structuredClone({ kind: "begin", sequence: 1, base: 0, header: checkpoint.header }));
  state.elements[0].rotation = 2;
  state.elements[1].waterUnderlay!.rotation = 3;
  works.voxels["0,0"] = terrain(2);
  state.activePlaySec += 1;
  decoder.receive(structuredClone({ kind: "entries", sequence: 1, entries: checkpoint.delta }));
  const completed = decoder.receive({ kind: "encode", sequence: 1 });
  assert(completed?.kind === "saved");
  assert.deepEqual(JSON.parse(completed.data), before);
});

test("checkpoint decoding cannot use a missing, stale, or interrupted revision", () => {
  const state = createInitialGameState("god");
  state.elements.push(site("one"));
  const encoder = new IslandCheckpointEncoder();
  const decoder = new IslandCheckpointDecoder();
  const checkpoint = encoder.prepare({ state });
  decoder.receive(structuredClone({ kind: "begin", sequence: 1, base: 0, header: checkpoint.header }));
  assert.equal(decoder.receive({ kind: "encode", sequence: 1 })?.kind, "failed");
  assert.equal(decoder.receive(structuredClone({ kind: "begin", sequence: 2, base: 1, header: checkpoint.header }))?.kind, "failed");
  const valid = send(encoder, decoder, 3, { state });
  assert.equal(valid.result.sequence, 3);
  assert.equal(decoder.receive({ kind: "encode", sequence: 2 })?.kind, "failed");
});
