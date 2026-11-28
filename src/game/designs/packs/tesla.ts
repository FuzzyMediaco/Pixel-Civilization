// Nikola Tesla's inventions at city scale. Every element grows over five levels and has five styles.
import type { Ctx } from "../kit";
import { archway, door, gable, hip, pave, person, ring, tree, bush, flowerBed, hedge, windows } from "../kit";
import { bolt, cylinder, disc, flickerPath, hoverPath, lattice, line, loopPath, meadow, part, people, sphere, style, torus, travelPath, yard } from "./packKit";

type Tone = { base: string; trim: string; copper: string; glow: string; glow2: string; roof: string };
const TONES: [Tone, Tone, Tone, Tone, Tone] = [
  { base: "#a8553a", trim: "stone", copper: "#c8743a", glow: "#e9fbff", glow2: "#8fe8ff", roof: "slate" },
  { base: "#3b3f46", trim: "brass", copper: "#b8902f", glow: "#fff4c2", glow2: "#ffd56a", roof: "#22252a" },
  { base: "#e8e6df", trim: "#c9ccd1", copper: "#d98a4a", glow: "#e9fbff", glow2: "#9fd8ff", roof: "#9aa3ab" },
  { base: "#6b4a30", trim: "#b88a4a", copper: "#a8642e", glow: "#ffe9c2", glow2: "#ffb35a", roof: "#4a3424" },
  { base: "#2a2340", trim: "#6e5bd0", copper: "#c95ad9", glow: "#ffd9ff", glow2: "#c69bff", roof: "#1c1730" },
];

/** A storm of lightning parts that blink in turn. */
function storm(c: Ctx, from: [number, number, number], targets: [number, number, number][], t: Tone, period = 1.6) {
  targets.forEach((to, i) => part(c, from, (v) => bolt(v, [0, 0, 0], [to[0] - from[0], to[1] - from[1], to[2] - from[2]], i * 7 + c.variant + 3, 6, 3, t.glow, t.glow2),
    { path: flickerPath(period + (i % 3) * 0.37, i / targets.length, 0.18) }));
}
/** Resonant coil: former, copper windings, primary spiral, toroid on top. Returns the toroid height. */
function coil(c: Ctx, cx: number, cz: number, y0: number, h: number, r: number, top: number, t: Tone) {
  const v = c.v;
  cylinder(v, cx, cz, y0, y0 + h, r, "#f2e6c8");
  for (let y = y0 + 1; y < y0 + h - 1; y += 2) ring(v, cx, cz, y, y + 1, r + 0.6, r - 0.2, t.copper);
  ring(v, cx, cz, y0, y0 + 2, r + 2.5, r + 1.2, t.copper);
  cylinder(v, cx, cz, y0 + h, y0 + h + 2, 1.5, "steelLight");
  torus(v, cx, y0 + h + 2, cz, top, Math.max(1.2, top * 0.3), c.variant === 4 ? "#d9d2ff" : "#d9dde0");
  return y0 + h + 2;
}

export function teslaCoilTower(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const pad = Math.min(hx, hz) - 2;
  v.box(-pad, 0, -pad, pad, 1, pad, "concrete2");
  const plinth = lv >= 3 ? 4 : 2;
  v.box(-pad + 3, 1, -pad + 3, pad - 3, plinth, pad - 3, t.base);
  v.box(-pad + 2, plinth, -pad + 2, pad - 2, plinth + 1, pad - 2, t.trim);
  if (lv >= 2) for (let x = -pad + 5; x < pad - 4; x += 3) { v.put(x, 2, pad - 3, "glassDark"); if (lv >= 3) v.put(x, 3, pad - 3, "warmGlow", 0.8); }
  const h = [8, 12, 18, 24, 30][lv - 1], r = [1.6, 2, 2.6, 3, 3.4][lv - 1], tor = [3, 4, 5, 6, 8][lv - 1];
  const top = coil(c, 0, 0, plinth + 1, h, r, tor, t);
  // extra satellite coils at high levels
  const sats: [number, number][] = lv >= 4 ? [[-pad + 3, -pad + 3], [pad - 4, -pad + 3], ...(lv >= 5 ? [[-pad + 3, pad - 4], [pad - 4, pad - 4]] as [number, number][] : [])] : [];
  for (const [x, z] of sats) coil(c, x, z, plinth + 1, 8, 1.2, 2.5, t);
  // ground rods
  const rods: [number, number, number][] = [];
  const n = [2, 3, 4, 6, 8][lv - 1];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4, x = Math.round(Math.cos(a) * (pad + 0.5)), z = Math.round(Math.sin(a) * (pad + 0.5));
    cylinder(v, x, z, 1, 7, 0.6, "steelDark"); sphere(v, x, 8, z, 1, "steelLight"); rods.push([x, 9, z]);
  }
  storm(c, [0, top, 0], rods, t);
  if (lv >= 3) storm(c, [0, top + 2, 0], [[0, top + 10, 0], [4, top + 8, -3]], t, 2.3);
  for (const [x, z] of sats) storm(c, [x, plinth + 12, z], [[x + (x > 0 ? 4 : -4), 9, z]], t, 1.9);
  if (lv >= 2) people(c, Math.min(6, lv + 1), -pad + 2, pad - 2, pad + 1 < hz ? pad + 1 : hz - 1);
}

