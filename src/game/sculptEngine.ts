// The sculpting engine. One SculptSession lives for one finger-down-to-finger-up gesture.
//
// The session keeps exact (unrounded) heights for every tile the brush reaches, in flat arrays, so
// a dab never touches the saved city: the renderer draws straight from these arrays while the finger
// is down, and the city is written once, when the finger lifts.
//
// Two kinds of brush:
//  - Flow brushes (Raise, Lower, Smooth, Flatten) work like an airbrush: the longer the finger stays,
//    the more they do. They are driven by real elapsed time, so a slow phone sculpts as fast as a quick one.
//  - Shape brushes (Mountain, Hill, Valley, Canyon, Cliff, Terrace, Roughen, Coast and all Water tools)
//    work like a stencil: every column remembers how close the finger came (its coverage), and the
//    shape is a function of that. A tap gives the whole shape, a drag gives the same shape along the
//    path, and going over the same ground twice in one gesture changes nothing.
import { GRID_MIN, GRID_SIZE, withinMap } from "./mapBounds";
import { SEA, tileKey, type InfrastructureTool, type Material } from "./terrain";
import {
  COL_BEACH, COL_PAINTED, COL_STRATA, COL_WET, COLUMN_FORMS, COLUMN_MATERIALS, COLUMN_WATER,
  readTileColumns, snapVoxelY, type VoxelColumn, type VoxelCoord,
} from "./voxelTerrain";
import type { GameState } from "./simulation";
import type { SculptPointerColumn } from "./sculptPointer";

// Columns along one side of a tile (VOXELS_PER_TILE). Written out because this module is loaded part-way
// through the terrain modules importing each other, before that constant has its value.
const N = 16, AREA = N * N;
const GRASS = 0, SAND = 1, ROCK = 2, CLAY = 3, WETLAND = 4, SNOW = 5;
const DRY = 0, FRESH = 1, SALT = 2;
const FORM_BAY = 1, FORM_CANAL = 2, FORM_RIVER = 3, FORM_LAKE = 4, FORM_SPRING = 5, FORM_CANYON = 6, FORM_BANK = 7;
export const MIN_ELEVATION = -12, MAX_ELEVATION = 24;
/** Where bare rock gives way to snow on a mountain. */
export const SNOW_LINE = 7;

type Kind = InfrastructureTool["kind"];
const FLOW: ReadonlySet<Kind> = new Set<Kind>(["raise", "lower", "smooth", "flatten"]);
const WATER: ReadonlySet<Kind> = new Set<Kind>(["pond", "lake", "river", "canal", "bay", "spring"]);
/** Tools that keep working while the finger rests in one place. */
export const isFlowTool = (kind: Kind) => FLOW.has(kind);
export const isWaterTool = (kind: Kind) => WATER.has(kind);

/** The working copy of one tile for the length of a gesture. */
export interface SculptTile {
  gx: number;
  gz: number;
  key: string;
  /** A building, road, bridge or aqueduct stands here: the brush leaves the tile alone. */
  locked: boolean;
  /** Exact ground height now, and when the gesture began. */
  h: Float32Array;
  h0: Float32Array;
  m: Uint8Array;
  m0: Uint8Array;
  w: Uint8Array;
  w0: Uint8Array;
  wl: Float32Array;
  wl0: Float32Array;
  f: Uint8Array;
  f0: Uint8Array;
  form: Uint8Array;
  form0: Uint8Array;
  /** Underside and top of rock spanning above the ground (a natural arch); top <= underside means none. */
  ob: Float32Array;
  ob0: Float32Array;
  ot: Float32Array;
  ot0: Float32Array;
  /** How close the finger has come to each column this gesture: 0 at the brush rim, 1 under the finger. */
  cov: Float32Array;
  /** Distance travelled along the stroke where the finger came closest (rivers fall downstream). */
  along: Float32Array;
  /** Compass direction from that closest point out to the column (mountain spurs run down this line). */
  ang: Float32Array;
  /** What was last handed to the renderer, to tell when a tile really needs redrawing. */
  drawn: Int32Array;
  drawnSpan: Int32Array;
  /** Which columns would actually change the saved tile, and their current count. */
  edits: Uint8Array;
  editCount: number;
}

const drawnSignature = (h: number, m: number, w: number, wl: number, f = 0) =>
  ((Math.round(h * 4) + 256) << 16) | (w ? ((Math.round(wl * 8) + 512) & 0x3ff) << 6 : 0) | (f & COL_STRATA ? 32 : 0) | (m << 2) | w;
const spanSignature = (ob: number, ot: number) => (ot > ob ? ((Math.round(ob * 4) + 256) << 12) | (Math.round(ot * 4) + 256) : 0);

function columnChanged(t: SculptTile, ti: number, wi: number): boolean {
  return Math.round(H[wi] * 4) !== Math.round(t.h0[ti] * 4) ||
    M[wi] !== t.m0[ti] || W[wi] !== t.w0[ti] ||
    (W[wi] !== DRY && Math.round(WL[wi] * 100) !== Math.round(t.wl0[ti] * 100)) ||
    F[wi] !== t.f0[ti] || FORM[wi] !== t.form0[ti] ||
    spanSignature(OB[wi], OT[wi]) !== spanSignature(t.ob0[ti], t.ot0[ti]);
}

// ---------- Noise ----------
/** A well-mixed 0..1 value for a lattice point. */
function hash(x: number, z: number, k: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(k + 1, 1013904223)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number, k: number) {
  const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (hash(xi, zi, k) * (1 - su) + hash(xi + 1, zi, k) * su) * (1 - sv) + (hash(xi, zi + 1, k) * (1 - su) + hash(xi + 1, zi + 1, k) * su) * sv;
}
/** Soft cloud noise, 0..1. */
const fbm = (x: number, z: number, k: number) => vnoise(x, z, k) * 0.6 + vnoise(x * 2.1, z * 2.1, k + 1) * 0.28 + vnoise(x * 4.3, z * 4.3, k + 2) * 0.12;
/** Sharp-crested noise for ridgelines, 0..1. */
const ridged = (x: number, z: number, k: number) =>
  (1 - Math.abs(vnoise(x, z, k) * 2 - 1)) * 0.62 + (1 - Math.abs(vnoise(x * 2.3, z * 2.3, k + 1) * 2 - 1)) * 0.27 + (1 - Math.abs(vnoise(x * 5.1, z * 5.1, k + 2) * 2 - 1)) * 0.11;

