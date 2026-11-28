/**
 * Bake the opening-screen title: solid island-slab letters with a skyline of real game elements.
 * From the repository root: node --import tsx scripts/opening/bake-title.mjs public/opening/title.webp
 * Needs the export-only encoder: npm install --no-save --package-lock=false @napi-rs/canvas@1.1.1
 */
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import "../../src/game/designs/index.ts";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../../src/game/catalog.ts";
import { voxels } from "../voxel-illustration.mjs";
import { getVoxelStyleColor } from "../../src/game/voxelCore.ts";
const OUT = process.argv[2];
const G = {
P:["######.","#######","##...##","##...##","#######","######.","##.....","##.....","##....."],
I:["##","##","##","##","##","##","##","##","##"],
X:["##...##","##...##",".##.##.","..###..","..###..","..###..",".##.##.","##...##","##...##"],
E:["######","######","##....","##....","#####.","##....","##....","######","######"],
L:["##....","##....","##....","##....","##....","##....","##....","######","######"],
C:[".######","#######","##.....","##.....","##.....","##.....","##.....","#######",".######"],
V:["##...##","##...##","##...##","##...##","##...##",".##.##.",".##.##.","..###..","..###.."],
Z:["#######","#######","....##.","...##..","..##...",".##....","##.....","#######","#######"],
A:[".#####.","#######","##...##","##...##","#######","#######","##...##","##...##","##...##"],
T:["########","########","...##...","...##...","...##...","...##...","...##...","...##...","...##..."],
O:[".#####.","#######","##...##","##...##","##...##","##...##","##...##","#######",".#####."],
N:["##...##","###..##","###..##","####.##","##.####","##..###","##..###","##...##","##...##"],
};
const U = 8, D = 16, GAP = 1, ROWS = 9;
let seed = Number(process.env.SEED || 5); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lin2s = c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
const cc = new Map(); const col = s => { if (!cc.has(s)) cc.set(s, getVoxelStyleColor(s).map(lin2s)); return cc.get(s); };
const one = (id, lv) => { const d = ELEMENT_BY_ID[id]; if (!d) return false; const [w, h] = getStandardFootprintForLevel(d, lv); return w === 1 && h === 1; };
const world = new Map(); const K = (x, y, z) => x + "," + y + "," + z; const set = (x, y, z, c) => world.set(K(x, y, z), c);
const GRASS = [[112,178,72],[122,188,80],[104,168,66]], GRASS2 = [[88,150,58]], DIRT = [[150,108,68],[140,100,62],[160,116,72]], DIRT2 = [[118,84,54],[108,77,50]], STONE = [[132,128,120],[118,114,108],[146,142,132]], PEB = [[176,170,156]];
const WATER = [[120,206,232],[150,222,240],[96,190,222]];
const SKY = ["house","cottages","medium_sized_homes","beach_houses","shops","grocery_store","restaurants","cheesesteak_restaurants","artisan_bakery","banks","clothing_stores","shoe_stores","fire_department","post_offices","churches","christian_churches","city_offices","water_towers","windmills","apartments","condos","school","community_centers","courthouses","bars","farm_houses","townhomes","police_precinct","country_schoolhouse"];
const GREEN = ["trees","pine_trees","redwood_trees","shrubs","trees","pine_trees"];
const used = new Map();
function pickSky(prev) { for (let t = 0; t < 50; t++) { const id = SKY[Math.floor(rnd() * SKY.length)]; if (id === prev) continue; if ((used.get(id) || 0) >= 2 && t < 40) continue; used.set(id, (used.get(id) || 0) + 1); return id; } return "house"; }
function placeOnTop(id, x0, y0, variant) {
  let m; try { m = voxels(id, one(id, 2) ? 2 : 1, variant, 0); } catch (e) { console.error("ERR",id,e.message); return; }
  globalThis.PLACED=(globalThis.PLACED||0)+1;
  for (const [k, s] of m) { const x = ((k >>> 20) & 1023) - 512, y = ((k >>> 10) & 1023) - 512, z = (k & 1023) - 512;
    if (y < 1 || y > 30 || x < -8 || x > 7 || z < -8 || z > 7) continue; set(x0 + x + 8, y0 + y - 1, z + 8, col(s)); }
}
const lines = ["PIXEL", "CIVILIZATION"];
const RANGES = [];
const lw = l => [...l].reduce((w, ch) => w + G[ch][0].length + GAP, -GAP);
const maxW = Math.max(...lines.map(lw));
const LINEH = ROWS * U + 58; // room for the skyline above the second line
lines.forEach((line, li) => {
  let cx0 = Math.round((maxW - lw(line)) / 2);
  const baseY = li === 0 ? LINEH : 0;
  const A = li === 0 ? 10 : 26, W = lw(line);
  for (const ch of line) {
    const g = G[ch], w = g[0].length;
    const t = ((cx0 - Math.round((maxW - W) / 2) + w / 2) / W) * 2 - 1;
    const lift = Math.round(A * (1 - t * t)); // gentle arch
    const on = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < w && g[r][c] === "#";
    // solid slab
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < w; c++) if (on(c, r))
      for (let dx = 0; dx < U; dx++) for (let dy = 0; dy < U; dy++) for (let z = 0; z < D; z++) {
        const X = (cx0 + c) * U + dx, Y = baseY + lift + (ROWS - 1 - r) * U + dy;
        set(X, Y, z, null);
      }
    // material pass: depth below the exposed surface decides grass/dirt/stone
    RANGES.push({ line: li, ch, x0: (cx0) * U, x1: (cx0 + w) * U });
    cx0 += w + GAP;
  }
});
// paint materials by depth under the top surface in each column
const cols = new Map();
for (const k of world.keys()) { const [x, y, z] = k.split(",").map(Number); const ck = x + "," + z; const a = cols.get(ck) || []; a.push(y); cols.set(ck, a); }
for (const [ck, ys] of cols) { const [x, z] = ck.split(",").map(Number); ys.sort((a, b) => b - a);
  let depth = 0, prev = null;
  for (const y of ys) { depth = prev !== null && prev - 1 === y ? depth + 1 : 0; prev = y;
    const h = (x * 31 + y * 17 + z * 7) % 3, n = (x * 131 + y * 71 + z * 29) % 23;
    const band = Math.floor((depth + ((x * 3) % 5 === 0 ? 1 : 0)) / 5);
    let c = depth === 0 ? GRASS[h] : depth === 1 ? GRASS2[0] : depth < 7 ? DIRT[h] : (band % 3 === 2 ? STONE[h] : band % 3 === 1 ? DIRT2[h % 2] : DIRT[h]);
    if (depth >= 3 && n === 0) c = PEB[0];
    
    set(x, y, z, c); } }