export function wardenclyffeTower(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const wood = style(c, ["#9a6b3e", "#5d6670", "#e8dcc4", "#a8302a", "#7fd0ff"]);
  // brick lab along the front
  const lw = Math.min(hx - 2, 6 + lv * 2), lz = hz - 2;
  if (lv >= 2) {
    v.box(-hx + 2, 1, lz - 9, -hx + 2 + lw * 2 - 4, 8, lz, t.base); v.box(-hx + 1, 8, lz - 10, -hx + 3 + lw * 2 - 4, 9, lz + 1, t.trim);
    hip(v, -hx + 1, 9, lz - 10, -hx + 3 + lw * 2 - 4, lz + 1, t.roof);
    for (let x = -hx + 4; x < -hx + lw * 2 - 4; x += 4) archway(v, x, 1, lz - 1, lz, 2, 5, t.trim);
    cylinder(v, -hx + 4, lz - 6, 9, 16 + lv, 1.4, t.base); c.smoke(-hx + 4, 17 + lv, lz - 6, "steam");
  } else v.box(-4, 1, lz - 5, 2, 5, lz, "woodLight");
  // tower
  const tx = Math.max(-hx + 8, hx - 9), tz = Math.max(-hz + 8, -2);
  const H = [14, 22, 30, 36, 40][lv - 1];
  const base = Math.min(7, 3 + lv);
  v.box(tx - base, 0, tz - base, tx + base + 1, 2, tz + base + 1, t.trim);
  for (const x of [tx - base, tx + base]) for (const z of [tz - base, tz + base]) v.box(x - 1, 1, z - 1, x + 2, 4, z + 2, "stone");
  if (lv >= 3) {
    pave(v, -hx + 2, tz + 1, tx - base, tz + 4, "path2");
    pave(v, -hx + 2, tz + 1, -hx + 5, lz - 9, "path2");
    for (let x = -hx + 5; x < tx - base - 2; x += 4) {
      v.box(x - 1, 1, tz - 4, x + 2, 3, tz - 1, "steelDark");
      for (let y = 3; y < 7; y++) cylinder(v, x, tz - 3, y, y + 1, y % 2 ? 1.5 : 0.8, t.copper);
    }
  }
  lattice(v, tx, tz, 2, H - 1, base, Math.max(2, lv - 1), wood, 4);
  if (lv >= 3) {
    const R = [0, 0, 7, 9.5, 11.5][lv - 1];
    for (let y = 0; y < 6; y++) { const r = R - y * y * (R / 30); ring(v, tx, tz, H + 1 + y, H + 2 + y, r, 0, y % 2 ? t.copper : "#e09455"); }
    v.box(tx - 3, H, tz - 3, tx + 4, H + 1, tz + 4, wood);
    sphere(v, tx, H + 7, tz, 2, t.copper);
    // broadcasting arcs
    storm(c, [tx, H + 9, tz], [[tx + 9, H + 16, tz + 7], [tx - 10, H + 14, tz - 8], [tx + 2, H + 19, tz - 10]], t, 2.1);
  } else {
    line(v, [tx, H, tz], [tx, H + 6, tz], wood);
    part(c, [tx, H + 6, tz], (p) => {
      line(p, [-2, 0, 0], [2, 0, 0], t.copper);
      p.put(-2, 0, 0, t.glow2, 0.5);
      p.put(2, 0, 0, t.glow2, 0.5);
    }, { axis: "y", speed: 1.2 });
  }
  if (lv >= 4) { pave(v, -hx + 2, lz + 1 < hz ? lz : lz - 1, hx - 2, hz, "path"); people(c, 5, -hx + 3, hx - 3, hz - 1); }
  if (lv >= 5) for (const [x, z] of [[-hx + 2, -hz + 2], [hx - 3, hz - 3]]) tree(v, x, 1, z, "round", 1.2, x);
}

