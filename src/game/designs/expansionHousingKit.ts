import type { Ctx } from "./kit";
import { outdoorTree } from "./islandExpansionKit";
import { packVoxKey } from "../voxelCore";

export type LotRect = readonly [left: number, back: number, right: number, front: number];
export type HouseRoof = "ridge" | "hip" | "vault" | "lean" | "eaves" | "hung";
export type HouseMaterials = { wall: string; frame: string; glass: string; roof: string; sill: string };

export const brickHome: HouseMaterials = {
  wall: "brick", frame: "brickDark", glass: "glass", roof: "slate", sill: "limestone",
};
export const timberHome: HouseMaterials = {
  wall: "woodLight", frame: "woodDark", glass: "glass", roof: "terracotta", sill: "stone",
};
export const plasterHome: HouseMaterials = {
  wall: "plaster", frame: "woodDark", glass: "glass", roof: "terracotta", sill: "limestone",
};
export const lightModern: HouseMaterials = {
  wall: "concrete2", frame: "steelDark", glass: "glass", roof: "steel", sill: "concrete",
};

export function centeredRect(x: number, z: number, width: number, depth: number): LotRect {
  const left = x - Math.floor(width / 2), back = z - Math.floor(depth / 2);
  return [left, back, left + width, back + depth];
}

export function edgeRect(c: Ctx, rect: LotRect, margin = 0): LotRect {
  const [x, z, X, Z] = rect;
  return [Math.max(x, -c.hx + margin), Math.max(z, -c.hz + margin),
    Math.min(X, c.hx - margin), Math.min(Z, c.hz - margin)];
}

export function fillRect(c: Ctx, rect: LotRect, bottom: number, top: number, material: string, emit = 0) {
  const [x, z, X, Z] = edgeRect(c, rect);
  if (X > x && Z > z && top > bottom) c.v.box(x, bottom, z, X, top, Z, material, emit);
}

/** Openings are painted on the real walls. Floors and supporting frames remain anchored to the parcel. */
export function homeShell(c: Ctx, rect: LotRect, base: number, top: number, p: HouseMaterials,
  options: { doors?: number[]; bays?: number; glazing?: "lattice" | "ribbon" | "none"; frame?: boolean } = {}) {
  const [x, z, X, Z] = edgeRect(c, rect);
  if (X <= x || Z <= z || top <= base) return;
  const { v } = c;
  fillRect(c, [x, z, X, Z], base, base + 1, p.sill);
  for (const face of [[x, z, X, z + 1], [x, Z - 1, X, Z], [x, z + 1, x + 1, Z - 1], [X - 1, z + 1, X, Z - 1]] as const)
    fillRect(c, face, base + 1, top, p.wall);
  if (options.frame) {
    for (const a of [x, X - 1]) for (const b of [z, Z - 1]) fillRect(c, [a, b, a + 1, b + 1], base + 1, top, p.frame);
  }

  const spacing = options.bays ?? 4;
  if (options.glazing !== "none") for (let y = base + 2; y < top - 1; y += 4) {
    const glassTop = Math.min(y + (options.glazing === "ribbon" ? 3 : 2), top);
    for (let a = x + 1; a < X - 1; a += spacing) {
      const end = Math.min(a + spacing - 2, X - 1);
      for (const b of [z, Z - 1]) {
        fillRect(c, [a, b, end, b + 1], y, glassTop, p.glass, .13);
        if (options.glazing === "lattice") v.put(a + 1, y, b, p.frame);
      }
    }
    for (let b = z + 1; b < Z - 1; b += spacing) {
      const end = Math.min(b + spacing - 2, Z - 1);
      for (const a of [x, X - 1]) fillRect(c, [a, b, a + 1, end], y, glassTop, p.glass, .1);
    }
  }
  for (const door of options.doors ?? [Math.floor((x + X) / 2)]) {
    if (door <= x || door >= X - 1) continue;
    const end = Math.min(X - 1, door + 2);
    fillRect(c, [door, Z - 1, end, Z], base + 1, Math.min(base + 4, top), p.frame);
    if (top >= base + 4) v.put(door, base + 3, Z - 1, p.glass, .08);
    fillRect(c, [door - 1, Z, end, Z + 1], base, base + 1, p.sill);
  }
}