// rough rocky underside so each letter reads as a floating chunk of island
const bottoms = new Map();
for (const k of world.keys()) { const [x, y, z] = k.split(",").map(Number); const ck = x + "," + z; if (!bottoms.has(ck) || bottoms.get(ck) > y) bottoms.set(ck, y); }
for (const [ck, by] of bottoms) { const [x, z] = ck.split(",").map(Number); if (world.has(K(x, by - 1, z))) continue;
  const hang = Math.max(0, Math.round(2.2 + 2.2 * Math.sin(x * 0.55) * Math.cos(z * 0.7) + (((x * 7 + z * 3) % 5) - 2) * 0.6));
  for (let i = 1; i <= hang; i++) set(x, by - i, z, STONE[(x + i) % 3]); }
// skyline: real elements on flat 16-wide tops
const xsAll = [];
for (const line of [0, 1]) {
const tops = new Map();
for (const k of world.keys()) { const [x, y, z] = k.split(",").map(Number); if (z !== 8) continue; if ((line === 0) !== (y >= LINEH - 6)) continue; if (!tops.has(x) || tops.get(x) < y) tops.set(x, y); }
const xs = [...tops.keys()].sort((a, b) => a - b);
let prev = null;
for (let i = 0; i < xs.length;) {
  const x = xs[i], y = tops.get(x);
  let ok = true; for (let d = 0; d < 16; d++) if (tops.get(x + d) !== y) { ok = false; break; }
  if (!ok) { i++; continue; }
  const r = rnd(), v = Math.floor(rnd() * 4);
  if (r < 0.62) { const id = pickSky(prev); prev = id; placeOnTop(id, x, y + 1, v); }
  else if (r < 0.92) placeOnTop(GREEN[Math.floor(rnd() * GREEN.length)], x, y + 1, v);
  const nx = x + 16; while (i < xs.length && xs[i] < nx) i++;
}
for (const x of xs) xsAll.push([x, tops.get(x)]);
}
// a few waterfalls spilling down the front faces
const fronts = xsAll.filter((p, i) => i % 97 === 41);
for (const [x, y0] of fronts) { for (let y = y0; y > y0 - 60; y--) { if (!world.has(K(x, y, D - 1)) && !world.has(K(x + 1, y, D - 1))) { break; }
  set(x, y, D, WATER[(y) % 3]); set(x + 1, y, D, WATER[(y + 1) % 3]); } }
// ---- render: front oblique
const KX = 0.1, KZ = 0.5, KY = 0.92, S = Number(process.env.S || 3);
const P = (x, y, z) => [x - z * KX, -y * KY + z * KZ];
const list = []; let a = 1e9, b = -1e9, c2 = 1e9, d = -1e9;
for (const [k, c] of world) { const [x, y, z] = k.split(",").map(Number); list.push([x, y, z, c]);
  const p1 = P(x, y + 1, z), p2 = P(x + 1, y, z + 1); a = Math.min(a, p1[0], p2[0]); b = Math.max(b, x + 1); c2 = Math.min(c2, p1[1]); d = Math.max(d, p2[1]); }
