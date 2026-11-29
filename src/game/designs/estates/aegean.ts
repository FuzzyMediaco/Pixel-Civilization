import { hash2 } from "../../villaEstate";
import { AZ, A_CAVE, A_LAGOON, A_POOL } from "../../estates/aegean";
import { blob, block, coping, cypress, drawGround, figure, olive, pickC, shrub, type Kit } from "../estateKit";

const WHITE = "#f4f1ea", BLUE = "#2f63a8", BOUG = ["#c2338a", "#d94fa0", "#a8286f"], WASH = ["#f1eee6", "#e7e3d8", "#f6f3ec"];

function cube(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, floors: number) {
  const top = block(k, x0, z0, x1, z1, y, floors, { wall: WHITE, roof: "#ece8df", roofEdge: WHITE, flat: true, floorH: 6, spacing: 5, win: { frame: "#e8e4da", glass: BLUE } });
  for (const z of [z1 - 1]) for (let x = x0 + 3; x < x1 - 3; x += 9) for (let j = 0; j < 4; j++) for (const i of [0, 1]) k.put(x + i, y + j, z + 1, j === 3 ? WHITE : BLUE);
  return top;
}

export function buildAegean(k: Kit) {
  const s = k.s, L = s.level, top = s.lift(26), y = top + 1;
  drawGround(k, undefined, WASH, "#ffffff");
  if (s.on("house1")) { cube(k, -8, -28, 8, -20, y, 1); blob(k, 11.5, y + 3, -22.5, 2, 1.6, ["#5d8a3c", "#6b9a45"], 0.2); }
  if (s.on("house2")) { cube(k, -12, -28, 6, -16, y, 2); cube(k, -2, -16, 12, -6, y, 1); }
  if (s.on("cloister")) {
    const t = cube(k, -12, -28, 24, -12, y, 2);
    cube(k, 10, -12, 24, -4, y, 1);
    for (let x = -10; x < 22; x += 4) k.put(x, t, -12, "#dcd6c8");
    blob(k, -4, y + 5, -9.5, 3, 2, BOUG, 0.3);
  }
  if (s.on("cloisterFull")) cloister(k, y, L);
  if (s.on("pergola")) {
    for (let x = -22; x < 28; x += 6) for (const z of [5, 11]) k.box(x, k.at(x, z), z, x + 1, k.at(x, z) + 6, z + 1, WHITE);
    for (let x = -22; x < 27; x++) for (let z = 5; z < 12; z += 2) k.put(x, k.at(x, 8) + 6, z, "#8a6d4c");
    for (let x = -22; x < 27; x += 3) blob(k, x + 0.5, k.at(x, 8) + 7, 8.5, 1.8, 1, BOUG, 0.35);
  }
  if (s.on("chapel")) {
    const cy = k.at(39, -28);
    k.box(32, cy, -36, 46, cy + 9, -20, WHITE);
    k.box(37, cy, -21, 41, cy + 5, -20, BLUE);
    for (let x = 32; x < 46; x++) for (let z = -36; z < -20; z++) {
      const r = Math.hypot(x + 0.5 - 39, z + 0.5 + 28);
      if (r < 6.5) for (let h = 0; h < 7; h++) if (Math.hypot(r, h * 1.1) < 6.5) k.put(x, cy + 9 + h, z, h > 4 ? "#3e78c4" : pickC(["#2f63a8", "#3a6fb8"], x, h, z));
    }
    k.put(39, cy + 17, -28, "#f2d33a"); k.put(39, cy + 18, -28, "#f2d33a");
    k.box(42, cy + 9, -21, 46, cy + 14, -20, WHITE); k.put(43, cy + 11, -20, "#c9a64a");
  }
  if (s.on("infinityPool")) {
    const w = k.water(8, 23) ?? top;
    coping(k, A_POOL[0], A_POOL[1], A_POOL[2], A_POOL[3], w);
    for (let x = A_POOL[0] + 2; x < A_POOL[2] - 2; x += 5) { k.box(x, w + 1, A_POOL[1] - 3, x + 2, w + 2, A_POOL[1] - 1, "#ffffff"); k.put(x + 3, w + 1, A_POOL[1] - 2, "#2f63a8"); }
    for (let x = A_POOL[0]; x < A_POOL[2]; x++) k.put(x, w + 1, A_POOL[3] - 1, "#9fd3dd", 0.1);
  }
  if (s.on("windmill")) windmill(k, -68, -68);
  if (s.on("cave")) {
    const [cx, cz, r] = A_CAVE, w = k.water(cx, cz) ?? top;
    for (let a = 0; a < 40; a++) {
      const t = (a / 40) * Math.PI * 1.25 + Math.PI * 0.9, x = Math.round(cx + Math.cos(t) * (r + 1)), z = Math.round(cz + Math.sin(t) * (r + 1));
      const h = 6 + Math.round(Math.sin(a / 40 * Math.PI) * 6);
      for (let yy = w + 1; yy < w + h; yy++) k.put(x, yy, z, pickC(["#9b9187", "#8a8178", "#aaa196"], x, yy, z));
    }
    figure(k, cx + r + 2, cz, "#f0e2b0");
  }
  if (s.on("lagoon")) {
    const [lx, lz, rx, rz] = A_LAGOON;
    for (const [bx, bz, col] of [[lx - 14, lz - 4, "#c8452f"], [lx + 10, lz + 6, "#2f63a8"], [lx + 20, lz - 8, "#e0b23a"]] as const) {
      const w = k.water(bx, bz);
      if (w === undefined) continue;
      k.box(bx - 3, w + 1, bz - 1, bx + 4, w + 2, bz + 2, col);
      k.box(bx - 2, w + 2, bz - 1, bx + 3, w + 3, bz, "#f4f1ea");
      k.put(bx, w + 3, bz, "#8a6d4c"); k.put(bx, w + 4, bz, "#8a6d4c"); k.put(bx, w + 5, bz, "#f4f1ea");
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.1 + i * 0.1), x = Math.round(lx + Math.cos(a) * rx * 1.1), z = Math.round(lz + Math.sin(a) * rz * 1.1);
      if (k.zone(x, z) !== AZ.beach) continue;
      const yy = k.at(x, z);
      k.box(x, yy, z, x + 1, yy + 4, z + 1, "#d9d2c0");
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) < 4) k.put(x + dx, yy + 4, z + dz, (dx + dz) & 1 ? "#ffffff" : i % 2 ? "#2f63a8" : "#d0453a");
    }
    for (let z = lz - rz - 4; z < lz - 4; z++) k.put(lx + rx - 6, (k.water(lx + rx - 6, z) ?? k.G(lx + rx - 6, z)) + 1, z, "#9a7a55");
  }
  // Terrace planting: olives and cypress in the garden bands, pots of geraniums on the paving.
  for (let x = -126; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), r = hash2(x, z, 17);
    if (zn === AZ.garden) {
      if (r < 0.02) olive(k, x, z); else if (r < 0.03) cypress(k, x, z, 11); else if (r < 0.08) shrub(k, x, z, ["#6f9447", "#7ea14f", "#c2338a"]);
      else if (r < 0.12 && L >= 6) k.put(x, k.at(x, z), z, pickC(["#e9c46a", "#d9566b", "#f4f1ea"], x, 0, z));
    } else if (zn === AZ.paved && r < 0.025 && L >= 4) {
      const yy = k.at(x, z);
      k.put(x, yy, z, "#b5603c"); k.put(x, yy + 1, z, "#d0453a");
    } else if (zn === AZ.hill) {
      if (r < 0.018) olive(k, x, z); else if (r < 0.024) cypress(k, x, z, 12); else if (r < 0.05) k.put(x, k.at(x, z), z, pickC(["#a39a88", "#b4ab98", "#c9b43c"], x, 1, z));
    }
  }
  if (L >= 5) for (const [x, z, col] of [[0, -2, "#3f6fb0"], [20, 2, "#d0453a"], [-14, 30, "#f0e2b0"]] as const) figure(k, x, z, col);
}

