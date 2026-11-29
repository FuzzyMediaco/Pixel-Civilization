import { hash2 } from "../../villaEstate";
import { LZ, spineZ } from "../../estates/lotus";
import { blob, drawGround, figure, hipRoof, pickC, roundTree, type Kit } from "../estateKit";

const RED = "#a83a2c", ROOF = "#3c5a55", ROOF_EDGE = "#2f4a46", GOLD = "#c9a64a", STONE = "#a8a094";
const BLOSSOM = ["#f2b8c6", "#f7cbd6", "#e9a3b6"];

/** A pavilion of red columns under one or more upturned roofs. */
function pavilion(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, tiers: number, h = 7) {
  k.box(x0 - 1, y, z0 - 1, x1 + 1, y + 1, z1 + 1, STONE);
  let base = y + 1;
  for (let t = 0; t < tiers; t++) {
    const a = x0 + t * 3, b = z0 + t * 2, c = x1 - t * 3, d = z1 - t * 2;
    if (c - a < 4 || d - b < 3) break;
    for (let x = a; x < c; x++) for (let z = b; z < d; z++) {
      const rim = x === a || x === c - 1 || z === b || z === d - 1;
      if (!rim) continue;
      const col = (x - a) % 4 === 0 && (z === b || z === d - 1) || (z - b) % 4 === 0 && (x === a || x === c - 1);
      for (let yy = base; yy < base + h; yy++) k.put(x, yy, z, col ? RED : yy === base + h - 1 ? "#6b3a2a" : yy > base + 1 ? "#efe3c8" : RED);
    }
    k.box(a - 3, base + h, b - 3, c + 3, base + h + 1, d + 3, "#6b3a2a");
    const top = hipRoof(k, a - 3, base + h + 1, b - 3, c + 3, d + 3, ROOF, ROOF_EDGE, 4);
    for (const [cx, cz] of [[a - 3, b - 3], [c + 2, b - 3], [a - 3, d + 2], [c + 2, d + 2]]) { k.put(cx, base + h + 2, cz, ROOF_EDGE); k.put(cx, base + h + 3, cz, GOLD); }
    base = top;
  }
  k.put((x0 + x1) >> 1, base, (z0 + z1) >> 1, GOLD); k.put((x0 + x1) >> 1, base + 1, (z0 + z1) >> 1, GOLD);
}

export function buildLotus(k: Kit) {
  const s = k.s, L = s.level, top = s.lift(28), y = top + 1;
  drawGround(k, (x, z, _h, zone) => {
    if (zone === LZ.spine && ((x + s.rect[0] + s.hx) % 5 === 0)) return "#d6c7a3";
    return undefined;
  }, ["#8f7a5e", "#9a8466", "#85714f"], "#7a9a4c");
  if (L === 1) { pavilion(k, -6, -27, 10, -21, y, 1, 6); roundTree(k, 13, -18, 2, BLOSSOM, 3); return; }
  if (L < 7) {
    pavilion(k, -10, -28, 26, -10, y, 2);
    roundTree(k, -14, -8, 2.4, BLOSSOM, 3);
  } else {
    pavilion(k, -12, -34, 28, -8, y, 3);
    pavilion(k, -28, -30, -16, -4, y, 1, 6);
    pavilion(k, 32, -30, 44, -4, y, 1, 6);
    for (let x = -26; x < 44; x++) for (const z of [-2, 0]) k.put(x, y, z, STONE);
    for (const x of [-22, 38]) roundTree(k, x, 4, 2.6, BLOSSOM, 3);
  }
  if (s.on("gate")) {
    const yy = k.at(-59, -19);
    for (let z = -30; z < -8; z++) for (let h = 0; h < 14; h++) {
      if (Math.hypot(z + 19, h - 6) < 6) continue;
      k.put(-59, yy + h, z, h === 13 ? ROOF : "#efe3c8"); k.put(-58, yy + h, z, h === 13 ? ROOF : "#e6d8bb");
    }
  }
  if (s.on("pagoda")) {
    let py = k.at(68, -14);
    for (let t = 0; t < 7; t++) {
      const r = 8 - t;
      k.box(68 - r + 2, py, -14 - r + 2, 68 + r - 1, py + 4, -14 + r - 1, t % 2 ? RED : "#efe3c8");
      hipRoof(k, 68 - r, py + 4, -14 - r, 68 + r + 1, -14 + r + 1, ROOF, ROOF_EDGE, 2);
      for (const [cx, cz] of [[68 - r, -14 - r], [68 + r, -14 - r], [68 - r, -14 + r], [68 + r, -14 + r]]) k.put(cx, py + 5, cz, GOLD);
      py += 6;
    }
    k.box(68, py, -14, 69, py + 6, -13, GOLD);
  }
  // Rice in the paddies, lotus on the ponds, blossom on the ridge.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), rr = hash2(x, z, 5);
    if (zn === LZ.paddy && L >= 3) { const w = k.water(x, z); if (w !== undefined && (x + z) % 4 === 0) k.put(x, w + 1, z, rr < 0.5 ? "#9bc95a" : "#86b84c"); }
    else if (zn === LZ.lotus) { const w = k.water(x, z); if (w !== undefined && rr < 0.22) { k.put(x, w + 1, z, "#5f9a48"); if (rr < 0.05) k.put(x, w + 2, z, "#f2a3b8"); } }
    else if (zn === LZ.spine && rr < 0.01 && Math.abs(z - spineZ(x)) > 8) roundTree(k, x, z, 2.2, BLOSSOM, 3);
    else if (zn === LZ.shore && rr < 0.02) roundTree(k, x, z, 2.4, ["#5d8a3c", "#6b9a45"], 3);
    else if (zn === LZ.bund && rr < 0.006) figure(k, x, z, pickC(["#3f6fb0", "#e8e2d0", "#c8452f"], x, 0, z));
  }
  if (s.on("bridge")) {
    let x = -26, z = 74;
    for (let seg = 0; seg < 8; seg++) {
      const dx = seg % 2 ? 0 : 1, dz = seg % 2 ? 1 : 0;
      for (let i = 0; i < 8; i++) {
        const w = k.water(x, z) ?? k.G(x, z);
        if (!Number.isNaN(w)) { k.put(x, w + 1, z, "#8a6d4c"); k.put(x + dz, w + 2, z + dx, RED); }
        x += dx; z += dz;
      }
    }
    blob(k, 10.5, (k.water(10, 88) ?? s.lift(4)) + 2, 88.5, 2, 1, ["#efe3c8"], 0);
  }
}
