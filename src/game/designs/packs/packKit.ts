// Shared shapes and motion helpers for the invention, wonder and waste packs.
import { PixelVox } from "../../voxelCore";
import type { PathKey, PathMotion } from "../../partMotion";
import type { Ctx } from "../kit";

export type V3 = [number, number, number];

export function line(v: PixelVox, a: V3, b: V3, col: string, emit = 0, thick = 0) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.round(a[0] + (b[0] - a[0]) * t), y = Math.round(a[1] + (b[1] - a[1]) * t), z = Math.round(a[2] + (b[2] - a[2]) * t);
    if (thick) v.box(x - thick, y - thick, z - thick, x + thick + 1, y + thick + 1, z + thick + 1, col, emit);
    else v.put(x, y, z, col, emit);
  }
}
/** Jagged lightning between two points (drawn into any PixelVox, in its own coordinates). */
export function bolt(v: PixelVox, a: V3, b: V3, seed: number, segs = 6, jitter = 3, core = "#e9fbff", glow = "#8fe8ff") {
  let s = (seed * 9301 + 49297) % 233280;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280) - 0.5;
  let p = a;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const q: V3 = i === segs ? b : [Math.round(a[0] + (b[0] - a[0]) * t + r() * jitter * 2), Math.round(a[1] + (b[1] - a[1]) * t + r() * jitter), Math.round(a[2] + (b[2] - a[2]) * t + r() * jitter * 2)];
    line(v, p, q, i % 2 ? core : glow, 2);
    p = q;
  }
}
export function sphere(v: PixelVox, cx: number, cy: number, cz: number, r: number, col: string | ((x: number, y: number, z: number) => string), emit = 0, half = false) {
  const R = Math.ceil(r);
  for (let x = -R; x <= R; x++) for (let y = half ? 0 : -R; y <= R; y++) for (let z = -R; z <= R; z++)
    if (x * x + y * y + z * z <= r * r + 0.3) v.put(cx + x, cy + y, cz + z, typeof col === "string" ? col : col(x, y, z), emit);
}
/** Ellipsoid with radii rx, ry, rz. */
export function blob(v: PixelVox, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, col: string | ((x: number, y: number, z: number) => string), emit = 0) {
  for (let x = -Math.ceil(rx); x <= rx; x++) for (let y = -Math.ceil(ry); y <= ry; y++) for (let z = -Math.ceil(rz); z <= rz; z++)
    if ((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 <= 1.02) v.put(cx + x, cy + y, cz + z, typeof col === "string" ? col : col(x, y, z), emit);
}
/** Horizontal donut around a vertical axis. */
export function torus(v: PixelVox, cx: number, cy: number, cz: number, R: number, r: number, col: string, emit = 0) {
  const E = Math.ceil(R + r);
  for (let x = -E; x <= E; x++) for (let z = -E; z <= E; z++) for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
    const d = Math.hypot(x + 0.5, z + 0.5) - R;
    if (d * d + y * y <= r * r + 0.2) v.put(cx + x, cy + y, cz + z, col, emit);
  }
}
/** Vertical disc facing the given axis. */
export function disc(v: PixelVox, cx: number, cy: number, cz: number, r: number, axis: "x" | "z", col: string, emit = 0, thick = 1) {
  const R = Math.ceil(r);
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= r * r + 0.3)
    for (let t = 0; t < thick; t++) axis === "x" ? v.put(cx + t, cy + b, cz + a, col, emit) : v.put(cx + a, cy + b, cz + t, col, emit);
}
/** Solid vertical cylinder centred on cx,cz (y0..y1 half-open). */
export function cylinder(v: PixelVox, cx: number, cz: number, y0: number, y1: number, r: number, col: string | ((x: number, y: number, z: number) => string), emit = 0) {
  const R = Math.ceil(r);
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if ((x + 0.5) ** 2 + (z + 0.5) ** 2 <= r * r + 0.2)
    for (let y = y0; y < y1; y++) v.put(cx + x, y, cz + z, typeof col === "string" ? col : col(x, y, z), emit);
}
/** Tapering four-leg lattice tower with cross braces. */
export function lattice(v: PixelVox, cx: number, cz: number, y0: number, h: number, half0: number, half1: number, col: string, brace = 4) {
  for (let y = 0; y < h; y++) {
    const w = Math.round(half0 + (half1 - half0) * (y / h));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.put(cx + sx * w, y0 + y, cz + sz * w, col);
    if (y % brace === 0) for (let i = -w; i <= w; i++) { v.put(cx + i, y0 + y, cz - w, col); v.put(cx + i, y0 + y, cz + w, col); v.put(cx - w, y0 + y, cz + i, col); v.put(cx + w, y0 + y, cz + i, col); }
    else { const k = (y % brace) / brace, j = Math.round(-w + 2 * w * k); v.put(cx + j, y0 + y, cz + w, col); v.put(cx - j, y0 + y, cz - w, col); v.put(cx + w, y0 + y, cz - j, col); v.put(cx - w, y0 + y, cz + j, col); }
  }
}
/** Ground: grass with tufts. */
export function meadow(c: Ctx, base = "grass", tuft = "grass2", extra = "grass3") {
  for (let x = -c.hx; x < c.hx; x++) for (let z = -c.hz; z < c.hz; z++) {
    const r = c.rand();
    c.v.put(x, 0, z, r < 0.14 ? tuft : r < 0.2 ? extra : base);
  }
}
/** Ground: paved yard with joints. */
export function yard(c: Ctx, base = "concrete2", joint = "concrete") {
  for (let x = -c.hx; x < c.hx; x++) for (let z = -c.hz; z < c.hz; z++) c.v.put(x, 0, z, (x % 8 === 0 || z % 8 === 0) ? joint : base);
}

