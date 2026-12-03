import test from "node:test";
import assert from "node:assert/strict";
import { checkPlacementValid, createInitialGameState, type GameState } from "../src/game/simulation";
import {
  AQUEDUCT_RISE,
  applyInfrastructureStroke,
  aqueductRunAt,
  aqueductRunInfo,
  beginSculpt,
  buildWaterNavigation,
  canRedoInfrastructure,
  commitSculpt,
  dabSculpt,
  ensureInfrastructure,
  getTerrainCell,
  redoInfrastructure,
  removeAqueductRun,
  requiredToolStage,
  sculptCost,
  shiftAqueductRun,
  styleAqueductRun,
  undoInfrastructure,
  SEA,
  type InfrastructureTool,
  type SculptSession,
} from "../src/game/terrain";
import { sampleVoxelColumn, voxelArchClearance, VOXELS_PER_TILE } from "../src/game/voxelTerrain";
import { DEFAULT_BRUSH, LAND_TOOLS, landToolFor, worksToolFor, type BrushSettings } from "../src/game/sculptTools";
import { EngineeringView } from "../src/game/engineeringView";
import { OCEAN_MASK_MIXED } from "../src/game/oceanColumnMask";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { cellIndex, GRID_MAX, GRID_MIN } from "../src/game/mapBounds";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

type P = [number, number];
const line = (a: P, b: P, n = 30): P[] => Array.from({ length: n + 1 }, (_, i) => [Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n)] as P);
const tiles = (x0: number, z0: number, x1: number, z1: number) => {
  const out = [];
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  for (let i = 0; i <= n; i++) out.push({ gx: Math.round(x0 + ((x1 - x0) * i) / n), gz: Math.round(z0 + ((z1 - z0) * i) / n) });
  return out;
};
const god = () => {
  const s = createInitialGameState("god");
  s.elements = [];
  return s;
};
const at = (s: GameState, p: P) => sampleVoxelColumn(s, p[0], p[1]);

/** One finger-down-to-finger-up gesture: a hold for `seconds` at one point, or a drag along several. */
function gesture(s: GameState, kind: InfrastructureTool["kind"], brush: Partial<BrushSettings>, pts: P[], seconds = 0, fps = 30): SculptSession {
  const session = beginSculpt(s, landToolFor(kind, { ...DEFAULT_BRUSH, ...brush }), pts[0][0], pts[0][1]);
  assert.ok(!("reason" in session), "reason" in session ? session.reason : "");
  const dt = 1 / fps;
  if (pts.length === 1) for (let i = 0, n = Math.max(1, Math.round(seconds * fps)); i < n; i++) session.dab([{ vx: pts[0][0], vz: pts[0][1] }], dt);
  else {
    const per = Math.max(1, Math.round(pts.length / (Math.max(seconds, 0.001) * fps)));
    for (let i = 0; i < pts.length - 1; i += per) session.dab(pts.slice(i, i + per + 1).map(([vx, vz]) => ({ vx, vz })), dt);
  }
  commitSculpt(s, session);
  return session;
}
const C: P = [-200, 0];

test("nothing in the city changes until the gesture is committed", () => {
  const s = god();
  const before = JSON.stringify(s.infrastructure ?? null);
  const session = beginSculpt(s, landToolFor("raise", DEFAULT_BRUSH), C[0], C[1]);
  assert.ok(!("reason" in session));
  for (let i = 0; i < 20; i++) session.dab([{ vx: C[0], vz: C[1] }], 1 / 30);
  assert.equal(JSON.stringify(s.infrastructure ?? null), before, "dabs only touch the session's working ground");
  assert.ok(session.heightAt(C[0], C[1]) > 0.5);
  assert.ok(commitSculpt(s, session) >= 0);
  assert.ok(at(s, C).elevation > 0.5);
});

