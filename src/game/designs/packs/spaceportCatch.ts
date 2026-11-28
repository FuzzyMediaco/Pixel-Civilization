// Spaceport fifth style: a stainless super-heavy rocket, a lattice catch tower with chopstick arms,
// and a 20-second loop: the stack lifts off, the booster flies back, is caught by the arms and set
// back on the launch mount, and the next ship is stacked. Original design, no real names or logos.
import type { PathMotion } from "../../partMotion";
import type { PixelVox } from "../../voxelCore";
import type { Ctx } from "../kit";
import { DESIGNS } from "../registry";
import { blob, cylinder, line, part, people, sphere } from "./packKit";

const SS = "#c7ccd1", SS2 = "#aeb4ba", SS3 = "#dfe3e6", SOOT = "#5d5f62", TILE = "#26282b", TOWER = "#2f3338", TOWER2 = "#454a50";
const FLAME = ["#fff3c4", "#ffd27a", "#ff9a3c", "#ff6a2c"];
const LOOP = 20;
const R = 5; // rocket radius in voxels: fat, like the real thing

/** Booster: banded steel, sooty skirt, hot-stage ring, grid fins. y0 = bottom of the engines. */
function booster(v: PixelVox, cx: number, cz: number, y0: number, h: number) {
  cylinder(v, cx, cz, y0, y0 + h, R, (x, y, z) => {
    const band = (y - y0) % 6;
    if (y - y0 < 5) return (x + z) % 3 ? SOOT : "#3e4044";
    if (y - y0 < 12 && (x * 7 + y * 3 + z) % 5 === 0) return SOOT;
    return band === 0 ? SS2 : band === 3 ? SS3 : SS;
  });
  // hot-stage vented ring
  cylinder(v, cx, cz, y0 + h, y0 + h + 3, R, (x, y, z) => ((x + z + y) % 2 ? "#2a2c2f" : "#8a9096"));
  // grid fins
  for (const [dx, dz] of [[R + 1, 0], [-R - 1, 0], [0, R + 1], [0, -R - 1]]) {
    const ax = dx ? 0 : 1;
    v.box(cx + dx - (ax ? 2 : 0), y0 + h - 7, cz + dz - (ax ? 0 : 2), cx + dx + (ax ? 3 : 1), y0 + h - 3, cz + dz + (ax ? 1 : 3), "#3c4046");
  }
  // engine bells
  for (let a = 0; a < 8; a++) v.put(Math.round(cx + Math.cos(a * 0.785) * 3), y0 - 1, Math.round(cz + Math.sin(a * 0.785) * 3), "#1d1e20");
  v.put(cx, y0 - 1, cz, "#1d1e20");
}
/** Ship: steel body, black heat tiles on the windward side, ogive nose, forward and aft flaps. */
function ship(v: PixelVox, cx: number, cz: number, y0: number, h: number) {
  for (let y = 0; y < h; y++) {
    const nose = h - 12, r = y < nose ? R : Math.max(0.6, R * Math.cos(((y - nose) / 13) * (Math.PI / 2)));
    for (let x = -R - 1; x <= R + 1; x++) for (let z = -R - 1; z <= R + 1; z++) {
      if ((x + 0.5) ** 2 + (z + 0.5) ** 2 > r * r + 0.2) continue;
      const windward = x - z < -2, edge = Math.abs(x - z + 2) < 1.2 && (y % 2 === 0);
      v.put(cx + x, y0 + y, cz + z, windward || (edge && y > 2) ? TILE : y % 7 === 0 ? SS2 : SS);
    }
  }
  // aft flaps (big) and forward flaps (small), on the leeward-ish sides
  v.box(cx - R - 3, y0 + 1, cz - 1, cx - R, y0 + 12, cz + 2, SS2); v.box(cx + R + 1, y0 + 1, cz - 1, cx + R + 4, y0 + 12, cz + 2, SS2);
  v.box(cx - R - 2, y0 + h - 15, cz - 1, cx - R + 1, y0 + h - 9, cz + 1, SS2); v.box(cx + R, y0 + h - 15, cz - 1, cx + R + 3, y0 + h - 9, cz + 1, SS2);
  v.put(cx + 2, y0 + h - 18, cz + R, "#1d1e20"); // window-ish hatch
}
/** Hexagonal launch mount on six legs with a flame trench underneath. Returns the deck height. */
function mount(v: PixelVox, cx: number, cz: number, h: number) {
  for (let a = 0; a < 6; a++) {
    const x = Math.round(cx + Math.cos((a * Math.PI) / 3) * (R + 3)), z = Math.round(cz + Math.sin((a * Math.PI) / 3) * (R + 3));
    v.box(x - 1, 1, z - 1, x + 2, h, z + 2, "concrete");
  }
  for (let x = -R - 5; x <= R + 5; x++) for (let z = -R - 5; z <= R + 5; z++) {
    const d = Math.hypot(x, z);
    if (d <= R + 5 && d >= R + 1) v.box(cx + x, h, cz + z, cx + x + 1, h + 2, cz + z + 1, d > R + 4 ? "#6f757b" : "#8a9096");
  }
  v.box(cx - 3, 0, cz - R - 6, cx + 4, 1, cz + R + 7, "#4a4f55"); // flame trench / deflector plate
  return h + 2;
}
/** Square lattice tower with X-braced bays, a rooftop crane frame and a lightning rod. */
function tower(v: PixelVox, cx: number, cz: number, h: number) {
  const w = 4;
  for (let y = 1; y < h; y++) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(cx + sx * w, y, cz + sz * w, cx + sx * w + 1, y + 1, cz + sz * w + 1, TOWER);
    const bay = y % 8;
    if (bay === 0) for (let i = -w; i <= w; i++) { v.put(cx + i, y, cz - w, TOWER2); v.put(cx + i, y, cz + w, TOWER2); v.put(cx - w, y, cz + i, TOWER2); v.put(cx + w, y, cz + i, TOWER2); }
    else {
      const k = Math.round(-w + (2 * w * bay) / 8);
      for (const s of [1, -1]) { v.put(cx + k * s, y, cz + w, TOWER2); v.put(cx + k * s, y, cz - w, TOWER2); v.put(cx + w, y, cz + k * s, TOWER2); v.put(cx - w, y, cz + k * s, TOWER2); }
    }
  }
  v.box(cx - w - 1, h, cz - w - 1, cx + w + 2, h + 2, cz + w + 2, TOWER2);
  for (let x = -w; x <= w; x += 2) v.box(cx + x, h + 2, cz - w, cx + x + 1, h + 6, cz - w + 1, TOWER);
  v.box(cx - w, h + 6, cz - w, cx + w + 1, h + 7, cz + w + 1, TOWER);
  line(v, [cx, h + 7, cz], [cx, h + 14, cz], "steelLight");
}
/** Two chopstick arms reaching from the tower to the rocket axis at height y. */
function chopsticks(v: PixelVox, tx: number, tz: number, mx: number, y: number) {
  v.box(tx + 4, y - 3, tz - 5, tx + 7, y + 4, tz + 6, TOWER2); // carriage
  for (const s of [-1, 1]) {
    const z = tz + s * (R + 2);
    for (let x = tx + 6; x <= mx + 3; x++) {
      v.box(x, y, z, x + 1, y + 1, z + 1, "#5c636b");
      v.box(x, y + 2, z, x + 1, y + 3, z + 1, "#5c636b");
      if (x % 3 === 0) v.box(x, y, z, x + 1, y + 3, z + 1, "#7a828b");
    }
    v.box(mx - 2, y - 1, z - (s > 0 ? 0 : 0), mx + 3, y, z + 1, "#7a828b"); // catch rails
  }
}
function flame(v: PixelVox, len: number, wide = 1) {
  for (let y = 0; y < len; y++) {
    const r = Math.max(0.8, (R - 1.5) * (1 - y / len) * wide + 0.6);
    cylinder(v, 0, 0, -y - 1, -y, r, FLAME[Math.min(3, Math.floor((y / len) * 4))], 3);
  }
}
function exhaustCloud(v: PixelVox, r: number) {
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; blob(v, Math.round(Math.cos(a) * r), 2 + (i % 3), Math.round(Math.sin(a) * r), 4 + (i % 2), 3, 4, i % 3 ? "#f2efe9" : "#d8d4cc"); }
}
const vis = (keys: [number, number][], rise: (t: number) => number = () => 0): PathMotion =>
  ({ period: LOOP, keys: keys.map(([t, show]) => [t, 0, rise(t), 0, show]) });

