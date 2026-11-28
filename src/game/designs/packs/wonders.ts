// Ten big new elements. Every one grows over five levels, has five styles and moves.
import type { Ctx } from "../kit";
import { car, flowerBed, gable, hedge, pave, person, ring, tree, bush, windows } from "../kit";
import { blob, bolt, cylinder, flickerPath, hoverPath, lattice, line, loopPath, meadow, part, people, sphere, style, travelPath, yard } from "./packKit";

const SHIRTS = ["red", "yellow", "blue", "white", "pink", "teal", "purple", "orange"];

export function floatingSkyGarden(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const s = style(c, [
    { top: "grass", top2: "grass2", rock: "stone", rock2: "slate", tree: "round", leaf: "leaf", crystal: "#9fe9ff" },
    { top: "#c9a14a", top2: "#b8862e", rock: "#7a5a3c", rock2: "#5d4630", tree: "autumn", leaf: "orange", crystal: "#ffd56a" },
    { top: "#7fd7c6", top2: "#5fbfb0", rock: "#4a5d8a", rock2: "#3a466a", tree: "birch", leaf: "teal", crystal: "#c69bff" },
    { top: "sand", top2: "sandDark", rock: "#c2744a", rock2: "#9a5a3a", tree: "palm", leaf: "leaf", crystal: "#ff9a3c" },
    { top: "grass3", top2: "grass", rock: "#8a7a6a", rock2: "#6a5a4a", tree: "blossom", leaf: "pink", crystal: "#ff9ad5" },
  ] as const);
  const pond = Math.min(hx, hz) - 4;
  for (let x = -pond; x < pond; x++) for (let z = -pond; z < pond; z++) if (x * x + z * z < pond * pond) v.put(x, 0, z, (x + z) % 5 ? "water" : "foam");
  const isles = lv >= 4 ? 2 : 1;
  for (let k = 0; k < isles; k++) {
    const R = [6, 8, 10, 10, 12][lv - 1] - k * 3, cx = isles > 1 ? (k ? Math.round(hx * 0.45) : -Math.round(hx * 0.25)) : 0, cz = isles > 1 ? (k ? Math.round(hz * 0.35) : -Math.round(hz * 0.2)) : 0;
    const base = 10 + lv * 2 + k * 5;
    part(c, [cx, base, cz], (p) => {
      for (let y = 0; y < R; y++) { const r = 1.5 + y * 1.02; for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (x * x + z * z <= r * r) p.put(x, y - R, z, y > R - 3 ? "soil" : (x + y + z) % 4 ? s.rock : s.rock2); }
      for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) if (x * x + z * z <= (R + 0.6) ** 2) p.put(x, 0, z, (x * z) % 5 ? s.top : s.top2);
      for (const [x, z] of [[0, 0], [2, -1], [-2, 1]]) for (let y = 1; y < 4; y++) p.put(x, -R - y + 1, z, s.crystal, 1.5);
      if (lv >= 2) tree(p, -Math.round(R / 2), 1, -Math.round(R / 3), s.tree, 1 + lv * 0.25, k + 3);
      if (lv >= 3 && k === 0) { cylinder(p, 2, 2, 1, 2, 3.5, "marble"); for (const [x, z] of [[0, 0], [4, 0], [0, 4], [4, 4]]) p.box(x, 2, z, x + 1, 7, z + 1, "white"); for (let y = 0; y < 3; y++) cylinder(p, 2, 2, 7 + y, 8 + y, 4 - y * 1.3, "teal"); }
      if (lv >= 2) for (let i = 0; i < 4; i++) bush(p, Math.round(Math.cos(i) * (R - 2)), 1, Math.round(Math.sin(i) * (R - 2)), 1, s.leaf);
      // waterfall spilling over the rim
      for (let y = -R; y <= 0; y++) p.put(R, y, 0, y % 2 ? "water" : "foam");
    }, { path: hoverPath(6 + k, k * 0.5, 2) });
    for (let i = 0; i < 4; i++) part(c, [cx + R, base - R, cz], (p) => { p.put(0, 0, 0, "foam"); p.put(0, -1, 0, "water"); }, { path: travelPath(1.4, i / 4, [0, -(base - R - 1), 0]) });
  }
  if (lv >= 5) line(v, [-Math.round(hx * 0.25), 22, -Math.round(hz * 0.2)], [Math.round(hx * 0.45), 27, Math.round(hz * 0.35)], "#b88a5a");
  people(c, Math.min(6, lv + 1), -hx + 2, hx - 2, hz - 1);
}

