// Drawing kit for Courtyard Villa estates. Everything stands on the estate's ground recipe, and
// nothing is drawn on tiles the estate does not claim.
import { hash2, type EstateSite } from "../villaEstate";
import { PixelVox, type Ctx } from "./kit";

export const pickC = <T,>(a: readonly T[], x: number, y: number, z: number) => a[Math.floor(hash2(x * 3 + y, z, y) * a.length) % a.length];

// Colours of the island's terrain materials, so atlas previews match the world.
const TOP: string[][] = [
  ["#81b561", "#77ad58", "#86b965"], // grass
  ["#e1cb91", "#d9c084", "#e6d29c"], // sand / gravel
  ["#908781", "#847b75", "#9a918b"], // rock
  ["#a47b60", "#966e54", "#ab8467"], // clay
  ["#6e8d68", "#63825d", "#75946c"], // wetland / leaf litter
  ["#e2ece8", "#d8e4e0", "#e8f0ec"], // snow: whitewash and pale paving
];
const SIDE = ["#8d6e54", "#c2a874", "#6f6863", "#7d5a44", "#556c50", "#c4d0d0"];
export const LIMESTONE = ["#c9b992", "#bdac85", "#d3c49e", "#b3a27c"];

export interface Kit {
  c: Ctx;
  s: EstateSite;
  lv: number;
  /** Ground height (voxels) at a local column; NaN outside. */
  G(x: number, z: number): number;
  /** Top of the ground + 1: where things stand. */
  at(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  put(x: number, y: number, z: number, col: string | null, emit?: number): void;
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: string, emit?: number): void;
  /** Paint the ground surface (in-world overlay; offline it replaces the top colour). */
  paint(x: number, z: number, col: string): void;
  fits(x0: number, z0: number, x1: number, z1: number, margin?: number): boolean;
  /** Model-local coordinates of a kit coordinate. */
  L(x: number, z: number): [number, number];
  zone(x: number, z: number): number;
  water(x: number, z: number): number | undefined;
  /** An independently animated part built around (x, y, z). */
  rotor(build: (v: PixelVox) => void, x: number, y: number, z: number, axis: "x" | "y" | "z", speed: number, wind?: boolean): void;
}

/**
 * A drawing kit. With `master` the coordinates are the style's master frame (the same at every
 * level), translated to the model's local voxels here.
 */
export function makeKit(c: Ctx, s: EstateSite, master = false): Kit {
  const v = c.v;
  const ox = master ? -s.rect[0] - s.hx : 0, oz = master ? -s.rect[1] - s.hz : 0;
  const claimed = (x: number, z: number) => s.claimed(Math.floor((x + s.hx) / 16), Math.floor((z + s.hz) / 16));
  const okL = (x: number, z: number) => x >= -s.hx && x < s.hx && z >= -s.hz && z < s.hz && claimed(x, z);
  const k: Kit = {
    c, s, lv: s.level,
    G: (x, z) => s.H(x + ox, z + oz),
    at: (x, z) => s.H(x + ox, z + oz) + 1,
    ok: (x, z) => okL(Math.round(x) + ox, Math.round(z) + oz),
    put(x, y, z, col, emit = 0) {
      x = Math.round(x) + ox; z = Math.round(z) + oz;
      if (okL(x, z)) v.put(x, y, z, col, emit);
    },
    box(x0, y0, z0, x1, y1, z1, col, emit = 0) {
      for (let x = x0 + ox; x < x1 + ox; x++) for (let z = z0 + oz; z < z1 + oz; z++) {
        if (!okL(x, z)) continue;
        for (let y = y0; y < y1; y++) v.put(x, y, z, col, emit);
      }
    },
    paint(x, z, col) {
      x += ox; z += oz;
      if (s.has(x, z)) v.put(x, s.h[s.idx(x, z)], z, col);
    },
    L: (x, z) => [x + ox, z + oz],
    zone: (x, z) => s.Z(x + ox, z + oz),
    water: (x, z) => s.water(x + ox, z + oz),
    rotor(build, x, y, z, axis, speed, wind) {
      if (!okL(x + ox, z + oz)) return;
      const r = new PixelVox(3);
      build(r);
      c.addRotor({ vox: r, pivot: [x + ox, y, z + oz], axis, speed, wind });
    },
    fits(x0, z0, x1, z1, margin = 1) {
      for (const [x, z] of [[x0 - margin, z0 - margin], [x1 + margin - 1, z0 - margin], [x0 - margin, z1 + margin - 1], [x1 + margin - 1, z1 + margin - 1], [(x0 + x1) >> 1, (z0 + z1) >> 1]]) {
        if (!s.has(x + ox, z + oz)) return false;
      }
      return true;
    },
  };
  return k;
}

