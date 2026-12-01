import assert from "node:assert/strict";
import test from "node:test";
import { OutdoorStroke } from "../src/game/outdoorBrush";
import { applySharedCommand, type SharedCommand } from "../src/game/sharedIsland";
import { makeSharedPatch, applySharedPatch } from "../src/game/sharedPatch";
import { createInitialGameState, recomputeConnectivityAndMetrics, type GameState } from "../src/game/simulation";
import { previewLandformFit } from "../src/game/terrain";
import { sampleVoxelColumn } from "../src/game/voxelTerrain";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

const edit = (state: GameState, command: SharedCommand) => applySharedCommand(state, command, () => "site").state;
const place = (defId: string, level = 1) => edit(createInitialGameState("god"), {
  kind: "place", defId, level, rotation: 0, variant: 0, points: [{ gx: 0, gz: 0 }],
});
const changeLevel = (state: GameState, level: number) => edit(state, { kind: "level", id: "site", level });
const vx = 7, vz = 7;
const sample = (state: GameState) => sampleVoxelColumn(state, vx, vz);

test("landforms change their physical profile at the same footprint and return to the original basin on downgrade", () => {
  const low = place("ponds"), middle = changeLevel(low, 2), high = changeLevel(middle, 5);
  assert.equal(low.elements[0].spanX, middle.elements[0].spanX);
  assert.ok(sample(middle).elevation < sample(low).elevation);
  const bed = (state: GameState) => Math.min(...Object.values(state.infrastructure?.voxels ?? {})
    .flatMap(tile => Object.values(tile.cols).map(column => column.y)));
  assert.ok(bed(high) < bed(middle));
  assert.ok(high.elements[0].spanX > low.elements[0].spanX);
  const down = changeLevel(high, 1);
  assert.deepEqual(sample(down), sample(low));
  assert.equal(down.elements[0].gx, low.elements[0].gx);
  assert.equal(down.elements[0].gz, low.elements[0].gz);
  assert.deepEqual(edit(high, { kind: "undo" }).infrastructure?.voxels, middle.infrastructure?.voxels);
  assert.equal(edit(high, { kind: "undo" }).elements[0].level, 2);
});

test("growth keeps a later paint stroke and the same recorded ownership survives save and room deltas", () => {
  const low = place("lakes");
  const painted = edit(low, { kind: "works", tool: {
    kind: "paint", precision: "voxel", material: "snow", voxelRadius: 1,
  }, points: [{ gx: 0, gz: 0, vx, vz }] });
  const original = painted.infrastructure!.voxels!["0,0"].cols[119];
  assert.equal(original.p, 1);
  const grown = changeLevel(painted, 5);
  assert.deepEqual(grown.infrastructure!.voxels!["0,0"].cols[119], original);
  const saved = readWorldFile(serializeWorld("Sculpt lake", grown))[0].state;
  assert.deepEqual(saved.elements[0].landformGround, JSON.parse(JSON.stringify(grown.elements[0].landformGround)));
  const received = applySharedPatch(painted, makeSharedPatch(painted, grown));
  assert.deepEqual(received.elements[0].landformGround, grown.elements[0].landformGround);
  assert.deepEqual(received.infrastructure?.voxels, grown.infrastructure?.voxels);
});

test("legacy repair previews physical ground, validates the proposed footprint and records one Undo", () => {
  const stale = place("ponds");
  delete stale.elements[0].landformGround;
  stale.elements[0].level = 5;
  const savedGround = structuredClone(stale.infrastructure?.voxels);
  const fit = previewLandformFit(stale, stale.elements[0]);
  assert.ok(fit && fit.tiles.length > 0);
  assert.deepEqual(stale.infrastructure?.voxels, savedGround);
  assert.throws(() => edit(stale, { kind: "fit-landform", id: "site", expected: "stale" }), /ground has changed/);
  const command = { kind: "fit-landform", id: "site", expected: fit.expected } as const;
  const repaired = edit(stale, command);
  assert.deepEqual(repaired.infrastructure?.voxels, fit.draft.infrastructure?.voxels);
  assert.ok(sample(repaired).elevation < sample(stale).elevation);
  const restored = edit(repaired, { kind: "undo" });
  assert.deepEqual(restored.infrastructure?.voxels, savedGround);
  assert.equal(restored.elements[0].landformGround, undefined);
  assert.deepEqual(edit(restored, command).elements[0].landformGround, repaired.elements[0].landformGround);
});

test("a roadless park, planted grove, and actual Sculpt relief all contribute recreation", () => {
  const park = place("park");
  assert.ok((park.metrics.offRoadLeisure ?? 0) > 0);
  assert.ok(park.metrics.recreationSupply >= (park.metrics.offRoadLeisure ?? 0));
  const before = createInitialGameState("god");
  const grove = new OutdoorStroke(before, { kind: "plant_brush", plant: "weeping_willow", voxelRadius: 12 });
  grove.dab([{ vx: 7, vz: 7 }], before.money);
  assert.ok(grove.commit(before));
  recomputeConnectivityAndMetrics(before);
  assert.ok((before.metrics.brushLeisure ?? 0) > 0);
  const ridge = edit(before, { kind: "works", tool: {
    kind: "mountain", precision: "voxel", voxelRadius: 12, strength: 1.6,
  }, points: [{ gx: 3, gz: 3, vx: 55, vz: 55 }] });
  assert.ok((ridge.metrics.sculptedLeisure ?? 0) > 0);
  assert.equal(ridge.metrics.brushLeisure, before.metrics.brushLeisure);
  assert.ok(ridge.metrics.recreationSupply > before.metrics.recreationSupply);
});