export function mechAssemblyYard(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (x + z) % 9 ? "concrete2" : "hazard");
  const Y = style(c, ["#f2b632", "#d63a2f", "#2f6fb0", "#3c8a3a", "#2a2d31"]), T = style(c, ["#2f6f80", "#f2f2f2", "#f2b632", "#d9c07a", "#d63a2f"]), G = "#454b52";
  const scale = [0.6, 0.75, 0.9, 1, 1.15][lv - 1], S = (n: number) => Math.round(n * scale);
  // legs (always), torso from level 3, arms from level 4, head at level 5
  for (const s of [-1, 1]) { v.box(s * S(5) - 2, 1, -3, s * S(5) + 3, 4, 4, G); v.box(s * S(5) - 2, 4, -2, s * S(5) + 3, S(14), 3, Y); v.box(s * S(5) - 2, S(9), -2, s * S(5) + 3, S(11), 3, G); }
  if (lv >= 2) v.box(-S(7), S(14), -3, S(8), S(17), 4, G);
  if (lv >= 3) { v.box(-S(8), S(17), -4, S(9), S(28), 5, Y); v.box(-S(6), S(20), 5, S(7), S(26), 6, T); }
  if (lv >= 4) for (const s of [-1, 1]) { v.box(s * S(11) - 2, S(16), -2, s * S(11) + 3, S(28), 3, G); v.box(s * S(11) - 2, S(13), -2, s * S(11) + 3, S(16), 3, Y); }
  if (lv >= 5) { v.box(-4, S(28), -3, 5, S(28) + 7, 4, Y); v.box(-3, S(28) + 3, 4, 4, S(28) + 5, 5, "#ff5a3c", 2); line(v, [0, S(28) + 7, 0], [0, S(28) + 10, 0], G); c.blink(0, S(28) + 11, 0, "red"); }
  if (lv >= 3) part(c, [0, S(23), 6], (p) => p.box(-2, -1, 0, 3, 2, 1, "#7ff0ff", 2), { path: flickerPath(2.2, 0, 0.6) });
  // gantry scaffold behind
  const gh = S(30) + 10, gw = Math.min(hx - 1, S(15) + 2);
  for (const x of [-gw, gw]) for (let y = 1; y < gh; y++) { v.put(x, y, -8, "steel"); v.put(x, y, 8, "steel"); if (y % 6 === 0) line(v, [x, y, -8], [x, y, 8], "steel"); }
  for (let x = -gw; x <= gw; x++) { v.put(x, gh, -8, "steel"); v.put(x, gh, 8, "steel"); }
  for (const x of [-gw, gw]) {
    v.box(x - 1, 0, -10, x + 2, 1, 11, "steelDark");
    for (let y = 4; y + 6 < gh; y += 6) line(v, [x, y, -8], [x, y + 6, 8], "steel");
    for (let z = -9; z <= 9; z++) v.put(x, 1, z, z % 2 ? "hazard" : "steelDark");
  }
  // crane trolley runs along the gantry
  part(c, [-gw + 2, gh, 0], (p) => { p.box(-2, 0, -8, 3, 1, 9, "busYellow"); line(p, [0, 0, 6], [0, -6, 6], "charcoal"); p.box(-1, -7, 5, 2, -6, 8, "steelDark"); }, { path: { period: 9, keys: [[0, 0, 0, 0, 1], [0.5, 2 * gw - 4, 0, 0, 1]] } });
  // welding sparks
  for (const [i, [x, y]] of [[S(9), S(22)], [-S(9), S(18)], [S(6), S(10)]].entries()) part(c, [x, y, 6], (p) => { for (let k = 0; k < 5; k++) p.put((k % 3) - 1, -(k >> 1), 1, k % 2 ? "#ffe9a6" : "white", 2); }, { path: flickerPath(0.6 + i * 0.2, i / 3, 0.4) });
  for (let i = 0; i < Math.min(5, lv + 1); i++) person(v, -hx + 3 + i * 5, 1, hz - 2, "orange");
  if (lv >= 4) {
    v.box(hx - 8, 1, hz - 8, hx - 1, 4, hz - 1, "steelDark");
    v.box(hx - 8, 4, hz - 8, hx - 1, 6, hz - 1, "glassDark");
    v.box(hx - 9, 6, hz - 9, hx, 7, hz, T);
    for (let z = hz - 8; z < hz - 2; z += 2) v.put(hx - 8, 5, z, "warmGlow", 0.6);
  }
}

