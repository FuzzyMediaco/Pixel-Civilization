// Ten waste-management elements, from the dirty-but-cheap ocean barge to the orbital trash launcher.
import type { PixelVox } from "../../voxelCore";
import type { Ctx } from "../kit";
import { car, gable, person, ring, truck } from "../kit";
import { blob, cylinder, flickerPath, lattice, line, loopPath, meadow, part, people, sphere, style, travelPath, yard } from "./packKit";

const TRASH = ["#7a6a4f", "#5d6a40", "#a8642e", "#c9c2ad", "#3a3f45", "#d9443a", "#2f6fb0", "#f2b632", "#e8e4d8"];
const junk = (x: number, y: number, z: number) => TRASH[Math.abs(x * 7 + y * 13 + z * 5) % TRASH.length];
/** A lumpy pile of trash. */
function trashPile(v: PixelVox, cx: number, cz: number, y0: number, r: number, h: number) {
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
    const d = Math.hypot(x, z) / r; if (d > 1) continue;
    const top = Math.round(h * (1 - d * d) + ((x * 3 + z * 5) % 3) * 0.4);
    for (let y = 0; y < top; y++) v.put(cx + x, y0 + y, cz + z, junk(x, y, z));
  }
}
/** A trash bit that tumbles along a path. */
function bits(p: PixelVox, n = 3) { for (let i = 0; i < n; i++) p.put(i % 2, -Math.floor(i / 2), i % 3 === 0 ? 1 : 0, TRASH[(i * 3) % TRASH.length]); }

export function oceanTrashBarge(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  const hull = style(c, ["#8f3b1f", "#5a5f66", "#5f86a8", "#d9a62e", "#4f6a40"]);
  // land at the back (-z), sea toward the front (+z)
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, z < -hz + 5 ? "concrete2" : (x + z) % 5 ? "waterDeep" : "water");
  for (let x = -hx; x < hx; x++) v.box(x, 0, -hz + 5, x + 1, 2, -hz + 6, x % 4 ? "concrete" : hull);
  // trash heap on shore
  trashPile(v, -hx + 6, -hz + 2, 1, 4, 3 + lv);
  // pier/conveyor out over the water
  const len = Math.min(2 * hz - 8, 8 + lv * 3), py = 6 + lv;
  for (let z = -hz + 3; z < -hz + 3 + len; z++) { v.box(-2, py, z, 3, py + 1, z + 1, z % 3 ? "steelDark" : hull); if (z % 4 === 0) { v.box(-2, 1, z, -1, py, z + 1, "steel"); v.box(2, 1, z, 3, py, z + 1, "steel"); } }
  line(v, [-2, 1, -hz + 3], [-2, py, -hz + 3], "steel");
  // trash riding the conveyor, then falling into the sea
  const end = -hz + 3 + len;
  for (let k = 0; k < 6; k++) part(c, [0, py + 1, -hz + 3], (p) => bits(p), { path: { period: 6, offset: k / 6, linear: true, keys: [[0, 0, 0, 0, 1], [0.6, 0, 0, len, 1], [0.66, 0, -1, len + 2, 1], [0.8, 0, -py + 1, len + 3, 1], [0.82, 0, -py + 1, len + 3, 0], [0.999, 0, -py + 1, len + 3, 0]] } });
  // splash rings where it lands
  part(c, [0, 1, end + 3], (p) => { ring(p, 0, 0, 0, 1, 2.5, 1.5, "foam"); }, { path: flickerPath(1, 0.8, 0.4) });
  // barges with trash, bobbing
  const barges = [0, 1, 1, 2, 3][lv - 1];
  for (let b = 0; b < barges; b++) {
    const bx = (b % 2 ? -1 : 1) * Math.round(hx * 0.5), bz = Math.min(hz - 6, -hz + 12 + b * 9);
    part(c, [bx, 1, bz], (p) => { p.box(-6, 0, -3, 7, 3, 4, hull); p.box(-5, 3, -2, 6, 4, 3, "#3a3f45"); trashPile(p, 0, 0, 3, 3, 3); }, { path: { period: 4 + b, keys: [[0, 0, 0, 0, 1], [0.5, 0, 1, 0, 1]] } });
  }
  // gulls circling
  part(c, [0, 14 + lv, end - 2], (p) => { for (const [x, z] of [[6, 0], [-5, 3], [2, -6]]) { p.put(x, 0, z, "white"); p.put(x + 1, 0, z, "white"); } }, { axis: "y", speed: 0.9 });
  if (lv >= 3) { v.box(hx - 8, 1, -hz + 1, hx - 2, 6, -hz + 5, "#c9c2ad"); v.box(hx - 8, 6, -hz + 1, hx - 2, 7, -hz + 5, hull); }
  if (lv >= 4) truck(v, -hx + 12, 1, -hz + 2, "x", "#7a6a4f", hull);
}

