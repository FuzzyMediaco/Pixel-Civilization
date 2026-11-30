import test from "node:test";
import assert from "node:assert/strict";
import { createInitialGameState, type GameState } from "../src/game/simulation";
import {
  AQUEDUCT_RISE,
  applyInfrastructureStroke,
  aqueductRunAt,
  aqueductRunInfo,
  beginSculptGesture,
  canRedoInfrastructure,
  endSculptGesture,
  redoInfrastructure,
  removeAqueductRun,
  requiredToolStage,
  sculptDab,
  shiftAqueductRun,
  styleAqueductRun,
  undoInfrastructure,
  type InfrastructureTool,
} from "../src/game/terrain";
import { sampleVoxelColumn, VOXELS_PER_TILE } from "../src/game/voxelTerrain";
import { DEFAULT_BRUSH, landToolFor, worksToolFor } from "../src/game/sculptTools";

const line = (x0: number, z0: number, x1: number, z1: number) => {
  const out = [];
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  for (let i = 0; i <= n; i++) out.push({ gx: Math.round(x0 + ((x1 - x0) * i) / n), gz: Math.round(z0 + ((z1 - z0) * i) / n) });
  return out;
};
const centre = (gx: number, gz: number) => ({ vx: gx * VOXELS_PER_TILE + 8, vz: gz * VOXELS_PER_TILE + 8 });
const god = () => {
  const s = createInitialGameState("god");
  s.elements = [];
  return s;
};
function stroke(s: GameState, tool: InfrastructureTool, at: { vx: number; vz: number }, dabs = 1, stamp = false) {
  const g = beginSculptGesture(s, tool, at.vx, at.vz);
  if ("reason" in g) return g;
  for (let n = 0; n < dabs; n++) sculptDab(s, g, [at], stamp);
  endSculptGesture(s, g);
  return g;
}

test("a live raise stroke rises smoothly from its rim with no step at the edge", () => {
  const s = god();
  const at = centre(4, 4);
  const before = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  stroke(s, landToolFor("raise", DEFAULT_BRUSH), at, 12);
  const mid = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  assert.ok(mid > before, "the centre rises");
  // Walk out from the centre: the ground never climbs going outwards, and the rim meets the old ground.
  let last = Infinity;
  for (let r = 0; r <= 20; r++) {
    const h = sampleVoxelColumn(s, at.vx + r, at.vz).elevation;
    assert.ok(h <= last + 0.26, "no ledge at " + r);
    last = h;
  }
  const rim = sampleVoxelColumn(s, at.vx + 16, at.vz).elevation;
  assert.ok(rim - before <= 0.25, "the rim stays at the old ground");
});

test("holding a brush keeps building up, and slopes stay walkable", () => {
  const s = god();
  const at = centre(-4, 6);
  stroke(s, landToolFor("raise", DEFAULT_BRUSH), at, 4);
  const low = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  stroke(s, landToolFor("raise", DEFAULT_BRUSH), at, 20);
  const high = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  assert.ok(high > low, "more dabs build higher");
  for (let r = 0; r < 16; r++) {
    const a = sampleVoxelColumn(s, at.vx + r, at.vz).elevation, b = sampleVoxelColumn(s, at.vx + r + 1, at.vz).elevation;
    assert.ok(Math.abs(a - b) <= 0.5, "grass slope relaxes between voxels at " + r);
  }
});

test("a whole gesture undoes and redoes as one step", () => {
  const s = god();
  const at = centre(2, -6);
  const before = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  stroke(s, landToolFor("raise", DEFAULT_BRUSH), at, 10);
  const raised = sampleVoxelColumn(s, at.vx, at.vz).elevation;
  assert.ok(undoInfrastructure(s));
  assert.equal(sampleVoxelColumn(s, at.vx, at.vz).elevation, before);
  assert.ok(canRedoInfrastructure(s));
  assert.ok(redoInfrastructure(s));
  assert.equal(sampleVoxelColumn(s, at.vx, at.vz).elevation, raised);
  assert.ok(!canRedoInfrastructure(s));
});

test("small land brushes open at Stage 1 in Real mode, large ones and shapes wait", () => {
  const small = landToolFor("raise", { ...DEFAULT_BRUSH, size: "s" });
  const large = landToolFor("raise", { ...DEFAULT_BRUSH, size: "l" });
  assert.equal(requiredToolStage(small), 1);
  assert.equal(requiredToolStage(landToolFor("smooth", { ...DEFAULT_BRUSH, size: "fine" })), 1);
  assert.ok(requiredToolStage(large) > 1);
  assert.ok(requiredToolStage(landToolFor("mountain", { ...DEFAULT_BRUSH, size: "s" })) > 1);
  const real = createInitialGameState("real");
  real.highestStageReached = 1;
  const locked = beginSculptGesture(real, landToolFor("mountain", DEFAULT_BRUSH), 0, 0);
  assert.ok("reason" in locked && /Stage/.test(locked.reason));
  assert.ok(!("reason" in beginSculptGesture(real, small, 0, 0)));
});

