import type { PixelVox } from "../voxelCore";
import { line, type V3 } from "./packs/packKit";

export function plankedDeck(v: PixelVox, left: number, rear: number, right: number, front: number, y = 0, wood = "wood") {
  for (let z = rear; z < front; z++) v.box(left, y, z, right, y + 1, z + 1, wood === "wood" && z % 4 === 0 ? "woodLight" : wood);
}

export function pile(v: PixelVox, x: number, z: number, height: number, grade = -3, color = "oak") {
  v.box(x, grade, z, x + 1, height + 1, z + 1, color);
  v.put(x, height, z, "steelDark");
}

/** A load-bearing wharf platform with driven piles. Its deck follows the actual lane. */
export function raisedPier(v: PixelVox, left: number, rear: number, right: number, front: number, y = 1, color = "wood") {
  plankedDeck(v, left, rear, right, front, y, color);
  for (const x of [left, right - 1]) {
    for (let z = rear; z < front - 1; z += 4) pile(v, x, z, y - 1);
    pile(v, x, front - 1, y - 1);
    v.box(x, y - 1, rear, x + 1, y, front, "woodDark");
  }
}

export function pontoon(v: PixelVox, left: number, rear: number, right: number, front: number, y = 1) {
  plankedDeck(v, left, rear, right, front, y);
  for (const x of [left, right - 1]) {
    v.box(x, y - 2, rear, x + 1, y, front, "steelDark");
    v.box(x, y - 3, rear + 1, x + 1, y - 2, front - 1, "iron");
    v.box(x, y, rear, x + 1, y + 1, front, "woodDark");
  }
}

/** Posts and cap rail can follow a ramp anywhere within one plane. */
export function pierRail(v: PixelVox, a: V3, b: V3, color = "steelLight", height = 2) {
  const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2]), 1);
  for (let n = 0; n <= steps; n++) {
    const t = n / steps;
    const [x, y, z] = a.map((p, i) => Math.round(p + (b[i] - p) * t));
    if (n % 3 === 0 || n === steps) v.box(x, y + 1, z, x + 1, y + height + 1, z + 1, color);
  }
  line(v, [a[0], a[1] + height, a[2]], [b[0], b[1] + height, b[2]], color);
}

export function steelRamp(v: PixelVox, left: number, rear: number, right: number, front: number, from: number, to: number, color: string) {
  for (let z = rear; z < front; z++) {
    const y = Math.round(from + (to - from) * (z - rear) / Math.max(1, front - rear - 1));
    v.box(left, y - 1, z, right, y + 1, z + 1, color);
    v.put(left, y, z, "steelDark");
    v.put(right - 1, y, z, "steelDark");
  }
}

export function bollard(v: PixelVox, x: number, y: number, z: number, color = "steelDark") {
  v.box(x, y, z, x + 1, y + 2, z + 1, color);
  v.put(x, y + 1, z + 1, "iron");
}

export function fixtureLamp(v: PixelVox, x: number, y: number, z: number) {
  v.box(x, y, z, x + 1, y + 2, z + 1, "steelDark");
  v.put(x, y + 2, z, "warmGlow", .7);
}
