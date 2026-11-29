import { hash2 } from "../../villaEstate";
import { MB_LOWER_POOL, MB_POOL, MB_TENNIS, MZ } from "../../estates/marbella";
import { blob, coping, drawGround, figure, olive, palm, pickC, shrub, type Kit } from "../estateKit";

const RENDER = ["#f3f1ea", "#e9e6de", "#f7f5ef"], GLASS = "#7fb7c9", FRAME = "#2f3236";

/** A white modernist volume with full-height glazing on its garden face. */
function volume(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h: number, lit: boolean) {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const rim = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    for (let yy = y; yy < y + h; yy++) {
      if (!rim && yy < y + h - 1) continue;
      const front = z === z1 - 1 && x > x0 && x < x1 - 1 && yy < y + h - 1;
      const side = (x === x0 || x === x1 - 1) && z > z0 + 1 && z < z1 - 2 && yy > y && yy < y + h - 2 && (z % 5 !== 0);
      k.put(x, yy, z, front ? ((x - x0) % 6 === 0 ? FRAME : GLASS) : side ? GLASS : RENDER[0], (front || side) && lit && yy === y + 1 ? 0.35 : 0);
    }
  }
  for (let x = x0 - 1; x <= x1; x++) for (const z of [z0 - 1, z1]) k.put(x, y + h - 1, z, "#ffffff");
  for (let z = z0 - 1; z <= z1; z++) for (const x of [x0 - 1, x1]) k.put(x, y + h - 1, z, "#ffffff");
}

export function buildMarbella(k: Kit) {
  const s = k.s, L = s.level, top = s.lift(30), y = top + 1, lit = L >= 6;
  drawGround(k, (x, z, _h, zone) => {
    const [mx, mz] = [x + s.rect[0] + s.hx, z + s.rect[1] + s.hz];
    if (zone === MZ.court) {
      const ix = mx - MB_TENNIS[0], iz = mz - MB_TENNIS[1];
      return ix === 3 || ix === 36 || iz === 3 || iz === 38 || iz === 21 || ix === 19 ? "#f4f1ea" : ix > 3 && ix < 36 && iz > 3 && iz < 38 ? "#3d7a8a" : "#b5603c";
    }
    if (zone === MZ.drive) return "#5a5d63";
    return undefined;
  }, RENDER, "#ffffff");
  if (L === 1) { volume(k, -6, -28, 10, -20, y, 6, false); palm(k, 13, -18, 9); return; }
  if (L === 2) { volume(k, -10, -28, 14, -10, y, 6, false); volume(k, -4, -26, 12, -14, y + 6, 5, false); palm(k, -13, -6, 11); return; }
  if (L < 7) {
    volume(k, -12, -28, 28, -8, y, 6, lit);
    volume(k, -4, -26, 22, -12, y + 6, 6, lit);
    for (let x = -12; x < 28; x++) for (let z = -7; z < -3; z++) k.put(x, y - 1, z, "#efe9dc");
    palm(k, -14, -4, 12); palm(k, 30, -4, 13);
  } else {
    // Three stacked volumes, the top one cantilevered toward the view.
    volume(k, -30, -46, 46, -14, y, 7, lit);
    volume(k, -20, -44, 28, -18, y + 7, 7, lit);
    volume(k, -2, -40, 48, -6, y + 14, 6, lit);
    for (let x = -2; x < 48; x += 12) k.box(x, y, -8, x + 1, y + 14, -7, FRAME);
    for (let x = -30; x < 46; x++) for (let z = -13; z < 8; z++) k.put(x, y - 1, z, (x + z) % 9 ? "#efe9dc" : "#e4dccb");
    for (let x = -18; x < 26; x += 6) blob(k, x + 0.5, y + 14, -43.5, 1.6, 1, ["#6f9447", "#c2338a"], 0.2);
    for (const x of [-34, 52]) for (const z of [-40, -20, 0]) palm(k, x, z, 14);
  }
  if (s.on("poolDeck")) {
    const w = k.water(8, 16) ?? top;
    coping(k, MB_POOL[0], MB_POOL[1], MB_POOL[2], MB_POOL[3], w, "#ffffff");
    for (let x = MB_POOL[0]; x < MB_POOL[2]; x++) k.put(x, w + 1, MB_POOL[3] - 1, "#a9dff0", 0.12);
    for (let x = MB_POOL[0] + 3; x < MB_POOL[2] - 3; x += 6) { k.box(x, w + 1, MB_POOL[1] - 5, x + 2, w + 2, MB_POOL[1] - 2, "#ffffff"); k.put(x + 2, w + 1, MB_POOL[1] - 4, "#2f63a8"); }
    for (let x = MB_POOL[0] + 4; x < MB_POOL[2]; x += 18) {
      const yy = w + 1;
      k.box(x, yy, MB_POOL[1] - 7, x + 1, yy + 4, MB_POOL[1] - 6, FRAME);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) < 4) k.put(x + dx, yy + 4, MB_POOL[1] - 7 + dz, "#f4f1ea");
    }
  }
  if (s.on("lowerPool")) {
    const w = k.water(-40, 57) ?? top;
    coping(k, MB_LOWER_POOL[0], MB_LOWER_POOL[1], MB_LOWER_POOL[2], MB_LOWER_POOL[3], w, "#ffffff");
  }
  if (s.on("guest")) { const gy = k.at(-80, -24); volume(k, -94, -38, -64, -14, gy, 7, lit); palm(k, -98, -10, 12); }
  if (s.on("tennis")) {
    for (let z = MB_TENNIS[1] + 3; z < MB_TENNIS[3] - 3; z++) k.put(MB_TENNIS[0] + 20, y, z, "#f4f1ea");
    for (let x = MB_TENNIS[0]; x < MB_TENNIS[2]; x++) for (const z of [MB_TENNIS[1], MB_TENNIS[3] - 1]) for (let yy = y; yy < y + 4; yy++) if (x % 3 === 0 || yy === y + 3) k.put(x, yy, z, "#2f5a3a");
  }
  // Terrace planting: palms and olives on the lawns, flowering planters at each wall.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), rr = hash2(x, z, 13);
    if (zn === MZ.planter) { if (rr < 0.3) shrub(k, x, z, rr < 0.12 ? ["#c2338a", "#d94fa0", "#5e8a3a"] : ["#9a86c4", "#7e9a4c", "#6f9447"], 1.1); }
    else if (zn === MZ.lawn) { if (rr < 0.012) palm(k, x, z, 12 + (rr * 300 | 0) % 5); else if (rr < 0.02) olive(k, x, z); }
    else if (zn === MZ.wild) { if (rr < 0.012) olive(k, x, z); else if (rr < 0.03) shrub(k, x, z, ["#7f9a45", "#6f9447"]); }
    else if (zn === MZ.drive && rr < 0.01) { const yy = k.at(x, z); k.box(x, yy, z, x + 1, yy + 5, z + 1, FRAME); k.put(x, yy + 5, z, "#ffe9a8", 0.8); }
  }
  if (L >= 6) for (const [x, z, col] of [[0, 4, "#f4f1ea"], [20, 6, "#d0453a"]] as const) figure(k, x, z, col);
  void pickC;
}