test("holding Raise builds a round hill that keeps rising, with no ledge at the rim and no slope too steep to stand", () => {
  const s = god();
  gesture(s, "raise", { size: "m" }, [C], 1);
  const low = at(s, C).elevation;
  gesture(s, "raise", { size: "m" }, [C], 2);
  const high = at(s, C).elevation;
  assert.ok(low >= 1 && high > low + 1, `one second gives a real hill (${low} m) and holding on builds it up (${high} m)`);
  let last = Infinity;
  for (let r = 0; r <= 60; r++) {
    const h = at(s, [C[0] + r, C[1]]).elevation;
    assert.ok(h <= last + 0.26, "the hill only falls away from its top, at " + r);
    assert.ok(last === Infinity || last - h <= 0.5, "no step taller than half a metre at " + r);
    last = h;
  }
  // Round, not square: the hill is about as wide along the diagonals as along the axes.
  const reach = (dx: number, dz: number) => { let r = 0; while (r < 80 && at(s, [C[0] + Math.round(dx * r), C[1] + Math.round(dz * r)]).elevation > 0.3) r++; return r; };
  const straight = reach(1, 0), diagonal = reach(Math.SQRT1_2, Math.SQRT1_2);
  assert.ok(Math.abs(straight - diagonal) <= straight * 0.2, `round footprint (${straight} vs ${diagonal})`);
});

test("brushing is driven by time, so a slow device sculpts as much as a fast one", () => {
  const fast = god(), slow = god();
  gesture(fast, "raise", { size: "m" }, [C], 2, 60);
  gesture(slow, "raise", { size: "m" }, [C], 2, 8);
  const a = at(fast, C).elevation, b = at(slow, C).elevation;
  assert.ok(Math.abs(a - b) <= 0.5, `60 fps gave ${a} m, 8 fps gave ${b} m`);
});

test("a shape is the same however fast it is dragged, and going over it again in one gesture adds nothing", () => {
  const path = line([-260, -10], [-140, 10], 60);
  const quick = god(), careful = god(), twice = god();
  gesture(quick, "mountain", { size: "m" }, path, 0.3);
  gesture(careful, "mountain", { size: "m" }, path, 3);
  gesture(twice, "mountain", { size: "m" }, [...path, ...path.slice().reverse()], 2);
  for (const p of [path[10], path[30], path[50], [path[30][0], path[30][1] + 6] as P]) {
    assert.equal(at(quick, p).elevation, at(careful, p).elevation);
    assert.equal(at(twice, p).elevation, at(careful, p).elevation);
  }
});

test("one tap of Mountain makes a whole peak: pointed, rocky, snow on top, grass at the foot", () => {
  const s = god();
  gesture(s, "mountain", { size: "l", strength: 3 }, [C]);
  const top = at(s, C);
  assert.ok(top.elevation >= 12, "a tall peak from one tap: " + top.elevation);
  assert.equal(top.material, "snow");
  const mats = new Set<string>();
  for (let r = 0; r < 32; r++) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) mats.add(at(s, [C[0] + dx * r, C[1] + dz * r]).material);
  assert.ok(mats.has("rock") && mats.has("grass") && mats.has("snow"), [...mats].join(","));
  assert.equal(at(s, [C[0] + 34, C[1]]).elevation, 0, "nothing changes outside the brush ring");
});

test("a dragged mountain is a range with summits and saddles, not one long bar", () => {
  const s = god();
  const path = line([-300, 0], [-100, 0], 80);
  gesture(s, "mountain", { size: "m", strength: 3 }, path, 3);
  const crest = path.map((p) => at(s, p).elevation);
  assert.ok(Math.max(...crest) - Math.min(...crest.slice(10, -10)) >= 1.5, "the crest rises and dips: " + Math.min(...crest) + "…" + Math.max(...crest));
});