/** Narrow raised ribs with broad hollows between them, 0..1. */
const rib01 = (x: number, z: number, k: number) => {
  const a = 1 - Math.abs(vnoise(x, z, k) * 2 - 1), b = 1 - Math.abs(vnoise(x * 2.4, z * 2.4, k + 1) * 2 - 1);
  return a * a * 0.78 + b * b * 0.22;
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

// ---------- Scratch window (reused by every dab) ----------
let cap = 0;
let H = new Float32Array(0), H0 = new Float32Array(0), COV = new Float32Array(0), ALONG = new Float32Array(0), WL = new Float32Array(0);
let TMP = new Float32Array(0), TMP2 = new Float32Array(0), WGT = new Float32Array(0), ANG = new Float32Array(0), TMP3 = new Float32Array(0);
let OB = new Float32Array(0), OT = new Float32Array(0);
let M = new Uint8Array(0), W = new Uint8Array(0), F = new Uint8Array(0), FORM = new Uint8Array(0), FREE = new Uint8Array(0), M0 = new Uint8Array(0);
function reserve(n: number) {
  if (n <= cap) return;
  cap = Math.ceil(n * 1.3);
  H = new Float32Array(cap); H0 = new Float32Array(cap); COV = new Float32Array(cap); ALONG = new Float32Array(cap); WL = new Float32Array(cap);
  TMP = new Float32Array(cap); TMP2 = new Float32Array(cap); WGT = new Float32Array(cap); ANG = new Float32Array(cap); TMP3 = new Float32Array(cap);
  OB = new Float32Array(cap); OT = new Float32Array(cap);
  M = new Uint8Array(cap); W = new Uint8Array(cap); F = new Uint8Array(cap); FORM = new Uint8Array(cap); FREE = new Uint8Array(cap); M0 = new Uint8Array(cap);
}

/** Steepest step, in metres between neighbouring 0.25 m columns, that loose ground holds before it slumps (about 33°). */
const SOIL_REPOSE = 0.16;
const ROCK_REPOSE = 0.6;

const HEIGHT_SCALE = [0.65, 1, 1.5];
// Neighbours checked when ground settles: 4 straight, 4 diagonal and 8 knight moves, each pair visited once.
const REACH_X = [1, 0, 1, 1, 2, 1, 2, 1], REACH_Z = [0, 1, 1, -1, 1, 2, -1, -2];
const REACH_D = [1, 1, Math.SQRT2, Math.SQRT2, Math.sqrt(5), Math.sqrt(5), Math.sqrt(5), Math.sqrt(5)];
const SOIL_LIMIT = REACH_D.map((d) => SOIL_REPOSE * d + 0.002);

export interface SculptOptions {
  /** Tiles the brush must leave alone. */
  locked?: (tileKey: string) => boolean;
}

export interface SculptReplay {
  tool: InfrastructureTool;
  start: VoxelCoord;
  islandId: GameState["islandId"];
  terrainVersion: GameState["terrainVersion"];
  mode: GameState["mode"];
  terrainStamp: string;
  locks: [string, boolean][];
  dabs: readonly { path: readonly VoxelCoord[]; dt: number; limit: number }[];
}

export class SculptSession {
  readonly tool: InfrastructureTool;
  readonly kind: Kind;
  /** Brush radius in 0.25 m columns. */
  readonly radius: number;
  /** Ground height where the gesture began. */
  readonly anchor: number;
  /** Water surface for this gesture's water tools. */
  readonly waterLevel: number;
  readonly tiles = new Map<number, SculptTile>();
  /** Tiles whose ground differs from the start of the gesture. */
  readonly changedTiles = new Set<SculptTile>();
  /** The path's direction through each tile it crossed (rivers and canals flow along it). */
  readonly course = new Map<string, number>();
  /** Voxels travelled along the stroke so far. */
  travelled = 0;
  dabs = 0;
  /** Why the brush stopped early, if it did (out of money). */
  stopped?: string;
  /** Why a release could not commit the accepted work, if final validation rejected it. */
  commitError?: string;
  private readonly islandId: GameState["islandId"];
  private readonly terrainVersion: GameState["terrainVersion"];
  private readonly mode: GameState["mode"];
  private readonly terrainStamp: string;
  private readonly seed: number;
  private readonly scale: number;
  private readonly strengthIndex: number;
  private lastCourseTile: [number, number] | null = null;
  /** River surface sampled along the channel centerline, one entry per column of travel. */
  private readonly riverProfile: number[] = [];
  /** Raised or dug ground that has not finished settling. */
  private restless = false;
  /** Columns of working room kept around a flow brush for ground to settle into. */
  private spread = 8;

  constructor(private readonly state: GameState, tool: InfrastructureTool, vx: number, vz: number, private readonly options: SculptOptions = {}) {
    this.tool = tool;
    this.islandId = state.islandId;
    this.terrainVersion = state.terrainVersion;
    this.mode = state.mode;
    this.terrainStamp = SculptSession.terrainStamp(state);
    this.kind = tool.kind;
    this.radius = Math.max(1, Math.round(tool.voxelRadius ?? 8));
    const s = tool.strength ?? 1;
    this.strengthIndex = s < 0.8 ? 0 : s > 1.3 ? 2 : 1;
    this.scale = HEIGHT_SCALE[this.strengthIndex];
    this.seed = (Math.imul(vx, 2654435761) ^ Math.imul(vz, 40503)) & 0xffff;
    const start = this.tile(Math.floor(vx / N), Math.floor(vz / N));
    const i = start ? this.local(vx, vz) : 0;
    this.anchor = start ? start.h[i] : 0;
    const standing = start && start.w[i] !== DRY ? start.wl[i] : undefined;
    // Water sits a step below the ground it was started on, even down on the floor of a canyon.
    this.waterLevel = tool.waterLevel ?? (this.kind === "bay" ? SEA : standing ?? snapVoxelY(this.anchor) - 0.25);
  }

  private local(vx: number, vz: number) {
    return (((vz % N) + N) % N) * N + (((vx % N) + N) % N);
  }

  /** The working copy of a tile, loaded the first time the brush comes near it. Null outside the map. */
  tile(gx: number, gz: number): SculptTile | null {
    if (!withinMap(gx, gz)) return null;
    const id = (gz - GRID_MIN) * GRID_SIZE + (gx - GRID_MIN);
    const have = this.tiles.get(id);
    if (have !== undefined) return have;
    const src = readTileColumns(this.state, gx, gz), key = tileKey(gx, gz);
    const t: SculptTile = {
      gx, gz, key, locked: Boolean(this.options.locked?.(key)),
      h: Float32Array.from(src.y), h0: src.y, m: Uint8Array.from(src.m), m0: src.m, w: Uint8Array.from(src.w), w0: src.w,
      wl: Float32Array.from(src.wl), wl0: src.wl, f: Uint8Array.from(src.f), f0: src.f, form: Uint8Array.from(src.form), form0: src.form,
      ob: Float32Array.from(src.ob), ob0: src.ob, ot: Float32Array.from(src.ot), ot0: src.ot,
      cov: new Float32Array(AREA), along: new Float32Array(AREA), ang: new Float32Array(AREA), drawn: new Int32Array(AREA), drawnSpan: new Int32Array(AREA), edits: new Uint8Array(AREA), editCount: 0,
    };
    for (let i = 0; i < AREA; i++) { t.drawn[i] = drawnSignature(t.h[i], t.m[i], t.w[i], t.wl[i], t.f[i]); t.drawnSpan[i] = spanSignature(t.ob[i], t.ot[i]); }
    this.tiles.set(id, t);
    return t;
  }

  /** Ground height at a column as the gesture has left it so far. */
  heightAt(vx: number, vz: number): number {
    const t = this.tile(Math.floor(vx / N), Math.floor(vz / N));
    return t ? t.h[this.local(vx, vz)] : 0;
  }
  private startHeightAt(vx: number, vz: number): number {
    const t = this.tile(Math.floor(vx / N), Math.floor(vz / N));
    return t ? t.h0[this.local(vx, vz)] : 0;
  }

  /** Ground or water under a column, with the rock roof included when a tool targets it. */
  surfaceAt(vx: number, vz: number, includeOverhang = false): number {
    const t = this.tile(Math.floor(vx / N), Math.floor(vz / N));
    if (!t) return 0;
    const i = this.local(vx, vz);
    const surface = t.w[i] !== DRY ? Math.max(t.h[i], t.wl[i]) : t.h[i];
    return includeOverhang && t.ot[i] > t.ob[i] ? Math.max(surface, t.ot[i]) : surface;
  }

  /** Read a changed column for the cursor without opening another tile in this stroke. */
  readPointerColumn(vx: number, vz: number, out: SculptPointerColumn): boolean {
    const gx = Math.floor(vx / N), gz = Math.floor(vz / N);
    const tile = this.tiles.get((gz - GRID_MIN) * GRID_SIZE + (gx - GRID_MIN));
    if (!tile?.editCount) return false;
    const i = this.local(vx, vz);
    const ground = tile.f[i] & COL_BEACH ? tile.h[i] : snapVoxelY(tile.h[i]);
    out[0] = tile.w[i] !== DRY ? Math.max(ground, tile.wl[i]) : ground;
    out[1] = tile.ob[i];
    out[2] = tile.ot[i];
    return true;
  }

  static terrainStamp(state: GameState): string {
    const i = state.infrastructure;
    return i?.coastlineStamp ?? i?.stamp ?? String(i?.revision ?? 0);
  }

  /** A copied simulation state may advance while a stroke is open. Its ground must still match. */
  canCommitTo(state: GameState): boolean {
    return this.islandId === state.islandId && this.terrainVersion === state.terrainVersion &&
      this.mode === state.mode && this.terrainStamp === SculptSession.terrainStamp(state);
  }

  replay(start: VoxelCoord, dabs: SculptReplay["dabs"]): SculptReplay {
    return { tool: this.tool, start, islandId: this.islandId, terrainVersion: this.terrainVersion,
      mode: this.mode, terrainStamp: this.terrainStamp, locks: [...this.tiles.values()].map(t => [t.key, t.locked]), dabs };
  }

  /** Number of tiles this gesture has changed so far (what the player pays for). */
  get tileCount() { return this.changedTiles.size; }

  /**
   * Move the brush along `path` (column coordinates, at least one point) over `dt` seconds.
   * Returns the tiles that now look different and need redrawing.
   */
  dab(path: readonly VoxelCoord[], dt: number, tileLimit = Infinity): SculptTile[] {
    if (this.stopped || !path.length) return [];
    if (this.kind === "arch") return this.arch(path, tileLimit);
    const R = this.radius, flow = FLOW.has(this.kind);
    // Flow brushes need room around the ring for raised ground to settle into. It starts small and
    // widens only as the settling ground actually reaches it, so wide brushes stay quick.
    const margin = flow ? this.spread : 2;
    let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
    for (const p of path) { if (p.vx < ax) ax = p.vx; if (p.vx > bx) bx = p.vx; if (p.vz < az) az = p.vz; if (p.vz > bz) bz = p.vz; }
    const x0 = Math.floor(ax) - R - margin, z0 = Math.floor(az) - R - margin, x1 = Math.ceil(bx) + R + margin, z1 = Math.ceil(bz) + R + margin;
    const Wd = x1 - x0 + 1, Dp = z1 - z0 + 1, n = Wd * Dp;
    reserve(n);
    this.gather(x0, z0, x1, z1, Wd);
    if (this.kind === "river") this.extendRiverProfile(path);
    this.weights(path, x0, z0, Wd, Dp, R);
    const wasRestless = this.restless;
    if (flow) {
      this.flow(dt, Wd, Dp, R);
      if (this.spread < R + 12 && this.nearEdge(Wd, Dp)) this.spread += 8;
    } else if (this.kind === "paint") this.paint(x0, z0, Wd, Dp);
    else if (WATER.has(this.kind)) this.water(x0, z0, Wd, Dp, R);
    else this.shape(x0, z0, Wd, Dp, R);
    this.guardLocked(Wd, Dp);
    this.closeSpans(Wd, Dp);
    this.settleWater(Wd, Dp);
    if (!this.fitsTileLimit(x0, z0, x1, z1, Wd, tileLimit)) {
      this.restless = wasRestless;
      this.stopped = "Not enough money to keep sculpting";
      return [];
    }
    this.trackCourse(path);
    this.dabs++;
    return this.scatter(x0, z0, x1, z1, Wd);
  }

  /**
   * Ground beside a building, road or the edge of the map keeps its height, and the change eases in
   * over the next few columns, so sculpting never leaves a sheer drop against something that cannot move.
   */
  private guardLocked(Wd: number, Dp: number) {
    const n = Wd * Dp;
    let any = false;
    for (let i = 0; i < n; i++) if (!FREE[i]) { any = true; break; }
    if (!any) return;
    const far = 14;
    for (let i = 0; i < n; i++) TMP[i] = FREE[i] ? far : 0;
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x;
      if (x > 0 && TMP[i - 1] + 1 < TMP[i]) TMP[i] = TMP[i - 1] + 1;
      if (z > 0 && TMP[i - Wd] + 1 < TMP[i]) TMP[i] = TMP[i - Wd] + 1;
    }
    for (let z = Dp - 1; z >= 0; z--) for (let x = Wd - 1; x >= 0; x--) {
      const i = z * Wd + x;
      if (x < Wd - 1 && TMP[i + 1] + 1 < TMP[i]) TMP[i] = TMP[i + 1] + 1;
      if (z < Dp - 1 && TMP[i + Wd] + 1 < TMP[i]) TMP[i] = TMP[i + Wd] + 1;
    }
    for (let i = 0; i < n; i++) {
      const d = TMP[i];
      if (!d || d >= far) continue;
      const lim = (d - 1) * 0.4;
      if (H[i] > H0[i] + lim) H[i] = H0[i] + lim;
      else if (H[i] < H0[i] - lim) H[i] = H0[i] - lim;
    }
  }

  /** Has this gesture's moved ground come within a few columns of the edge of the working window? */
  private nearEdge(Wd: number, Dp: number): boolean {
    const moved = (i: number) => H[i] !== H0[i];
    for (let k = 0; k < 4; k++) {
      for (let x = 0; x < Wd; x++) if (moved(k * Wd + x) || moved((Dp - 1 - k) * Wd + x)) return true;
      for (let z = 0; z < Dp; z++) if (moved(z * Wd + k) || moved(z * Wd + Wd - 1 - k)) return true;
    }
    return false;
  }

  // ---------- Window in and out ----------
  private gather(x0: number, z0: number, x1: number, z1: number, Wd: number, original = false) {
    const tx0 = Math.floor(x0 / N), tz0 = Math.floor(z0 / N), tx1 = Math.floor(x1 / N), tz1 = Math.floor(z1 / N);
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const t = this.tile(tx, tz);
      const cx0 = Math.max(x0, tx * N), cx1 = Math.min(x1, tx * N + N - 1), cz0 = Math.max(z0, tz * N), cz1 = Math.min(z1, tz * N + N - 1);
      const free = t && !t.locked ? 1 : 0;
      for (let z = cz0; z <= cz1; z++) {
        const row = (z - z0) * Wd + (cx0 - x0), src = (z - tz * N) * N + (cx0 - tx * N), len = cx1 - cx0 + 1;
        if (!t) { H.fill(MIN_ELEVATION / 2, row, row + len); H0.fill(MIN_ELEVATION / 2, row, row + len); COV.fill(0, row, row + len); FREE.fill(0, row, row + len); W.fill(SALT, row, row + len); WL.fill(SEA, row, row + len); M.fill(SAND, row, row + len); M0.fill(SAND, row, row + len); F.fill(0, row, row + len); FORM.fill(0, row, row + len); ALONG.fill(0, row, row + len); ANG.fill(0, row, row + len); OB.fill(0, row, row + len); OT.fill(0, row, row + len); continue; }
        const { h, h0, cov, along, ang, wl, m, m0, w, f, form, ob, ot } = t;
        for (let k = 0; k < len; k++) {
          const a = row + k, b = src + k;
          H[a] = original ? h0[b] : h[b]; H0[a] = h0[b];
          COV[a] = cov[b]; ALONG[a] = along[b]; ANG[a] = ang[b]; WL[a] = original ? t.wl0[b] : wl[b];
          M[a] = original ? m0[b] : m[b]; M0[a] = m0[b]; W[a] = original ? t.w0[b] : w[b];
          F[a] = original ? t.f0[b] : f[b]; FORM[a] = original ? t.form0[b] : form[b]; FREE[a] = free;
          OB[a] = original ? t.ob0[b] : ob[b]; OT[a] = original ? t.ot0[b] : ot[b];
        }
      }
    }
  }

  /** Check the scratch window before applying it, leaving the last affordable preview intact. */
  private fitsTileLimit(x0: number, z0: number, x1: number, z1: number, Wd: number, limit: number, replace = false, preserveFootprint = false) {
    if (limit === Infinity && !preserveFootprint) return true;
    let total = replace ? 0 : this.tileCount;
    for (let tz = Math.floor(z0 / N); tz <= Math.floor(z1 / N); tz++) {
      for (let tx = Math.floor(x0 / N); tx <= Math.floor(x1 / N); tx++) {
        const t = this.tile(tx, tz);
        if (!t || t.locked) continue;
        let count = replace ? 0 : t.editCount;
        const cx0 = Math.max(x0, tx * N), cx1 = Math.min(x1, tx * N + N - 1);
        const cz0 = Math.max(z0, tz * N), cz1 = Math.min(z1, tz * N + N - 1);
        for (let z = cz0; z <= cz1; z++) {
          let wi = (z - z0) * Wd + (cx0 - x0), ti = (z - tz * N) * N + (cx0 - tx * N);
          for (let x = cx0; x <= cx1; x++, wi++, ti++) {
            count += Number(columnChanged(t, ti, wi)) - (replace ? 0 : t.edits[ti]);
          }
        }
        if (preserveFootprint && (count > 0) !== (t.editCount > 0)) return false;
        total += Number(count > 0) - Number(!replace && t.editCount > 0);
      }
    }
    return total <= limit;
  }

  private scatter(x0: number, z0: number, x1: number, z1: number, Wd: number): SculptTile[] {
    const out: SculptTile[] = [];
    const tx0 = Math.floor(x0 / N), tz0 = Math.floor(z0 / N), tx1 = Math.floor(x1 / N), tz1 = Math.floor(z1 / N);
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const t = this.tile(tx, tz);
      if (!t || t.locked) continue;
      const cx0 = Math.max(x0, tx * N), cx1 = Math.min(x1, tx * N + N - 1), cz0 = Math.max(z0, tz * N), cz1 = Math.min(z1, tz * N + N - 1);
      let redraw = false;
      for (let z = cz0; z <= cz1; z++) {
        let wi = (z - z0) * Wd + (cx0 - x0), ti = (z - tz * N) * N + (cx0 - tx * N);
        for (let x = cx0; x <= cx1; x++, wi++, ti++) {
          const h = H[wi];
          t.h[ti] = h; t.cov[ti] = COV[wi]; t.along[ti] = ALONG[wi]; t.ang[ti] = ANG[wi]; t.m[ti] = M[wi]; t.w[ti] = W[wi]; t.wl[ti] = WL[wi]; t.f[ti] = F[wi]; t.form[ti] = FORM[wi];
          t.ob[ti] = OB[wi]; t.ot[ti] = OT[wi];
          const edit = Number(columnChanged(t, ti, wi));
          t.editCount += edit - t.edits[ti];
          t.edits[ti] = edit;
          const sig = drawnSignature(h, M[wi], W[wi], WL[wi], F[wi]), span = spanSignature(OB[wi], OT[wi]);
          if (sig !== t.drawn[ti] || span !== t.drawnSpan[ti]) { t.drawn[ti] = sig; t.drawnSpan[ti] = span; redraw = true; }
        }
      }
      if (redraw) out.push(t);
      if (t.editCount) this.changedTiles.add(t);
      else this.changedTiles.delete(t);
    }
    return out;
  }

  /** How strongly this dab reaches each column: distance to the path, as 1 under the finger to 0 at the rim. */
  private weights(path: readonly VoxelCoord[], x0: number, z0: number, Wd: number, Dp: number, R: number) {
    WGT.fill(0, 0, Wd * Dp);
    const reach = R + 0.5;
    const seg = (ax: number, az: number, bx: number, bz: number, travelled: number) => {
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz, len = Math.sqrt(len2);
      const lx0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach) - x0), lx1 = Math.min(Wd - 1, Math.ceil(Math.max(ax, bx) + reach) - x0);
      const lz0 = Math.max(0, Math.floor(Math.min(az, bz) - reach) - z0), lz1 = Math.min(Dp - 1, Math.ceil(Math.max(az, bz) + reach) - z0);
      for (let lz = lz0; lz <= lz1; lz++) for (let lx = lx0; lx <= lx1; lx++) {
        const px = lx + x0 + 0.5 - ax, pz = lz + z0 + 0.5 - az;
        const u = len2 > 0 ? clamp((px * dx + pz * dz) / len2, 0, 1) : 0;
        const ex = px - dx * u, ez = pz - dz * u, d = Math.sqrt(ex * ex + ez * ez) / reach;
        if (d >= 1) continue;
        const i = lz * Wd + lx, c = 1 - d;
        if (c > WGT[i]) { WGT[i] = c; TMP2[i] = travelled + u * len; TMP3[i] = Math.atan2(ez, ex); }
      }
    };
    let travelled = this.travelled;
    if (path.length === 1) seg(path[0].vx + 0.5, path[0].vz + 0.5, path[0].vx + 0.5, path[0].vz + 0.5, travelled);
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1], b = path[j];
      seg(a.vx + 0.5, a.vz + 0.5, b.vx + 0.5, b.vz + 0.5, travelled);
      travelled += Math.hypot(b.vx - a.vx, b.vz - a.vz);
    }
    this.travelled = travelled;
    // Stencil brushes: remember the closest the finger has come.
    for (let i = 0, n = Wd * Dp; i < n; i++) {
      if (WGT[i] > COV[i] + 1e-4 && FREE[i]) { COV[i] = WGT[i]; ALONG[i] = TMP2[i]; ANG[i] = TMP3[i]; }
    }
  }

  private trackCourse(path: readonly VoxelCoord[]) {
    if (this.kind !== "river" && this.kind !== "canal") return;
    for (const p of path) {
      const gx = Math.floor(p.vx / N), gz = Math.floor(p.vz / N), last = this.lastCourseTile;
      if (last && last[0] === gx && last[1] === gz) continue;
      if (last) {
        const dx = Math.sign(gx - last[0]), dz = Math.sign(gz - last[1]);
        // DIRECTIONS order: north, east, south, west.
        const dir = dz < 0 && !dx ? 0 : dx > 0 && !dz ? 1 : dz > 0 && !dx ? 2 : dx < 0 && !dz ? 3 : -1;
        if (dir >= 0) { this.course.set(tileKey(last[0], last[1]), dir); this.course.set(tileKey(gx, gz), dir); }
      }
      this.lastCourseTile = [gx, gz];
    }
  }

  /** Ground that rises to meet a rock span above it fills the opening: the span becomes solid ground. */
  private closeSpans(Wd: number, Dp: number) {
    for (let i = 0, n = Wd * Dp; i < n; i++) {
      if (OT[i] <= OB[i] || H[i] < OB[i] - 0.05 || !FREE[i]) continue;
      H[i] = Math.max(H[i], OT[i]);
      OT[i] = OB[i] = 0;
    }
  }

  // ---------- Natural arch ----------
  private readonly archTiles = new Set<SculptTile>();
  private archStart: VoxelCoord | null = null;
  /**
   * A rock arch from where the finger went down to where it is now. Each call takes back the last
   * arch and builds a new one, so the arch follows the finger until it lifts. A tap builds one as wide as the brush.
   */
  private arch(path: readonly VoxelCoord[], tileLimit: number): SculptTile[] {
    const start = (this.archStart ??= path[0]), end = path[path.length - 1], R = this.radius;
    let ax = start.vx + 0.5, az = start.vz + 0.5, bx = end.vx + 0.5, bz = end.vz + 0.5;
    let len = Math.hypot(bx - ax, bz - az);
    if (len < Math.max(6, R * 0.75)) {
      const half = Math.max(8, R * 1.5);
      ax = start.vx + 0.5 - half; bx = start.vx + 0.5 + half; az = bz = start.vz + 0.5; len = half * 2;
    }
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    len = Math.min(len, 220);
    bx = ax + ux * len;
    bz = az + uz * len;
    const cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const halfSpan = len / 2, halfWidth = clamp(R * 0.45, 2.5, 14);
    // Proportions of a sandstone arch: about half as tall as it is wide, with a band of rock a quarter of that thick.
    const rise = clamp(len * 0.25 * 0.7 * this.scale, 1.5, 18), thick = clamp(rise * 0.26, 0.75, 4.5);
    const reach = Math.ceil(Math.max(halfSpan, halfWidth)) + 3;
    const x0 = Math.floor(cx) - reach, z0 = Math.floor(cz) - reach, x1 = Math.ceil(cx) + reach, z1 = Math.ceil(cz) + reach;
    const Wd = x1 - x0 + 1, Dp = z1 - z0 + 1;
    reserve(Wd * Dp);
    this.gather(x0, z0, x1, z1, Wd, true);
    const footA = this.startHeightAt(Math.floor(ax), Math.floor(az)), footB = this.startHeightAt(Math.floor(bx), Math.floor(bz));
    const seed = this.seed, grain = 1 / Math.max(2, halfWidth * 0.7);
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x;
      if (!FREE[i]) continue;
      const rx = x + x0 + 0.5 - cx, rz = z + z0 + 0.5 - cz;
      const u = (rx * ux + rz * uz) / halfSpan;
      if (Math.abs(u) >= 1) continue;
      const wx = x + x0, wz = z + z0;
      const rough = fbm(wx * grain, wz * grain, seed) - 0.5;
      // Weathering narrows the crown and leaves broader, irregular rock feet.
      const shoulder = 0.76 + 0.24 * smoothstep(0.3, 0.95, Math.abs(u)) + rough * 0.21;
      const lean = halfWidth * 0.14 * Math.sin(u * 2.5 + seed);
      const v = (-rx * uz + rz * ux - lean) / (halfWidth * shoulder);
      if (Math.abs(v) >= 1) continue;
      const across = 1 - 0.24 * v * v - 0.5 * Math.pow(Math.abs(v), 6);
      const base = footA + (footB - footA) * (u + 1) * 0.5;
      const outer = rise * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6))) * across + rough * thick * 0.35;
      if (outer < 0.3) continue;
      const open = Math.abs(u + rough * 0.06 + 0.045) / 0.6;
      const inner = open < 1 ? (rise - thick) * Math.sqrt(1 - open * open) * (0.97 + rough * 0.1) : 0;
      const top = Math.min(MAX_ELEVATION, base + outer);
      if (open < 1 && inner > 0.6 && base + inner > H[i] + 0.5) {
        // Under the span: rock above, open air below. Where the band would be too thin to stand, there is no rock at all.
        if (top < base + inner + 0.5) continue;
        OB[i] = Math.round((base + inner) * 4) / 4;
        OT[i] = Math.max(OB[i] + 0.5, Math.round(top * 4) / 4);
      } else if (top > H[i]) {
        H[i] = top;
        OB[i] = OT[i] = 0;
        // Layered sandstone, like a canyon wall.
        M[i] = Math.floor((top + 40) / 0.75) % 2 ? CLAY : ROCK;
        F[i] = (F[i] | COL_STRATA) & ~(COL_BEACH | COL_PAINTED);
        FORM[i] = FORM_BANK;
      }
    }
    this.guardLocked(Wd, Dp);
    this.settleWater(Wd, Dp);
    if (!this.fitsTileLimit(x0, z0, x1, z1, Wd, tileLimit, true)) {
      this.stopped = "Not enough money to keep sculpting";
      return [];
    }
    const redraw = new Set<SculptTile>();
    for (const t of this.archTiles) {
      t.h.set(t.h0); t.m.set(t.m0); t.w.set(t.w0); t.wl.set(t.wl0); t.f.set(t.f0); t.form.set(t.form0); t.ob.set(t.ob0); t.ot.set(t.ot0);
      for (let i = 0; i < AREA; i++) { t.drawn[i] = drawnSignature(t.h[i], t.m[i], t.w[i], t.wl[i], t.f[i]); t.drawnSpan[i] = spanSignature(t.ob[i], t.ot[i]); }
      t.edits.fill(0); t.editCount = 0;
      this.changedTiles.delete(t);
      redraw.add(t);
    }
    this.archTiles.clear();
    this.dabs++;
    for (const t of this.scatter(x0, z0, x1, z1, Wd)) redraw.add(t);
    for (const t of this.changedTiles) this.archTiles.add(t);
    return [...redraw];
  }

  // ---------- Flow brushes ----------
  private flow(dt: number, Wd: number, Dp: number, R: number) {
    const n = Wd * Dp, kind = this.kind, s = [0.5, 1, 2][this.strengthIndex];
    const seconds = clamp(dt, 0.016, 0.6);
    if (kind === "raise" || kind === "lower") {
      // Bigger brushes move more earth, so a wide brush builds a broad hill rather than a low swelling.
      const rate = 2 * s * clamp(Math.sqrt(R / 16), 0.6, 1.6) * (kind === "raise" ? 1 : -1);
      const amount = rate * seconds;
      for (let i = 0; i < n; i++) {
        const c = WGT[i];
        if (!c || !FREE[i]) continue;
        const t = 1 - c, f = (1 - t * t) * (1 - t * t);
        if (amount < 0 && OT[i] > OB[i]) {
          // Lower wears away a rock span from the top before it touches the ground beneath.
          OT[i] += amount * f * 1.5;
          if (OT[i] < OB[i] + 0.25) OT[i] = OB[i] = 0;
          continue;
        }
        H[i] = clamp(H[i] + amount * f, MIN_ELEVATION, MAX_ELEVATION);
      }
      this.restless = this.relax(Wd, Dp, Math.max(2, Math.min(6, Math.ceil(Math.abs(amount) / SOIL_REPOSE) + 1))) || this.restless;
      this.round(Wd, Dp, 1 - Math.exp(-seconds * 3.5));
    } else if (kind === "smooth") {
      const r = Math.max(1, Math.round(R / 4)), k = 1 - Math.exp(-seconds * 9 * s);
      this.blur(Wd, Dp, r);
      for (let i = 0; i < n; i++) {
        const c = WGT[i];
        if (!c || !FREE[i]) continue;
        H[i] += (TMP[i] - H[i]) * k * smoothstep(0, 0.5, c);
      }
    } else {
      // Flatten: level to where the finger first touched. The middle of the brush settles in a fraction of a second.
      const k = 1 - Math.exp(-seconds * 14 * s);
      for (let i = 0; i < n; i++) {
        const c = WGT[i];
        if (!c || !FREE[i]) continue;
        H[i] += (this.anchor - H[i]) * k * smoothstep(0, 0.35, c);
      }
      // The edge of the levelled ground settles into a bank instead of standing as a sheer wall of earth.
      this.restless = this.relax(Wd, Dp, 3) || this.restless;
    }
    this.surfaceAfterFlow(Wd, Dp);
  }

  /**
   * Let ground steeper than it can hold slump to its neighbours, so raised land settles into natural slopes.
   * Sixteen directions are checked, which keeps a settled mound round instead of square.
   */
  private relax(Wd: number, Dp: number, passes: number): boolean {
    const digging = this.kind === "lower", either = this.kind === "flatten";
    // Only the ground this gesture has touched can be out of balance: work inside its bounds, not the whole window.
    let ax = Wd, az = Dp, bx = -1, bz = -1;
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x;
      if (!WGT[i] && H[i] === H0[i]) continue;
      if (x < ax) ax = x; if (x > bx) bx = x; if (z < az) az = z; if (z > bz) bz = z;
    }
    if (bx < 0) return false;
    ax = Math.max(0, ax - 3); az = Math.max(0, az - 3); bx = Math.min(Wd - 1, bx + 3); bz = Math.min(Dp - 1, bz + 3);
    let moved = false;
    for (let pass = 0; pass < passes; pass++) {
      moved = false;
      for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
        const i = z * Wd + x;
        for (let nb = 0; nb < 8; nb++) {
          const nx = x + REACH_X[nb], nz = z + REACH_Z[nb];
          if (nx >= Wd || nz >= Dp || nz < 0) continue;
          const j = nz * Wd + nx, diff = H[i] - H[j], steep = diff < 0 ? -diff : diff;
          // Most neighbours are well within what even loose soil holds: skip them before looking anything else up.
          if (steep <= SOIL_LIMIT[nb]) continue;
          const hi = diff > 0 ? i : j;
          const hold = (M[hi] === ROCK || M[hi] === SNOW ? ROCK_REPOSE : SOIL_REPOSE) * REACH_D[nb];
          const over = steep - hold;
          if (over <= 0.002) continue;
          const lo = diff > 0 ? j : i, share = over * 0.3;
          // Only ground this gesture has piled up (or undercut) slumps; cliffs made earlier stand as they were.
          const mine = digging ? lo : hi;
          if (!WGT[mine] && Math.abs(H[mine] - H0[mine]) < 1e-3 && !(either && Math.abs(H[lo] - H0[lo]) >= 1e-3)) continue;
          if (FREE[hi] && FREE[lo]) { H[hi] -= share; H[lo] += share; }
          else if (FREE[lo]) H[lo] += share * 2;
          else if (FREE[hi]) H[hi] -= share * 2;
          else continue;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return moved;
  }

  /** Soften the ground this gesture has moved, so a raised hill keeps a rounded top instead of a point. */
  private round(Wd: number, Dp: number, amount: number) {
    this.blur(Wd, Dp, clamp(Math.round(this.radius / 7), 1, 6));
    for (let i = 0, n = Wd * Dp; i < n; i++) {
      if (!FREE[i]) continue;
      const mine = Math.min(1, Math.abs(H[i] - H0[i]) * 2);
      if (mine > 0) H[i] += (TMP[i] - H[i]) * amount * mine;
    }
  }

  /** Box blur of the window's heights (or of `src`) into TMP. */
  private blur(Wd: number, Dp: number, r: number, src: Float32Array = H) {
    for (let z = 0; z < Dp; z++) {
      let sum = 0, cnt = 0;
      for (let x = 0; x < Math.min(Wd, r + 1); x++) { sum += src[z * Wd + x]; cnt++; }
      for (let x = 0; x < Wd; x++) {
        TMP2[z * Wd + x] = sum / cnt;
        const add = x + r + 1, drop = x - r;
        if (add < Wd) { sum += src[z * Wd + add]; cnt++; }
        if (drop >= 0) { sum -= src[z * Wd + drop]; cnt--; }
      }
    }
    for (let x = 0; x < Wd; x++) {
      let sum = 0, cnt = 0;
      for (let z = 0; z < Math.min(Dp, r + 1); z++) { sum += TMP2[z * Wd + x]; cnt++; }
      for (let z = 0; z < Dp; z++) {
        TMP[z * Wd + x] = sum / cnt;
        const add = z + r + 1, drop = z - r;
        if (add < Dp) { sum += TMP2[add * Wd + x]; cnt++; }
        if (drop >= 0) { sum -= TMP2[drop * Wd + x]; cnt--; }
      }
    }
  }

  /** Flow brushes keep the ground they find: new land above the tide line turns from sand to grass. */
  private surfaceAfterFlow(Wd: number, Dp: number) {
    const n = Wd * Dp;
    for (let i = 0; i < n; i++) {
      if (!FREE[i] || F[i] & (COL_PAINTED | COL_BEACH)) continue;
      const moved = H[i] - H0[i];
      if (M[i] === SAND && moved > 0.4 && H[i] > SEA + 0.75) M[i] = GRASS;
      else if (M[i] === SNOW && H[i] < SNOW_LINE - 1.5 && moved < -0.5) M[i] = ROCK;
    }
  }

  // ---------- Paint ----------
  private paint(x0: number, z0: number, Wd: number, Dp: number) {
    const mat = Math.max(0, COLUMN_MATERIALS.indexOf((this.tool.material ?? "sand") as Material));
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x, c = COV[i];
      if (!c || !FREE[i]) continue;
      // A dithered edge blends the new ground into the old.
      if (c > 0.28 || hash(x + x0, z + z0, 11) < c * 3.4) { M[i] = mat; F[i] |= COL_PAINTED; }
    }
  }

  // ---------- Shape brushes ----------
  private shape(x0: number, z0: number, Wd: number, Dp: number, R: number) {
    const kind = this.kind, Rm = R * 0.25, sc = this.scale, seed = this.seed, anchor = this.anchor;
    const big = 1 / Math.max(3, R * 0.6), mid = 1 / Math.max(2, R * 0.22), fine = 1 / Math.max(1.5, R * 0.1);
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x, cov = COV[i];
      if (!cov || !FREE[i]) continue;
      const wx = x + x0, wz = z + z0, base = H0[i];
      let h = base;
      switch (kind) {
        case "mountain": {
          // Rock spurs run down the fall line with gullies between them, around a single tap or out from a
          // dragged crest. Along a drag the crest rises to summits and dips to saddles.
          const c = clamp(cov + (fbm(wx * big, wz * big, seed) - 0.5) * 0.3 * Math.sin(Math.PI * cov), 0, 1);
          const along = smoothstep(R * 0.6, R * 2.2, ALONG[i]);
          const summit = 1 - along * 0.6 * (1 - fbm(wx * big * 0.55 + 31, wz * big * 0.55 + 17, seed + 5));
          const full = Math.min(Rm * 1.3 * sc, 21), peak = full * summit;
          const fold = 1 - Math.abs(vnoise(ALONG[i] / (R * 0.62) + 1.6 * Math.cos(ANG[i]) + c * 0.35, 1.6 * Math.sin(ANG[i]), seed + 9) * 2 - 1);
          const spur = smoothstep(0.3, 0.8, fold);
          // A spur stands proud of the cone and a gully cuts into it; they all meet at a pointed summit and at the foot.
          h = base + peak * Math.pow(c, 1.0 + 0.9 * (1 - spur)) + peak * 0.04 * (vnoise(wx * fine, wz * fine, seed + 20) - 0.5) * smoothstep(0, 0.3, c);
          TMP3[i] = (h - base) / full;
          TMP[i] = c;
          TMP2[i] = spur;
          break;
        }
        case "hill": {
          const c = clamp(cov * (0.9 + 0.2 * fbm(wx * big, wz * big, seed)), 0, 1);
          if (M[i] === SAND && F[i] & COL_PAINTED) {
            // On painted sand a hill is a dune field: long crests with a gentle windward side and a steep slip face.
            // The pattern is fixed to the map, so strokes laid side by side join into one desert.
            const wave = Math.max(10, R * 0.85);
            const phase = (wx * 0.83 + wz * 0.56) / wave + (fbm(wx / (wave * 1.6), wz / (wave * 1.6), 77) - 0.5) * 2.2;
            const saw = phase - Math.floor(phase);
            const crest = saw < 0.7 ? smoother(saw / 0.7) : 1 - smoother((saw - 0.7) / 0.3);
            h = base + Rm * 0.5 * sc * smoother(c) * (0.18 + 0.82 * crest * (0.6 + 0.4 * vnoise(wx / wave, wz / wave, 78)));
          } else h = base + Rm * 0.42 * sc * smoother(c) * (0.92 + 0.16 * vnoise(wx * big * 2, wz * big * 2, seed + 4));
          break;
        }
        case "valley": {
          const c = clamp(cov * (0.9 + 0.2 * fbm(wx * big, wz * big, seed)), 0, 1);
          h = base - Rm * 0.38 * sc * smoother(c);
          break;
        }
        case "canyon": {
          // Steep walls stepped into rock ledges, and a level floor.
          const c = clamp(cov + (fbm(wx * big * 1.6, wz * big * 1.6, seed) - 0.5) * 0.16 * smoothstep(0, 0.2, cov), 0, 1);
          const wall = smoothstep(0.1, 0.52, c);
          const ledged = wall * 0.45 + (Math.round(wall * 4) / 4) * 0.55;
          h = base - Math.min(Rm * 0.95 * sc, 9) * ledged;
          break;
        }
        case "cliff": {
          // A level top at a set height above where the finger began. From the outside in: a scree slope,
          // a sheer face stepped into a couple of rock ledges, then the flat top.
          const c = clamp(cov + (fbm(wx * mid, wz * mid, seed) - 0.5) * 0.16 * smoothstep(0, 0.15, cov), 0, 1);
          const top = anchor + Math.min(Math.max(1.25, Rm * 0.62) * sc, 14);
          const scree = smoothstep(0, 0.2, c) * 0.2, face = smoothstep(0.18, 0.33, c);
          const ledged = face * 0.35 + (Math.round(face * 3) / 3) * 0.65;
          h = Math.max(base, base + (top - base) * (scree * (1 - ledged) + ledged));
          break;
        }
        case "terrace": {
          // Steps sit at whole multiples of the step height, so level ground around the slope is left alone.
          const step = clamp(Rm / 4, 0.5, 2);
          const level = Math.round(base / step) * step;
          h = base + (level - base) * smoothstep(0, 0.35, cov);
          break;
        }
        case "sharpen": {
          h = base + (fbm(wx * fine * 0.7, wz * fine * 0.7, seed + 6) - 0.5) * 2 * Rm * 0.14 * sc * smoothstep(0, 0.5, cov);
          break;
        }
        case "peninsula": {
          // New land at the island's own level, with a beach sloping into the sea around it.
          const c = clamp(cov * (0.88 + 0.24 * fbm(wx * big, wz * big, seed)), 0, 1);
          const crown = 0;
          // The middle is level ground; around it the new land shelves away, through a beach, down to the old sea floor.
          const target = base < crown ? base + (crown - base) * smoothstep(0, 0.5, c) : base;
          h = Math.max(base, target);
          break;
        }
        default:
          break;
      }
      H[i] = clamp(h, MIN_ELEVATION, MAX_ELEVATION);
    }
    this.surfaceAfterShape(x0, z0, Wd, Dp);
  }

  /** Dress the ground a shape brush has just moved: rock where it is steep, snow up high, grass where it is gentle. */
  private surfaceAfterShape(x0: number, z0: number, Wd: number, Dp: number) {
    const kind = this.kind, seed = this.seed;
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x;
      if (!COV[i] || !FREE[i] || F[i] & COL_PAINTED) continue;
      const h = H[i], moved = h - H0[i];
      if (Math.abs(moved) < 0.12 && kind !== "peninsula") continue;
      // Steepness in metres per column, measured the same in every direction.
      const dx = (x < Wd - 1 ? H[i + 1] : h) - (x > 0 ? H[i - 1] : h), dz = (z < Dp - 1 ? H[i + Wd] : h) - (z > 0 ? H[i - Wd] : h);
      const slope = Math.sqrt(dx * dx + dz * dz) * 0.5;
      const wx = x + x0, wz = z + z0, n = vnoise(wx / 5, wz / 5, seed + 30);
      let m = M[i];
      switch (kind) {
        case "mountain": {
          // Snow on the upper third of a tall peak, bare rock on the spurs and steep faces, grass in the gullies and on the foothills.
          const spur = TMP2[i], rel = TMP3[i];
          if (rel > 0.62 + (n - 0.5) * 0.14 && h > 4 && slope < 1.1) m = SNOW;
          else if (slope > 0.45 + n * 0.1 || rel > 0.3 - 0.2 * spur + (n - 0.5) * 0.1) m = ROCK;
          else m = GRASS;
          break;
        }
        case "hill":
          if (m === SAND && h > SEA + 0.75) m = GRASS;
          break;
        case "canyon": {
          const depth = -moved;
          if (slope > 0.2) { m = Math.floor((h + 40) / 0.75) % 2 ? CLAY : ROCK; F[i] |= COL_STRATA; } // layered rock walls
          else if (depth > 0.6) { m = CLAY; F[i] &= ~COL_STRATA; }
          break;
        }
        case "cliff":
          if (slope > 0.3) { m = Math.floor((h + 40) / 0.75) % 2 ? CLAY : ROCK; F[i] |= COL_STRATA; } // layered rock face
          // Level ground keeps what grew there before; land lifted out of the sea or off a beach turns to grass.
          else { m = (M0[i] === SAND || W[i] !== DRY) && h > SEA + 0.75 ? GRASS : M0[i]; F[i] &= ~COL_STRATA; }
          break;
        case "valley":
          if (slope > 0.6) m = ROCK;
          break;
        case "sharpen":
          if (slope > 0.3 + n * 0.1) m = ROCK;
          break;
        case "peninsula":
          if (moved > 0.01 || W[i] === SALT) m = h > -0.1 ? ((this.tool.material ? COLUMN_MATERIALS.indexOf(this.tool.material) : GRASS) as number) : SAND;
          if (moved > 0.01) FORM[i] = FORM_BANK;
          break;
        default:
          break;
      }
      M[i] = m;
      F[i] &= ~COL_BEACH;
    }
  }

  // ---------- Water brushes ----------
  private extendRiverProfile(path: readonly VoxelCoord[]) {
    const levels = this.riverProfile, lowest = MIN_ELEVATION + 0.25;
    if (!levels.length) levels.push(Math.max(lowest, this.waterLevel));
    let distance = this.travelled;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const dx = b.vx - a.vx, dz = b.vz - a.vz;
      const span = Math.hypot(dx, dz);
      const end = distance + span;
      if (span > 0) {
        for (let step = levels.length; step <= end; step++) {
          const fraction = (step - distance) / span;
          const vx = Math.round(a.vx + dx * fraction), vz = Math.round(a.vz + dz * fraction);
          const bed = snapVoxelY(this.startHeightAt(vx, vz));
          const describedGrade = this.waterLevel - Math.min(0.8, step * 0.004);
          levels.push(Math.max(lowest, Math.min(levels[step - 1], describedGrade, bed - 0.25)));
        }
      }
      distance = end;
    }
  }

  private water(x0: number, z0: number, Wd: number, Dp: number, R: number) {
    const kind = this.kind, depth = clamp(this.tool.depth ?? 1.5, 0.25, 8), seed = this.seed;
    const big = 1 / Math.max(3, R * 0.6);
    const salt = kind === "bay", form = kind === "bay" ? FORM_BAY : kind === "canal" ? FORM_CANAL : kind === "river" ? FORM_RIVER : kind === "spring" ? FORM_SPRING : FORM_LAKE;
    const still = kind === "pond" || kind === "lake" || kind === "spring";
    for (let z = 0; z < Dp; z++) for (let x = 0; x < Wd; x++) {
      const i = z * Wd + x, cov = COV[i];
      if (!cov || !FREE[i]) continue;
      const wx = x + x0, wz = z + z0;
      if (kind === "river") {
        // Columns across the same cross section read the same grade. The centerline
        // follows the bed without borrowing height from the banks or rising after a dip.
        const index = Math.min(this.riverProfile.length - 1, Math.floor(ALONG[i]));
        const level = Math.round(this.riverProfile[index] * 100) / 100;
        const base = H0[i];
        const floor = level - depth * smoothstep(0.25, 0.63, cov);
        // A dry shoulder tapers into the original bank instead of ending in a narrow earth wall.
        H[i] = clamp(snapVoxelY(Math.min(base, base + (floor - base) * smoothstep(0, 0.26, cov))), MIN_ELEVATION, MAX_ELEVATION);
        if (cov > 0.25 && H[i] <= level - 0.02) {
          W[i] = FRESH;
          WL[i] = level;
          FORM[i] = FORM_RIVER;
          F[i] = (F[i] | COL_WET) & ~COL_BEACH;
          if (!(F[i] & COL_PAINTED)) M[i] = SAND;
        }
        continue;
      }
      const level = this.waterLevel;
      let bank: number;
      if (kind === "canal") bank = cov > 0.24 ? 1 : cov / 0.24;
      else bank = smoother(clamp((cov * (0.9 + 0.2 * fbm(wx * big, wz * big, seed))) / 0.8, 0, 1));
      const carve = depth * bank, base = H0[i];
      if (carve > 0.08) {
        const floor = level - carve;
        const h = Math.min(base, floor);
        H[i] = clamp(h, MIN_ELEVATION, MAX_ELEVATION);
        if (H[i] < level - 0.01) { W[i] = salt ? SALT : FRESH; WL[i] = level; }
        FORM[i] = form;
        F[i] = (F[i] | COL_WET) & ~COL_BEACH;
        if (!(F[i] & COL_PAINTED)) M[i] = kind === "canal" ? CLAY : SAND;
      } else {
        // The shore: damp ground, and a low bank wherever the land would otherwise let the water spill.
        if (still && base < level + 0.25 && W[i] === DRY) H[i] = Math.max(base, level + 0.25);
        F[i] |= COL_WET;
        if (kind !== "canal" && M[i] === GRASS && !(F[i] & COL_PAINTED) && carve > 0.02) M[i] = SAND;
      }
    }
  }

  /** Keep each column's water honest after the ground under it has moved. */
  private settleWater(Wd: number, Dp: number) {
    const n = Wd * Dp;
    for (let i = 0; i < n; i++) {
      if (!FREE[i]) continue;
      const h = H[i];
      if (W[i] === SALT && h > SEA + 0.05) W[i] = DRY;
      else if (W[i] === FRESH && h >= WL[i] - 0.01) W[i] = DRY;
    }
    if (!WATER.has(this.kind) && this.kind !== "paint") {
      // Ground dug below the tide beside the sea lets the sea in.
      for (let sweep = 0; sweep < 2; sweep++) {
        for (let k = 0; k < n; k++) {
          const i = sweep ? n - 1 - k : k;
          if (!FREE[i] || W[i] !== DRY || H[i] >= SEA - 0.01 || H[i] > H0[i] - 0.01) continue;
          const x = i % Wd, z = (i - x) / Wd;
          const sea = (x > 0 && W[i - 1] === SALT && WL[i - 1] <= SEA + 0.05) || (x < Wd - 1 && W[i + 1] === SALT && WL[i + 1] <= SEA + 0.05) ||
            (z > 0 && W[i - Wd] === SALT && WL[i - Wd] <= SEA + 0.05) || (z < Dp - 1 && W[i + Wd] === SALT && WL[i + Wd] <= SEA + 0.05);
          if (sea) { W[i] = SALT; WL[i] = SEA; FORM[i] = FORM_BAY; if (!(F[i] & COL_PAINTED)) M[i] = SAND; }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (!FREE[i]) continue;
      if (W[i] !== DRY) F[i] |= COL_WET;
      else if (Math.abs(H[i] - H0[i]) > 1e-3 && !WATER.has(this.kind)) {
        if (H[i] <= SEA + 0.3) F[i] |= COL_WET;
        else F[i] &= ~COL_WET;
      }
    }
  }

  /**
   * Finish the gesture: let any ground still steeper than it can hold come to rest.
   * Returns the tiles that changed while settling.
   */
  settle(tileLimit = Infinity): SculptTile[] {
    if (!this.restless || !this.changedTiles.size) return [];
    this.restless = false;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const t of this.changedTiles) { x0 = Math.min(x0, t.gx * N); z0 = Math.min(z0, t.gz * N); x1 = Math.max(x1, t.gx * N + N - 1); z1 = Math.max(z1, t.gz * N + N - 1); }
    x0 -= 4; z0 -= 4; x1 += 4; z1 += 4;
    const Wd = x1 - x0 + 1, Dp = z1 - z0 + 1;
    if (Wd * Dp > 700_000) return [];
    reserve(Wd * Dp);
    this.gather(x0, z0, x1, z1, Wd);
    WGT.fill(0, 0, Wd * Dp);
    this.relax(Wd, Dp, 10);
    this.surfaceAfterFlow(Wd, Dp);
    this.guardLocked(Wd, Dp);
    this.closeSpans(Wd, Dp);
    this.settleWater(Wd, Dp);
    // Settling may refine the last view, but never changes the set of paid tiles.
    if (!this.fitsTileLimit(x0, z0, x1, z1, Wd, tileLimit, false, tileLimit !== Infinity)) return [];
    return this.scatter(x0, z0, x1, z1, Wd);
  }

  // ---------- Result ----------
  /** The columns of a tile that differ from the start of the gesture, ready to store. */
  columnsToWrite(t: SculptTile, whole = false): { idx: number; col: VoxelColumn }[] {
    const out: { idx: number; col: VoxelColumn }[] = [];
    for (let i = 0; i < AREA; i++) {
      const y = snapVoxelY(clamp(t.h[i], MIN_ELEVATION, MAX_ELEVATION));
      if (!whole && !t.edits[i]) continue;
      const wet = t.w[i] !== DRY, span = t.ot[i] > t.ob[i] + 0.1 && t.ob[i] > y;
      out.push({
        idx: i,
        col: {
          y, m: COLUMN_MATERIALS[t.m[i]], w: COLUMN_WATER[t.w[i]], wl: wet ? Math.round(t.wl[i] * 100) / 100 : undefined,
          wet: Boolean(t.f[i] & COL_WET) || wet, form: COLUMN_FORMS[t.form[i]], ...(t.f[i] & COL_PAINTED ? { p: 1 as const } : {}),
          ...(span ? { o: [snapVoxelY(t.ob[i]), snapVoxelY(t.ot[i])] as [number, number] } : {}),
          ...(t.f[i] & COL_STRATA ? { s: 1 as const } : {}),
        },
      });
    }
    return out;
  }
}