/** Add an animated part. `draw` paints in coordinates relative to the pivot. */
export function part(c: Ctx, pivot: V3, draw: (v: PixelVox) => void, motion: { path?: PathMotion; axis?: "x" | "y" | "z"; speed?: number; wind?: boolean } = {}) {
  const v = new PixelVox(c.v.seed);
  draw(v);
  if (!v.size) return;
  c.addRotor({ vox: v, pivot, axis: motion.axis ?? "y", speed: motion.speed ?? 0, wind: motion.wind, path: motion.path });
}
/** Visible for a short window each loop (lightning, sparks, beams). */
export function flickerPath(period: number, offset: number, on = 0.12): PathMotion {
  return { period, offset, linear: true, hideAtRest: true, keys: [[0, 0, 0, 0, 1], [on, 0, 0, 0, 0], [0.999, 0, 0, 0, 0]] };
}
/** Travel from the rest pose by `to`, then vanish and start again (falling trash, conveyor items). */
export function travelPath(period: number, offset: number, to: V3, linear = true, hideAt = 0.97): PathMotion {
  return { period, offset, linear, keys: [[0, 0, 0, 0, 1], [hideAt, to[0], to[1], to[2], 0], [0.999, to[0], to[1], to[2], 0]] };
}
/** Gentle up-and-down hover. */
export function hoverPath(period: number, offset: number, rise: number): PathMotion {
  return { period, offset, keys: [[0, 0, 0, 0, 1], [0.5, 0, rise, 0, 1]] };
}
/** Closed loop through waypoints (relative to the rest pose), always visible. */
export function loopPath(period: number, offset: number, points: V3[], linear = true): PathMotion {
  const keys: PathKey[] = points.map((p, i) => [i / points.length, p[0], p[1], p[2], 1]);
  return { period, offset, linear, keys };
}
/** Five-style palettes: pick the entry for this variant. */
export function style<T>(c: Ctx, list: readonly [T, T, T, T, T]): T {
  return list[((c.variant % 5) + 5) % 5];
}
export function people(c: Ctx, n: number, x0: number, x1: number, z: number) {
  const shirts = ["red", "blue", "yellow", "white", "teal", "pink", "purple", "orange"];
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * (i + 0.5)) / n), s = shirts[(i + c.variant) % shirts.length];
    c.v.put(x, 1, z, "blueDark"); c.v.put(x, 2, z, s); c.v.put(x, 3, z, "#e8b38f");
  }
}