export function orbitalTrashLauncher(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const s = style(c, [{ a: "white", b: "#2f6fb0" }, { a: "#ff7a3c", b: "#3a3f45" }, { a: "#9aa3ab", b: "#5a5f66" }, { a: "#d9443a", b: "cream" }, { a: "#6c3483", b: "#c69bff" }] as const);
  // inclined mass-driver rail rising toward -z
  const L = [14, 22, 30, 36, 42][lv - 1], H = [8, 14, 22, 30, 38][lv - 1], x0 = 0, z0 = hz - 6;
  for (let i = 0; i <= L; i++) {
    const z = z0 - Math.round((i / L) * (2 * hz - 12)), y = 2 + Math.round((i / L) * H);
    v.box(x0 - 2, y, z, x0 + 3, y + 1, z + 1, s.b); v.put(x0 - 2, y + 1, z, "steelLight"); v.put(x0 + 2, y + 1, z, "steelLight");
    if (i % 3 === 0) ring(v, x0, z, y - 1, y + 3, 3.5, 2.6, i % 6 === 0 ? "#7ff0ff" : s.a, i % 6 === 0 ? 1.2 : 0);
    if (i % 6 === 0) v.box(x0, 1, z, x0 + 1, y, z + 1, "steelDark");
  }
  const topZ = z0 - (2 * hz - 12), topY = 2 + H;
  // loader building with trash going in
  v.box(-hx + 2, 1, hz - 10, -4, 8, hz - 2, s.a); v.box(-hx + 2, 8, hz - 10, -4, 9, hz - 2, s.b);
  if (lv >= 2) {
    const edge = -hx + 4;
    for (let x = edge; x < -5; x += 3) v.box(x, 4, hz - 2, x + 2, 7, hz - 1, "glassDark");
    v.clear(-8, 1, hz - 9, -4, 5, hz - 3);
    for (let x = -9; x <= -2; x++) v.put(x, 0, z0 + 2, x % 2 ? "busYellow" : "asphaltDark");
    for (let z = z0, end = -hz + 6; z >= end; z -= 4) {
      v.put(5, 1, z, "steelDark");
      v.put(5, 2, z, "#7ff0ff", 0.7);
    }
  }
  trashPile(v, -hx + 6, hz - 14, 1, 3, 3);
  // capsule fired up the rail and into the sky, with a glow trail
  const capsule = (p: PixelVox) => { p.box(-1, 0, -2, 2, 2, 2, s.a); p.put(0, 2, 0, "#7ff0ff", 2); p.box(-1, 0, 2, 2, 2, 3, "#ff9a3c", 2); };
  const shots = lv >= 4 ? 2 : 1;
  for (let k = 0; k < shots; k++) part(c, [x0, 3, z0], capsule, { path: { period: 5, offset: k / shots, linear: true, keys: [[0, 0, 0, 0, 1], [0.12, 0, 0, 0, 1], [0.45, 0, H, topZ - z0, 1], [0.75, 0, H + 60, topZ - z0 - 40, 1], [0.76, 0, H + 60, topZ - z0 - 40, 0], [0.999, 0, 0, 0, 0]] } });
  part(c, [x0, topY + 1, topZ], (p) => { for (let i = 0; i < 6; i++) p.box(-1, i, -i - 1, 2, i + 1, -i, i < 2 ? "#fff3c4" : "#ff9a3c", 3); }, { path: flickerPath(5, 0.42, 0.12) });
  if (lv >= 3) { lattice(v, x0 + 7, topZ + 2, 1, topY + 4, 2, 1, "steel", 4); c.blink(x0 + 7, topY + 5, topZ + 2, "red"); }
  if (lv >= 4) for (let i = 0; i < 3; i++) cylinder(v, hx - 5, -hz + 5 + i * 6, 1, 10, 2.5, "#e8ebee");
  c.smoke(x0, 2, z0 + 2, "steam");
  people(c, Math.min(5, lv + 1), -hx + 2, -6, hz - 1);
}