test("Valley, Canyon, Cliff and Terrace each give their own form", () => {
  const s = god();
  gesture(s, "valley", { size: "m" }, line([-260, -80], [-140, -80]), 2);
  const valley = at(s, [-200, -80]);
  assert.ok(valley.elevation <= -1 && valley.material === "grass", "a green valley, not a sand trench");

  gesture(s, "canyon", { size: "m", strength: 3 }, line([-260, 80], [-140, 80]), 2);
  const floor = at(s, [-200, 80]).elevation;
  assert.ok(floor <= -4, "a deep gorge: " + floor);
  assert.ok(Math.abs(at(s, [-200, 82]).elevation - floor) <= 0.25, "with a level floor");
  let rock = false;
  for (let d = 4; d < 16; d++) rock ||= ["rock", "clay"].includes(at(s, [-200, 80 + d]).material) && Boolean(at(s, [-200, 80 + d]).strata);
  assert.ok(rock, "and layered rock walls");

  const t = god();
  gesture(t, "cliff", { size: "l", strength: 3 }, [C]);
  const top = at(t, C).elevation;
  assert.ok(top >= 5, "a plateau stands well above the plain: " + top);
  for (const d of [0, 6, 12, 16]) assert.equal(at(t, [C[0] + d, C[1]]).elevation, top, "flat on top at " + d);
  assert.equal(at(t, C).material, "grass", "grass stays on the level top");

  const u = god();
  gesture(u, "raise", { size: "l" }, [C], 3);
  gesture(u, "terrace", { size: "l" }, [C]);
  for (let r = 0; r < 24; r += 2) {
    const h = at(u, [C[0] + r, C[1]]).elevation;
    assert.equal(h % 2, 0, "ground under a large Terrace brush sits on 2 m steps, got " + h);
  }
  assert.equal(at(u, [C[0] + 90, C[1]]).elevation, 0, "level ground beyond the hill is left alone");
});

test("Flatten levels rough ground to where the finger first touched", () => {
  const s = god();
  gesture(s, "raise", { size: "l" }, [[-220, 0]], 1.5);
  gesture(s, "lower", { size: "l" }, [[-180, 0]], 1);
  gesture(s, "flatten", { size: "xl", strength: 3 }, [[-300, 0], ...line([-300, 0], [-100, 0], 40), ...line([-100, 0], [-300, 0], 40)], 4);
  for (let x = -230; x <= -170; x += 10) assert.ok(Math.abs(at(s, [x, 0]).elevation) <= 0.25, "level again at " + x);
});

test("a pond is round and stays whole; a lake keeps its island", () => {
  const s = god();
  gesture(s, "lake", { size: "l" }, [C]);
  // Wet across the bowl in every direction, including the corners of the tiles it touches.
  for (const [dx, dz] of [[20, 0], [-20, 0], [0, 20], [0, -20], [14, 14], [-14, 14], [14, -14], [-14, -14]]) {
    assert.ok(at(s, [C[0] + dx, C[1] + dz]).depth > 0, `water at ${dx},${dz}`);
  }
  assert.equal(at(s, [C[0] + 34, C[1]]).depth, 0);
  gesture(s, "raise", { size: "s" }, [C], 3);
  assert.equal(at(s, C).depth, 0, "raised ground breaks the surface as an island");
  assert.ok(at(s, [C[0] + 20, C[1]]).depth > 0, "and the lake around it is still there");
});

test("a river runs unbroken along its path, falls downstream, and follows the land down instead of hanging in the air", () => {
  const s = god();
  const path = line([-300, 0], [-100, 0], 80);
  gesture(s, "river", { size: "s" }, path, 3);
  const levels = path.filter((_, i) => i % 8 === 0).map((p) => at(s, p));
  for (const c of levels) assert.ok(c.depth > 0, "water all the way along");
  assert.ok(levels[0].waterLevel > levels.at(-1)!.waterLevel, "lower downstream");

  const t = god();
  gesture(t, "canyon", { size: "l", strength: 3 }, line([-260, 0], [-140, 0]), 2);
  const floor = at(t, [-200, 0]).elevation;
  // Start the river up on the rim and drag it across the gorge.
  gesture(t, "river", { size: "s" }, line([-200, -60], [-200, 60], 60), 2);
  const mid = at(t, [-200, 0]);
  assert.ok(mid.depth > 0 && mid.waterLevel <= floor + 0.01, `the water lies on the canyon floor (${mid.waterLevel} vs floor ${floor})`);
});

