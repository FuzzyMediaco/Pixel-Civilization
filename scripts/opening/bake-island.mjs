/**
 * Bake the opening-screen island from real game elements, with an empty 3x2 lot where the loader house grows.
 * From the repository root: S=5 node --import tsx scripts/opening/bake-island.mjs public/opening/island.webp
 */
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import "../../src/game/designs/index.ts";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../../src/game/catalog.ts";
import { voxels } from "../voxel-illustration.mjs";
import { getVoxelStyleColor } from "../../src/game/voxelCore.ts";
const OUT = process.argv[2];
let seed = Number(process.env.SEED || 11); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lin2s = c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
const cc = new Map(); const col = s => { if (!cc.has(s)) cc.set(s, getVoxelStyleColor(s).map(lin2s)); return cc.get(s); };
const one = (id, lv) => { const d = ELEMENT_BY_ID[id]; if (!d) return false; const [w, h] = getStandardFootprintForLevel(d, lv); return w === 1 && h === 1; };
const C = 16, N = 13;
const world = new Map(); const K = (x, y, z) => x + "," + y + "," + z;
const set = (x, y, z, c) => world.set(K(x, y, z), c);
function place(id, lv, variant, mask, tx, tz) {
  let m; try { m = voxels(id, lv, variant, mask); } catch (e) { console.error(id, e.message); return; }
  for (const [k, s] of m) { const x = ((k >>> 20) & 1023) - 512, y = ((k >>> 10) & 1023) - 512, z = (k & 1023) - 512;
    if (x < -8 || x > 7 || z < -8 || z > 7 || y > 40) continue; set(tx * C + x + 8, y, tz * C + z + 8, col(s)); }
}
// --- island shape
const cx = (N - 1) / 2, cz = (N - 1) / 2;
const land = [], kind = []; // kind: 0 sea, 1 shallow, 2 sand, 3 grass
const ang = [...Array(8)].map(() => rnd());
for (let i = 0; i < N; i++) { land[i] = []; kind[i] = []; for (let j = 0; j < N; j++) {
  const dx = i - cx, dz = j - cz, a = Math.atan2(dz, dx), r = Math.hypot(dx, dz);
  const R = 4.7 + 0.7 * Math.sin(a * 2 + ang[0] * 6) + 0.45 * Math.sin(a * 3 + ang[1] * 6) + 0.3 * Math.sin(a * 5 + ang[2] * 6);
  land[i][j] = r < R; } }
const L = (i, j) => i >= 0 && j >= 0 && i < N && j < N && land[i][j];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  if (L(i, j)) { const coast = [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => !L(i + a, j + b)); kind[i][j] = coast ? 2 : 3; }
  else { const near = [-1,0,1].some(a => [-1,0,1].some(b => L(i + a, j + b))); kind[i][j] = near ? 1 : 0; } }
// reserve the house lot: 3x2 tiles at the centre
const lx0 = Math.round(cx) - 1, lz0 = Math.round(cz) - 1; const LOT = new Set();
for (let i = lx0; i < lx0 + 3; i++) for (let j = lz0; j < lz0 + 2; j++) { LOT.add(i + "," + j); kind[i][j] = 3; land[i][j] = true; }
// ring road around the lot + a spur to the south-east beach
const ROAD = new Set();
for (let i = lx0 - 1; i <= lx0 + 3; i++) for (let j = lz0 - 1; j <= lz0 + 2; j++) if (!LOT.has(i + "," + j) && kind[i][j] === 3) ROAD.add(i + "," + j);
for (let i = lx0 + 4; i < N; i++) { if (kind[i][lz0 + 1] !== 3) break; ROAD.add(i + "," + (lz0 + 1)); }
for (let j = lz0 - 2; j >= 0; j--) { if (kind[lx0 + 1][j] !== 3) break; ROAD.add((lx0 + 1) + "," + j); }
const isR = (i, j) => ROAD.has(i + "," + j);
// --- terrain blocks
const WATER = [104,196,214], FOAM = [240,250,250];
const GR = [[118,176,84],[108,166,76],[128,184,92]], DI = [[136,102,68],[122,90,60],[146,110,74]], SA = [[236,214,160],[226,202,146],[244,224,174]], SH = [[110,200,210],[96,188,204]], SEA = [[64,160,200]];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const k = kind[i][j]; if (!k) continue;
  for (let x = 0; x < C; x++) for (let z = 0; z < C; z++) {
    const X = i * C + x, Z = j * C + z, h = (X * 13 + Z * 7) % 3;
    if (k === 1) { set(X, -4, Z, WATER); continue; }
    const top = k === 2 ? SA[h] : GR[h];
    // sand slopes down to the water on the outside edge
    let ytop = -1;
    if (k === 2) { const dx = (X + 0.5) / C - (cx + 0.5), dz = (Z + 0.5) / C - (cz + 0.5); ytop = Math.hypot(dx, dz) > 4.6 ? -3 : -2; }
    for (let y = -6; y <= ytop; y++) set(X, y, Z, y === ytop ? top : (k === 2 ? SA[(h + 1) % 3] : (y >= ytop - 1 ? GR[1] : DI[(X + y + Z) % 3])));
  }
}
// foam along the shoreline
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (kind[i][j] === 1)
  for (let x = 0; x < C; x++) for (let z = 0; z < C; z++) { const X = i * C + x, Z = j * C + z;
    const nb = [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => { const ti = Math.floor((X + a * 2) / C), tj = Math.floor((Z + b * 2) / C); return L(ti, tj); });
    if (nb && rnd() < 0.55) set(X, -4, Z, FOAM); }