export function corkscrewCoaster(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const R = style(c, ["#d9443a", "#b88a5a", "#2f6fb0", "#3c8a3a", "#6c3483"]), P = style(c, ["#8a96a0", "#7a5232", "#c9ced3", "#5d4630", "#3a3f45"]);
  const car1 = style(c, ["busYellow", "red", "white", "orange", "#ff7ad9"]), car2 = style(c, ["blue", "cream", "#f2b632", "teal", "#7ff0ff"]);
  const track: [number, number, number][] = [];
  const add = (x: number, y: number, z: number) => track.push([Math.round(x), Math.round(y), Math.round(z)]);
  const L = hx - 3, Wd = hz - 3, peak = [8, 14, 20, 24, 28][lv - 1];
  const back = -Wd + 4, front = Wd - 2, left = -L + 3, right = L - 3;
  const hill = (x: number) => 3 + (peak - 3) * (x / right) ** 2;
  for (let x = left; x <= right; x++) add(x, 3, front);
  for (let z = front - 1; z >= back; z--) add(right, 3 + (peak - 3) * (front - z) / (front - back), z);
  for (let x = right - 1; x >= 0; x--) add(x, hill(x), back);
  if (lv >= 3) {
    const radius = [0, 0, 5, 7, 9][lv - 1];
    for (let a = 1; a <= 36; a++) {
      const angle = a * Math.PI / 18;
      add(-Math.sin(angle) * radius, 3 + (1 - Math.cos(angle)) * radius, back + (a / 36) * 4);
    }
  }
  const returnZ = lv >= 3 ? back + 4 : back;
  for (let x = -1; x >= left; x--) add(x, 3, returnZ);
  for (let z = returnZ + 1; z < front; z++) {
    const t = (z - returnZ) / (front - returnZ), roll = t * Math.PI * 2;
    add(left + (lv >= 4 ? Math.sin(roll) * 3 : 0), 3 + (lv >= 4 ? (1 - Math.cos(roll)) * 3 : 0), z);
  }
  const [startX, startY, startZ] = track[0];
  let length = 0;
  const keys: import("../../partMotion").PathKey[] = [];
  for (const [i, [x, y, z]] of track.entries()) {
    const next = track[(i + 1) % track.length];
    const distance = Math.hypot(next[0] - x, next[1] - y, next[2] - z);
    if (!distance) continue;
    keys.push([length, x - startX, y - startY, z - startZ, 1]);
    length += distance;
    for (const rail of [-1, 1]) line(v, [x, y, z + rail], [next[0], next[1], next[2] + rail], R);
    if (i % 4 === 0) v.box(x, y, z - 1, x + 1, y + 1, z + 2, P);
    if (i % 8 === 0 && y > 3 && (z < back + 2 || x === right || x < left + 3)) v.box(x, 1, z, x + 1, y, z + 1, P);
  }
  for (const key of keys) key[0] /= length;
  const cars = [2, 3, 4, 4, 5][lv - 1];
  for (let k = 0; k < cars; k++) part(c, [startX, startY + 1, startZ], (p) => { p.box(-1, 0, -1, 2, 2, 2, k % 2 ? car2 : car1); p.put(0, 2, 0, SHIRTS[k % 8]); p.put(0, 3, 0, "#e8b38f"); }, { path: { period: 12, offset: -k * 3 / length, keys, linear: true, hideAtRest: k !== 0 } });
  // station
  const sx = -L + 8;
  v.box(sx, 1, Wd, sx + 12, 6, hz, "cream"); gable(v, sx - 1, 6, Wd - 1, sx + 13, hz, "x", R);
  for (let i = 0; i < Math.min(8, lv + 3); i++) person(v, sx + 14 + i * 2, 1, hz - 1, SHIRTS[i % 8]);
  if (lv >= 2) {
    tree(v, hx - 2, 1, hz - 2, "round", 1, 2);
    pave(v, -2, -2, 3, hz, "path");
    for (const x of [-6, 6]) {
      tree(v, x, 1, -1, lv >= 4 ? "blossom" : "round", 1.1, x);
      flowerBed(c, x - 2, 3, x + 2, 6, 1, [car1, car2]);
    }
  }
}

export function balloonPort(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const sets = style(c, [["red", "busYellow"], ["#e74c3c", "#3498db"], ["#2f6fb0", "white"], ["#ff7ad9", "white"], ["#6c3483", "#f1c40f"]] as const);
  const extra = [["teal", "white"], ["purple", "#ff9ad5"], ["#2ecc71", "#f39c12"], ["orange", "#ffe066"]] as const;
  const balloon = (p: import("../../voxelCore").PixelVox, r: number, a: string, b: string) => {
    for (let dy = -r; dy <= r + 1; dy++) {
      const rr = dy < 0 ? r * Math.sqrt(1 - (dy / (r + 1)) ** 2) * (1 + dy / (r * 2.5)) : Math.sqrt(Math.max(0, r * r - dy * dy * 0.7));
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (dx * dx + dz * dz <= rr * rr) p.put(dx, dy, dz, Math.floor(Math.atan2(dz, dx) * 1.6 + 6) % 2 ? a : b);
    }
    line(p, [-2, -r, 0], [-1, -r - 4, 0], "charcoal"); line(p, [2, -r, 0], [1, -r - 4, 0], "charcoal");
    p.box(-1, -r - 6, -1, 2, -r - 4, 2, "wood"); p.put(0, -r - 3, 0, "#ff9a3c", 2);
  };
  const n = [1, 2, 3, 4, 5][lv - 1];
  for (let i = 0; i < n; i++) {
    const [a, b] = i === 0 ? sets : extra[(i - 1 + c.variant) % extra.length];
    const x = Math.round(-hx + 5 + ((2 * hx - 10) * (i + 0.5)) / n), z = (i % 2 ? -1 : 1) * Math.round(hz * 0.3), r = 4 + (i % 2);
    const y0 = 12 + (i % 3) * 6;
    part(c, [x, y0, z], (p) => balloon(p, r, a, b), { path: { period: 18 + i * 3, offset: i / n, keys: [[0, 0, 0, 0, 1], [0.5, 2, 10 + i * 2, -2, 1]] } });
  }
  // inflating envelope on the ground with a burner blast
  const gx = hx - 8, gz = hz - 6;
  v.box(gx, 1, gz, gx + 3, 3, gz + 3, "wood");
  for (let x = gx - 10; x < gx; x++) for (let z = gz; z < gz + 4; z++) if ((x + z) % 4) v.put(x, 1, z, sets[0]);
  part(c, [gx + 1, 4, gz + 1], (p) => { for (let y = 0; y < 3; y++) p.put(0, y, 0, y ? "#ffd27a" : "#fff3c4", 3); }, { path: flickerPath(1.3, 0, 0.35) });
  if (lv >= 2) { v.box(-hx + 1, 1, hz - 7, -hx + 8, 6, hz - 1, "woodLight"); gable(v, -hx, 6, hz - 8, -hx + 9, hz, "z", sets[0]); }
  if (lv >= 3) for (let x = -hx; x < hx; x += 2) v.put(x, 1, -hz, "white");
  if (lv >= 4) { car(v, -hx + 12, 1, hz - 3, "x", "white"); v.box(-hx + 10, 1, hz - 5, -hx + 14, 3, hz - 3, "wood"); }
  people(c, Math.min(8, lv + 2), -hx + 10, hx - 12, hz - 2);
}