/**
 * The ground. In atlas previews the estate is drawn as a free-standing piece of island; in the world
 * the real terrain is already sculpted, so only stone facing on retaining walls and painted accents remain.
 */
export function drawGround(k: Kit, paint?: (x: number, z: number, h: number, zone: number) => string | undefined, facing: readonly string[] = LIMESTONE, cap = "#d8cba8", columnar = false) {
  const { s, c } = k, v = c.v;
  const nb = (x: number, z: number) => (s.has(x, z) ? s.h[s.idx(x, z)] : -1);
  for (let x = -s.hx; x < s.hx; x++) for (let z = -s.hz; z < s.hz; z++) {
    if (!s.has(x, z)) continue;
    const i = s.idx(x, z), h = s.h[i], m = s.m[i], built = s.built[i] === 1;
    const lo = Math.min(nb(x + 1, z), nb(x - 1, z), nb(x, z + 1), nb(x, z - 1));
    const accent = paint?.(x, z, h, s.zone[i]);
    const w = s.w8[i];
    if (!c.worldSculpted) {
      const from = Math.min(h - 1, lo);
      for (let y = from; y < h; y++) {
        const wall = built && y >= lo;
        v.put(x, y, z, wall ? pickC(facing, x, columnar ? 0 : y, z) : y >= h - 1 && !built ? pickC(TOP[m], x, y, z) : SIDE[m]);
      }
      v.put(x, h, z, accent ?? pickC(TOP[m], x, 0, z));
      if (w !== -32768) for (let y = h + 1; y <= w; y++) v.put(x, y, z, y === w ? pickC(["#5fb6b0", "#58aea9", "#66bdb6"], x, 0, z) : "#3f8f8c");
    } else {
      if (accent) v.put(x, h, z, accent);
      // Limestone facing on built retaining walls, set against the lower neighbour.
      if (built && h - lo >= 2) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          if (!s.has(nx, nz)) continue;
          const nh = s.h[s.idx(nx, nz)];
          if (h - nh < 2 || s.w8[s.idx(nx, nz)] !== -32768) continue;
          for (let y = nh + 1; y <= h; y++) v.put(nx, y, nz, y === h ? cap : pickC(facing, nx, columnar ? 0 : y, nz));
        }
      }
    }
  }
}

// ---------- planting ----------
const CYPRESS = ["#2d4a2a", "#38582f"];
const OLIVE = ["#8d9b6b", "#7f8f60", "#a1aa80", "#95a272"];
const ILEX = ["#344c2c", "#2c4126", "#3c5531"];
const PINE = ["#3f5a2f", "#486634", "#36502a"];
export const YEW = ["#2f4d2a", "#35552e", "#2a4526"];
export const BOX = ["#3d5d2e", "#36552a"];

