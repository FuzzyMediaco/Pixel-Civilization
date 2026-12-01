import type { Ctx } from "./kit";

export function columnRing(c: Ctx, x: number, z: number, bottom: number, top: number, radius: number, color: string,
  octagonal = false) {
  const { v } = c;
  for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
    const dist = octagonal ? Math.max(Math.abs(dx), Math.abs(dz)) + .4 * Math.min(Math.abs(dx), Math.abs(dz)) : Math.hypot(dx, dz);
    if (dist <= radius + .25) v.box(x + dx, bottom, z + dz, x + dx + 1, top, z + dz + 1, color);
  }
}

export function windowBlock(c: Ctx, x: number, y: number, z: number, width: number, height: number, depth: number, wall: string,
  glass: string, spacing = 3, stripes = false) {
  const { v } = c;
  v.box(x, y, z, x + width, y + height, z + depth, wall);
  for (let a = y + 2; a < y + height - 1; a += 3) {
    for (let p = x + 1; p < x + width - 1; p++) {
      if (stripes ? p % spacing === 0 : p % spacing !== 0) {
        v.put(p, a, z, glass, .11);
        v.put(p, a, z + depth - 1, glass, .14);
      }
    }
    for (let p = z + 1; p < z + depth - 1; p++) if (p % spacing !== 0) {
      v.put(x, a, p, glass, .1);
      v.put(x + width - 1, a, p, glass, .12);
    }
  }
}

export function gable(c: Ctx, x: number, y: number, z: number, w: number, d: number, pitch: number,
  cover: string, end: string, flare = false) {
  for (let off = 0; off <= Math.floor(w / 2); off++) {
    const h = y + Math.round(pitch * off);
    const back = z + (flare ? Number(off > 0) : 0), front = z + d - (flare ? Number(off > 0) : 0);
    c.v.box(x + off, h, back, x + w - off, h + 1, front, cover);
    c.v.box(x + off, y, z + 1, x + w - off, h, z + 2, end);
    c.v.box(x + off, y, z + d - 2, x + w - off, h, z + d - 1, end);
    if (pitch > 1 && off) c.v.box(x + off, h - 1, back + 1, x + w - off, h, front - 1, cover);
  }
}

export function outdoorTree(c: Ctx, x: number, y: number, z: number, height: number, radius: number,
  leaves: string, lights: string, fruit?: string) {
  c.v.box(x, y, z, x + 1, y + height, z + 1, "wood");
  for (let yy = -1; yy <= 2; yy++) {
    const r = Math.max(1, radius - (yy === 2 ? 1 : 0));
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if (dx * dx + dz * dz > r * r + 1 || c.rand() < .12) continue;
      c.v.put(x + dx, y + height + yy, z + dz, c.rand() < .55 ? leaves : lights);
    }
  }
  if (fruit) for (const [dx, dz] of [[-radius+1, 0], [0, radius-1], [radius-1, -1]]) {
    c.v.put(x + dx, y + height - 2, z + dz, fruit);
  }
}