export function whaleAquarium(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  pave(v, -hx, hz - 6, hx, hz, "path");
  const s = style(c, [
    { body: "#2f6fb0", back: "#285f99", belly: "#e8eef2" }, { body: "#1d1f24", back: "#141519", belly: "white" },
    { body: "#7a8590", back: "#64707b", belly: "#d8dde2" }, { body: "#e88aa6", back: "#d0708e", belly: "#fde4ec" },
    { body: "#d9b44a", back: "#b8902f", belly: "#fff3c4" },
  ] as const);
  const L = Math.min(hx - 3, [10, 14, 18, 22, 26][lv - 1]), H = [5, 7, 9, 11, 13][lv - 1], cz = -2;
  for (let x = -L; x <= L; x++) {
    const t = (x + L * 0.1) / L, r = H * Math.sqrt(Math.max(0, 1 - t * t));
    for (let y = -Math.ceil(r); y <= r; y++) for (let z = -Math.ceil(r); z <= r; z++) if (y * y * 1.3 + z * z <= r * r) {
      const col = y < -r * 0.35 ? s.belly : z > r * 0.6 && x % 4 === 0 && y > -2 && y < 2 ? "glass" : y > r * 0.5 ? s.back : s.body;
      v.put(x, Math.round(H + 1 + y), cz + z, col, col === "glass" ? 0.5 : 0);
    }
  }
  // flukes
  const tail = Math.min(hx - 2, L + Math.round(L * 0.24));
  for (let x = -L + 3; x >= -tail; x--) {
    const t = (-L + 3 - x) / Math.max(1, tail - L + 3), y = H + Math.round(t * H * 0.65);
    const width = Math.round(2 + t * 3), split = t > 0.7 ? Math.round((t - 0.7) * 9) : 0;
    v.box(x, y - 1, cz - width, x + 1, y + 1, cz - split + 1, s.back);
    v.box(x, y - 1, cz + split, x + 1, y + 1, cz + width + 1, s.back);
  }
  // mouth door, eye, flipper
  v.box(L - 3, 1, cz + Math.round(H * 0.6), L + 1, Math.round(H * 0.9), cz + Math.round(H * 0.6) + 2, "#183b5e"); v.box(L - 2, 1, cz + Math.round(H * 0.6) + 1, L, Math.round(H * 0.7), cz + Math.round(H * 0.6) + 2, "warmGlow", 1);
  for (const side of [-1, 1]) {
    const eyeX = L - 5, eyeZ = cz + side * Math.round(H * 0.8);
    v.box(eyeX - 1, H + 1, eyeZ - 1, eyeX + 2, H + 4, eyeZ + 2, s.belly);
    v.put(eyeX, H + 2, eyeZ + side, "black");
    line(v, [-1, Math.round(H * 0.53), cz + side * (H - 2)], [-5, 3, cz + side * Math.min(hz - 3, H + 5)], s.back, 0, 1);
  }
  // spout fountain bursts
  const top = Math.round(H * 2 + 1), sx = Math.round(L * 0.3);
  part(c, [sx, top, cz], (p) => { for (let y = 0; y < 3 + lv * 2; y++) p.put(0, y, 0, y % 2 ? "water" : "foam"); for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, 1], [1, -1]]) p.put(dx, 3 + lv * 2, dz, "foam"); }, { path: { period: 4, keys: [[0, 0, -3, 0, 0], [0.1, 0, -3, 0, 1], [0.35, 0, 0, 0, 1], [0.6, 0, -3, 0, 0]] } });
  // fish swimming in a pool out front
  if (lv >= 3) {
    v.box(-L - 1, 0, hz - 13, -L + 11, 1, hz - 6, "limestone");
    v.box(-L, 0, hz - 12, -L + 10, 1, hz - 7, "water");
    for (let x = -L; x < -L + 10; x += 3) v.put(x, 0, hz - 11, "foam");
    part(c, [-L + 2, 1, hz - 11], (p) => { p.box(0, 0, 0, 2, 1, 1, "orange"); p.put(2, 0, 0, "#ffd56a"); }, { path: loopPath(5, 0, [[0, 0, 0], [6, 0, 0], [6, 0, 2], [0, 0, 2]]) });
  }
  people(c, Math.min(8, lv + 3), -hx + 2, hx - 2, hz - 2);
}