export function teleforceBattery(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  const ground = style(c, ["concreteDark", "sandDark", "snow", "#5a4636", "#2a2340"]);
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (x + z) % 7 ? ground : "concrete");
  const w = Math.min(hx, hz) - 1;
  v.box(-w, 1, -w, w, 3, w, "concreteDark"); ring(v, 0, 0, 3, 4, w, w - 1, "hazard");
  // capacitor banks along the back
  const caps = 2 + lv;
  for (let i = 0; i < caps; i++) { const x = -w + 3 + i * Math.max(3, Math.floor((2 * w - 6) / caps)); if (x > w - 2) break;
    cylinder(v, x, -w + 3, 3, 9 + lv, 1.2, "#e8e4d8"); for (let y = 4; y < 9 + lv; y += 2) ring(v, x, -w + 3, y, y + 1, 1.7, 1.1, t.copper);
    part(c, [x, 10 + lv, -w + 3], (p) => sphere(p, 0, 0, 0, 1, t.glow2, 2), { path: flickerPath(1.2, i / caps, 0.4) }); }
  const turrets: [number, number][] = lv >= 4 ? [[-w / 2, 2], [w / 2, 2]] : [[0, 1]];
  turrets.forEach(([cx, cz], k) => {
    const X = Math.round(cx), Z = Math.round(cz), R = 3 + lv;
    cylinder(v, X, Z, 3, 9 + lv, R, "steelDark"); ring(v, X, Z, 8 + lv, 9 + lv, R + 0.4, R - 1, t.trim);
    const top = 9 + lv;
    // rotating turret head with barrel and beam
    part(c, [X, top, Z], (p) => {
      cylinder(p, 0, 0, 0, 4, R - 2, "steel");
      sphere(p, 0, 6, 0, R - 2, "#3d4650");
      sphere(p, 0, 7, 0, Math.max(1.5, R - 4), t.glow2, 1.5);
      const len = 6 + lv * 3;
      for (let i = 0; i < len; i++) { const y = 7 + Math.round(i * 0.7), z = 2 + i; p.box(-2, y - 2, z, 2, y + 2, z + 1, i % 4 === 0 ? t.copper : "steelDark"); }
    }, { axis: "y", speed: k ? -0.25 : 0.25 });
    part(c, [X, top, Z], (p) => {
      const len = 6 + lv * 3;
      for (let i = len; i < len + 22; i++) { const y = 7 + Math.round(i * 0.7), z = 2 + i; p.box(-1, y - 1, z, 1, y + 1, z + 1, t.glow2, 2.5); }
    }, { axis: "y", speed: k ? -0.25 : 0.25, path: flickerPath(4.5, k * 0.5, 0.22) });
    storm(c, [X, top + 6, Z], [[X + R + 3, 4, Z + 4], [X - R - 3, 4, Z + 3]], t, 1.4);
  });
  if (lv >= 2) for (let i = 0; i < Math.min(6, lv + 1); i++) person(v, -w + 2 + i * 3, 4, w - 2, "oliveDrab");
}