export function blob(k: Kit, cx: number, cy: number, cz: number, rx: number, ry: number, cols: readonly string[], hole = 0.12) {
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rx); z <= cz + rx; z++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rx) ** 2;
    if (d <= 1 && !(d > 0.6 && hash2(x, z, y) < hole)) k.put(x, y, z, pickC(cols, x, y, z));
  }
}
export function cypress(k: Kit, x: number, z: number, h = 14, y = k.at(x, z)) {
  if (Number.isNaN(y)) return;
  k.put(x, y, z, "#6b5a45");
  for (let i = 1; i < h; i++) {
    const r = i < h * 0.72 ? 1 : 0;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) <= r) k.put(x + a, y + i, z + b, pickC(CYPRESS, x + a, y + i, z + b));
  }
}
export function olive(k: Kit, x: number, z: number) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.box(x, y, z, x + 1, y + 2, z + 1, "#7a6e5a");
  blob(k, x + 0.5, y + 3.2, z + 0.5, 2.6, 1.6, OLIVE, 0.25);
}
export function ilex(k: Kit, x: number, z: number, r = 3.6) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.box(x, y, z, x + 1, y + 3, z + 1, "#6b5a45");
  blob(k, x + 0.5, y + 5, z + 0.5, r, r * 0.85, ILEX, 0.1);
}
export function stonePine(k: Kit, x: number, z: number) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.box(x, y, z, x + 1, y + 10, z + 1, "#6a5442");
  blob(k, x + 0.5, y + 11, z + 0.5, 5.5, 1.6, PINE, 0.15);
}
export function palm(k: Kit, x: number, z: number, h = 12) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  for (let i = 0; i < h; i++) k.put(x + Math.round(Math.sin(i / 5) * 0.6), y + i, z, i % 3 ? "#8a6d4c" : "#7a5e40");
  const tx = x + Math.round(Math.sin((h - 1) / 5) * 0.6), ty = y + h;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    for (let r = 1; r <= 4; r++) k.put(tx + dx * r, ty - Math.floor(r * r / 6), z + dz * r, r === 4 ? "#5f8f3c" : "#4f8a3a");
  }
  k.put(tx, ty, z, "#4f8a3a"); k.put(tx, ty + 1, z, "#5f8f3c");
}
export function roundTree(k: Kit, x: number, z: number, r: number, cols: readonly string[], trunk = 3, flowers?: string) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.box(x, y, z, x + 1, y + trunk, z + 1, "#6b5a45");
  blob(k, x + 0.5, y + trunk + r * 0.7, z + 0.5, r, r * 0.8, cols, 0.12);
  if (flowers) for (let i = 0; i < r * 4; i++) {
    const a = hash2(x + i, z, 5) * Math.PI * 2, b = hash2(z + i, x, 6) * Math.PI;
    k.put(x + Math.round(Math.cos(a) * Math.sin(b) * r), y + trunk + Math.round(r * 0.7 + Math.cos(b) * r * 0.8), z + Math.round(Math.sin(a) * Math.sin(b) * r), flowers);
  }
}
export function lemonPot(k: Kit, x: number, z: number, y = k.at(x, z)) {
  if (Number.isNaN(y)) return;
  k.put(x, y, z, "#b5603c"); k.put(x, y + 1, z, "#c26d45");
  k.put(x, y + 2, z, "#6b5a45");
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = 3; c <= 4; c++) {
    if (c === 4 && Math.abs(a) + Math.abs(b) === 2) continue;
    k.put(x + a, y + c, z + b, hash2(x + a, z + b, c) < 0.22 ? "#f2d33a" : pickC(["#4a6b2f", "#557a35"], x + a, c, z + b));
  }
}
export function topiaryBall(k: Kit, x: number, z: number, r = 1.6, y = k.at(x, z)) {
  if (!Number.isNaN(y)) blob(k, x + 0.5, y + r - 0.3, z + 0.5, r, r, YEW, 0);
}
export function shrub(k: Kit, x: number, z: number, cols: readonly string[], r = 1.3) {
  const y = k.at(x, z);
  if (!Number.isNaN(y)) blob(k, x + 0.5, y + 0.4, z + 0.5, r, r * 0.7, cols, 0.2);
}