list.sort((p, q) => p[2] - q[2] || p[1] - q[1] || p[0] - q[0]);
const pad = 14, W = Math.ceil((b - a) * S + pad * 2), H = Math.ceil((d - c2) * S + pad * 2);
const sh = (c, f) => `rgb(${Math.min(255, c[0] * f | 0)},${Math.min(255, c[1] * f | 0)},${Math.min(255, c[2] * f | 0)})`;
const R = Number(process.env.OUTLINE || 5);
function letterOf(x, y) { const line = y >= LINEH - 14 ? 0 : 1; return RANGES.findIndex(r => r.line === line && x >= r.x0 - 4 && x < r.x1 + 4); }
function render(only) {
  const cv = createCanvas(W, H), ctx = cv.getContext("2d");
  ctx.setTransform(S, 0, 0, S, pad - a * S, pad - c2 * S);
  const q = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(...p[0]); for (const t of p.slice(1)) ctx.lineTo(...t); ctx.closePath(); ctx.fill(); };
  const o = 0.03;
  for (const [x, y, z, c] of list) {
    if (only !== undefined && letterOf(x, y) !== only) continue;
    if (!world.has(K(x, y + 1, z))) q(sh(c, 1.08), [P(x - o, y + 1, z - o), P(x + 1 + o, y + 1, z - o), P(x + 1 + o, y + 1, z + 1 + o), P(x - o, y + 1, z + 1 + o)]);
    if (!world.has(K(x + 1, y, z))) q(sh(c, 0.7), [P(x + 1, y - o, z - o), P(x + 1, y + 1 + o, z - o), P(x + 1, y + 1 + o, z + 1 + o), P(x + 1, y - o, z + 1 + o)]);
    if (!world.has(K(x, y, z + 1))) { const ao = world.has(K(x, y + 1, z + 1)) ? 0.8 : 1; q(sh(c, 0.92 * ao), [P(x - o, y - o, z + 1), P(x + 1 + o, y - o, z + 1), P(x + 1 + o, y + 1 + o, z + 1), P(x - o, y + 1 + o, z + 1)]); }
  }
  const img = ctx.getImageData(0, 0, W, H), src = img.data;
  const alpha = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) alpha[i] = src[i * 4 + 3] > 40 ? 1 : 0;
  const tmp = new Uint8Array(W * H), dil = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const xx = x + k; if (xx >= 0 && xx < W && alpha[y * W + xx]) v = 1; } tmp[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const yy = y + k; if (yy >= 0 && yy < H && tmp[yy * W + x]) v = 1; } dil[y * W + x] = v; }
  const out = createCanvas(W, H), oc = out.getContext("2d"), od = oc.createImageData(W, H);
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  for (let i = 0; i < W * H; i++) { const j = i * 4;
    if (src[j + 3] > 0) { const al = src[j + 3] / 255; od.data[j] = src[j] * al + 25 * (1 - al); od.data[j + 1] = src[j + 1] * al + 57 * (1 - al); od.data[j + 2] = src[j + 2] * al + 47 * (1 - al); od.data[j + 3] = 255; }
    else if (dil[i]) { od.data[j] = 25; od.data[j + 1] = 57; od.data[j + 2] = 47; od.data[j + 3] = 235; } else continue;
    const x = i % W, y = (i / W) | 0; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x + 1); by1 = Math.max(by1, y + 1); }
  oc.putImageData(od, 0, 0);
  return { out, box: [bx0, by0, bx1, by1] };
}
const full = render();
if (OUT) fs.writeFileSync(OUT, OUT.endsWith(".webp") ? full.out.toBuffer("image/webp", 90) : full.out.toBuffer("image/png"));
if (process.env.LETTERS) {
  const dir = process.env.LETTERS; fs.mkdirSync(dir, { recursive: true });
  const meta = { w: W, h: H, letters: [] };
  RANGES.forEach((r, i) => { const { out, box } = render(i); const [x0, y0, x1, y1] = box;
    const crop = createCanvas(x1 - x0, y1 - y0); crop.getContext("2d").drawImage(out, -x0, -y0);
    fs.writeFileSync(`${dir}/l${i}.webp`, crop.toBuffer("image/webp", 90));
    meta.letters.push({ ch: r.ch, line: r.line, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); });
  fs.writeFileSync(`${dir}/letters.json`, JSON.stringify(meta));
}
console.log("title", W, H, world.size, globalThis.PLACED);