export function niagaraStation(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const stone = style(c, ["limestone", "#a8553a", "granite", "marble", "#6f9a86"]);
  // river and falls on the right edge
  const rx = hx - 6;
  const riverBank = c.variant === 3 ? "limestone" : stone;
  v.box(rx, 0, -hz, hx, 1, hz, "waterDeep");
  v.box(rx, 1, -hz, hx, 6 + lv * 2, -hz + 3, "stone");
  for (let x = rx; x < hx; x++) for (let y = 1; y < 6 + lv * 2; y++) v.put(x, y, -hz + 3, (x + y) % 3 ? "water" : "foam");
  for (let z = -hz + 5; z < hz; z++) {
    v.put(rx - 1, 1, z, riverBank);
    v.put(rx + 1 + (z + hz) % 4, 0, z, (z + hz) % 5 ? "water" : "foam");
  }
  for (let k = 0; k < 4; k++) part(c, [rx + 1 + k, 6 + lv * 2, -hz + 4], (p) => { for (let y = 0; y < 3; y++) p.put(0, -y, 0, "foam"); },
    { path: travelPath(1.1, k / 4, [0, -(4 + lv * 2), 1]) });
  // power house
  const x0 = -hx + 2, x1 = rx - 2, z0 = -hz + 4, z1 = Math.min(hz - 4, z0 + 8 + lv * 2);
  const H = [5, 8, 11, 13, 15][lv - 1];
  v.box(x0, 1, z0, x1, H, z1, stone); v.box(x0 - 1, H, z0 - 1, x1 + 1, H + 1, z1 + 1, "marbleShade");
  gable(v, x0 - 1, H + 1, z0 - 1, x1 + 1, z1 + 1, "x", t.roof);
  for (let x = x0 + 3; x < x1 - 2; x += 5) archway(v, x, 2, z1 - 1, z1, 3, H - 4, "marbleShade");
  archway(v, Math.round((x0 + x1) / 2), 1, z1 - 1, z1, 4, H - 3, "brass");
  // generators turning inside the doors
  if (lv >= 2) part(c, [Math.round((x0 + x1) / 2), 3, z1 - 3], (p) => disc(p, 0, 0, 0, 2.5, "z", "#3d6b8f", 0, 2), { axis: "z", speed: 3 });
  // flume from river into the hall
  for (let x = x1; x < rx; x++) v.put(x, 1, z0 + 2, "water");
  // transmission towers out front
  if (lv >= 3) {
    const tz = Math.min(hz - 2, z1 + 3);
    const tw = [x0 + 3, ...(lv >= 4 ? [Math.round((x0 + x1) / 2)] : []), x1 - 3];
    for (const x of tw) { lattice(v, x, tz, 1, 10 + lv * 2, 2, 1, "steel", 3); v.box(x - 4, 9 + lv * 2, tz, x + 5, 10 + lv * 2, tz + 1, "steel"); }
    line(v, [x0, 8 + lv * 2, tz], [x1, 8 + lv * 2, tz], "charcoal");
  }
  pave(v, x0 + 1, z1, x1 - 1, Math.min(hz, z1 + 5), "path");
  if (lv >= 4) {
    const bridge = Math.min(hz - 3, z1 + 6);
    v.box(rx - 3, 1, bridge - 1, hx, 2, bridge + 2, "woodLight");
    for (let x = rx - 3; x < hx; x++) for (const z of [bridge - 1, bridge + 1]) {
      v.put(x, 3, z, riverBank);
      if ((x - rx) % 3 === 0) v.put(x, 2, z, riverBank);
    }
  }
  v.put(Math.round((x0 + x1) / 2), H - 2, z1, "warmGlow", 1);
  if (lv >= 4) people(c, 4, x0 + 1, x1 - 1, hz - 1);
}

export function bladelessTurbineHall(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const frame = style(c, ["#5d7f8f", "#3d3d3d", "#e8ecef", "#8a4b2a", "#c0c6cc"]);
  const w = hx - 2, d = hz - 2, H = [10, 12, 16, 18, 20][lv - 1];
  for (const x of [-w, w - 1]) for (const z of [-d, d - 1]) v.box(x, 1, z, x + 1, H, z + 1, frame);
  for (let z = -d; z < d; z += 6) v.box(-w, H, z, w, H + 1, z + 1, frame);
  v.box(-w, H, -d, -w + 1, H + 1, d, frame); v.box(w - 1, H, -d, w, H + 1, d, frame);
  const rotors = lv >= 4 ? 2 : 1;
  for (let k = 0; k < rotors; k++) {
    const z = rotors === 1 ? 0 : (k ? Math.round(d / 2) : -Math.round(d / 2)), R = [3.5, 4, 5, 5, 6][lv - 1], L = [4, 6, 8, 8, 10][lv - 1];
    v.box(-L - 3, 1, z - 3, -L - 1, Math.round(R) + 3, z + 3, "steelDark"); v.box(L + 1, 1, z - 3, L + 3, Math.round(R) + 3, z + 3, "steelDark");
    part(c, [0, Math.round(R) + 2, z], (p) => {
      for (let x = -L; x <= L; x += 2) disc(p, x, 0, 0, R, "x", c.variant === 4 ? "#b9f2ff" : x % 4 === 0 ? "chrome" : "steelLight", c.variant === 4 ? 0.6 : 0, 1);
      line(p, [-L - 2, 0, 0], [L + 2, 0, 0], t.copper, 0, 1);
    }, { axis: "x", speed: 4 + lv });
  }
  // steam pipes and stack
  const sx = w - 3, sz = -d + 3;
  cylinder(v, sx, sz, 1, H + 8 + lv * 2, 1.8, t.base); c.smoke(sx, H + 9 + lv * 2, sz, "steam");
  line(v, [sx - 2, H - 2, sz], [-2, H - 2, sz], "copper", 0, 1);
  if (lv >= 3) { v.box(-w + 1, 1, d - 4, -w + 7, 5, d - 1, "glassDark"); v.box(-w + 1, 5, d - 4, -w + 7, 6, d - 1, frame); }
  people(c, Math.min(4, lv), -w + 2, w - 2, d);
}