export function megaLandfill(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  const s = style(c, [{ cap: null, soil: "soil" }, { cap: "grass", soil: "soil" }, { cap: null, soil: "sandDark" }, { cap: null, soil: "soilDark" }, { cap: null, soil: "soil" }] as const);
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, s.soil);
  const R = Math.min(hx, hz) - 3, H = [3, 6, 10, 14, 18][lv - 1];
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
    const d = Math.max(Math.abs(x) / R, Math.abs(z) / R); if (d > 1) continue;
    const top = Math.round(H * (1 - d) / 2) * 2 + 1;
    for (let y = 1; y <= top; y++) {
      const edge = y === top;
      const col = edge && s.cap && (x + z) % 7 ? s.cap : c.variant === 4 ? TRASH[(Math.abs(x * 3 + y + z * 5)) % TRASH.length] : edge && y % 4 === 1 ? "soil" : junk(x, y, z);
      v.put(x, y, z, col);
    }
  }
  // haul road up the side
  for (let i = 0; i < R; i++) v.box(R - i, Math.round(H * (i / R)) + 1, hz - 2 - Math.min(i, 2 * hz - 6) / 2, R - i + 1, Math.round(H * (i / R)) + 2, hz - 1 - Math.min(i, 2 * hz - 6) / 2, "asphaltDark");
  // dump trucks drive the loop; a bulldozer pushes back and forth on top
  const topY = H + 2;
  part(c, [-Math.round(R / 2), topY, 0], (p) => { p.box(-2, 0, -1, 3, 2, 2, "busYellow"); p.box(2, 2, -1, 3, 3, 2, "busYellow"); p.box(-3, 0, -2, -2, 2, 3, "steelDark"); }, { path: { period: 7, keys: [[0, 0, 0, 0, 1], [0.5, R, 0, 0, 1]] } });
  if (lv >= 2) part(c, [-hx + 3, 1, hz - 3], (p) => { p.box(-2, 0, -1, 3, 3, 2, "#d9443a"); p.box(-2, 3, -1, 1, 4, 2, "#7a6a4f"); }, { path: loopPath(14, 0, [[0, 0, 0], [2 * hx - 6, 0, 0], [2 * hx - 6, 0, -2 * hz + 6], [0, 0, -2 * hz + 6]]) });
  // gulls and a methane flare
  part(c, [0, topY + 8, 0], (p) => { for (const [x, z] of [[7, 0], [-6, 4], [2, -7], [-3, -5]]) { p.put(x, 0, z, "white"); p.put(x + 1, 0, z, "white"); } }, { axis: "y", speed: 0.6 });
  if (lv >= 3) { const fx = hx - 3, fz = -hz + 3; cylinder(v, fx, fz, 1, 12, 0.7, "steelDark"); part(c, [fx, 12, fz], (p) => { for (let y = 0; y < 3; y++) p.put(0, y, 0, y ? "#ffd27a" : "#fff3c4", 3); }, { path: flickerPath(0.8, 0, 0.7) }); }
  if (lv >= 4) { for (let x = -hx; x < hx; x += 2) v.put(x, 1, -hz, "steel"); c.smoke(0, topY, 0, "dark"); }
}