function cloister(k: Kit, y: number, L: number) {
  // Four whitewashed wings around an arcaded court with a well and lemon pots.
  const x0 = -24, z0 = -44, x1 = 28, z1 = -4, wd = 9, floors = L >= 9 ? 2 : 1;
  for (const [a, b, c, d] of [[x0, z0, x1, z0 + wd], [x0, z1 - wd, x1, z1], [x0, z0 + wd, x0 + wd, z1 - wd], [x1 - wd, z0 + wd, x1, z1 - wd]]) cube(k, a, b, c, d, y, floors);
  // Inner arcades
  for (let x = x0 + wd; x < x1 - wd; x++) for (const z of [z0 + wd, z1 - wd - 1]) for (let yy = y; yy < y + 4; yy++) if ((x - x0) % 4 !== 0) k.put(x, yy, z, yy === y + 3 && (x - x0) % 4 !== 2 ? WHITE : null);
  for (let x = x0 + wd + 2; x < x1 - wd - 2; x += 5) for (const z of [z0 + wd + 2, z1 - wd - 3]) { k.put(x, y, z, "#b5603c"); k.put(x, y + 1, z, "#b5603c"); blob(k, x + 0.5, y + 3, z + 0.5, 1.4, 1.2, ["#4a6b2f", "#557a35", "#f2d33a"], 0.2); }
  const cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) === 2 || Math.abs(dz) === 2) k.box(cx + dx, y, cz + dz, cx + dx + 1, y + 2, cz + dz + 1, WHITE);
  k.put(cx, y, cz, "#4f9fc0");
  for (const [bx, bz] of [[x0 + 2, z1 - 1], [x1 - 6, z0 + 2]]) blob(k, bx + 2, y + floors * 6 - 1, bz + 0.5, 3, 2.2, BOUG, 0.35);
  // A blue-domed bell gable over the gate.
  k.box(cx - 3, y + floors * 6, z1 - 2, cx + 4, y + floors * 6 + 6, z1 - 1, WHITE);
  k.put(cx, y + floors * 6 + 3, z1 - 2, "#c9a64a");
}

function windmill(k: Kit, x: number, z: number) {
  const y = k.at(x, z);
  for (let h = 0; h < 16; h++) for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (Math.hypot(dx, dz) <= 4.2) k.put(x + dx, y + h, z + dz, h === 3 && dz === 4 && dx === 0 ? "#5a3b26" : WHITE);
  for (let h = 0; h < 5; h++) for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) if (Math.hypot(dx, dz) <= 5 - h) k.put(x + dx, y + 16 + h, z + dz, "#8a6a45");
  k.rotor(v => {
    for (let a = 0; a < 6; a++) {
      const t = a * Math.PI / 3;
      for (let r = 1; r < 12; r++) {
        const sx = Math.round(Math.cos(t) * r), sy = Math.round(Math.sin(t) * r);
        v.put(sx, sy, 0, "#8a6d4c");
        if (r > 3) v.put(sx + Math.round(Math.cos(t + 1.57)), sy + Math.round(Math.sin(t + 1.57)), 0, "#f4f1ea");
      }
    }
  }, x, y + 13, z + 5, "z", 1.1, true);
}