export function treehouseVillage(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const s = style(c, [
    { trunk: "#6b4a30", leaf: "leaf", leaf2: "leafDark", wall: "cream", roof: "red" },
    { trunk: "#6b4a30", leaf: "orange", leaf2: "#c0392b", wall: "#f2d9a6", roof: "#7a3a1a" },
    { trunk: "#e8e4d8", leaf: "#a8d96a", leaf2: "#7fbf4a", wall: "#cfe3c4", roof: "teal" },
    { trunk: "#6b4a30", leaf: "#ff9ad5", leaf2: "#ff7ad9", wall: "white", roof: "#d9534f" },
    { trunk: "#8f3b1f", leaf: "leafDark", leaf2: "#2e5d2e", wall: "#d9b98a", roof: "#4a3424" },
  ] as const);
  const TH = [16, 22, 28, 32, 36][lv - 1], TR = [2, 2.5, 3, 3.5, 4][lv - 1];
  cylinder(v, 0, 0, 1, TH, TR, s.trunk);
  for (const [dx, dz] of [[5, 0], [-5, 1], [1, 5], [0, -5]]) line(v, [0, 4, 0], [dx, 1, dz], s.trunk, 0, 1);
  const canopy: [number, number, number, number][] = [[0, TH + 3, 0, 6 + lv], [-6, TH - 1, -4, 4 + lv * 0.6], [6, TH, 3, 4 + lv * 0.6], [2, TH + 7, -3, 4 + lv * 0.5]];
  canopy.slice(0, 2 + Math.min(2, lv - 1)).forEach(([x, y, z, r], i) => sphere(v, x, y, z, r, i % 2 ? s.leaf2 : s.leaf));
  const house = (x: number, y: number, z: number) => {
    v.box(x - 4, y, z - 4, x + 5, y + 1, z + 5, "woodLight"); v.box(x - 2, y + 1, z - 2, x + 3, y + 6, z + 3, s.wall);
    gable(v, x - 3, y + 6, z - 3, x + 4, z + 4, "x", s.roof); v.box(x, y + 1, z + 3, x + 1, y + 4, z + 4, "woodDark"); v.put(x + 2, y + 3, z + 3, "warmGlow", 1);
  };
  const homes: [number, number, number][] = [[-Math.min(hx - 5, 9), 10, 5], [Math.min(hx - 5, 9), 16, 6], [-Math.min(hx - 5, 8), 21, -8], [Math.min(hx - 5, 8), 25, -6], [0, TH - 2, 9]];
  homes.slice(0, lv).forEach(([x, y, z]) => { house(x, y, z); line(v, [Math.sign(x) * 3, y, Math.sign(z)], [x - Math.sign(x) * 4, y, z], s.trunk, 0, 1); });
  if (lv >= 2) line(v, [homes[0][0] + 4, homes[0][1], homes[0][2]], [homes[1][0] - 4, homes[1][1], homes[1][2]], "#b88a5a");
  for (let y = 1; y < 10; y++) { v.put(homes[0][0] - 3, y, homes[0][2] + 4, "wood"); }
  // swinging tire swing and birds circling the canopy
  part(c, [4, 9, 8], (p) => { line(p, [0, 0, 0], [0, -6, 0], "charcoal"); p.box(-1, -7, -1, 2, -6, 2, "black"); }, { path: { period: 3, keys: [[0, -1, 0, 0, 1], [0.5, 1, 0, 0, 1]] } });
  part(c, [0, TH + 10, 0], (p) => { p.put(8, 0, 0, "white"); p.put(9, 0, 0, "white"); p.put(-8, 1, 2, "charcoal"); }, { axis: "y", speed: 0.7 });
  flowerBed(c, -hx + 1, hz - 4, -2, hz - 1);
  people(c, Math.min(5, lv + 1), 2, hx - 2, hz - 1);
}

