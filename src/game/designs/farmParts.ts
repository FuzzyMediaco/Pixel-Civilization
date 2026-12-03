import { disc } from "./commerceKit";
import type { Ctx } from "./kit";

export type Point = readonly [number, number, number];

export const green = ["#315a38", "#4e873f", "#6fa647", "#98bb5d"] as const;
export const earth = ["#64442f", "#86593d", "#a9764b"] as const;

export function spanPoints(start: number, end: number, count: number): number[] {
  if (count === 1) return [Math.round((start + end) / 2)];
  return Array.from({ length: count }, (_, index) => Math.round(start + (end - start) * index / (count - 1)));
}

/** A beam follows voxel faces through each diagonal joint. */
export function beam(c: Ctx, from: Point, to: Point, color: string) {
  const steps = Math.max(...from.map((start, axis) => Math.abs(to[axis] - start)));
  let previous = from;
  c.v.put(...previous, color);
  for (let step = 1; step <= steps; step++) {
    const x = Math.round(from[0] + (to[0] - from[0]) * step / steps);
    const y = Math.round(from[1] + (to[1] - from[1]) * step / steps);
    const z = Math.round(from[2] + (to[2] - from[2]) * step / steps);
    if (x !== previous[0]) c.v.put(x, previous[1], previous[2], color);
    if (y !== previous[1]) c.v.put(x, y, previous[2], color);
    c.v.put(x, y, z, color);
    previous = [x, y, z];
  }
}

export function beamRun(c: Ctx, points: readonly Point[], color: string) {
  for (let i = 1; i < points.length; i++) beam(c, points[i - 1], points[i], color);
}

export function path(c: Ctx, points: readonly Point[], color = "path") {
  beamRun(c, points, color);
  beamRun(c, points.map(([x, y, z]) => [x + 1, y, z]), color);
}

/** Faceted, open hoop in the frontage plane. The inside stays clear for crops and walkways. */
export function hoop(c: Ctx, x: number, y: number, z: number, r: number, h: number, color: string) {
  const points: Point[] = [];
  for (let n = 0; n <= 8; n++) {
    const angle = n * Math.PI / 8;
    points.push([x + Math.round(r * Math.cos(angle)), y + Math.round(h * Math.sin(angle)), z]);
  }
  beamRun(c, points, color);
}

export function cropBed(c: Ctx, x: number, z: number, width: number, depth: number, rise = 0, rim = "soilDark") {
  const { v } = c;
  v.box(x, 0, z, x + width, rise + 1, z + depth, rim);
  if (width > 2 && depth > 2) v.box(x + 1, rise, z + 1, x + width - 1, rise + 1, z + depth - 1, "soil");
}

export function rowLeaves(c: Ctx, x: number, y: number, z: number, spread = 1, color: string = green[2]) {
  const { v } = c;
  v.put(x, y, z, green[0]);
  v.box(x - spread, y + 1, z, x + spread + 1, y + 2, z + 1, color);
  v.box(x, y + 1, z - 1, x + 1, y + 2, z + 2, green[1]);
  v.put(x, y + 2, z, green[3]);
}

export function basket(c: Ctx, x: number, y: number, z: number, produce: string, width = 2) {
  const { v } = c;
  v.box(x, y, z, x + width, y + 1, z + 2, "woodDark");
  v.box(x, y + 1, z, x + width, y + 2, z + 1, "crate");
  v.box(x, y + 1, z + 1, x + width, y + 2, z + 2, produce);
  if (width >= 3) v.put(x + 1, y + 2, z + 1, produce);
}

export function tray(c: Ctx, x0: number, z: number, width: number, depth: number, y: number, fill: string) {
  const { v } = c;
  for (const x of [x0, x0 + width - 1]) {
    for (const p of [z, z + depth - 1]) v.box(x, 0, p, x + 1, y + 1, p + 1, "woodDark");
    v.box(x, y, z, x + 1, y + 1, z + depth, "wood");
  }
  v.box(x0 + 1, y, z, x0 + width - 1, y + 1, z + depth, fill);
  v.box(x0, y, z, x0 + width, y + 1, z + 1, "wood");
}

export function steps(c: Ctx, x: number, z: number, width: number, height: number, color = "stone") {
  for (let i = 0; i < height; i++) c.v.box(x, 0, z + i, x + width, height - i, z + i + 1, color);
}

export function canopy(c: Ctx, x: number, z: number, width: number, depth: number, h: number,
  roof: "lean" | "gable" | "slats" | "cloth", cover: string, timber = "woodDark", bottom = 0) {
  const { v } = c;
  const roofY = (a: number, b: number) => h + (roof === "lean" ? Math.floor((depth - b - 1) / 2) :
    roof === "gable" ? Math.floor(Math.min(a, width - a - 1) * .8) : 0);
  for (const a of [0, width - 1]) for (const b of [0, depth - 1]) {
    v.box(x + a, bottom, z + b, x + a + 1, roofY(a, b), z + b + 1, timber);
  }
  for (let a = 0; a < width; a++) for (let b = 0; b < depth; b++) {
    if (roof === "slats" && b % 2 === 1 && a > 0 && a < width - 1) continue;
    const color = roof === "cloth" && a % 2 ? "cream" : cover;
    v.put(x + a, roofY(a, b), z + b, color);
    if (a > 0 && roofY(a - 1, b) > roofY(a, b)) v.put(x + a, roofY(a, b) + 1, z + b, cover);
    if (b > 0 && roofY(a, b - 1) > roofY(a, b)) v.put(x + a, roofY(a, b) + 1, z + b, cover);
  }
  const center = Math.floor((width - 1) / 2);
  (c.eraFeatures ??= []).push({
    kind: roof === "slats" ? "trellis" : roof === "cloth" ? "pavilion" : "eave",
    x: x + center, y: roofY(center, depth - 1), z: z + depth - 1, span: Math.max(1, center),
  });
}

export function staves(c: Ctx, x: number, z: number, y: number, radius: number, h: number, fill: string, rim = "woodDark") {
  disc(c.v, x + .5, z + .5, y, y + h, radius, rim, Math.max(0, radius - 1));
  disc(c.v, x + .5, z + .5, y + h - 1, y + h, Math.max(1, radius - 1), fill);
}

export function floatDeck(c: Ctx, x0: number, z0: number, x1: number, z1: number) {
  const { v } = c;
  for (let z = z0; z < z1; z++) v.box(x0, 0, z, x1, 1, z + 1, z % 3 === 0 ? "woodLight" : "wood");
  for (const x of [x0, x1 - 1]) v.box(x, -1, z0, x + 1, 0, z1, "woodDark");
}