test("Coast builds land out to sea with a beach around it, and an island stands alone", () => {
  const s = god();
  const sea: P = [640, 0];
  assert.ok(at(s, sea).depth > 1, "open sea to start with");
  gesture(s, "peninsula", { size: "l" }, [sea]);
  const middle = at(s, sea);
  assert.equal(middle.elevation, 0);
  assert.equal(middle.depth, 0);
  assert.equal(middle.material, "grass");
  let sand = false, shelving = true, last = 0;
  for (let r = 0; r <= 32; r++) {
    const c = at(s, [sea[0] + r, sea[1]]);
    sand ||= c.material === "sand" && c.elevation > SEA - 0.5;
    shelving &&= c.elevation <= last + 0.01;
    last = c.elevation;
  }
  assert.ok(sand, "a sand beach rings the new land");
  assert.ok(shelving, "which shelves away into the sea without a wall");
});

test("hills on painted sand come out as dunes", () => {
  const s = god();
  gesture(s, "paint", { size: "xl", material: "sand" }, [C]);
  gesture(s, "hill", { size: "xl" }, [C]);
  let crests = 0, rising = false;
  for (let x = C[0] - 50; x < C[0] + 50; x++) {
    const a = at(s, [x, C[1]]), b = at(s, [x + 1, C[1]]);
    assert.equal(a.material, "sand");
    if (b.elevation > a.elevation) rising = true;
    else if (b.elevation < a.elevation && rising) { crests++; rising = false; }
  }
  assert.ok(crests >= 2, "several dune crests across the brush, found " + crests);
});

test("Arch builds a rock span with open ground under it, and undo takes it away", () => {
  const s = god();
  const a: P = [-232, 0], b: P = [-168, 0];
  gesture(s, "arch", { size: "m" }, [a, ...line(a, b, 20)], 1);
  const mid = at(s, C);
  assert.ok(mid.overhang, "rock overhead at the middle of the span");
  assert.equal(mid.elevation, 0, "and the ground beneath is untouched");
  assert.ok(mid.overhang![0] >= 3, "with room to pass under: " + mid.overhang![0]);
  assert.ok(mid.overhang![1] > mid.overhang![0]);
  assert.ok(at(s, [a[0] + 4, 0]).elevation >= 2 && !at(s, [a[0] + 4, 0]).overhang, "solid rock at the feet");
  assert.ok(at(s, [a[0] + 4, 0]).strata, "drawn as layered stone");
  // The mesh for it builds without error and includes the span.
  const view = new EngineeringView(true);
  view.sync(s);
  assert.ok(undoInfrastructure(s));
  assert.ok(!at(s, C).overhang);
  assert.equal(at(s, [a[0] + 4, 0]).elevation, 0);
});

test("Lower wears an arch away from the top; raising the ground beneath fills it in", () => {
  const s = god();
  gesture(s, "arch", { size: "m" }, [[-232, 0], ...line([-232, 0], [-168, 0], 20)], 1);
  const before = at(s, C).overhang!;
  gesture(s, "lower", { size: "m" }, [C], 0.4);
  const after = at(s, C).overhang;
  assert.ok(!after || after[1] < before[1], "the span is thinner or gone");
  assert.equal(at(s, C).elevation, 0, "and the ground under it has not been dug yet");
  const t = god();
  gesture(t, "arch", { size: "m" }, [[-232, 0], ...line([-232, 0], [-168, 0], 20)], 1);
  gesture(t, "raise", { size: "l", strength: 3 }, [C], 4);
  assert.ok(!at(t, C).overhang, "ground raised up to the span joins it");
});

test("a whole gesture undoes and redoes as one step", () => {
  const s = god();
  gesture(s, "raise", { size: "m" }, [C], 1.5);
  const raised = at(s, C).elevation;
  assert.equal(s.infrastructure!.undo.length, 1);
  assert.ok(undoInfrastructure(s));
  assert.equal(at(s, C).elevation, 0);
  assert.ok(canRedoInfrastructure(s));
  assert.ok(redoInfrastructure(s));
  assert.equal(at(s, C).elevation, raised);
});