export function wasteEnergyPlant(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const s = style(c, [{ wall: "#a8553a", roof: "slate", stack: "#8e3f2c" }, { wall: "#c9ced3", roof: "#3a3f45", stack: "#9aa3ab" }, { wall: "#e8e4d8", roof: "grass", stack: "#d9443a" }, { wall: "#8a4b2a", roof: "#5a3a24", stack: "#5a3a24" }, { wall: "#9fd8ff", roof: "#5fbfb0", stack: "white" }] as const);
  const w = hx - 3, d = hz - 4, H = [6, 9, 12, 14, 16][lv - 1];
  v.box(-w, 1, -d, w - 6, H, d, s.wall);
  // sloped roof (the ski-slope style ramps down to the ground)
  if (c.variant === 2) for (let x = -w; x < w - 6; x++) { const y = Math.round(H + (x + w) * 0.4); v.box(x, H, -d, x + 1, Math.min(y, H + 12), d, x % 3 ? "grass" : "white"); }
  else {
    v.box(-w - 1, H, -d - 1, w - 5, H + 1, d + 1, s.roof);
    for (let z = -d + 2; z + 2 < d; z += 6) {
      v.box(-w + 1, H + 1, z, w - 7, H + 3, z + 1, s.roof);
      v.box(-w + 2, H + 1, z + 1, w - 8, H + 3, z + 2, "glassDark");
      v.box(-w + 1, H + 3, z - 1, w - 7, H + 4, z + 2, s.roof);
    }
  }
  // glowing furnace windows
  for (let x = -w + 2; x < w - 7; x += 3) {
    v.box(x, 2, d, x + 2, 5, d + 1, "#8c4636", 0.4);
    part(c, [x, 2, d + 1], (p) => { p.box(0, 0, 0, 2, 3, 1, "#ff6a2c", 2); }, { path: flickerPath(1.6, (x + w) / (2 * w), 0.7) });
  }
  // stacks
  const stacks = lv >= 4 ? 2 : 1;
  for (let k = 0; k < stacks; k++) { const sx = w - 3 - k * 6, sh = H + 10 + lv * 4; cylinder(v, sx, -d + 3, 1, sh, 1.8, s.stack); ring(v, sx, -d + 3, sh - 3, sh - 2, 2.3, 1.5, "white"); c.smoke(sx, sh + 1, -d + 3, lv >= 3 ? "steam" : "smoke"); }
  // trash bunker with a grab crane
  v.box(w - 6, 1, 0, w, 5, d, "concreteDark"); for (let x = w - 5; x < w - 1; x++) for (let z = 1; z < d - 1; z++) v.put(x, 5, z, junk(x, 5, z));
  part(c, [w - 3, 9, 2], (p) => { line(p, [0, 0, 0], [0, -3, 0], "charcoal"); p.box(-1, -5, -1, 2, -3, 2, "busYellow"); }, { path: { period: 6, keys: [[0, 0, 0, 0, 1], [0.5, 0, 0, d - 5, 1]] } });
  if (lv >= 2) truck(v, -w + 2, 1, d + 2 < hz ? d + 1 : d - 1, "x", "#5d6a40", "white");
  if (lv >= 3) for (let k = 0; k < 4; k++) part(c, [-w - 1, 1, d + 2], (p) => { p.box(0, 0, 0, 2, 1, 1, junk(k, 0, 0)); }, { path: travelPath(3, k / 4, [w + 4, 0, 0]) });
  people(c, Math.min(4, lv), -w + 2, w - 2, hz - 1);
}

