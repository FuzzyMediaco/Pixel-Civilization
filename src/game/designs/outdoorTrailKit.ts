import type { Ctx, PixelVox } from "./kit";

export type TrailPoint = readonly [number, number, number];

export function trailBeam(v: PixelVox, from: TrailPoint, to: TrailPoint, color: string, size = 1) {
  const steps = Math.max(1, ...to.map((end, index) => Math.abs(end - from[index])));
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const x = Math.round(from[0] + (to[0] - from[0]) * t);
    const y = Math.round(from[1] + (to[1] - from[1]) * t);
    const z = Math.round(from[2] + (to[2] - from[2]) * t);
    v.box(x, y, z, x + size, y + size, z + size, color);
  }
}

export function trailFeature(c: Ctx, kind: NonNullable<Ctx["eraFeatures"]>[number]["kind"],
  x: number, y: number, z: number, span: number) {
  (c.eraFeatures ??= []).push({ kind, x, y, z, span });
}

export function leanRoof(v: PixelVox, left: number, right: number, back: number, front: number,
  y: number, rise: number, material: string, axis: "x" | "z" = "z") {
  const edge = axis === "x" ? left : back;
  const size = Math.max(1, axis === "x" ? right - left - 1 : front - back - 1);
  for (let z = back; z < front; z++) for (let x = left; x < right; x++) {
    const progress = ((axis === "x" ? x : z) - edge) / size;
    const top = y + Math.round(progress * rise);
    v.put(x, top, z, material);
    if (axis === "z" && x === left || axis === "x" && z === front - 1) v.put(x, top - 1, z, "woodDark");
  }
}
