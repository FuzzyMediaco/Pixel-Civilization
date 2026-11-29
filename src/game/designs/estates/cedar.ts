import { hash2 } from "../../villaEstate";
import { CZ, C_GRAVEL, C_ISLAND, C_LAKE, C_STREAM, cedarHall } from "../../estates/cedar";
import { blob, drawGround, figure, hipRoof, pickC, roundTree, shrub, type Kit } from "../estateKit";

const WOOD = "#4a3426", SHOJI = "#efe8d8", ROOF = "#4b4f55", ROOF_EDGE = "#3d4046", STONE = ["#6f6a62", "#5f5a53", "#7c766d"];
const MAPLE = ["#c8452f", "#e0753a", "#b33a2a"], CHERRY = ["#f2b8c6", "#f7cbd6", "#e9a3b6"], PINE = ["#2f4a33", "#38573b", "#26402b"];

function hall(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h = 7) {
  k.box(x0 - 1, y, z0 - 1, x1 + 1, y + 1, z1 + 1, "#8a847a");
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const rim = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    if (!rim) continue;
    const post = (x - x0) % 4 === 0 || (z - z0) % 4 === 0 && (x === x0 || x === x1 - 1);
    for (let yy = y + 1; yy < y + h; yy++) k.put(x, yy, z, post || yy === y + h - 1 ? WOOD : yy === y + 3 ? "#d9cfba" : SHOJI);
  }
  k.box(x0 - 3, y + h, z0 - 3, x1 + 3, y + h + 1, z1 + 3, WOOD);
  const top = hipRoof(k, x0 - 3, y + h + 1, z0 - 3, x1 + 3, z1 + 3, ROOF, ROOF_EDGE);
  for (const [cx, cz] of [[x0 - 3, z0 - 3], [x1 + 2, z0 - 3], [x0 - 3, z1 + 2], [x1 + 2, z1 + 2]]) k.put(cx, y + h + 2, cz, ROOF_EDGE);
  return top;
}
function lantern(k: Kit, x: number, z: number) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  k.put(x, y, z, STONE[0]); k.put(x, y + 1, z, STONE[1]);
  k.box(x - 1, y + 2, z - 1, x + 2, y + 3, z + 2, STONE[2]); k.put(x, y + 2, z, "#ffd98a", 0.7);
  k.box(x - 1, y + 3, z - 1, x + 2, y + 4, z + 2, STONE[0]); k.put(x, y + 4, z, STONE[1]);
}
function pine(k: Kit, x: number, z: number, r = 3) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  for (let i = 0; i < 5; i++) k.put(x + (i > 2 ? 1 : 0), y + i, z, "#5a4535");
  for (const [dx, dy, rr] of [[-2, 5, r], [2, 7, r * 0.8], [0, 9, r * 0.6]]) blob(k, x + dx + 0.5, y + dy, z + 0.5, rr, 0.9, PINE, 0.1);
}