test("Real mode sculpting charges once per new tile and stops when the money runs out", () => {
  const s = createInitialGameState("real");
  s.highestStageReached = 1;
  s.money = 1_000_000;
  const tool = landToolFor("raise", { ...DEFAULT_BRUSH, size: "s" });
  const at = centre(0, 8);
  const g = beginSculptGesture(s, tool, at.vx, at.vz);
  assert.ok(!("reason" in g));
  sculptDab(s, g, [at]);
  const first = g.cost;
  assert.ok(first > 0);
  sculptDab(s, g, [at]);
  sculptDab(s, g, [at]);
  assert.equal(g.cost, first, "dabbing the same tiles again is free");
  s.money = 0;
  sculptDab(s, g, [centre(6, 8)]);
  assert.ok(g.stopped);
  endSculptGesture(s, g);
});

test("stamping a hill and a pond shapes the ground on a single tap", () => {
  const s = god();
  const hill = centre(-8, -8);
  const flat = sampleVoxelColumn(s, hill.vx, hill.vz).elevation;
  stroke(s, landToolFor("hill", DEFAULT_BRUSH), hill, 1, true);
  assert.ok(sampleVoxelColumn(s, hill.vx, hill.vz).elevation > flat + 0.5);
  const pond = centre(8, -8);
  stroke(s, landToolFor("pond", DEFAULT_BRUSH), pond, 1, true);
  assert.ok(sampleVoxelColumn(s, pond.vx, pond.vz).depth > 0);
});

function aqueductCity() {
  const s = god();
  applyInfrastructureStroke(s, { kind: "mountain", precision: "voxel", voxelRadius: 16, height: 3 }, line(-6, -2, -6, 2));
  applyInfrastructureStroke(s, { kind: "spring" }, [{ gx: -6, gz: 0 }]);
  assert.ok(applyInfrastructureStroke(s, { ...worksToolFor("aqueduct"), height: 3 }, line(-5, 0, 8, 0)).valid);
  return s;
}

test("an aqueduct run is found from any tile and can be raised, lowered and restyled for free", () => {
  const s = aqueductCity();
  const keys = aqueductRunAt(s, 3, 0)!;
  assert.equal(keys.length, 14);
  assert.deepEqual(aqueductRunAt(s, 8, 0)!.sort(), [...keys].sort());
  const money = s.money;
  const rise = aqueductRunInfo(s, keys).rise;
  assert.ok(shiftAqueductRun(s, keys, 2));
  assert.ok(Math.abs(aqueductRunInfo(s, keys).rise - (rise + 2)) < 0.01);
  assert.ok(shiftAqueductRun(s, keys, -1));
  assert.ok(styleAqueductRun(s, keys, 2));
  assert.equal(aqueductRunInfo(s, keys).style, 2);
  assert.equal(s.money, money, "editing a run you own is free");
  // Clamped to the allowed clearance at both ends.
  shiftAqueductRun(s, keys, 100);
  assert.ok(aqueductRunInfo(s, keys).rise <= AQUEDUCT_RISE.max + 0.01);
  shiftAqueductRun(s, keys, -100);
  assert.ok(aqueductRunInfo(s, keys).rise >= AQUEDUCT_RISE.min - 0.01);
});

test("a run set too high for its source says how far to lower it", () => {
  const s = aqueductCity();
  const keys = aqueductRunAt(s, 0, 0)!;
  shiftAqueductRun(s, keys, 100);
  const info = aqueductRunInfo(s, keys);
  assert.ok(!info.flowing);
  assert.ok(info.tooHighBy > 0);
  assert.match(info.status, /lower it by/);
});

test("removing a run clears every tile and undo brings it back", () => {
  const s = aqueductCity();
  const keys = aqueductRunAt(s, 0, 0)!;
  assert.ok(removeAqueductRun(s, keys));
  assert.equal(Object.keys(s.infrastructure!.conduits).length, 0);
  assert.ok(undoInfrastructure(s));
  assert.equal(Object.keys(s.infrastructure!.conduits).length, keys.length);
});

test("Remove in Build → Works clears works and leaves the ground alone", () => {
  const s = aqueductCity();
  const ground = sampleVoxelColumn(s, centre(2, 0).vx, centre(2, 0).vz).elevation;
  assert.ok(applyInfrastructureStroke(s, worksToolFor("erase"), line(0, 0, 3, 0)).valid);
  for (let x = 0; x <= 3; x++) assert.equal(s.infrastructure!.conduits[x + ",0"], undefined);
  assert.equal(sampleVoxelColumn(s, centre(2, 0).vx, centre(2, 0).vz).elevation, ground);
});

test("redrawing over an existing aqueduct honours a new height and charges only new tiles", () => {
  const s = aqueductCity();
  s.mode = "real";
  s.highestStageReached = 100;
  s.money = 1_000_000;
  const before = s.infrastructure!.conduits["0,0"].height;
  const plan = applyInfrastructureStroke(s, { ...worksToolFor("aqueduct"), height: 6 }, line(-5, 0, 8, 0));
  assert.ok(plan.valid, plan.reason);
  assert.equal(plan.cost, 0);
  assert.notEqual(s.infrastructure!.conduits["0,0"].height, before);
});
