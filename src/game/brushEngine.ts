// The live sculpting brush: each dab nudges the ground a little under a soft round falloff.
// Heights are carried precisely between dabs and only rounded to the 0.25 m voxel grid when stored,
// so light passes add up, there is no hard ring at the brush edge, and overlapping strokes blend.
import { withinMap } from "./mapBounds";
import { SEA, tileKey, type InfrastructureTool, type Material } from "./terrain";
import {
  computeVoxelStrokeEdits,
  sampleVoxelColumn,
  snapVoxelY,
  voxelToTileLocal,
  type VoxelColumnEdit,
  type VoxelCoord,
  type VoxelTerrainSample,
} from "./voxelTerrain";
import type { GameState } from "./simulation";

export interface BrushContext {
  /** Sub-voxel height each column carries between dabs. */
  carry: Map<string, number>;
  /** Ground height where the gesture began (Flatten, Cliff, Terrace). */
  anchor: number;
  /** True for a single tap: shapes stamp at full size. */
  stamp: boolean;
  /** Tiles the brush must leave alone (buildings, roads, bridges, aqueducts). */
  locked: (tileKey: string) => boolean;
}

const smooth01 = (t: number) => (t >= 1 ? 0 : (1 - t * t) * (1 - t * t));
const hash = (x: number, z: number, k = 0) => (((Math.imul(x + 7919, 73856093) ^ Math.imul(z + 104729, 19349663) ^ Math.imul(k + 1, 83492791)) >>> 0) % 10007) / 10007;
function vnoise(x: number, z: number, k: number) {
  const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (hash(xi, zi, k) * (1 - su) + hash(xi + 1, zi, k) * su) * (1 - sv) + (hash(xi, zi + 1, k) * (1 - su) + hash(xi + 1, zi + 1, k) * su) * sv;
}
/** Ridged noise in 0..1 for mountains. */
const ridged = (x: number, z: number) => 1 - Math.abs(vnoise(x / 18, z / 18, 3) * 2 - 1) * 0.7 - Math.abs(vnoise(x / 7, z / 7, 4) * 2 - 1) * 0.3;

/** Steepest step a material holds between neighbouring 0.25 m columns before it slumps. */
const holds = (m: Material) => (m === "rock" || m === "snow" ? 1.0 : m === "clay" ? 0.5 : 0.3);

const SHAPING = new Set(["raise", "lower", "smooth", "flatten", "sharpen", "mountain", "hill", "valley", "canyon", "cliff", "terrace"]);
const RELAXING = new Set(["raise", "lower", "smooth", "mountain", "hill", "valley"]);

/** Tools still computed by the classic stroke engine (water and coast carve to a set level). */
export const usesClassicEngine = (kind: InfrastructureTool["kind"]) => !SHAPING.has(kind) && kind !== "paint";

