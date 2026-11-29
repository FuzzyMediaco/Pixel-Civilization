import { hash2 } from "../../villaEstate";
import { SZ, S_AGDAL, S_BASIN, S_OASIS, riadRect } from "../../estates/starwater";
import { blob, coping, drawGround, figure, hipRoof, olive, palm, pickC, roundTree, shrub, type Kit } from "../estateKit";

const EARTH = ["#c98f5a", "#bd8352", "#d39a65"], TILE = "#2f7a5f", CEDAR = "#6b4226", PLASTER = "#e9d3ad";
const ZELLIGE = ["#f2ead8", "#2f7a5f", "#f2ead8", "#3f6fb0", "#f2ead8", "#d9a13a"];

export function buildStarwater(k: Kit) {
  const s = k.s, L = s.level, on = (n: string) => s.on(n);
  const r = riadRect(L, on);
  drawGround(k, (x, z, _h, zone) => {
    const [mx, mz] = [x + s.rect[0] + s.hx, z + s.rect[1] + s.hz];
    if (zone === SZ.court) return (mx + mz) % 4 === 0 ? pickC(ZELLIGE, mx >> 1, 0, mz >> 1) : (mx & 1) ^ (mz & 1) ? "#efe4cc" : "#e6d8bb";
    if (zone === SZ.plaza && (mx + mz) % 6 === 0) return "#d9a13a";
    return undefined;
  }, EARTH, "#d8a06a");
  const wall = L >= 7 ? 4 : 2, h = L >= 7 ? 12 : L >= 3 ? 9 : 7;
  if (L === 1) {
    k.box(-8, 1, -29, 12, 7, -19, EARTH[0]);
    k.box(-2, 1, -20, 2, 5, -19, CEDAR);
    for (let x = -8; x < 12; x += 2) k.put(x, 7, -29, EARTH[1]);
    palm(k, 14, -16, 10);
    return;
  }
  // Rammed-earth walls with crenellations, corner towers and a tiled horseshoe gate.
  for (let x = r[0]; x < r[2]; x++) for (let z = r[1]; z < r[3]; z++) {
    const inner = x >= r[0] + wall && x < r[2] - wall && z >= r[1] + wall && z < r[3] - wall;
    if (inner) continue;
    const edge = x === r[0] || x === r[2] - 1 || z === r[1] || z === r[3] - 1;
    k.box(x, 1, z, x + 1, h, z + 1, pickC(EARTH, x, (x * 7 + z) % 5, z));
    if (edge && (x + z) % 3 === 0) k.put(x, h, z, EARTH[2]);
  }
  if (L >= 7) for (const [cx, cz] of [[r[0], r[1]], [r[2] - 6, r[1]], [r[0], r[3] - 6], [r[2] - 6, r[3] - 6]]) {
    k.box(cx, 1, cz, cx + 6, h + 5, cz + 6, EARTH[1]);
    for (let i = 0; i < 6; i += 2) { k.put(cx + i, h + 5, cz, EARTH[2]); k.put(cx + i, h + 5, cz + 5, EARTH[2]); k.put(cx, h + 5, cz + i, EARTH[2]); k.put(cx + 5, h + 5, cz + i, EARTH[2]); }
  }
  const gx = (r[0] + r[2]) >> 1;
  for (let dx = -3; dx <= 3; dx++) for (let y = 1; y < 9; y++) {
    const inside = Math.abs(dx) <= 2 && y < 7 - (Math.abs(dx) === 2 ? 1 : 0);
    for (let z = r[3] - wall; z < r[3]; z++) k.put(gx + dx, y, z, inside ? (z === r[3] - 1 ? CEDAR : null) : z === r[3] - 1 && (Math.abs(dx) === 3 || y === 8) ? TILE : EARTH[0]);
  }
  // The sunk garden court: galleries, orange trees, star fountain.
  const inner = [r[0] + wall, r[1] + wall, r[2] - wall, r[3] - wall];
  const floor = k.G(inner[0] + 1, inner[1] + 1) + 1;
  for (let x = inner[0]; x < inner[2]; x++) for (let z = inner[1]; z < inner[3]; z++) {
    const rim = x === inner[0] || x === inner[2] - 1 || z === inner[1] || z === inner[3] - 1;
    if (!rim) continue;
    const along = (x - inner[0]) + (z - inner[1]);
    for (let y = floor; y < floor + 7; y++) if (along % 4 === 0 || y >= floor + 5) k.put(x, y, z, y === floor + 6 ? TILE : PLASTER);
    if (along % 4 === 0) k.put(x, floor, z, "#c9b48a");
  }
  const cx = Math.floor((inner[0] + inner[2]) / 2), cz = Math.floor((inner[1] + inner[3]) / 2);
  const w = k.water(cx, cz);
  if (w !== undefined) {
    k.box(cx - 1, w - 1, cz - 1, cx + 1, w + 2, cz + 1, "#f2ead8");
    k.put(cx, w + 2, cz, "#bfe6f4", 0.2); k.put(cx - 1, w + 3, cz - 1, "#d8f1f8", 0.2);
  }
  if (L >= 4) for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tx = cx + ax * Math.floor((inner[2] - inner[0]) / 4), tz = cz + az * Math.floor((inner[3] - inner[1]) / 4);
    roundTree(k, tx, tz, L >= 7 ? 2.6 : 1.8, ["#3d6b2e", "#477a34"], 3, "#f08c1e");
  }
  if (on("tower")) {
    k.box(32, 1, -48, 44, h + 16, -36, EARTH[0]);
    for (const y of [h + 4, h + 10]) for (let i = 0; i < 3; i++) for (let dy = 0; dy < 4; dy++) { k.put(34 + i * 4, y + dy, -36, dy === 3 ? TILE : "#3b2a1d"); k.put(44, y + dy, -46 + i * 4, dy === 3 ? TILE : "#3b2a1d"); }
    k.box(31, h + 16, -49, 45, h + 17, -35, EARTH[2]);
    hipRoof(k, 31, h + 17, -49, 45, -35, TILE, "#246a50");
  }
  if (on("plaza")) for (let x = -20; x < 32; x += 10) { palm(k, x, 4, 13); palm(k, x + 5, 16, 12); }
  if (on("qanat")) for (let t = 0.1; t < 1; t += 0.12) {
    const x = Math.round(30 + 44 * t), z = Math.round(-2 + 82 * t);
    k.box(x - 2, k.at(x - 2, z), z, x - 1, k.at(x - 2, z) + 2, z + 1, EARTH[1]);
    k.put(x - 1, k.at(x - 2, z) + 2, z, EARTH[2]);
  }
  // Dunes, palms and the oasis.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), rr = hash2(x, z, 23);
    if (zn === SZ.grove) { if (rr < 0.09) palm(k, x, z, 10 + Math.floor(hash2(x, z, 4) * 7)); else if (rr < 0.15) shrub(k, x, z, ["#6f9447", "#5e8a3a"]); }
    else if (zn === SZ.dune) { if (rr < 0.006) palm(k, x, z, 11); else if (rr < 0.02) k.put(x, k.at(x, z), z, pickC(["#a5a05a", "#8f9450", "#c9b98a"], x, 0, z)); }
    else if (zn === SZ.oasis && rr < 0.03) k.put(x, (k.water(x, z) ?? 0) + 1, z, "#5f9a48");
  }
  if (on("agdal")) {
    // The agdal: a walled orchard around a great reflecting basin with a green-roofed pavilion.
    const [a0, b0, a1, b1] = S_AGDAL;
    for (let x = a0; x < a1; x++) for (let z = b0; z < b1; z++) {
      if (x >= a0 + 2 && x < a1 - 2 && z >= b0 + 2 && z < b1 - 2) continue;
      k.box(x, 1, z, x + 1, 6, z + 1, pickC(EARTH, x, 2, z));
      if ((x + z) % 3 === 0) k.put(x, 6, z, EARTH[2]);
    }
    coping(k, S_BASIN[0], S_BASIN[1], S_BASIN[2], S_BASIN[3], 0, "#e9d3ad");
    const px = (S_BASIN[0] + S_BASIN[2]) >> 1, pz = S_BASIN[1] - 9;
    k.box(px - 7, 1, pz - 6, px + 7, 14, pz + 6, PLASTER);
    for (const y of [3, 9]) for (let i = -5; i <= 4; i += 3) for (let dy = 0; dy < 4; dy++) k.put(px + i, y + dy, pz + 5, dy === 3 ? TILE : "#3b2a1d");
    k.box(px - 8, 14, pz - 7, px + 8, 15, pz + 7, EARTH[2]);
    hipRoof(k, px - 8, 15, pz - 7, px + 8, pz + 7, TILE, "#246a50");
    for (let x = a0 + 5; x < a1 - 4; x += 6) for (let z = b0 + 5; z < b1 - 4; z += 6) {
      if (x > S_BASIN[0] - 3 && x < S_BASIN[2] + 3 && z > S_BASIN[1] - 3 && z < S_BASIN[3] + 3) continue;
      if (x > px - 10 && x < px + 10 && z > pz - 9 && z < pz + 9) continue;
      if ((x + z) % 12 === 0) roundTree(k, x, z, 1.8, ["#3d6b2e", "#477a34"], 2, "#f08c1e"); else olive(k, x, z);
    }
  }
  if (on("caravan")) for (const [tx, tz, col] of [[-90, 62, "#efe6d0"], [-78, 74, "#c8452f"], [-92, 80, "#e9d3ad"]] as const) {
    const y = k.at(tx, tz);
    for (let i = 0; i < 6; i++) k.box(tx - 5 + i, y, tz - 3 + 0, tx + 5 - i, y + i + 1, tz + 4, col);
    k.box(tx - 1, y, tz + 3, tx + 2, y + 3, tz + 4, "#3b2a1d");
  }
  if (L >= 5) for (const [x, z, col] of [[cx + 3, cz + 4, "#e8e2d0"], [cx - 5, cz - 3, "#3f6fb0"]] as const) figure(k, x, z, col);
  if (on("oasis")) {
    const [ox, oz] = S_OASIS;
    const ww = k.water(ox, oz);
    if (ww !== undefined) for (let i = 0; i < 3; i++) blob(k, ox - 12 + i * 9, ww + 1, oz + 9, 1.2, 0.6, ["#efe6d0"], 0);
  }
}