export function oscillatorLab(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const w = hx - 2, d = hz - 2, H = [5, 8, 10, 12, 14][lv - 1];
  const wall = style(c, ["#a8553a", "#f1ede4", "#5a5f66", "#d9b98a", "#7fa28a"]);
  v.box(-w, 1, -d, w, H - 1, d, wall);
  v.box(-w - 1, H - 1, -d - 1, w + 1, H + 1, d + 1, t.trim);
  windows(c, -w, 2, -d, w, H - 1, d, { col: "glassDark", stepH: 3 });
  door(v, 0, 1, d, "woodDark", 2, 4);
  // oscillator piston: shakes up and down
  const pr = [1.5, 2, 2.5, 3, 3.5][lv - 1], ph = [4, 5, 6, 7, 8][lv - 1];
  for (const x of [-w + 1, w - 2]) {
    v.box(x - 1, 1, d - 3, x + 2, H + 1, d + 1, wall);
    v.box(x - 1, H + 1, d - 3, x + 2, H + 2, d + 1, t.trim);
  }
  if (lv >= 3) for (const x of [-w + 2, w - 2]) {
    v.box(x - 2, H + 1, -d + 2, x + 3, H + 2, d - 4, "steelDark");
    for (let z = -d + 3; z < d - 4; z += 2) v.box(x - 1, H + 2, z, x + 2, H + 3, z + 1, t.glow2, 0.3);
  }
  v.box(-Math.ceil(pr) - 1, H + 1, -Math.ceil(pr) - 1, Math.ceil(pr) + 2, H + 3, Math.ceil(pr) + 2, "steelDark");
  part(c, [0, H + 3, 0], (p) => {
    cylinder(p, 0, 0, 0, ph, pr, t.copper === "#c95ad9" ? "#c95ad9" : "brass");
    for (let y = 1; y < ph; y += 2) ring(p, 0, 0, y, y + 1, pr + 0.6, pr - 0.2, "copper");
    cylinder(p, 0, 0, ph, ph + 2, pr + 1.5, "steel");
  }, { path: { period: 0.35, keys: [[0, 0, 0, 0, 1], [0.5, 0, 1, 0, 1]] } });
  // shake lines and cracks
  for (let i = 0; i < lv + 1; i++) { const x = -w - 1 + ((i * 5) % (2 * w + 2)), z = d + 1 < hz ? d + 1 : d; v.put(x, 0, z, "#6b5a49"); v.put(x + 1, 0, z, "#6b5a49"); }
  part(c, [w + 1, H + 4, 0], (p) => { for (let y = 0; y < 4; y += 2) p.put(0, y, 0, "white"); }, { path: flickerPath(0.5, 0, 0.5) });
  part(c, [-w - 1, H + 4, 0], (p) => { for (let y = 0; y < 4; y += 2) p.put(0, y, 0, "white"); }, { path: flickerPath(0.5, 0.5, 0.5) });
  if (lv >= 3) c.smoke(0, H + ph + 4, 0, "steam");
  if (lv >= 4) { cylinder(v, w - 2, -d + 2, H + 1, H + 8, 1, wall); storm(c, [w - 2, H + 9, -d + 2], [[w + 2, 2, -d + 4]], t); }
}