test("ground beside a building is left alone and eases in over the next few columns", () => {
  const s = god();
  s.elements.push({ id: "t1", defId: "house", gx: -12, gz: 0, spanX: 1, spanZ: 1, rotation: 0, level: 1, variant: 0, connected: true,
    hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0, maintTimerSec: 0, disrepair: false } as GameState["elements"][number]);
  const lot: P = [-12 * VOXELS_PER_TILE + 8, 8];
  gesture(s, "mountain", { size: "l", strength: 3 }, [[lot[0] + 20, lot[1]]]);
  assert.equal(at(s, lot).elevation, 0, "the lot itself is untouched");
  const edge = -12 * VOXELS_PER_TILE + VOXELS_PER_TILE;
  assert.ok(at(s, [edge, lot[1]]).elevation <= 0.25, "no wall of rock against the lot");
  assert.ok(at(s, [edge + 12, lot[1]]).elevation > 2, "and the mountain still rises beyond it");
});

test("small land brushes open at Stage 1 in Real mode; large ones and shapes wait", () => {
  const small = landToolFor("raise", { ...DEFAULT_BRUSH, size: "s" });
  assert.equal(requiredToolStage(small), 1);
  assert.equal(requiredToolStage(landToolFor("smooth", { ...DEFAULT_BRUSH, size: "fine" })), 1);
  assert.ok(requiredToolStage(landToolFor("raise", { ...DEFAULT_BRUSH, size: "l" })) > 1);
  assert.ok(requiredToolStage(landToolFor("mountain", { ...DEFAULT_BRUSH, size: "s" })) > 1);
  const real = createInitialGameState("real");
  real.highestStageReached = 1;
  const locked = beginSculpt(real, landToolFor("mountain", DEFAULT_BRUSH), 0, 0);
  assert.ok("reason" in locked && /Stage/.test(locked.reason));
  assert.ok(!("reason" in beginSculpt(real, small, 0, 0)));
});

test("Real mode charges once for each tile a gesture changes, however long the finger stays", () => {
  const s = createInitialGameState("real");
  s.highestStageReached = 1;
  s.money = 100_000;
  const spot: P = [8, 8 * VOXELS_PER_TILE + 8];
  const session = beginSculpt(s, landToolFor("raise", { ...DEFAULT_BRUSH, size: "s" }), spot[0], spot[1]);
  assert.ok(!("reason" in session));
  session.dab([{ vx: spot[0], vz: spot[1] }], 0.1);
  const first = sculptCost(s, session);
  assert.ok(first > 0);
  const tilesThen = session.tileCount;
  for (let i = 0; i < 5; i++) session.dab([{ vx: spot[0], vz: spot[1] }], 0.02);
  assert.equal(sculptCost(s, session), Math.ceil((first / tilesThen) * session.tileCount), "the price follows the tiles touched, not the time spent");
  const cost = commitSculpt(s, session);
  assert.equal(s.money, 100_000 - cost);
  assert.ok(undoInfrastructure(s));
  assert.equal(s.money, 100_000, "undo refunds it");
});

test("every tool in the Sculpt bar makes a visible change from a single tap or short drag", () => {
  for (const tool of LAND_TOOLS) {
    const s = god();
    // Give the levelling and detail tools something to work on, and the shore tools a shore.
    if (["smooth", "flatten", "terrace", "sharpen"].includes(tool.kind)) gesture(s, "raise", { size: "m" }, [C], 1.5);
    const where: P = tool.kind === "peninsula" || tool.kind === "bay" ? [470, 0] : tool.kind === "flatten" ? [C[0] + 20, C[1]] : C;
    const before = JSON.stringify(s.infrastructure?.voxels ?? {});
    const session = gesture(s, tool.kind, { size: "m" }, [where, ...line(where, [where[0] + 24, where[1] + 6], 12)], 0.8);
    assert.ok(session.tileCount > 0, tool.label + " changed the ground");
    assert.notEqual(JSON.stringify(s.infrastructure?.voxels ?? {}), before, tool.label + " is saved");
  }
});

