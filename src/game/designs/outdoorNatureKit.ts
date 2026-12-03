import { PixelVox, type Ctx } from "./kit";

export type Point = readonly [number, number, number];
export type PlantInk = readonly [shade: string, leaf: string, tip: string];
export const GREEN: PlantInk = ["leafDark", "leaf", "leafLight"];
export const TURN = 2 * Math.PI;

export function stroke(v: PixelVox, a: Point, b: Point, color: string, thick = false) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]))));
  let [px, py, pz] = a.map(Math.round);
  v.put(px, py, pz, color);
  for (let i = 1; i <= steps; i++) {
    const x = Math.round(a[0] + (b[0] - a[0]) * i / steps);
    const y = Math.round(a[1] + (b[1] - a[1]) * i / steps);
    const z = Math.round(a[2] + (b[2] - a[2]) * i / steps);
    // Fill the voxel face between diagonal steps so thin twigs and veins have no gaps.
    if (x !== px && (y !== py || z !== pz)) v.put(x, py, pz, color);
    if (z !== pz && y !== py) v.put(x, py, z, color);
    v.put(x, y, z, color);
    if (thick) v.put(x + 1, y, z, color);
    [px, py, pz] = [x, y, z];
  }
}

export function branch(v: PixelVox, points: readonly Point[], color: string, heavy = false) {
  for (let i = 1; i < points.length; i++) stroke(v, points[i - 1], points[i], color, heavy && i === 1);
}

export function polar(x: number, y: number, z: number, angle: number, radius: number): Point {
  return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
}

/** Offset leafy lobes deliberately retain the small gaps between neighboring sprays. */
export function lobe(v: PixelVox, at: Point, rx: number, ry: number, rz: number, ink: PlantInk, seed = 0) {
  const [cx, cy, cz] = at.map(Math.round);
  for (let z = Math.ceil(cz - rz); z <= Math.floor(cz + rz); z++) {
    for (let x = Math.ceil(cx - rx); x <= Math.floor(cx + rx); x++) {
      const width = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
      if (width > 1.06) continue;
      const tier = Math.sqrt(Math.max(0.1, 1 - width));
      const phase = (Math.abs(x * 29 + z * 17 + seed) % 7) / 7;
      const low = Math.max(0, Math.ceil(cy - ry * (.64 + phase * .33) * tier));
      const high = Math.max(low, Math.floor(cy + ry * (.78 + phase * .30) * tier));
      for (let y = low; y <= high; y++) {
        v.put(x, y, z, y === low && y < cy ? ink[0] : y === high && phase > .36 ? ink[2] : ink[1]);
      }
    }
  }
}

// Travel a small movable tip around an anchored resting pose using the existing reduced-motion path.
export function swayingTip(c: Ctx, at: Point, paint: string, phase = 0) {
  const vox = new PixelVox(c.v.seed);
  vox.put(0, 0, 0, paint).put(0, 1, 0, paint);
  c.addRotor({
    vox, pivot: [...at], axis: "x", speed: 0,
    path: {
      period: 3.4, offset: phase,
      keys: [[0, 0, 0, 0, 1], [.25, .58, 0, .44, 1], [.5, 0, 0, 0, 1], [.75, -.58, 0, -.44, 1]],
    },
  });
}