// ---------- garden architecture ----------
export const MARBLE = "#ebe6d8";
export const BALUS = "#e2d8c0";
export function statue(k: Kit, x: number, z: number, y = k.at(x, z), face = 0) {
  if (Number.isNaN(y)) return;
  k.box(x, y, z, x + 2, y + 2, z + 2, "#cdbf9f");
  k.put(x, y + 2, z, MARBLE); k.put(x, y + 3, z, MARBLE); k.put(x, y + 4, z, MARBLE); k.put(x, y + 5, z, "#e3ddcd");
  k.put(x + (face ? 0 : 1), y + 4, z + (face ? 1 : 0), "#e3ddcd");
}
export function dog(k: Kit, x: number, y: number, z: number, axis: "x" | "z") {
  const dx = axis === "x" ? 1 : 0, dz = 1 - dx;
  for (let i = 0; i < 3; i++) k.put(x + dx * i, y + 1, z + dz * i, "#ddd4be");
  k.put(x, y, z, "#ddd4be"); k.put(x + dx * 2, y, z + dz * 2, "#ddd4be");
  k.put(x + dx * 2, y + 2, z + dz * 2, "#e6dfcc"); k.put(x + dx * 3, y + 2, z + dz * 3, "#d3c9b1");
}
export function vase(k: Kit, x: number, y: number, z: number, plant = "#6f8c42") {
  k.put(x, y, z, "#d5c9ac"); k.put(x, y + 1, z, "#cdbf9f"); k.put(x, y + 2, z, plant);
}
export function balustrade(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, col = BALUS) {
  const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
  for (let i = 0; i <= len; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / len), z = Math.round(z0 + (z1 - z0) * i / len);
    if (i % 2 === 0 || i % 10 === 0) k.put(x, y, z, col);
    if (i % 10 === 0) k.put(x, y + 1, z, "#d5cab0");
    else if (i % 2 === 0) k.put(x, y + 1, z, col);
    k.put(x, y + 2, z, "#efe7d2");
    if (i % 10 === 0) k.put(x, y + 3, z, "#d5cab0");
  }
}
export function hedgeBox(k: Kit, x0: number, z0: number, x1: number, z1: number, h: number, cols: readonly string[] = BOX, y?: number) {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const base = y ?? k.at(x, z);
    if (Number.isNaN(base)) continue;
    for (let i = 0; i < h; i++) k.put(x, base + i, z, pickC(cols, x, base + i, z));
  }
}
export function hedgeRing(k: Kit, x0: number, z0: number, x1: number, z1: number, h = 2, gaps: [number, number][] = []) {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if (x !== x0 && x !== x1 - 1 && z !== z0 && z !== z1 - 1) continue;
    if (gaps.some(([gx, gz]) => Math.abs(x - gx) <= 1 && Math.abs(z - gz) <= 1)) continue;
    const base = k.at(x, z);
    if (Number.isNaN(base)) continue;
    for (let i = 0; i < h; i++) k.put(x, base + i, z, pickC(BOX, x, base + i, z));
  }
}
/** Stone coping around a basin whose water comes from the ground recipe. */
export function coping(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, col = "#e7dec5") {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    if (x !== x0 && x !== x1 - 1 && z !== z0 && z !== z1 - 1) continue;
    k.put(x, y, z, "#ddd2b6"); k.put(x, y + 1, z, col);
  }
}
export function fountainJet(k: Kit, x: number, z: number, y: number, h = 3) {
  k.box(x, y, z, x + 1, y + h, z + 1, "#d7cdb4");
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.put(x + a, y + h, z + b, "#d7cdb4");
  k.put(x, y + h, z, "#e9e3d3"); k.put(x, y + h + 1, z, "#bfe6f4", 0.2); k.put(x, y + h + 2, z, "#d8f1f8", 0.2);
}
export function roundCoping(k: Kit, cx: number, cz: number, r: number, y: number) {
  for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (d > r - 0.6 && d <= r + 0.5) { k.put(x, y, z, "#ddd2b6"); k.put(x, y + 1, z, "#e7dec5"); }
  }
}