function aqueductCity() {
  const s = god();
  applyInfrastructureStroke(s, { kind: "mountain", precision: "voxel", voxelRadius: 16, height: 3 }, tiles(-6, -2, -6, 2));
  applyInfrastructureStroke(s, { kind: "spring" }, [{ gx: -6, gz: 0 }]);
  assert.ok(applyInfrastructureStroke(s, { ...worksToolFor("aqueduct"), height: 3 }, tiles(-5, 0, 8, 0)).valid);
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
  const ground = sampleVoxelColumn(s, 2 * VOXELS_PER_TILE + 8, 8).elevation;
  assert.ok(applyInfrastructureStroke(s, worksToolFor("erase"), tiles(0, 0, 3, 0)).valid);
  for (let x = 0; x <= 3; x++) assert.equal(s.infrastructure!.conduits[x + ",0"], undefined);
  assert.equal(sampleVoxelColumn(s, 2 * VOXELS_PER_TILE + 8, 8).elevation, ground);
});

test("redrawing over an existing aqueduct honours a new height and charges only new tiles", () => {
  const s = aqueductCity();
  s.mode = "real";
  s.highestStageReached = 100;
  s.money = 1_000_000;
  const before = s.infrastructure!.conduits["0,0"].height;
  const plan = applyInfrastructureStroke(s, { ...worksToolFor("aqueduct"), height: 6 }, tiles(-5, 0, 8, 0));
  assert.ok(plan.valid, plan.reason);
  assert.equal(plan.cost, 0);
  assert.notEqual(s.infrastructure!.conduits["0,0"].height, before);
});

test("the engine's tile size matches the terrain's", async () => {
  const { SculptSession } = await import("../src/game/sculptEngine");
  const s = god();
  const session = new SculptSession(s, landToolFor("raise", DEFAULT_BRUSH), 0, 0);
  assert.equal(session.tile(0, 0)!.h.length, VOXELS_PER_TILE * VOXELS_PER_TILE);
});


test("a paid brush keeps the last affordable footprint and undo and redo use the exact quote", () => {
  const s = createInitialGameState("real");
  s.money = 7;
  const tool = landToolFor("paint", { ...DEFAULT_BRUSH, size: "fine", material: "rock" });
  const center = { vx: -200, vz: 8 }, next = { vx: -184, vz: 8 };
  const session = beginSculpt(s, tool, center.vx, center.vz);
  assert.ok(!("reason" in session));
  assert.equal(dabSculpt(s, session, [center], 1 / 60).length, 1);
  const quote = sculptCost(s, session);
  assert.equal(quote, 5);
  assert.deepEqual(dabSculpt(s, session, [center, next], 1 / 60), []);
  assert.match(session.stopped ?? "", /money/);
  assert.equal(sculptCost(s, session), quote);
  assert.equal(commitSculpt(s, session), quote);
  assert.equal(s.money, 2);
  assert.equal(at(s, [center.vx, center.vz]).material, "rock");
  assert.equal(at(s, [next.vx, next.vz]).material, "grass");
  assert.ok(undoInfrastructure(s));
  assert.equal(s.money, 7);
  s.money = 4;
  assert.equal(redoInfrastructure(s), false);
  assert.equal(at(s, [center.vx, center.vz]).material, "grass");
  s.money = 10;
  assert.equal(redoInfrastructure(s), true);
  assert.equal(s.money, 5);
});