/** A stepped folded skin with supported eave courses and closed gable ends. */
export function roof(c: Ctx, rect: LotRect, top: number, rise: number, form: HouseRoof, p: HouseMaterials,
  across: "x" | "z" = "x") {
  const [x0, z0, x1, z1] = edgeRect(c, rect);
  const mx = (x0 + x1 - 1) / 2, mz = (z0 + z1 - 1) / 2;
  const rx = Math.max(1, (x1 - x0 - 1) / 2), rz = Math.max(1, (z1 - z0 - 1) / 2);
  const profile = (x: number, z: number) => {
    const u = Math.min(1, Math.abs(x - mx) / rx), w = Math.min(1, Math.abs(z - mz) / rz);
    const d = across === "x" ? u : w;
    if (form === "hip") return rise * (1 - Math.max(u, w));
    if (form === "vault") return rise * Math.sqrt(1 - d * d);
    if (form === "lean") return rise * (across === "x" ? (x - x0) / (2 * rx) : (z - z0) / (2 * rz));
    if (form === "eaves") return rise * (1 - d) ** 1.6 + Number(u > .83 && w > .8) * 2;
    if (form === "hung") return rise * (1 - d * d) + Number(w > .84);
    return rise * (1 - d);
  };
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const y = top + Math.floor(profile(x, z));
    const end = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    const lower = Math.max(top, Math.min(y, top + Math.floor(Math.min(
      profile(x - 1, z), profile(x + 1, z), profile(x, z - 1), profile(x, z + 1),
    ))));
    if (end && y > top) c.v.box(x, top, z, x + 1, y, z + 1, p.frame);
    else if (lower < y) c.v.box(x, lower, z, x + 1, y, z + 1, p.roof);
    c.v.put(x, y, z, end ? p.sill : p.roof);
  }
}

export function roofOver(c: Ctx, rect: LotRect, top: number, rise: number, form: HouseRoof, p: HouseMaterials,
  across: "x" | "z" = "x") {
  const [x, z, X, Z] = rect;
  const eave: LotRect = [x - 1, z - 1, X + 1, Z + 1];
  roof(c, eave, top, rise, form, p, across);
  noteHousingEave(c, eave, top, rise);
}

/** Record the first inhabited roofline so period details can follow its actual profile. */
export function noteHousingEave(c: Ctx, rect: LotRect, base: number, rise = 0) {
  if (c.eraFeatures?.length || base < 2) return;
  const [x, , X, Z] = edgeRect(c, rect);
  if (X - x < 4 || Z >= c.hz) return;
  const middle = Math.floor((x + X) / 2), front = Z - 1;
  for (let y = base + rise + 2; y >= base; y--) {
    if (c.v.v.has(packVoxKey(middle, y, front))) {
      c.eraFeatures = [{ kind: "eave", x: middle, y, z: front, span: Math.min(6, Math.floor((X - x - 1) / 2)) }];
      break;
    }
  }
}

/** A real deck with slender edge supports and a gap reserved for the stair or passage. */
export function deck(c: Ctx, rect: LotRect, y: number, surface: string, post: string,
  { foot = 0, rail = true, gap = 0 }: { foot?: number; rail?: boolean; gap?: number } = {}) {
  const [x, z, X, Z] = edgeRect(c, rect);
  if (X <= x || Z <= z) return;
  fillRect(c, [x, z, X, Z], y, y + 1, surface);
  if (y > foot) for (const a of [x, X - 1]) for (const b of [z, Z - 1])
    fillRect(c, [a, b, a + 1, b + 1], foot, y, post);
  if (rail) {
    railLine(c, x, y + 1, z, Z - z, post, "z");
    railLine(c, X - 1, y + 1, z, Z - z, post, "z");
    const center = Math.floor((x + X) / 2);
    if (gap) {
      railLine(c, x, y + 1, Z - 1, center - x - gap, post);
      railLine(c, center + gap, y + 1, Z - 1, X - center - gap, post);
    } else railLine(c, x, y + 1, Z - 1, X - x, post);
  }
}