export function driveInTheater(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (z + hz) % 7 === 0 ? "asphaltDark" : "asphalt");
  const neon = style(c, ["red", "#ff7ad9", "teal", "orange", "#7ff0ff"]);
  const screens = lv >= 4 ? 2 : 1;
  for (let k = 0; k < screens; k++) {
    const w = Math.floor(Math.min(hx - 2, [8, 12, 16, 16, 20][lv - 1]) / screens), cx = screens > 1 ? (k ? Math.round(hx / 2) : -Math.round(hx / 2)) : 0, sh = [8, 12, 16, 18, 22][lv - 1];
    v.box(cx - w, 1, -hz + 1, cx + w, 4, -hz + 3, "steelDark"); v.box(cx - w - 1, 4, -hz + 1, cx + w + 1, 4 + sh, -hz + 3, "white");
    // three movie frames swap on the screen
    const scenes = [["#5bb8e6", "#4f9a3c", "#ffe066"], ["#1b1f3a", "#3d4a8a", "#fff3c4"], ["#ffb26b", "#d9443a", "#2f2f3a"]];
    scenes.forEach((sc, i) => part(c, [cx, 5, -hz + 3], (p) => {
      for (let x = -Math.round(w) + 1; x < Math.round(w); x++) for (let y = 1; y < sh - 1; y++) p.put(x, y, 0, y < sh / 2 - (x * x) / (w * 6) ? sc[1] : sc[0], 0.8);
      for (let x = -2; x < 3; x++) for (let y = sh - 5; y < sh - 2; y++) if (x * x + (y - sh + 3.5) ** 2 < 5) p.put(x + i * 3 - 3, y, 0, sc[2], 1.5);
    }, { path: { period: 9, offset: -i / 3, hideAtRest: i !== k, keys: [[0, 0, 0, 0, 1], [1 / 3, 0, 0, 0, 0]] } }));
  }
  const cols = ["red", "teal", "busYellow", "white", "purple", "blue", "orange", "pink"];
  let k = 0;
  const rows = [1, 2, 3, 3, 4][lv - 1];
  for (let r = 0; r < rows; r++) for (let x = -hx + 3; x <= hx - 6; x += 6) car(v, x, 1, -hz + 9 + r * 6, "x", cols[(k++ + c.variant) % cols.length]);
  // snack bar
  if (lv >= 3) { v.box(-6, 1, hz - 6, 6, 6, hz - 1, "#f4f1e8"); v.box(-7, 6, hz - 7, 7, 7, hz, neon); v.box(-4, 7, hz - 3, 4, 10, hz - 2, neon); v.box(-3, 8, hz - 2, 3, 9, hz - 1, "#ffe066", 1.5);
    part(c, [0, 11, hz - 3], (p) => { for (let x = -3; x <= 3; x++) p.put(x, 0, 0, x % 2 ? neon : "white", 2); }, { path: flickerPath(1.6, 0, 0.6) }); }
  for (let x = -hx + 2; x <= hx - 2; x += 6) for (const z of [-hz + 8, -hz + 14]) if (z < hz - 7) { v.put(x, 1, z, "steelDark"); v.put(x, 2, z, "steelDark"); v.put(x, 3, z, "black"); }
  if (lv >= 5) { lattice(v, hx - 3, hz - 3, 1, 16, 1, 1, "steel", 3); v.box(hx - 6, 17, hz - 4, hx, 20, hz - 2, neon, 1); }
}

export function dinoMuseum(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const s = style(c, [
    { wall: "limestone", trim: "marbleShade", roof: "glass" }, { wall: "#b5553c", trim: "#8e3f2c", roof: "glass" },
    { wall: "#c9ced3", trim: "#3a3f45", roof: "#9fd8ff" }, { wall: "#8a9a6a", trim: "#5d6a40", roof: "#b6e0a0" },
    { wall: "#e8f2f6", trim: "#9fc4d6", roof: "#d6f0ff" },
  ] as const);
  const BN = c.variant === 4 ? "#e0f4ff" : "#f1ead8";
  const w = hx - 3, d = hz - 5, H = [5, 7, 9, 10, 11][lv - 1];
  v.box(-w, 1, -d, w, H, d, s.wall); v.box(-w - 1, H, -d - 1, w + 1, H + 1, d + 1, s.trim);
  for (let x = -w + 2; x <= w - 2; x += 3) v.box(x, 2, d, x + 1, H, d + 1, c.variant === 2 ? "glass" : "marble");
  v.box(-3, 1, d, 3, H - 2, d + 1, "woodDark");
  // skeleton grows with the level
  const scale = [0.6, 0.8, 1.05, 1.25, 1.45][lv - 1], S = (n: number) => Math.round(n * scale), base = H + 5;
  const skylight = Math.min(d - 2, 4 + lv);
  for (let x = -w; x < w; x++) for (let z = -d; z < d; z++) {
    const opening = x > -S(14) && x < S(10) && z >= -skylight && z <= skylight - 2;
    if (lv >= 2 && opening) {
      v.clear(x, 1, z, x + 1, H + 1, z + 1);
      continue;
    }
    const roofY = H + 1 + Math.max(0, 3 - Math.floor((d - Math.abs(z)) / 3));
    v.put(x, roofY, z, x % 6 ? s.roof : s.trim);
    if (x % 6 === 0 || z === -d || z === d - 1) line(v, [x, H + 1, z], [x, roofY, z], s.trim);
  }
  for (let x = -S(12); x <= S(6); x++) { const y = base + Math.round(Math.sin(((x + S(12)) / Math.max(1, S(18))) * Math.PI) * S(3)); v.put(x, y, -3, BN); if (x > -S(6) && x < S(4) && x % 2 === 0) for (let k = 1; k <= S(4); k++) { v.put(x, y - k, -3 - Math.round(k * 0.8), BN); v.put(x, y - k, -3 + Math.round(k * 0.8), BN); } }
  for (const x of [-S(6), S(2)]) for (const z of [-6, 0]) line(v, [x, base, -3], [x, 1, z], BN, 0, lv >= 4 ? 1 : 0);
  for (let x = -S(12); x > -S(20); x--) v.put(x, base - Math.round((-S(12) - x) * 0.8), -3, BN);
  // the neck and head sway slowly
  part(c, [S(6), base, -3], (p) => { const n = S(18); for (let i = 0; i < n; i++) p.put(Math.round(i * 0.45), i, 0, BN); p.box(Math.round(n * 0.45) - 1, n - 1, -1, Math.round(n * 0.45) + 3, n + 2, 1, BN); p.put(Math.round(n * 0.45) + 2, n, 1, "black"); },
    { path: { period: 7, keys: [[0, 0, 0, 0, 1], [0.5, 0, 0, 1, 1]] } });
  pave(v, -4, d, 5, hz, "path");
  v.box(-4, H - 1, d - 1, 5, H + 1, Math.min(hz, d + 4), s.trim);
  for (const x of [-4, 4]) v.box(x, 1, d + 2, x + 1, H, d + 3, s.wall);
  v.box(-w + 2, H - 4, d + 1, -w + 8, H - 1, d + 2, "#2f6f80");
  people(c, Math.min(7, lv + 2), -hx + 2, hx - 2, hz - 2);
  if (lv >= 2) { tree(v, hx - 2, 1, hz - 2, "palm", 1, 3); tree(v, -hx + 1, 1, hz - 2, "palm", 1, 4); }
}