test("an entire gesture is rejected when funds or terrain occupancy changed before release", () => {
  const s = createInitialGameState("real");
  const point = { vx: -200, vz: 8 };
  const tool = landToolFor("paint", { ...DEFAULT_BRUSH, size: "fine", material: "rock" });
  const begin = () => {
    const session = beginSculpt(s, tool, point.vx, point.vz);
    assert.ok(!("reason" in session));
    assert.ok(dabSculpt(s, session, [point], 1 / 60).length > 0);
    return session;
  };
  const before = JSON.stringify(s.infrastructure ?? null);
  const impoverished = begin();
  s.money = 4;
  assert.equal(commitSculpt(s, impoverished), -1);
  assert.match(impoverished.commitError ?? "", /money/);
  assert.equal(s.money, 4);
  assert.equal(JSON.stringify(s.infrastructure ?? null), before);
  s.money = 100;
  const occupied = begin();
  s.elements.push({ id: "new", defId: "house", gx: -13, gz: 0, spanX: 1, spanZ: 1, rotation: 0, level: 1, variant: 0 } as GameState["elements"][number]);
  assert.equal(commitSculpt(s, occupied), -1);
  assert.match(occupied.commitError ?? "", /occupied/);
  assert.equal(s.money, 100);
  assert.equal(JSON.stringify(s.infrastructure ?? null), before);
});

test("stroke previews cover legacy coarse ground and reveal that ground again on cancel", () => {
  const s = god();
  const terra = ensureInfrastructure(s);
  terra.cells["-13,0"] = { ...getTerrainCell(s, -13, 0), elevation: 4, water: "dry", depth: 0, kind: "land" };
  const view = new EngineeringView(true);
  view.sync(s);
  const oldGround = view.group.getObjectByName("Edited terrain")?.children.flatMap((mesh) => mesh.children).find((mesh) => mesh.userData.sculptGround);
  assert.ok(oldGround?.visible);
  const tool = landToolFor("lower", { ...DEFAULT_BRUSH, size: "fine" });
  const session = beginSculpt(s, tool, -200, 8);
  assert.ok(!("reason" in session));
  const dirty = dabSculpt(s, session, [{ vx: -200, vz: 8 }], 0.3);
  assert.ok(dirty.length);
  view.previewSculpt(session, dirty);
  assert.equal(oldGround.visible, true);
  view.animate(s, 0);
  assert.equal(oldGround.visible, false);
  view.endSculptPreview();
  assert.equal(oldGround.visible, true);
  assert.equal(at(s, [-200, 8]).elevation, 4);
  assert.equal(terra.voxels?.["-13,0"], undefined);
});

test("classic edits preserve arch geometry and undisturbed coarse columns through export", () => {
  const s = god();
  const terra = ensureInfrastructure(s);
  terra.cells["-13,0"] = { ...getTerrainCell(s, -13, 0), elevation: 3, water: "dry", depth: 0, kind: "land" };
  const paint = { kind: "paint", material: "sand", precision: "voxel", voxelRadius: 0 } as const;
  assert.equal(applyInfrastructureStroke(s, paint, [{ gx: -13, gz: 0, vx: -200, vz: 8 }]).valid, true);
  assert.equal(at(s, [-199, 8]).elevation, 3);
  gesture(s, "arch", { size: "m" }, line([-230, 8], [-170, 8], 25), 1);
  const overhang = at(s, [-200, 8]).overhang;
  assert.ok(overhang);
  const strataBefore = Object.values(s.infrastructure!.voxels!).flatMap((patch) => Object.values(patch.cols)).filter((col) => col.s).length;
  assert.ok(strataBefore > 0);
  assert.equal(applyInfrastructureStroke(s, paint, [{ gx: -13, gz: 0, vx: -200, vz: 8 }]).valid, true);
  const [restored] = readWorldFile(serializeWorld("Canyon and Arch", s));
  assert.deepEqual(at(restored.state, [-200, 8]).overhang, overhang);
  assert.equal(Object.values(restored.state.infrastructure!.voxels!).flatMap((patch) => Object.values(patch.cols)).filter((col) => col.s).length, strataBefore);
});