export function plasmaGasifier(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c, "#3a3f45", "#2f3338");
  const glow = style(c, ["#c69bff", "#7ff0ff", "#ffd56a", "#7fffb0", "#ff6a6a"]), glow2 = style(c, ["#7a5cff", "#2fa9d6", "#ff9a3c", "#2fd67f", "#d9443a"]);
  const towers = [1, 1, 2, 2, 3][lv - 1], H = [10, 14, 18, 22, 26][lv - 1];
  for (let k = 0; k < towers; k++) {
    const tx = towers === 1 ? 0 : Math.round(-hx * 0.5 + (k * hx) / (towers - 1)), tz = -2;
    cylinder(v, tx, tz, 1, H, 3.5, "#5a5f66"); for (let y = 3; y < H; y += 4) ring(v, tx, tz, y, y + 1, 4, 3, "steelLight");
    // glowing plasma core band pulses
    part(c, [tx, Math.round(H / 2), tz], (p) => { ring(p, 0, 0, 0, 3, 3.7, 2.5, glow, 3); }, { path: flickerPath(0.9, k * 0.3, 0.6) });
    sphere(v, tx, H + 2, tz, 3, "#5a5f66"); v.put(tx, H + 5, tz, glow, 2);
    // plasma arc between the electrodes
    part(c, [tx, H + 6, tz], (p) => { for (let i = 0; i < 6; i++) p.put((i % 3) - 1, i, (i * 2) % 3 - 1, i % 2 ? glow : "white", 3); }, { path: flickerPath(0.5, k * 0.2, 0.5) });
  }
  // gas tanks and slag glass
  for (let i = 0; i < Math.min(4, lv + 1); i++) sphere(v, -hx + 4 + i * 6, 4, hz - 6, 2.5, "white");
  for (let x = hx - 8; x < hx - 2; x++) for (let z = hz - 7; z < hz - 2; z++) if ((x + z) % 2) v.put(x, 1, z, glow2, 0.6);
  line(v, [0, H - 3, -2], [-hx + 4, 4, hz - 6], "steel");
  c.smoke(0, H + 6, -2, "steam");
  people(c, Math.min(4, lv), -hx + 2, hx - 2, hz - 1);
}

export function recyclingMegafactory(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const tone = style(c, ["#3fb26b", "#2f6fb0", "#f2b632", "#7a828b", "#d9443a"]);
  const w = hx - 2, d = Math.round(hz * 0.5), H = [5, 8, 10, 12, 14][lv - 1];
  v.box(-w, 1, -hz + 2, w, H, -hz + 2 + d, "#e8e4d8"); v.box(-w - 1, H, -hz + 1, w + 1, H + 1, -hz + 3 + d, tone);
  for (let x = -w + 2; x < w; x += 4) v.box(x, 2, -hz + 2 + d, x + 2, H - 1, -hz + 3 + d, "glassDark");
  if (lv >= 5) for (let x = -w; x < w; x++) for (let z = -hz + 2; z < -hz + 2 + d; z++) if ((x + z) % 3) v.put(x, H + 1, z, (x * z) % 5 ? "leaf" : "grass");
  // conveyors carry colored recyclables out to the bale yard
  const lines = [1, 2, 2, 3, 3][lv - 1], cols = ["#2f6fb0", "#3fb26b", "#f2b632", "#d9443a", "white"];
  for (let k = 0; k < lines; k++) {
    const z = -hz + 4 + d + 2 + k * 4, len = 2 * w - 6;
    for (let x = -w; x < -w + len; x++) {
      v.box(x, 3, z, x + 1, 4, z + 2, x % 2 ? "steelDark" : "steel");
      v.put(x, 4, z - 1, cols[k]);
      v.put(x, 4, z + 2, cols[k]);
      if (x % 5 === 0) v.box(x, 1, z, x + 1, 3, z + 1, "steel");
    }
    for (let i = 0; i < 5; i++) part(c, [-w, 4, z], (p) => p.box(0, 0, 0, 1, 1, 2, cols[(i + k) % 5]), { path: travelPath(5, i / 5, [len, 0, 0]) });
    if (lv >= 3) v.box(w - 6, 1, z - 1, w - 3, 4, z + 3, cols[k]);
  }
  if (lv >= 4) {
    const apron = Math.min(hz - 4, -hz + 9 + d + lines * 4);
    v.box(-w, 0, apron, w, 1, apron + 4, "asphalt");
    for (let x = -w; x < w - 1; x += 4) v.box(x, 0, apron + 1, x + 2, 1, apron + 2, "busYellow");
  }
  // bale stacks
  const stacks = 1 + lv;
  for (let i = 0; i < stacks; i++) { const x = w - 4 - (i % 3) * 4, z = hz - 4 - Math.floor(i / 3) * 4; for (let y = 0; y < 2 + (i % 3); y++) v.box(x, 1 + y * 2, z, x + 3, 3 + y * 2, z + 3, cols[(i + y) % 5]); }
  if (lv >= 2) truck(v, -w + 2, 1, hz - 2, "x", tone, "white");
  people(c, Math.min(5, lv + 1), -w + 2, w - 8, hz - 1);
}