export function catchTowerSpaceport(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  // ground: coastal sand with concrete aprons and a road
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (x * 7 + z * 3) % 13 === 0 ? "sandDark" : "sand");
  const mx = lv >= 3 ? Math.min(hx - 9, 4) : 0, mz = lv >= 4 ? -Math.round(hz * 0.25) : 0;
  for (let x = mx - 12; x < mx + 12; x++) for (let z = mz - 12; z < mz + 12; z++) if (Math.abs(x) < hx && Math.abs(z) < hz) v.put(x, 0, z, (x + z) % 8 === 0 ? "concrete" : "concrete2");
  for (let x = -hx; x < hx; x++) for (let z = hz - 5; z < hz - 1; z++) v.put(x, 0, z, z === hz - 3 && (x + hx) % 6 < 3 ? "white" : "asphalt");
  for (const x of [mx - 10, mx + 10]) {
    for (let z = mz - 10; z <= mz + 10; z++) v.put(x, 0, z, (z + hz) % 4 < 2 ? "busYellow" : "asphaltDark");
    for (const z of [mz - 10, mz + 10]) {
      v.put(x, 1, z, TOWER);
      v.put(x, 2, z, "#ff9a3c", 0.9);
    }
  }
  if (lv >= 3) {
    v.box(mx - 2, 0, mz + 10, mx + 3, 1, hz - 5, "concreteDark");
    for (let z = mz + 11; z < hz - 5; z += 3) v.put(mx, 0, z, "white");
  }

  if (lv === 1) {
    // prototype hop: a lone ship on a small stand that hops and lands every 20 seconds
    v.box(-6, 1, -6, 7, 3, 7, "concrete");
    part(c, [0, 3, 0], (p) => ship(p, 0, 0, 0, 26), { path: { period: LOOP, keys: [[0, 0, 0, 0, 1], [0.25, 0, 0, 0, 1], [0.45, 0, 26, 0, 1], [0.6, 0, 30, 0, 1], [0.85, 0, 0, 0, 1]] } });
    part(c, [0, 3, 0], (p) => flame(p, 9), { path: { period: LOOP, keys: [[0, 0, 0, 0, 0], [0.25, 0, 0, 0, 1], [0.45, 0, 26, 0, 1], [0.6, 0, 30, 0, 1], [0.85, 0, 0, 0, 0]] } });
    v.box(hx - 6, 1, -hz + 2, hx - 2, 4, -hz + 6, "concreteDark");
    people(c, 3, -hx + 2, hx - 2, hz - 1);
    return;
  }
  const deck = mount(v, mx, mz, 10);
  const bh = 40 + lv * 3, sh = 30 + lv * 2, TH = bh + sh + 6 + (lv >= 4 ? 6 : 0);
  const tx = mx - (R + 10), tz = mz;
  tower(v, tx, tz, TH);
  c.blink(tx, TH + 15, tz, "red");
  // ship quick-disconnect arm
  if (lv >= 3) v.box(tx + 4, bh + 14, tz - 2, mx - R + 1, bh + 16, tz + 3, TOWER2);
  c.smoke(mx + R + 6, 2, mz, "steam");

  if (lv === 2) {
    // static fire: the booster sits on the mount and lights its engines
    booster(v, mx, mz, deck, bh);
    part(c, [mx, deck, mz], (p) => flame(p, 10, 1.2), { path: vis([[0, 0], [0.3, 1], [0.55, 0]]) });
    part(c, [mx, 0, mz], (p) => exhaustCloud(p, 10), { path: vis([[0, 0], [0.32, 1], [0.6, 0]]) });
    chopsticks(v, tx, tz, mx, deck + bh - 6);
    people(c, 4, -hx + 2, hx - 2, hz - 1);
    return;
  }
  const catchY = deck + bh - 6 + 18; // arms ride high above the mount, the booster drops in from above
  chopsticks(v, tx, tz, mx, catchY);
  // the full stack: on the pad, lifts off, accelerates out of sight
  const ascent: [number, number][] = [[0, 0], [0.12, 0], [0.18, 6], [0.24, 26], [0.31, 80], [0.4, 220], [0.42, 260]];
  const stackPath: PathMotion = { period: LOOP, keys: [...ascent.map(([t, y]) => [t, 0, y, 0, t >= 0.42 ? 0 : 1] as [number, number, number, number, number]), [0.999, 0, 260, 0, 0]] };
  part(c, [mx, deck, mz], (p) => { booster(p, 0, 0, 0, bh); ship(p, 0, 0, bh + 3, sh); }, { path: stackPath });
  part(c, [mx, deck, mz], (p) => flame(p, 16, 1.3), { path: { period: LOOP, keys: [[0, 0, 0, 0, 0], [0.12, 0, 0, 0, 1], ...ascent.slice(2).map(([t, y]) => [t, 0, y, 0, t >= 0.42 ? 0 : 1] as [number, number, number, number, number]), [0.999, 0, 260, 0, 0]] } });
  part(c, [mx, 0, mz], (p) => exhaustCloud(p, 11), { path: vis([[0, 0], [0.12, 1], [0.38, 0]]) });
  // the returning booster: appears high, brakes, is caught by the arms, then lowered onto the mount
  const hold = catchY - (deck + bh - 6);
  const back: [number, number, number][] = [[0, 240, 0], [0.5, 240, 0], [0.52, 200, 1], [0.62, 90, 1], [0.72, hold + 14, 1], [0.78, hold, 1], [0.86, hold, 1], [0.97, 0, 1], [0.999, 0, 1]];
  part(c, [mx, deck, mz], (p) => booster(p, 0, 0, 0, bh), { path: { period: LOOP, keys: back.map(([t, y, s]) => [t, 0, y, 0, s]) } });
  part(c, [mx, deck, mz], (p) => flame(p, 9, 0.8), { path: { period: LOOP, keys: back.map(([t, y]) => [t, 0, y, 0, t >= 0.52 && t < 0.78 ? 1 : 0]) } });

  if (lv >= 4) {
    // tank farm and high bay
    const fx = -hx + 6, fz = hz - 12;
    for (let i = 0; i < 3 + (lv - 4); i++) {
      const x = fx + i * 7;
      v.box(x - 2, 1, fz - 2, x + 3, 3, fz + 3, TOWER2);
      sphere(v, x, 5, fz, 3.5, "white");
      v.box(x - 1, 8, fz - 1, x + 2, 10, fz + 2, SS2);
      line(v, [x, 2, fz - 7], [x, 2, fz - 3], i % 2 ? "#cf7554" : "#6da1b7");
    }
    v.box(fx - 2, 1, fz - 8, fx + 19, 3, fz - 6, TOWER2);
    const bx = hx - 13, bz = -hz + 2;
    v.box(bx, 1, bz, bx + 11, 28 + lv * 2, bz + 10, "#c9ced3"); v.box(bx, 28 + lv * 2, bz, bx + 11, 30 + lv * 2, bz + 10, "#9aa3ab");
    for (let y = 2; y < 26; y += 6) v.box(bx + 1, y, bz + 10, bx + 10, y + 1, bz + 11, "#9aa3ab");
    v.box(bx + 3, 1, bz + 10, bx + 8, 24, bz + 11, "#3a3f45");
  }
  if (lv >= 5) {
    // a ship standing on a display stand, plus a crowd on the causeway
    const sx = -hx + 9, sz = hz - 24;
    v.box(sx - 6, 1, sz - 6, sx + 7, 4, sz + 7, "concrete");
    ship(v, sx, sz, 4, sh);
    people(c, 8, -hx + 2, hx - 2, hz - 1);
  } else people(c, 5, -hx + 2, hx - 2, hz - 1);
}

/** Wrap the existing Spaceport: its fifth style is the catch tower. */
const base = DESIGNS.spaceport;
if (base) {
  const original = base.build;
  DESIGNS.spaceport = { ...base, build: (c: Ctx) => (c.variant === 4 ? catchTowerSpaceport(c) : original(c)) };
}