export function buildCedar(k: Kit) {
  const s = k.s, L = s.level, base = s.lift(6), y = base + 1;
  drawGround(k, (x, z, _h, zone) => {
    const mz = z + s.rect[1] + s.hz;
    if (zone === CZ.gravel) return mz % 3 === 0 ? "#cfc7b2" : "#ddd6c4";
    return undefined;
  }, STONE, "#8a847a");
  const r = cedarHall(L);
  if (L === 1) { hall(k, r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1, y, 6); roundTree(k, 13, -18, 2, MAPLE, 3); return; }
  if (L < 7) {
    hall(k, -8, -27, 24, -14, y, 8);
    for (let x = -8; x < 24; x++) k.put(x, y, -13, "#8a6d4c");
    pine(k, -12, -6); lantern(k, 20, -9);
  } else {
    hall(k, -22, -44, 10, -24, y, 9);
    hall(k, 0, -20, 22, -8, y, 7);
    for (let z = -24; z < -20; z++) for (let x = 2; x < 8; x++) { k.put(x, y + 6, z, ROOF); k.put(x, y, z, "#8a6d4c"); }
    hall(k, -24, -20, -10, -8, y, 6);
    for (let x = -10; x < 0; x++) for (let z = -18; z < -10; z++) k.put(x, y - 1, z, "#cfc7b2");
    pine(k, -6, -14, 2.4); lantern(k, -14, -4); lantern(k, 18, -4);
  }
  if (s.on("gravel")) {
    for (const [gx, gz, n] of [[34, -36, 3], [48, -20, 2], [40, -14, 1]] as const) for (let i = 0; i < n; i++) blob(k, gx + i * 2.5, y + 0.6, gz + (i % 2) * 2, 1.6 - i * 0.3, 1.4, STONE, 0);
    for (let x = C_GRAVEL[0]; x < C_GRAVEL[2]; x++) for (const z of [C_GRAVEL[1], C_GRAVEL[3] - 1]) k.put(x, y, z, STONE[0]);
  }
  if (s.on("lake")) {
    const [lx, lz] = C_LAKE, [ix, iz] = C_ISLAND, w = k.water(lx, lz);
    pine(k, ix, iz, 3);
    lantern(k, ix + 3, iz + 2);
    if (w !== undefined) {
      // Arched vermilion bridge from the north shore to the island.
      for (let i = 0; i <= 16; i++) {
        const x = ix, z = iz - 4 - i, yy = w + 1 + Math.round(Math.sin(i / 16 * Math.PI) * 4);
        for (const dx of [-1, 0, 1]) k.put(x + dx, yy, z, "#8a6d4c");
        for (const dx of [-2, 2]) { k.put(x + dx, yy + 1, z, "#c0392b"); if (i % 4 === 0) k.put(x + dx, yy + 2, z, "#c0392b"); }
      }
      for (let i = 0; i < 14; i++) {
        const a = hash2(i, 3, 9) * Math.PI * 2, rr = 6 + hash2(i, 4, 9) * 20;
        const x = Math.round(lx + Math.cos(a) * rr), z = Math.round(lz + Math.sin(a) * rr * 0.5);
        if (k.water(x, z) !== undefined) k.put(x, w, z, i % 3 ? "#f08c1e" : "#f4f1ea");
      }
    }
  }
  if (s.on("stream")) for (let i = 0; i < C_STREAM.length - 1; i++) {
    const [ax, az] = C_STREAM[i], [bx, bz] = C_STREAM[i + 1];
    for (let t = 0.2; t < 1; t += 0.4) {
      const x = Math.round(ax + (bx - ax) * t), z = Math.round(az + (bz - az) * t), w = k.water(x, z);
      if (w !== undefined) k.put(x, w + 1, z, STONE[2]);
    }
  }
  if (s.on("pagoda")) {
    let py = k.at(-86, -94);
    for (let tier = 0; tier < 5; tier++) {
      const r0 = 7 - tier;
      k.box(-86 - r0 + 2, py, -94 - r0 + 2, -86 + r0 - 1, py + 4, -94 + r0 - 1, tier % 2 ? "#a83a2c" : WOOD);
      hipRoof(k, -86 - r0, py + 4, -94 - r0, -86 + r0 + 1, -94 + r0 + 1, ROOF, ROOF_EDGE, 2);
      py += 6;
    }
    k.box(-86, py, -94, -85, py + 5, -93, "#c9a64a");
  }
  if (s.on("falls")) {
    const w = k.water(-80, -60) ?? base;
    for (let yy = w + 1; yy < w + 18; yy++) for (const dx of [0, 1, 2]) {
      k.put(-96 + dx, yy, -84, pickC(["#cfeef6", "#a9dff0", "#ffffff"], dx, yy, 0), 0.08);
      k.put(-96 + dx - 1, yy, -85, pickC(STONE, dx, yy, 1));
    }
  }
  // Planting: maples, cherries, pines and moss lanterns on the mounds; bamboo in its grove.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), rr = hash2(x, z, 31);
    if (zn === CZ.bamboo) { if (rr < 0.35) { const yy = k.at(x, z); for (let i = 0; i < 14 + (rr * 20 | 0); i++) k.put(x, yy + i, z, i % 4 === 3 ? "#9bbf5a" : "#7aa84a"); k.put(x + 1, yy + 12, z, "#5e8a3a"); } continue; }
    if (zn !== CZ.moss && zn !== CZ.hill && zn !== CZ.shore) continue;
    if (rr < 0.012) roundTree(k, x, z, 2.6, MAPLE, 3);
    else if (rr < 0.02 && L >= 5) roundTree(k, x, z, 2.4, CHERRY, 3);
    else if (rr < 0.03) pine(k, x, z, 2.6);
    else if (rr < 0.034) lantern(k, x, z);
    else if (rr < 0.06) shrub(k, x, z, ["#3f6b3a", "#4b7a3f", "#36603a"], 1.1);
    else if (rr < 0.075) blob(k, x + 0.5, k.at(x, z) + 0.2, z + 0.5, 1.2, 0.8, STONE, 0);
  }
  if (L >= 6) for (const [x, z, col] of [[10, -2, "#3f4f6b"], [-30, 0, "#e8e2d0"]] as const) figure(k, x, z, col);
}