export function biogasDigesters(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  meadow(c);
  const egg = style(c, ["#c9ced3", "#6bb34a", "#c2744a", "#f2f2ee", "#c8743a"]), band = style(c, ["#5a5f66", "#2e5d2e", "#8a4b2a", "#9aa3ab", "#8a4b2a"]);
  const n = [1, 2, 3, 4, 5][lv - 1], H = [8, 10, 12, 13, 14][lv - 1];
  const manifold = -Math.min(8, hz - 3);
  v.box(-hx + 2, 0, manifold - 1, hx - 2, 1, 4, "concrete2");
  if (lv >= 2) line(v, [-hx + 3, 4, manifold], [hx - 3, 4, manifold], band, 0, 1);
  for (let i = 0; i < n; i++) {
    const x = Math.round(-hx + 4 + ((2 * hx - 8) * (i + 0.5)) / n), z = lv >= 4 && i % 2 ? 1 : -3;
    blob(v, x, Math.round(H / 2) + 1, z, 3.5, H / 2, 3.5, (bx, by) => (by % 4 === 0 ? band : egg));
    v.box(x - 1, H + 1, z - 1, x + 2, H + 3, z + 2, band);
    if (lv >= 2) line(v, [x, 4, manifold], [x, 4, z - 3], "steelDark");
    for (let y = 2; y <= H; y += 2) v.box(x - 1, y, z + 3, x + 2, y + 1, z + 4, "steelLight");
  }
  // gas holder dome breathes up and down
  if (lv >= 2) { cylinder(v, hx - 4, hz - 6, 1, 3, 3.5, "concreteDark"); part(c, [hx - 4, 3, hz - 6], (p) => { blob(p, 0, 0, 0, 3.5, 3, 3.5, "#e8e4d8"); }, { path: { period: 10, keys: [[0, 0, 0, 0, 1], [0.5, 0, 2, 0, 1]] } }); }
  // flare
  const fx = -hx + 2, fz = hz - 3;
  cylinder(v, fx, fz, 1, 10 + lv, 0.7, "steelDark");
  part(c, [fx, 10 + lv, fz], (p) => { for (let y = 0; y < 3; y++) p.put(0, y, 0, y ? "#ffd27a" : "#9fd8ff", 3); }, { path: flickerPath(0.7, 0, 0.8) });
  if (lv >= 3) { truck(v, 0, 1, hz - 2, "x", "#6b4a30", "#3c8a3a"); c.critters({ kind: "cow", count: 2, area: [-hx + 1, hz - 6, -2, hz - 1] }); }
}