export function radioBoatPond(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const edge = style(c, ["stone", "#e8dcc4", "concrete", "#d98aa0", "#3d3f66"]);
  const px = hx - 3, pz0 = -hz + 2, pz1 = hz - 6;
  for (let x = -px; x < px; x++) for (let z = pz0; z < pz1; z++) v.put(x, 0, z, (x * 3 + z) % 9 ? "waterDeep" : "water");
  for (let x = -px - 1; x <= px; x++) { v.put(x, 1, pz0 - 1, edge); v.put(x, 1, pz1, edge); }
  for (let z = pz0 - 1; z <= pz1; z++) { v.put(-px - 1, 1, z, edge); v.put(px, 1, z, edge); }
  // boats circle the pond
  const boats = [1, 1, 2, 3, 4][lv - 1], rx = px - 4, rz = Math.max(2, (pz1 - pz0) / 2 - 3), cz = Math.round((pz0 + pz1) / 2);
  const hull = style(c, ["#2f4f7a", "#c0392b", "#2c3e50", "#1e8449", "#6c3483"]);
  for (let b = 0; b < boats; b++) {
    const pts: [number, number, number][] = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16 + b / boats) * Math.PI * 2; pts.push([Math.round(Math.cos(a) * (rx - 2)), 0, Math.round(Math.sin(a) * rz)]); }
    part(c, [0, 1, cz], (p) => {
      p.box(-4, 0, -2, 3, 2, 2, hull); p.box(3, 0, -1, 5, 2, 1, hull);
      p.box(-3, 2, -1, 2, 3, 1, "#d8d2c0"); line(p, [-1, 3, 0], [-1, 8, 0], "brass"); p.put(-1, 9, 0, t.glow2, 2);
    }, { path: loopPath(16, 0, pts) });
  }
  // control kiosk with radio mast
  const kz = hz - 3;
  v.box(-5, 1, kz - 2, 3, 6, kz + 2, "woodLight"); gable(v, -6, 6, kz - 3, 4, kz + 3, "x", style(c, ["red", "#2e6b4f", "#3d4650", "#d98aa0", "#6e5bd0"]));
  const mh = 6 + lv * 3; lattice(v, -1, kz, 7, mh, 1, 0, "brass", 3);
  part(c, [-1, 7 + mh, kz], (p) => { sphere(p, 0, 0, 0, 1, t.glow2, 2); }, { path: flickerPath(1, 0, 0.5) });
  if (lv >= 2) people(c, 3 + lv, -hx + 2, hx - 2, hz - 1);
  if (lv >= 3) { tree(v, hx - 2, 1, hz - 2, "round", 1, 2); tree(v, -hx + 1, 1, -hz + 1, "round", 1, 5); }
  if (lv >= 4) for (let x = -px + 2; x < px - 2; x += 6) { v.box(x, 1, pz1 + 1, x + 1, 5, pz1 + 2, "iron"); v.put(x, 5, pz1 + 1, "warmGlow", 1); }
  if (lv >= 5) { for (let x = -3; x < 4; x++) for (let z = pz1; z < pz1 + 3; z++) v.put(x, 1, z - 4, "wood"); }
}

export function wirelessLightGarden(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const cols = style(c, [["#7ff0ff", "#b6ff7a", "#c69bff"], ["#ff9a3c", "#ffd56a", "#ff6f91"], ["#7fffd4", "#b6ff7a", "#e9fbff"], ["#ff7ad9", "#7ff0ff", "#ffd56a"], ["#c69bff", "#7a5cff", "#ff7ad9"]] as const);
  pave(c.v, -2, -hz, 2, hz, "path"); pave(c.v, -hx, -2, hx, 2, "path");
  const fr = 2 + lv;
  cylinder(v, 0, 0, 1, 3, fr, "marble"); cylinder(v, 0, 0, 2, 3, fr - 1, "water"); cylinder(v, 0, 0, 3, 8, 0.8, "marble");
  const tone = style(c, TONES);
  coil(c, 0, 0, 8, 3 + lv, 1, 2 + lv * 0.4, tone);
  // tube lamps (pulse on and off in waves)
  const ring1 = 4 + lv * 2, n = 4 + lv * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.round(Math.cos(a) * Math.min(hx - 2, ring1)), z = Math.round(Math.sin(a) * Math.min(hz - 2, ring1));
    v.put(x, 1, z, "steelDark");
    const col = cols[i % 3];
    for (let y = 2; y < 7; y++) v.put(x, y, z, col, 1.2);
    part(c, [x, 7, z], (p) => { p.put(0, 0, 0, "white", 3); p.put(0, 1, 0, col, 3); }, { path: flickerPath(2.4, i / n, 0.5) });
  }
  if (lv >= 3) for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { const y = 9 - Math.round(i * i / 4); v.put(i, y, s * Math.min(hz - 3, 8), cols[0], 1.5); v.put(s * Math.min(hx - 3, 8), y, i, cols[1], 1.5); }
  if (lv >= 2) { flowerBed(c, -hx + 1, -hz + 1, -3, -3); flowerBed(c, 3, 3, hx - 1, hz - 1); }
  if (lv >= 4) { hedge(v, 3, -hz + 1, hx - 1, -hz + 3); hedge(v, -hx + 1, hz - 3, -3, hz - 1); }
  storm(c, [0, 12 + lv, 0], [[3, 15 + lv, 2], [-3, 14 + lv, -2]], tone, 2.8);
  people(c, Math.min(6, 2 + lv), -hx + 3, hx - 3, 3);
}