export function splashWaterPark(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (x * z) % 5 ? "#e9e2d0" : "#f4efe2");
  const s = style(c, [["#3fa9f5", "#ff6fae", "busYellow", "red"], ["#ff7ad9", "#7ff0ff", "#ffe066", "#c69bff"], ["#2f6fb0", "#5fd1e6", "white", "#2f6fb0"], ["#3c8a3a", "#f2b632", "#a8642e", "#2e5d2e"], ["#ff9a3c", "#d9443a", "#ffd56a", "#6c3483"]] as const);
  v.box(-hx + 1, 0, 1, 3, 1, hz - 1, s[0]);
  v.box(-hx + 2, 0, 2, 2, 1, hz - 2, "water");
  for (let z = 3; z < hz - 2; z += 3) v.put(-hx + 3, 0, z, "foam");
  if (lv >= 2) v.box(4, 0, 4, hx - 2, 1, hz - 2, "#5fd1e6");
  else {
    pave(v, 4, -3, hx - 2, 3, s[1]);
    line(v, [6, 1, 0], [6, 4, 0], "white");
    cylinder(v, 6, 4, 4, 5, 3, s[3]);
    v.box(5, 1, 2, 8, 2, 3, s[2]);
  }
  if (lv >= 4) ring(v, -Math.round(hx / 2), -Math.round(hz / 2), 0, 1, Math.min(hx, hz) / 2 - 1, Math.min(hx, hz) / 2 - 3.5, "water");
  const th = [6, 10, 14, 18, 22][lv - 1], tx = Math.round(hx / 3), tz = -Math.round(hz / 3);
  if (lv >= 2) {
    v.box(tx - 3, 1, tz - 3, tx + 4, th, tz + 4, s[2]); v.box(tx - 4, th, tz - 4, tx + 5, th + 1, tz + 5, s[3]); v.box(tx - 3, th + 1, tz - 3, tx + 4, th + 3, tz + 4, s[3]);
    const slide = (col: string, ph: number, r: number) => { const pts: [number, number, number][] = []; for (let a = 0; a < 720; a += 6) { const t = a / 720, rad = (a * Math.PI) / 180 + ph, x = Math.round(tx + Math.cos(rad) * r), z = Math.round(tz + Math.sin(rad) * r), y = Math.round(th - t * (th - 1)); v.box(x, y, z, x + 2, y + 1, z + 2, col); if (a % 36 === 0) pts.push([x - tx, y - th, z - tz]); }
      pts.push([Math.round(Math.cos(ph) * r), 1 - th, Math.round(Math.sin(ph) * r)]);
      const keys = pts.map(([x, y, z], i): import("../../partMotion").PathKey => [0.83 * i / (pts.length - 1), x, y + 1, z, 1]);
      const [x, y, z] = pts[pts.length - 1];
      keys.push([0.86, x, y + 1, z, 0], [0.999, keys[0][1], keys[0][2], keys[0][3], 0]);
      part(c, [tx, th + 1, tz], (p) => { p.put(0, 0, 0, "#e8b38f"); p.put(0, -1, 0, SHIRTS[(Math.round(ph * 3) + c.variant) % 8]); }, { path: { period: 5, offset: ph / 7, linear: true, keys } });
    };
    slide(s[0], 0, Math.min(9, Math.min(hx, hz) - 4)); if (lv >= 3) slide(s[1], Math.PI, Math.min(11, Math.min(hx, hz) - 2));
  }
  if (lv >= 5) { cylinder(v, tx, tz, th + 3, th + 7, 3, "teal"); part(c, [tx + 3, th + 3, tz], (p) => { for (let y = 0; y < th; y++) for (let x = 0; x < 3; x++) p.put(x, -y, 0, y % 2 ? "water" : "foam"); }, { path: flickerPath(8, 0, 0.18) }); }
  for (const [x, z, col] of [[-hx + 3, -hz + 3, s[3]], [-4, -hz + 3, s[1]], [hx - 3, -hz + 3, s[2]]] as [number, number, string][]) if (lv >= 2) { line(v, [x, 1, z], [x, 5, z], "white"); cylinder(v, x, z, 5, 6, 2.5, col); }
  // splash pad jets
  for (let i = 0; i < 3 + lv; i++) part(c, [-hx + 4 + i * 3, 1, hz - 4], (p) => { for (let y = 0; y < 4; y++) p.put(0, y, 0, y % 2 ? "water" : "foam"); }, { path: flickerPath(2, i / (3 + lv), 0.5) });
  people(c, Math.min(8, lv + 3), -hx + 2, hx - 2, 5);
}