export function trashCubePress(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const col = style(c, ["#f2b632", "#d63a2f", "#2f6fb0", "#5d6a40", "#c9ced3"]);
  const PH = [8, 11, 14, 16, 18][lv - 1], pw = 3 + Math.min(2, lv);
  // press frame
  for (const x of [-pw - 2, pw + 1]) v.box(x, 1, -4, x + 1, PH, 4, col);
  v.box(-pw - 2, PH, -4, pw + 2, PH + 2, 4, col); v.box(-pw, 1, -3, pw, 2, 3, "steelDark");
  cylinder(v, 0, 0, PH + 2, PH + 5, 1.5, "steel");
  // ram slams down onto the trash
  part(c, [0, PH - 1, 0], (p) => { p.box(-pw, 0, -3, pw, 2, 3, "steelDark"); line(p, [0, 2, 0], [0, 3, 0], "chrome", 0, 1); }, { path: { period: 2.6, keys: [[0, 0, 0, 0, 1], [0.35, 0, 0, 0, 1], [0.45, 0, -(PH - 5), 0, 1], [0.6, 0, -(PH - 5), 0, 1], [0.95, 0, 0, 0, 1]] } });
  part(c, [0, 2, 0], (p) => { for (let x = -pw + 1; x < pw - 1; x++) for (let z = -2; z < 2; z++) for (let y = 0; y < 3; y++) p.put(x, y, z, junk(x, y, z)); }, { path: { period: 2.6, keys: [[0, 0, 0, 0, 1], [0.45, 0, 0, 0, 0], [0.95, 0, 0, 0, 1]] } });
  // cube stacks get taller with each level
  for (const x of [-pw - 2, pw + 1]) for (let z = -4; z < 4; z++) v.put(x, PH + 2, z, z % 2 ? "busYellow" : "steelDark");
  const stacks = 2 + lv * 2;
  for (let i = 0; i < stacks; i++) {
    const x = -hx + 3 + (i % 4) * 4, z = (i < 4 ? hz - 5 : -hz + 3) + (i >= 8 ? 4 : 0), h = 1 + (i % (lv + 1));
    for (let y = 0; y < h; y++) {
      v.box(x, 1 + y * 3, z, x + 3, 4 + y * 3, z + 3, TRASH[(i + y * 2) % TRASH.length]);
      v.box(x, 2 + y * 3, z + 1, x + 3, 3 + y * 3, z + 2, "steelDark");
    }
  }
  // conveyor feeding the press
  for (let x = pw + 3; x < hx - 1; x++) { v.box(x, 3, -1, x + 1, 4, 2, "steelDark"); if (x % 4 === 0) v.box(x, 1, 0, x + 1, 3, 1, "steel"); }
  for (let k = 0; k < 4; k++) part(c, [hx - 2, 4, 0], (p) => bits(p, 2), { path: travelPath(4, k / 4, [-(hx - pw - 5), 0, 0]) });
  if (lv >= 3) truck(v, hx - 8, 1, hz - 3, "x", "#7a6a4f", col);
}

export function pneumaticTrashHub(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  yard(c);
  const frame = style(c, ["#9aa3ab", "#c8743a", "white", "#ff7a3c", "#2f4f7a"]);
  const H = [5, 7, 10, 12, 14][lv - 1], R = Math.min(hx, hz) - 5;
  cylinder(v, 0, 0, 1, H, Math.max(3, R - 2), frame); for (let y = 2; y < H; y += 3) ring(v, 0, 0, y, y + 1, Math.max(3, R - 2) + 0.4, Math.max(3, R - 2) - 0.5, "glass", 0.4);
  cylinder(v, 0, 0, H, H + 2, Math.max(2, R - 3), "#5ab6d6", 0.5);
  // glass tubes arrive from the lot edges; capsules shoot along them into the hub
  const tubes = [1, 2, 3, 4, 6][lv - 1], dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
  for (let t = 0; t < tubes; t++) {
    const [dx, dz] = dirs[t], ex = dx * (hx - 1), ez = dz * (hz - 1), ty = 3 + (t % 3) * 2;
    const sx = dx * Math.max(3, R - 2), sz = dz * Math.max(3, R - 2);
    line(v, [ex, ty - 1, ez], [sx, ty - 1, sz], "steelDark", 0, 0);
    line(v, [ex - dz, ty + 1, ez + dx], [sx - dz, ty + 1, sz + dx], "glass", 0.4);
    line(v, [ex + dz, ty + 1, ez - dx], [sx + dz, ty + 1, sz - dx], "glass", 0.4);
    v.box(ex - 1, 1, ez - 1, ex + 2, ty, ez + 2, frame);
    for (let k = 0; k < 2; k++) part(c, [ex, ty, ez], (p) => p.box(0, 0, 0, 1, 1, 1, ["#f2b632", "#3fb26b", "#d9443a"][(t + k) % 3], 1), { path: travelPath(1.8, (t * 0.27 + k * 0.5) % 1, [sx - ex, 0, sz - ez]) });
  }
  // suction fan on top
  ring(v, 0, 0, H + 2, H + 3, 4.5, 3.6, frame);
  if (lv >= 3) for (const side of [-1, 1]) v.box(side * (R - 5) - 1, H + 2, -1, side * (R - 5) + 1, H + 4, 2, "#5ab6d6", 0.4);
  part(c, [0, H + 2, 0], (p) => { p.box(-3, 0, 0, 4, 1, 1, "steelDark"); p.box(0, 0, -3, 1, 1, 4, "steelDark"); }, { axis: "y", speed: 6 });
  if (lv >= 3) truck(v, -hx + 3, 1, hz - 2, "x", "#5ab6d6", "white");
  people(c, Math.min(3, lv), -hx + 2, hx - 2, hz - 1);
}