export function coloradoSpringsLab(c: Ctx) {
  const v = c.v, t = style(c, TONES), lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c, style(c, ["grass", "grass", "grass2", "sandDark", "grass2"]));
  const barn = style(c, ["#b88a5a", "#a8302a", "#9aa3ab", "#b88a5a", "#3d3f66"]), barn2 = style(c, ["#a87a4c", "#8f2620", "#87909a", "#a87a4c", "#2c2e50"]);
  for (let x = -hx + 1; x < hx - 1; x += 2) { v.put(x, 1, hz - 1, "woodLight"); v.put(x, 2, hz - 1, "woodLight"); }
  const w = Math.min(hx - 3, 4 + lv * 2), d = Math.min(hz - 4, 4 + lv * 2), H = [4, 7, 8, 9, 10][lv - 1];
  if (c.variant === 3) v.box(-w - 1, 1, -d - 1, w + 1, 3, d + 1, "stone");
  v.box(-w, 1, -d, w, H, d, barn); for (let x = -w; x < w; x += 2) for (let y = 1; y < H; y++) v.put(x, y, d - 1, barn2);
  gable(v, -w - 1, H, -d - 1, w + 1, d + 1, "x", "#6b4a30");
  v.box(-2, 1, d - 1, 2, 6, d, "woodDark");
  if (lv >= 2) {
    const mast = [0, 14, 22, 30, 36][lv - 1];
    lattice(v, 0, 0, H + 2, Math.min(mast, 18), 2, 1, "#7a5232", 3);
    line(v, [0, H + 2, 0], [0, H + 2 + mast, 0], "#7a5232");
    const R = [0, 1.5, 2, 2.5, 3][lv - 1];
    sphere(v, 0, H + 4 + mast, 0, R, t.copper);
    const top: [number, number, number] = [0, H + 4 + mast, 0];
    storm(c, top, ([[hx - 2, H + mast - 6, hz - 4], [-hx + 2, H + mast - 3, -hz + 4], [4, top[1] + 9, 6], [-6, top[1] + 7, 3]] as [number, number, number][]).slice(0, lv), t, 1.3);
  } else {
    line(v, [0, H + 1, 0], [0, H + 7, 0], t.copper);
    v.put(0, H + 8, 0, t.glow2, 0.5);
    storm(c, [0, H + 8, 0], [[3, H + 11, -1]], t, 3.2);
  }
  for (let i = 0; i < lv; i++) tree(v, (i % 2 ? 1 : -1) * (hx - 2), 1, -hz + 2 + i * 4, "pine", 1, i);
  if (lv >= 4) { v.box(hx - 6, 1, -hz + 1, hx - 2, 4, -hz + 5, "woodLight"); c.smoke(hx - 4, 5, -hz + 3); }
}