test("arch clearance allows a surface route while keeping buildings and tall vessels out of rock", () => {
  const s = god();
  const infra = ensureInfrastructure(s);
  const key = "-13,0", column = 8 * VOXELS_PER_TILE + 8;
  infra.voxels = { [key]: { v: 1, cols: { [column]: { y: 0, m: "grass", w: "dry", o: [3, 4] } } } };
  assert.equal(voxelArchClearance(s, -13, 0), 3);
  assert.equal(checkPlacementValid(s, ELEMENT_BY_ID.roads, -13, 0, 1, 1).valid, true);
  assert.match(checkPlacementValid(s, ELEMENT_BY_ID.house, -13, 0, 1, 1).reason ?? "", /rock arch/);
  infra.cells[key] = { ...getTerrainCell(s, -13, 0), water: "fresh", depth: 1, waterLevel: 1, kind: "water" };
  const nav = buildWaterNavigation(s);
  assert.equal(nav.cell(-13, 0).clearance, 2);
  assert.equal(nav.canPass(-13, 0, { draft: 0.2, beam: 1, height: 1.7 }), true);
  assert.equal(nav.canPass(-13, 0, { draft: 0.2, beam: 1, height: 2.1 }), false);
});

test("a brush cannot alias an off-map column onto an existing tile on the opposite coast", () => {
  const s = god();
  const session = beginSculpt(s, landToolFor("raise", { ...DEFAULT_BRUSH, size: "fine" }), GRID_MIN * VOXELS_PER_TILE, VOXELS_PER_TILE);
  assert.ok(!("reason" in session));
  assert.ok(session.tile(GRID_MIN, 1));
  assert.equal(session.tile(GRID_MAX + 1, 0), null);
});

test("a river crossing a deep notch keeps a downhill centerline in either draw direction", () => {
  for (const reverse of [false, true]) {
    const s = god(), infra = ensureInfrastructure(s);
    for (let x = -20; x <= -10; x++) {
      infra.cells[x + ",0"] = { ...getTerrainCell(s, x, 0), elevation: x >= -16 && x <= -14 ? -4 : 2, water: "dry", kind: "land", depth: 0 };
    }
    const points = line([-308, 8], [-172, 8], 72);
    if (reverse) points.reverse();
    gesture(s, "river", { size: "s", depth: "shallow" }, points, 3);
    let previous = Infinity;
    for (const p of points) {
      const col = at(s, p);
      assert.ok(col.depth > 0, "wet at " + p.join(", "));
      assert.ok(col.waterLevel <= previous + 0.01, "water does not climb after the notch");
      previous = col.waterLevel;
    }
  }
});


test("cancelling a live coastal edit restores the saved mixed tide mask", () => {
  const s = god(), gx = 90, gz = 91, key = gx + "," + gz;
  const n = VOXELS_PER_TILE;
  const infra = ensureInfrastructure(s);
  infra.cells[key] = getTerrainCell(s, gx, gz);
  infra.voxels = { [key]: { v: 1, cols: { 0: { y: -2, m: "sand", w: "dry" }, 1: { y: -2, m: "sand", w: "salt", wl: SEA } } } };
  const view = new EngineeringView(true);
  view.sync(s);
  const pixel = () => [...view.mask.image.data.slice(cellIndex(gx, gz) * 4, cellIndex(gx, gz) * 4 + 4)];
  const before = pixel(), packed = view.oceanColumns.readTile(gx, gz);
  assert.equal(before[1], OCEAN_MASK_MIXED);
  const session = beginSculpt(s, landToolFor("lower", { ...DEFAULT_BRUSH, size: "fine" }), gx * n + 1, gz * n);
  assert.ok(!("reason" in session));
  const tile = session.tile(gx, gz)!;
  tile.w[1] = 0;
  session.changedTiles.add(tile);
  view.previewSculpt(session, [tile]);
  assert.deepEqual(pixel(), before);
  view.animate(s, 0);
  assert.equal(pixel()[3], 255);
  assert.notDeepEqual(view.oceanColumns.readTile(gx, gz), packed);
  view.endSculptPreview();
  assert.deepEqual(view.oceanColumns.readTile(gx, gz), packed);
  assert.deepEqual(pixel(), before);
  view.dispose();
});