export function weatherTower(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const s = style(c, [{ body: "white", ring: "teal" }, { body: "#5a5f66", ring: "#9aa3ab" }, { body: "#ffe066", ring: "#f39c12" }, { body: "#9fd8ff", ring: "#2f6fb0" }, { body: "#2a2340", ring: "#c69bff" }] as const);
  const H = [8, 14, 20, 24, 28][lv - 1];
  v.box(-4, 1, -4, 5, 3, 5, "concrete"); cylinder(v, 0, 0, 3, H, lv >= 3 ? 1.6 : 1, s.body);
  for (let y = 6; y < H; y += 5) ring(v, 0, 0, y, y + 1, 2.4, 1.2, s.ring);
  if (lv === 1) { line(v, [0, H, 0], [0, H + 3, 0], "iron"); part(c, [0, H + 3, 0], (p) => { p.box(-2, 0, 0, 3, 1, 1, "iron"); p.put(2, 1, 0, "red"); }, { axis: "y", speed: 0.6, wind: true }); }
  else part(c, [0, H, 0], (p) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j <= 16) p.put(i, Math.round((i * i + j * j) / 8), j, "steelLight"); line(p, [0, 0, 0], [0, 5, 0], "steelDark"); p.put(0, 6, 0, "#7ff0ff", 2); }, { axis: "y", speed: 0.8 });
  if (lv >= 3) {
    const cy = H + 10;
    for (const [x, z, r] of [[-4, -2, 3], [0, -3, 3.5], [4, -2, 3], ...(lv >= 4 ? [[-1, 2, 3]] : [])] as [number, number, number][]) sphere(v, x, cy, z, r, lv >= 4 ? "#dfe6ea" : "#eef3f6");
    for (let i = 0; i < 6 + lv * 2; i++) { const x = -6 + (i * 5) % 12, z = -5 + (i * 3) % 7; part(c, [x, cy - 3, z], (p) => { p.put(0, 0, 0, "#9fd8ff"); p.put(0, -1, 0, "#9fd8ff"); }, { path: travelPath(0.9, i / 10, [0, -(cy - 4), 0]) }); }
    if (lv >= 4) part(c, [0, cy, 0], (p) => bolt(p, [0, -2, 0], [3, -10, 2], 4 + c.variant, 4, 2, "#fff8d0", "#ffe066"), { path: flickerPath(5, 0.3, 0.06) });
  }
  if (lv >= 2) {
    const cols = ["#e74c3c", "#f39c12", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6"], R0 = Math.min(hx - 1, 6 + lv * 2);
    part(c, [0, 1, Math.min(hz - 1, 6)], (p) => cols.forEach((col, k) => { for (let a = 0; a <= 180; a += 3) { const r = R0 - k * 0.9, rad = (a * Math.PI) / 180; p.put(Math.round(Math.cos(rad) * r), Math.round(Math.sin(rad) * r), 0, col, 0.6); } }), { path: { period: 14, keys: [[0, 0, 0, 0, 1], [0.6, 0, 0, 0, 0], [0.999, 0, 0, 0, 0]] } });
  }
  if (lv >= 4) for (let x = -hx + 1; x < hx - 1; x++) for (let z = hz - 3; z < hz - 1; z++) v.put(x, 1, z, (x + z) % 2 ? "#4f9a3c" : "#6bb34a");
}

export const WONDER_BUILDERS: Record<string, (c: Ctx) => void> = {
  floating_sky_garden: floatingSkyGarden,
  mech_assembly_yard: mechAssemblyYard,
  corkscrew_coaster: corkscrewCoaster,
  balloon_port: balloonPort,
  whale_aquarium: whaleAquarium,
  treehouse_village: treehouseVillage,
  drive_in_theater: driveInTheater,
  dino_museum: dinoMuseum,
  splash_water_park: splashWaterPark,
  weather_tower: weatherTower,
};
void hedge; void windows; void blob; void yard;