// ---------- buildings ----------
export interface WindowOpts { frame?: string; glass?: string; bracket?: boolean; lit?: boolean }
export function win(k: Kit, x: number, y: number, z: number, axis: "x" | "z", out: number, h = 3, o: WindowOpts = {}) {
  const dx = axis === "x" ? 1 : 0, dz = 1 - dx, ox = axis === "x" ? 0 : out, oz = axis === "x" ? out : 0;
  const frame = o.frame ?? "#cfc3a3", glass = o.glass ?? "#3b3934";
  for (let i = -1; i <= 2; i++) for (let j = -1; j <= h; j++) {
    const X = x + dx * i, Z = z + dz * i, edge = i === -1 || i === 2 || j === -1 || j === h;
    k.put(X, y + j, Z, edge ? frame : glass, !edge && o.lit && (i + j) % 3 === 0 ? 0.35 : 0);
    if (edge) k.put(X + ox, y + j, Z + oz, frame);
  }
  if (o.bracket) for (const i of [-1, 2]) k.put(x + dx * i + ox * 2, y - 2, z + dz * i + oz * 2, frame);
}
/** A walled block with a hip roof, deep eaves and windows on every side. Returns the roof top. */
export function block(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, floors: number, o: {
  wall: string; roof: string; roofEdge?: string; eave?: string; floorH?: number; win?: WindowOpts; spacing?: number; flat?: boolean; quoin?: string;
}) {
  const fh = o.floorH ?? 7, top = y + floors * fh;
  k.box(x0, y, z0, x1, top, z1, o.wall);
  if (o.quoin) for (let yy = y; yy < top; yy++) {
    const long = Math.floor((yy - y) / 2) % 2 === 0;
    for (const [cx, cz, dx, dz] of [[x0, z0, 1, 1], [x1 - 1, z0, -1, 1], [x0, z1 - 1, 1, -1], [x1 - 1, z1 - 1, -1, -1]]) {
      k.put(cx, yy, cz, o.quoin); k.put(cx + dx, yy, cz, o.quoin); k.put(cx, yy, cz + dz, o.quoin);
      if (long) k.put(cx + dx * 2, yy, cz, o.quoin); else k.put(cx, yy, cz + dz * 2, o.quoin);
    }
  }
  const sp = o.spacing ?? 6;
  for (let f = 0; f < floors; f++) {
    const wy = y + f * fh + 2, h = Math.max(2, fh - 4);
    for (let x = x0 + 3; x < x1 - 4; x += sp) { win(k, x, wy, z1 - 1, "x", 1, h, o.win); win(k, x, wy, z0, "x", -1, h, o.win); }
    for (let z = z0 + 3; z < z1 - 4; z += sp) { win(k, x1 - 1, wy, z, "z", 1, h, o.win); win(k, x0, wy, z, "z", -1, h, o.win); }
  }
  if (o.flat) {
    k.box(x0, top, z0, x1, top + 1, z1, o.roof);
    for (let x = x0; x < x1; x++) for (const z of [z0, z1 - 1]) k.put(x, top + 1, z, o.roofEdge ?? o.wall);
    for (let z = z0; z < z1; z++) for (const x of [x0, x1 - 1]) k.put(x, top + 1, z, o.roofEdge ?? o.wall);
    return top + 2;
  }
  k.box(x0 - 2, top, z0 - 2, x1 + 2, top + 1, z1 + 2, o.eave ?? "#7b5238");
  return hipRoof(k, x0 - 2, top + 1, z0 - 2, x1 + 2, z1 + 2, o.roof, o.roofEdge ?? o.roof);
}
/** Hip roof clipped to the estate's claimed tiles. Only each step's rim is drawn; the next step covers the rest. */
export function hipRoof(k: Kit, x0: number, y: number, z0: number, x1: number, z1: number, col: string, edge: string, max = 99) {
  let steps = 0;
  while (steps < max && x0 + steps < x1 - steps && z0 + steps < z1 - steps) steps++;
  for (let st = 0; st < steps; st++) {
    const c = st === 0 ? edge : col, last = st === steps - 1;
    for (let x = x0 + st; x < x1 - st; x++) for (let z = z0 + st; z < z1 - st; z++) {
      const rim = x === x0 + st || x === x1 - st - 1 || z === z0 + st || z === z1 - st - 1;
      if (!rim && !last) continue;
      k.put(x, y + st, z, (x * 3 + z + st) % 7 === 0 ? shade(c) : c);
    }
  }
  return y + steps;
}
const shade = (c: string) => c === "#b8603f" ? "#ad5a3b" : c;
export function door(k: Kit, x: number, y: number, z: number, axis: "x" | "z", out: number, col = "#5a3b26", frame = "#c3b38c") {
  const dx = axis === "x" ? 1 : 0, dz = 1 - dx;
  for (let i = -2; i <= 3; i++) for (let j = 0; j <= 6; j++) {
    if (j === 6 && (i === -2 || i === 3)) continue;
    const edge = i === -2 || i === 3 || j === 6 || (j === 5 && (i === -1 || i === 2));
    const X = x + dx * i, Z = z + dz * i;
    k.put(X, y + j, Z, edge ? frame : col);
    if (edge) k.put(X + (axis === "z" ? out : 0), y + j, Z + (axis === "x" ? out : 0), frame);
  }
}
/** A row of arches (loggia or arcade) along x. */
export function arcade(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, h: number, wall: string, roof: string, roofEdge: string) {
  k.box(x0, y, z0, x1, y + h, z1, wall);
  for (let x = x0 + 1; x < x1 - 1; x++) for (let yy = y; yy < y + h - 2; yy++) {
    const cell = (x - x0 - 1) % 4;
    if (cell === 3 || (yy === y + h - 3 && cell !== 1)) continue;
    for (let z = z0; z < z1; z++) k.put(x, yy, z, z === z0 ? "#cdb381" : null);
  }
  k.box(x0 - 1, y + h, z0 - 1, x1 + 1, y + h + 1, z1 + 1, "#7b5238");
  hipRoof(k, x0 - 1, y + h + 1, z0 - 1, x1 + 1, z1 + 1, roof, roofEdge, 3);
}
/** Little figures walking or working in the garden. */
export function figure(k: Kit, x: number, z: number, shirt: string) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.put(x, y, z, "#3b3f4a"); k.put(x, y + 1, z, shirt); k.put(x, y + 2, z, "#e8b38f");
}

/** Stand a structure on the highest ground under its footprint, filling a plinth below. Returns the floor level. */
export function standOn(k: Kit, x0: number, z0: number, x1: number, z1: number, col: string, min?: number) {
  let top = -1e9;
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) { const g = k.G(x, z); if (!Number.isNaN(g)) top = Math.max(top, g); }
  if (top < -1e8) return NaN;
  if (min !== undefined) top = Math.max(top, min - 1);
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const g = k.G(x, z);
    if (!Number.isNaN(g)) for (let y = g + 1; y <= top; y++) k.put(x, y, z, col);
  }
  return top + 1;
}
