import { packVoxKey, type PixelVox } from "../voxelCore";
import type { Ctx } from "./kit";

type Point = readonly [x: number, y: number, z: number];
type Facade = { wall: string; glass: string; trim?: string; pitch?: number; floor?: number; light?: number };

/** Draw an axial or sloping beam with face-connected steps. */
export function beam(v: PixelVox, from: Point, to: Point, color: string, emit = 0) {
  const steps = Math.max(1, ...from.map((n, axis) => Math.abs(to[axis] - n)));
  let previous = [...from];
  for (let n = 0; n <= steps; n++) {
    const point = from.map((value, axis) => Math.round(value + (to[axis] - value) * n / steps));
    for (let axis = 0; axis < 3; axis++) {
      previous[axis] = point[axis];
      v.put(previous[0], previous[1], previous[2], color, emit);
    }
  }
}

/** A rectangular skin with roof and sills. Keep the occupied interior out of the voxel map. */
export function glazedSkin(v: PixelVox, x: number, z: number, y: number, halfX: number, halfZ: number, top: number, facade: Facade) {
  const { wall, glass, trim = wall, pitch = 3, floor = 4, light = .12 } = facade;
  v.box(x - halfX, y, z - halfZ, x + halfX + 1, y + 1, z + halfZ + 1, wall);
  v.box(x - halfX, top - 1, z - halfZ, x + halfX + 1, top, z + halfZ + 1, trim);
  for (let yy = y + 1; yy < top - 1; yy++) {
    const sill = (yy - y) % floor === 0;
    for (let dx = -halfX; dx <= halfX; dx++) for (const dz of [-halfZ, halfZ]) {
      const rib = dx === -halfX || dx === halfX || (dx + halfX) % pitch === 0;
      v.put(x + dx, yy, z + dz, sill ? trim : rib ? wall : glass, sill || rib ? 0 : light);
    }
    for (let dz = -halfZ + 1; dz < halfZ; dz++) for (const dx of [-halfX, halfX]) {
      const rib = (dz + halfZ) % pitch === 0;
      v.put(x + dx, yy, z + dz, sill ? trim : rib ? wall : glass, sill || rib ? 0 : light);
    }
  }
}

/** Rasterize the shell of a tower whose section changes at each elevation. */
export function loft(
  v: PixelVox, left: number, right: number, back: number, front: number, bottom: number, top: number,
  contains: (x: number, y: number, z: number) => boolean,
  material: (x: number, y: number, z: number) => string | readonly [string, number],
) {
  const width = right - left, depth = front - back;
  const stride = width * depth;
  const field = new Uint8Array(stride * (top - bottom));
  for (let y = bottom; y < top; y++) {
    const layer = (y - bottom) * stride;
    for (let z = back; z < front; z++) for (let x = left; x < right; x++) {
      field[layer + (z - back) * width + x - left] = Number(contains(x, y, z));
    }
  }
  for (let y = bottom; y < top; y++) {
    const layer = (y - bottom) * stride;
    for (let z = back; z < front; z++) for (let x = left; x < right; x++) {
      const at = layer + (z - back) * width + x - left;
      if (!field[at]) continue;
      // Keep one backing voxel wherever a sloping wall shifts between courses.
      // A one-voxel outline alone would join those courses only at their edges.
      if (x !== left && x !== right - 1 && z !== back && z !== front - 1 &&
          field[at - 1] && field[at + 1] && field[at - width] && field[at + width] &&
          field[at - stride] && field[at + stride] &&
          field[at - stride - 1] && field[at - stride + 1] &&
          field[at - stride - width] && field[at - stride + width] &&
          field[at + stride - 1] && field[at + stride + 1] &&
          field[at + stride - width] && field[at + stride + width]) continue;
      const paint = material(x, y, z);
      if (typeof paint === "string") v.put(x, y, z, paint);
      else v.put(x, y, z, paint[0], paint[1]);
    }
  }
}

export function mast(c: Ctx, x: number, y: number, z: number, height: number, color = "steelLight") {
  c.v.box(x, y, z, x + 1, y + height, z + 1, color);
  c.v.put(x, y + height, z, "warmGlow", .35);
  c.blink(x, y + height, z, "#e99c84");
}

export function roofRailing(v: PixelVox, x: number, y: number, z: number, w: number, d: number, metal = "steelDark") {
  for (const dz of [-d, d]) v.box(x - w, y, z + dz, x + w + 1, y + 1, z + dz + 1, metal);
  for (const dx of [-w, w]) v.box(x + dx, y, z - d, x + dx + 1, y + 1, z + d + 1, metal);
}

export function frontDoors(v: PixelVox, cx: number, ground: number, z: number, halfWidth = 2, height = 3, frame = "#785e44") {
  v.box(cx - halfWidth, ground, z, cx + halfWidth + 1, ground + height, z + 1, "glassDark", .18);
  v.box(cx - halfWidth - 1, ground + height, z, cx + halfWidth + 2, ground + height + 1, z + 1, frame);
  for (const x of [cx - halfWidth - 1, cx, cx + halfWidth + 1]) {
    v.box(x, ground, z, x + 1, ground + height, z + 1, frame);
  }
}

/** A trabeated entry canopy and its pillars. Supports attach to grade. */
export function entryCanopy(v: PixelVox, cx: number, z: number, half: number, depth: number, height: number, roof: string, pillars = roof) {
  v.box(cx - half, height, z, cx + half + 1, height + 1, z + depth, roof);
  for (const x of [cx - half + 1, cx + half - 1]) {
    v.box(x, 0, z + depth - 1, x + 1, height, z + depth, pillars);
  }
}

/** Ground-contact path for a real approach. Leave all unrelated terrain visible. */
export function approach(c: Ctx, x: number, z: number, half: number, depth = 3, color = "concrete2") {
  const end = Math.min(c.hz - 1, z + depth);
  if (z < end) c.v.box(x - half, 0, z, x + half + 1, 1, end, color);
}

/** Make a ring of window jambs or plinth courses around a building-sized rectangle. */
export function belt(v: PixelVox, x: number, y: number, z: number, w: number, d: number, material: string, height = 1) {
  for (const dz of [-d, d]) v.box(x - w, y, z + dz, x + w + 1, y + height, z + dz + 1, material);
  for (const dx of [-w, w]) v.box(x + dx, y, z - d, x + dx + 1, y + height, z + d + 1, material);
}

/** Voxel index for checking whether a facade detail has a supporting surface. */
export function at(v: PixelVox, x: number, y: number, z: number) {
  return v.v.has(packVoxKey(x, y, z));
}