// --- elements
const HOMES = ["house","cottages","medium_sized_homes","beach_houses","townhomes","tiny_homes","farm_houses"];
const SHOPS = ["shops","grocery_store","restaurants","cheesesteak_restaurants","artisan_bakery","bars","banks","clothing_stores","shoe_stores","businesses","post_offices","fire_department","police_precinct","community_centers","school","city_offices","churches","gas_stations"];
const GREEN = ["trees","trees","pine_trees","redwood_trees","shrubs","gardens","little_parks","park","orchards","windmills","water_towers","wind_turbines","fields","vineyard"];
const rdIds = "roads";
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const k = kind[i][j], key = i + "," + j, v = Math.floor(rnd() * 4);
  if (LOT.has(key)) continue;
  if (isR(i, j)) { const m = (isR(i, j - 1) ? 1 : 0) | (isR(i + 1, j) ? 2 : 0) | (isR(i, j + 1) ? 4 : 0) | (isR(i - 1, j) ? 8 : 0)
      | (kind[i][j-1]===3&&!isR(i,j-1)?16:0)|(kind[i+1]?.[j]===3&&!isR(i+1,j)?32:0)|(kind[i][j+1]===3&&!isR(i,j+1)?64:0)|(kind[i-1]?.[j]===3&&!isR(i-1,j)?128:0);
    place(rdIds, 1, 0, m, i, j); continue; }
  // keep tiles in front of the lot low so the growing house is never hidden
  const front = i + j > lx0 + lz0 + 4 && Math.abs((i - j) - (lx0 - lz0 + 1)) < 4;
  if (k === 3) {
    const byRoad = [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => isR(i + a, j + b));
    const pool = byRoad ? (rnd() < 0.55 ? HOMES : SHOPS) : GREEN; let id = pool[Math.floor(rnd() * pool.length)];
    if (front) id = ["shrubs","gardens","little_parks","plants","bushes"][Math.floor(rnd() * 5)];
    place(id, one(id, 2) ? 2 : 1, v, 0, i, j);
  } else if (k === 2) {
    const r = rnd(); if (r < 0.28) place("beach_umbrellas", 1, v, 0, i, j); else if (r < 0.42) place("trees", 1, 3, 0, i, j);
  } else if (k === 1) {
    const r = rnd(); if (r < 0.1) place("sail_boats", 1, v, 0, i, j); else if (r < 0.16) place("speed_boats", 1, v, 0, i, j);
  }
}
// --- render (same 2:1 isometric as the loader house)
const HW = 1, HH = 0.5, VH = 1.12, S = Number(process.env.S || 4);
const P = (x, y, z) => [(x - z) * HW, (x + z) * HH - y * VH];
const list = []; let mu = 1e9, Mu = -1e9, mv = 1e9, Mv = -1e9;
for (const [k, c] of world) { const [x, y, z] = k.split(",").map(Number); list.push([x, y, z, c]);
  const u = (x - z) * HW, t = (x + z) * HH - y * VH; mu = Math.min(mu, u - 1); Mu = Math.max(Mu, u + 1); mv = Math.min(mv, t - 2); Mv = Math.max(Mv, t + 2); }
list.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
const W = Math.ceil((Mu - mu) * S), H = Math.ceil((Mv - mv) * S);
const cv = createCanvas(W, H), ctx = cv.getContext("2d");
ctx.setTransform(S, 0, 0, S, -mu * S, -mv * S);
const sh = (c, f) => `rgb(${Math.min(255, c[0] * f | 0)},${Math.min(255, c[1] * f | 0)},${Math.min(255, c[2] * f | 0)})`;
const q = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(...p[0]); for (const a of p.slice(1)) ctx.lineTo(...a); ctx.closePath(); ctx.fill(); };
for (const [x, y, z, c] of list) {
  const x1 = x + 1, y1 = y + 1, z1 = z + 1, o = 0.02;
  if (!world.has(K(x, y + 1, z))) q(sh(c, 1.04), [P(x - o, y1, z - o), P(x1 + o, y1, z - o), P(x1 + o, y1, z1 + o), P(x - o, y1, z1 + o)]);
  if (c === WATER || c === FOAM) continue;
  if (!world.has(K(x + 1, y, z))) q(sh(c, 0.84), [P(x1, y1, z), P(x1, y - o, z), P(x1, y - o, z1), P(x1, y1, z1)]);
  if (!world.has(K(x, y, z + 1))) q(sh(c, 0.68), [P(x, y1, z1), P(x1, y1, z1), P(x1, y - o, z1), P(x, y - o, z1)]);
}
const ox = lx0 * C + 24, oz = lz0 * C + 16; const [ou, ov] = P(ox, 0, oz);
fs.writeFileSync(OUT, cv.toBuffer("image/webp", 90));
fs.writeFileSync(OUT.replace(/\.webp$/, ".json"), JSON.stringify({ w: W, h: H, s: S, ox: (ou - mu) * S, oy: (ov - mv) * S }));
console.log("island", W, H, world.size);