export function railLine(c: Ctx, x: number, y: number, z: number, len: number, color: string, along: "x" | "z" = "x") {
  if (len < 2) return;
  const line = (i: number, j: number, bottom: number, top: number) => along === "x"
    ? fillRect(c, [x + i, z, x + j, z + 1], bottom, top, color)
    : fillRect(c, [x, z + i, x + 1, z + j], bottom, top, color);
  line(0, len, y + 1, y + 2);
  for (let n = 0; n < len; n += 2) line(n, n + 1, y, y + 1);
  line(len - 1, len, y, y + 1);
}

export function stairRun(c: Ctx, x: number, z: number, startY: number, steps: number, width: number,
  color: string, along: "x" | "z" = "z", direction = 1, solid = false) {
  for (let n = 0; n < steps; n++) {
    const travel = n * direction;
    const y = startY + n;
    if (along === "z") fillRect(c, [x, z + travel, x + width, z + travel + 1], solid ? 0 : y, y + 1, color);
    else fillRect(c, [x + travel, z, x + travel + 1, z + width], solid ? 0 : y, y + 1, color);
  }
}

export function trellis(c: Ctx, rect: LotRect, bottom: number, top: number, p: HouseMaterials,
  screening = false) {
  const [x, z, X, Z] = edgeRect(c, rect);
  if (X <= x || Z <= z) return;
  for (const a of [x, X - 1]) for (const b of [z, Z - 1]) fillRect(c, [a, b, a + 1, b + 1], bottom, top, p.frame);
  for (const a of [x, X - 1]) fillRect(c, [a, z, a + 1, Z], top - 1, top, p.frame);
  for (let b = z; b < Z; b += 2) fillRect(c, [x, b, X, b + 1], top - 1, top, p.roof);
  if (screening) for (let a = x + 1; a < X - 1; a += 2) fillRect(c, [a, z, a + 1, z + 1], bottom, top, p.frame);
}

export function arcade(c: Ctx, x: number, z: number, length: number, base: number, height: number, column: string,
  along: "x" | "z" = "x", bay = 5) {
  const draw = (a: number, b: number, y0: number, y1: number) => along === "x"
    ? fillRect(c, [x + a, z, x + b, z + 1], y0, y1, column)
    : fillRect(c, [x, z + a, x + 1, z + b], y0, y1, column);
  for (let start = 0; start < length - 1; start += bay) {
    const end = Math.min(length - 1, start + bay);
    draw(start, start + 1, base, base + height);
    draw(end, end + 1, base, base + height);
    draw(start + 1, end, base + height - 1, base + height);
    if (end - start > 2) {
      draw(start + 1, start + 2, base + height - 2, base + height - 1);
      draw(end - 1, end, base + height - 2, base + height - 1);
    }
  }
}

export function chimney(c: Ctx, x: number, z: number, base: number, y: number, color = "brickDark", smoke = false) {
  fillRect(c, [x, z, x + 2, z + 2], base, y, color);
  fillRect(c, [x - 1, z, x + 3, z + 2], y, y + 1, "stone");
  if (smoke && x >= -c.hx && x + 1 < c.hx && z >= -c.hz && z + 1 < c.hz) c.smoke(x + 1, y + 1, z + 1);
}

export function plantedBox(c: Ctx, rect: LotRect, y: number, flower = "leafLight") {
  const [x, z, X, Z] = edgeRect(c, rect, 1);
  fillRect(c, [x, z, X, Z], y, y + 1, "terracotta");
  if (X <= x || Z <= z) return;
  for (let a = x; a < X; a++) {
    const b = z + (a - x) % (Z - z);
    c.v.put(a, y + 1, b, a % 3 ? "leaf" : flower);
    if ((a - x) % 3 === 1) c.v.put(a, y + 2, b, flower);
  }
}

export function courtyardTree(c: Ctx, x: number, z: number, y = 0, height = 4, radius = 2) {
  const r = Math.min(radius, c.hx - 1 - Math.abs(x), c.hz - 1 - Math.abs(z));
  if (r >= 1) outdoorTree(c, x, y, z, height, r, "leaf", "leafLight");
}