export function brushDab(state: GameState, tool: InfrastructureTool, path: VoxelCoord[], ctx: BrushContext): VoxelColumnEdit[] {
  if (!path.length) return [];
  if (usesClassicEngine(tool.kind)) {
    const edits = computeVoxelStrokeEdits(state, tool, path.map((p) => ({ ...voxelToTileLocal(p.vx, p.vz), vx: p.vx, vz: p.vz })));
    return [...edits.edits.values()].filter((e) => !ctx.locked(e.tileKey));
  }
  const R = Math.max(1, tool.voxelRadius ?? 8);
  const strength = tool.strength ?? 1;
  const kind = tool.kind;
  const relax = RELAXING.has(kind);
  const margin = relax ? Math.ceil(R * 0.25) + 4 : 2;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of path) { x0 = Math.min(x0, p.vx); z0 = Math.min(z0, p.vz); x1 = Math.max(x1, p.vx); z1 = Math.max(z1, p.vz); }
  x0 -= R + margin; z0 -= R + margin; x1 += R + margin; z1 += R + margin;
  const W = x1 - x0 + 1, D = z1 - z0 + 1, n = W * D;
  const idx = (x: number, z: number) => (x - x0) * D + (z - z0);

  // Sample the region once.
  const samples: VoxelTerrainSample[] = new Array(n);
  const h = new Float32Array(n), w = new Float32Array(n), free = new Uint8Array(n);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const i = idx(x, z), s = sampleVoxelColumn(state, x, z);
    samples[i] = s;
    const k = x + "," + z;
    h[i] = s.elevation + (ctx.carry.get(k) ?? 0);
    const { gx, gz } = voxelToTileLocal(x, z);
    free[i] = withinMap(gx, gz) && !ctx.locked(tileKey(gx, gz)) ? 1 : 0;
  }
  // Brush weight: the strongest of the path's dabs at each column.
  const step = Math.max(1, Math.floor(R / 4));
  const centres = path.filter((_, j) => j % step === 0 || j === path.length - 1);
  for (const c of centres) {
    for (let x = c.vx - R; x <= c.vx + R; x++) for (let z = c.vz - R; z <= c.vz + R; z++) {
      const d = Math.hypot(x - c.vx, z - c.vz) / (R + 0.5);
      if (d >= 1) continue;
      const i = idx(x, z), f = smooth01(d);
      if (f > w[i]) w[i] = f;
    }
  }
  const before = Float32Array.from(h);
  const amount = (0.02 + R * 0.0015) * strength;
  const stampBoost = ctx.stamp ? 6 : 1;
  const mats: (Material | undefined)[] = new Array(n);

  switch (kind) {
    case "raise":
    case "lower": {
      const dir = kind === "raise" ? 1 : -1;
      for (let i = 0; i < n; i++) if (w[i] > 0 && free[i]) h[i] += dir * amount * w[i];
      break;
    }
    case "hill":
    case "mountain": {
      const peak = (tool.height ?? 1.5) * (0.5 + R / 32);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const i = idx(x, z);
        if (!w[i] || !free[i]) continue;
        const shape = kind === "mountain" ? Math.pow(w[i], 0.75) * (0.75 + 0.5 * ridged(x, z)) : w[i];
        h[i] += (ctx.stamp ? peak : amount * (kind === "mountain" ? 1.6 : 1)) * shape;
      }
      break;
    }
    case "valley":
    case "canyon": {
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const i = idx(x, z);
        if (!w[i] || !free[i]) continue;
        const prof = kind === "canyon" ? (w[i] > 0.35 ? 1 : w[i] / 0.35) : w[i];
        h[i] -= amount * 1.4 * prof * stampBoost;
        if (kind === "canyon" && w[i] > 0.12) mats[i] = w[i] > 0.6 ? "clay" : "rock";
      }
      break;
    }
    case "smooth": {
      const r = Math.max(1, Math.round(R / 5));
      // Box blur of the region, applied with the brush weight; repeated dabs melt any ledge.
      const blurred = new Float32Array(n);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const i = idx(x, z);
        if (!w[i]) continue;
        let sum = 0, cnt = 0;
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
          const xx = x + a, zz = z + b;
          if (xx < x0 || xx > x1 || zz < z0 || zz > z1) continue;
          sum += before[idx(xx, zz)]; cnt++;
        }
        blurred[i] = sum / cnt;
      }
      for (let i = 0; i < n; i++) if (w[i] && free[i]) h[i] += (blurred[i] - h[i]) * Math.min(0.9, 0.55 * w[i] * strength);
      break;
    }
    case "flatten": {
      for (let i = 0; i < n; i++) if (w[i] && free[i]) h[i] += (ctx.anchor - h[i]) * Math.min(1, (0.35 + 0.4 * strength) * Math.min(1, w[i] * 1.6));
      break;
    }
    case "cliff": {
      const top = ctx.anchor + (tool.height ?? 1.5);
      for (let i = 0; i < n; i++) if (w[i] > 0.3 && free[i] && h[i] < top) { h[i] = top; mats[i] = "rock"; }
      break;
    }
    case "terrace": {
      const stepH = 0.75;
      for (let i = 0; i < n; i++) if (w[i] && free[i]) {
        const target = ctx.anchor + Math.round((h[i] - ctx.anchor) / stepH) * stepH;
        h[i] += (target - h[i]) * Math.min(1, w[i] * 1.5);
      }
      break;
    }
    case "sharpen": {
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const i = idx(x, z);
        if (!w[i] || !free[i]) continue;
        h[i] += (vnoise(x / 3, z / 3, 9) - 0.5) * 0.5 * w[i] * strength;
        if (w[i] > 0.4 && h[i] > 0.6) mats[i] = "rock";
      }
      break;
    }
    case "paint": {
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const i = idx(x, z);
        if (free[i] && w[i] > 0 && hash(x, z, 11) < w[i] * 2.2) mats[i] = tool.material ?? "sand";
      }
      break;
    }
  }

  // Natural slopes: ground steeper than its material holds slumps outward (raising) or caves in (digging).
  if (relax) {
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
        const i = idx(x, z);
        for (const j of [idx(x + 1, z), idx(x, z + 1)]) {
          const lim = holds(samples[h[i] > h[j] ? i : j].material);
          const diff = h[i] - h[j];
          if (Math.abs(diff) <= lim) continue;
          const excess = (Math.abs(diff) - lim) * 0.5;
          const hi = diff > 0 ? i : j, lo = diff > 0 ? j : i;
          if (free[hi] && free[lo]) { h[hi] -= excess; h[lo] += excess; }
          else if (free[lo] && !free[hi]) h[lo] += excess * 2;
          else if (free[hi] && !free[lo]) h[hi] -= excess * 2;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  // Write changed columns: rounded height, carried remainder, water and an automatic surface.
  const edits: VoxelColumnEdit[] = [];
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const i = idx(x, z);
    if (!free[i]) continue;
    const changed = Math.abs(h[i] - before[i]) > 1e-4 || mats[i] !== undefined;
    if (!changed) continue;
    const s = samples[i], k = x + "," + z;
    const yF = Math.max(-12, Math.min(24, h[i]));
    const y = snapVoxelY(yF);
    ctx.carry.set(k, yF - y);
    let m: Material = mats[i] ?? s.material;
    let water = s.water, wl: number | undefined = s.water === "dry" ? undefined : s.waterLevel, wet = s.wet;
    if (water === "salt" && y > SEA + 0.05) { water = "dry"; wl = undefined; }
    if (water === "fresh" && y >= (wl ?? SEA)) { water = "dry"; wl = undefined; }
    if (water === "dry" && y < SEA && kind !== "paint") {
      let sea = false;
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const nb = sampleVoxelColumn(state, x + dx, z + dz); if (nb.water === "salt" && nb.depth > 0.02) sea = true; }
      if (sea) { water = "salt"; wl = SEA; m = "sand"; }
    }
    wet = water !== "dry" || y <= SEA + 0.3;
    const painted = kind === "paint" ? mats[i] !== undefined : s.painted;
    if (!mats[i] && !painted && water === "dry" && y !== snapVoxelY(s.elevation)) m = autoSurface(h, idx, x, z, y, s.material, x0, z0, x1, z1);
    if (kind === "paint" && !mats[i]) continue;
    const { gx, gz, idx: local } = voxelToTileLocal(x, z);
    edits.push({
      vx: x, vz: z, gx, gz, idx: local, tileKey: tileKey(gx, gz),
      col: { y, m, w: water, wl, wet, form: s.form, ...(painted ? { p: 1 as const } : {}) },
    });
  }
  return edits;
}

/** Grass on gentle ground, bare earth on steep cuts, rock on cliffs, sand at the water, snow up high. */
function autoSurface(h: Float32Array, idx: (x: number, z: number) => number, x: number, z: number, y: number, was: Material,
  x0: number, z0: number, x1: number, z1: number): Material {
  if (was === "wetland") return was;
  let slope = 0;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const xx = x + dx, zz = z + dz;
    if (xx < x0 || xx > x1 || zz < z0 || zz > z1) continue;
    slope = Math.max(slope, Math.abs(h[idx(xx, zz)] - h[idx(x, z)]));
  }
  const n = vnoise(x / 6, z / 6, 5) * 0.5 + hash(x, z, 5) * 0.1;
  if (y > 8.5 + n * 2) return "snow";
  if (slope > 0.9 + n * 0.4 || (y > 6 + n * 3 && slope > 0.45)) return "rock";
  if (slope > 0.45 + n * 0.3) return "clay";
  if (y <= SEA + 0.15 + n * 0.2) return "sand";
  return "grass";
}