export function flivverAerodrome(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const body = style(c, ["#d9534f", "#2f4f7a", "#c0c6cc", "#c9a56a", "#2e6b4f"]), wing = style(c, ["cream", "white", "#e8ecef", "#f4e4c1", "cream"]);
  if (lv >= 2) {
    const route = Math.min(4, hx - 3);
    pave(v, -route, -hz + 2, route + 1, hz - 2, "asphalt");
    for (let z = -hz + 3; z < hz - 3; z += 5) v.box(0, 0, z, 1, 1, z + 2, wing);
    const apron = hz - 9;
    pave(v, lv >= 3 ? -hx + 7 : 0, apron, hx - 6, apron + 3, "concrete");
    if (lv >= 4) for (const x of [-route - 1, route + 1]) for (let z = -hz + 3; z < hz - 3; z += 5) v.put(x, 1, z, "warmGlow", 0.8);
  }
  // hangar
  if (lv >= 2) {
    const hw = Math.min(hx - 2, 8 + lv), x0 = -hx + 1;
    v.box(x0, 1, -hz + 1, x0 + hw, 8, -hz + 10, "#c9c2ad");
    for (let x = x0; x < x0 + hw; x++) { const h = 8 + Math.round(3 * Math.sin(((x - x0) / hw) * Math.PI)); v.box(x, 8, -hz + 1, x + 1, h, -hz + 10, "#9aa8ad"); }
    v.box(x0 + 2, 1, -hz + 10, x0 + hw - 2, 7, -hz + 11, "steelDark");
  }
  // pads
  const pads: [number, number][] = [[hx - 7, hz - 7], ...(lv >= 3 ? [[-hx + 7, hz - 7]] as [number, number][] : []), ...(lv >= 4 ? [[hx - 7, -hz + 14 > hz - 7 ? 0 : -hz + 14]] as [number, number][] : [])];
  pads.forEach(([x, z], i) => {
    cylinder(v, x, z, 1, 2, 5.5, "concreteDark"); ring(v, x, z, 1, 2, 5.5, 4.6, "busYellow");
    // flivver: rises off the pad, hovers, flies a lap and lands
    part(c, [x, 2, z], (p) => {
      cylinder(p, 0, 0, 0, 9, 1.5, body); sphere(p, 0, 9, 0, 1.5, body);
      p.box(-6, 5, 0, 7, 6, 1, wing); p.box(-1, 1, -4, 2, 2, 5, wing);
      p.put(0, 10, 0, "steelDark"); p.put(0, 7, 2, "glass");
    }, { path: { period: 16, offset: i / 3, keys: [[0, 0, 0, 0, 1], [0.15, 0, 0, 0, 1], [0.3, 0, 14, 0, 1], [0.45, -6, 18, -6, 1], [0.6, 6, 18, -8, 1], [0.75, 0, 14, 0, 1], [0.9, 0, 0, 0, 1]] } });
    part(c, [x, 13, z], (p) => p.box(-3, 0, 0, 4, 1, 1, "steelLight"), { axis: "y", speed: 14, path: { period: 16, offset: i / 3, keys: [[0, 0, 0, 0, 1], [0.15, 0, 0, 0, 1], [0.3, 0, 14, 0, 1], [0.45, -6, 18, -6, 1], [0.6, 6, 18, -8, 1], [0.75, 0, 14, 0, 1], [0.9, 0, 0, 0, 1]] } });
  });
  // windsock and tower
  line(v, [hx - 2, 1, -hz + 2], [hx - 2, 9, -hz + 2], "white"); v.box(hx - 2, 8, -hz + 3, hx - 1, 9, -hz + 7, "orange");
  if (lv >= 5) { cylinder(v, 0, -hz + 4, 1, 16, 2, "white"); v.box(-3, 16, -hz + 1, 4, 19, -hz + 8, "glass"); v.box(-3, 19, -hz + 1, 4, 20, -hz + 8, body); c.blink(0, 21, -hz + 4); }
  people(c, Math.min(5, lv + 1), -hx + 3, hx - 3, hz - 1);
}

export const TESLA_BUILDERS: Record<string, (c: Ctx) => void> = {
  tesla_coil_tower: teslaCoilTower,
  wardenclyffe_tower: wardenclyffeTower,
  teleforce_battery: teleforceBattery,
  niagara_ac_station: niagaraStation,
  tesla_turbine_hall: bladelessTurbineHall,
  oscillator_lab: oscillatorLab,
  teleautomaton_pond: radioBoatPond,
  wireless_light_garden: wirelessLightGarden,
  colorado_springs_lab: coloradoSpringsLab,
  flivver_aerodrome: flivverAerodrome,
};
// keep unused helpers referenced for tree-shaking clarity
void hoverPath; void bush;