export function junkyardCrusher(c: Ctx) {
  const v = c.v, lv = c.lv, hx = c.hx, hz = c.hz;
  for (let x = -hx; x < hx; x++) for (let z = -hz; z < hz; z++) v.put(x, 0, z, (x * 3 + z) % 7 ? "soilDark" : "soil");
  const tone = style(c, ["#8a5a3c", "#2a2d31", "#f2b632", "#4f8a8a", "#c9ced3"]);
  for (let x = -hx; x < hx; x += 2) { v.box(x, 1, -hz, x + 1, 4, -hz + 1, "steelLight"); }
  // flattened car stacks
  const piles = 2 + lv * 2, cols = ["red", "teal", "busYellow", "white", "blue", "orange", "purple"];
  for (let i = 0; i < piles; i++) { const x = -hx + 2 + (i % 5) * 5, z = -hz + 3 + Math.floor(i / 5) * 5, h = 2 + ((i * 5) % (lv + 2)); for (let y = 0; y < h; y++) v.box(x, 1 + y, z, x + 4, 2 + y, z + 3, (x + y) % 3 ? cols[(i + y) % cols.length] : "#6b4a30"); }
  // crusher
  const cx = hx - 7, cz = hz - 6;
  v.box(cx - 3, 1, cz - 3, cx + 4, 4, cz + 4, tone); v.box(cx - 3, 8, cz - 3, cx + 4, 9, cz + 4, tone);
  for (const x of [cx - 3, cx + 3]) v.box(x, 4, cz - 3, x + 1, 8, cz + 4, tone);
  part(c, [cx, 7, cz], (p) => p.box(-2, 0, -2, 3, 1, 3, "steelDark"), { path: { period: 4, keys: [[0, 0, 0, 0, 1], [0.4, 0, 0, 0, 1], [0.5, 0, -2, 0, 1], [0.7, 0, -2, 0, 1]] } });
  // magnet crane: swings a car from the pile to the crusher
  if (lv >= 2) {
    const kx = 0, kz = 0, mh = 10 + lv * 2;
    lattice(v, kx, kz, 1, mh, 1, 1, tone, 3); v.box(kx - 1, mh, kz - 1, kx + 2, mh + 2, kz + 2, "steelDark");
    part(c, [kx, mh + 1, kz], (p) => {
      p.box(0, 0, -1, 12, 1, 1, tone); line(p, [11, 0, 0], [11, -6, 0], "charcoal");
      p.box(10, -8, -1, 13, -6, 2, "steelDark");
      p.box(9, -10, -1, 14, -8, 2, cols[c.variant % cols.length]);
    }, { axis: "y", speed: 0.5 });
  }
  if (lv >= 3) car(v, -2, 1, hz - 3, "x", "orange");
  if (lv >= 4) truck(v, -hx + 3, 1, hz - 3, "x", "#6b4a30", tone);
  people(c, Math.min(3, lv), -hx + 2, 0, hz - 1);
}

export const WASTE_BUILDERS: Record<string, (c: Ctx) => void> = {
  ocean_trash_barge: oceanTrashBarge,
  orbital_trash_launcher: orbitalTrashLauncher,
  mega_landfill: megaLandfill,
  waste_energy_plant: wasteEnergyPlant,
  plasma_gasifier: plasmaGasifier,
  recycling_megafactory: recyclingMegafactory,
  biogas_digesters: biogasDigesters,
  trash_cube_press: trashCubePress,
  pneumatic_trash_hub: pneumaticTrashHub,
  junkyard_crusher: junkyardCrusher,
};
void meadow; void gable; void person;
