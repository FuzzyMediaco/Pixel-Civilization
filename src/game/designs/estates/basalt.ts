import { hash2 } from "../../villaEstate";
import { BZ, B_LIP, B_PLUNGE, B_SKY, B_SKY2 } from "../../estates/basalt";
import { blob, coping, drawGround, figure, palm, pickC, shrub, standOn, type Kit } from "../estateKit";

const BASALT = ["#3f3f45", "#4a4a52", "#36363b", "#55555d"], FRAME = "#2b2d33", GLASS = "#6fb7c4";
const FERN = ["#3f7a3a", "#4f8a44", "#356a33"];

function pavilion(k: Kit, x0: number, z0: number, x1: number, z1: number, _y: number, h: number, lit: boolean) {
  const y = standOn(k, x0, z0, x1, z1, "#3a3a40");
  if (Number.isNaN(y)) return;
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const rim = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    for (let yy = y; yy < y + h; yy++) {
      if (!rim && yy < y + h - 1) continue;
      const post = (x - x0) % 6 === 0 && (z === z0 || z === z1 - 1) || (z - z0) % 6 === 0 && (x === x0 || x === x1 - 1);
      k.put(x, yy, z, yy === y + h - 1 ? FRAME : post ? FRAME : GLASS, !post && yy === y + 1 && lit ? 0.3 : 0.1);
    }
  }
  // A planted roof with a dark rim.
  for (let x = x0 - 1; x <= x1; x++) for (let z = z0 - 1; z <= z1; z++) {
    const rim = x === x0 - 1 || x === x1 || z === z0 - 1 || z === z1;
    k.put(x, y + h, z, rim ? FRAME : pickC(["#5f8a45", "#6b9a4c", "#557a3f"], x, 0, z));
  }
}
function pavilion2(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h: number, lit: boolean) {
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const rim = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    for (let yy = y; yy < y + h; yy++) if (rim || yy === y + h - 1) k.put(x, yy, z, yy === y + h - 1 ? FRAME : (x - x0) % 6 === 0 ? FRAME : GLASS, 0.1);
  }
  for (let x = x0 - 1; x <= x1; x++) for (let z = z0 - 1; z <= z1; z++) k.put(x, y + h, z, x === x0 - 1 || x === x1 || z === z0 - 1 || z === z1 ? FRAME : pickC(["#5f8a45", "#6b9a4c"], x, 0, z));
}
function treeFern(k: Kit, x: number, z: number) {
  const y = k.at(x, z);
  if (Number.isNaN(y)) return;
  for (let i = 0; i < 6; i++) k.put(x, y + i, z, "#4a3b2c");
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (let r = 1; r <= 3; r++) k.put(x + dx * r, y + 6 - (r === 3 ? 1 : 0), z + dz * r, pickC(FERN, x + dx, r, z));
}

export function buildBasalt(k: Kit) {
  const s = k.s, L = s.level, top = s.lift(34), y = top + 1, lit = L >= 6;
  drawGround(k, undefined, BASALT, "#2f2f34", true);
  if (L === 1) { pavilion(k, -6, -28, 10, -20, y, 6, false); treeFern(k, 13, -18); return; }
  if (L < 7) {
    pavilion(k, -10, -28, 26, -10, y, 7, lit);
    for (let x = -10; x < 26; x++) for (let z = -9; z < -4; z++) if (k.G(x, z) >= y - 2) k.put(x, k.G(x, z), z, "#5c5c63");
  } else {
    pavilion(k, -26, -44, 18, -14, y, 8, lit);
    const upper = standOn(k, -26, -44, 18, -14, "#3a3a40") + 8;
    for (let x = -12; x < 8; x++) for (let z = -38; z < -20; z++) k.put(x, upper - 1, z, "#3a3a40");
    pavilion2(k, -12, -38, 8, -20, upper, 6, lit);
    if (s.on("pavilion2")) {
      pavilion(k, 30, -46, 60, -22, y, 8, lit);
      for (let x = 18; x < 30; x++) for (const z of [-34, -33, -32]) k.put(x, y + 7, z, FRAME);
    }
  }
  if (s.on("skyPool")) {
    const sw = k.water(-6, 12) ?? top;
    coping(k, B_SKY[0], B_SKY[1], B_SKY[2], B_SKY[3], sw, "#2f2f34");
    for (let x = B_SKY[0]; x < B_SKY[2]; x++) k.put(x, sw + 1, B_SKY[3] - 1, "#8fd3df", 0.15);
    for (let x = B_SKY[0] + 2; x < B_SKY[2] - 2; x += 6) k.box(x, k.at(x, B_SKY[1] - 4), B_SKY[1] - 5, x + 2, k.at(x, B_SKY[1] - 4) + 1, B_SKY[1] - 2, "#e9e6de");
  }
  if (s.on("skyPool2")) coping(k, B_SKY2[0], B_SKY2[1], B_SKY2[2], B_SKY2[3], k.water(-46, -31) ?? top, "#2f2f34");
  if (s.on("falls")) {
    const [lx, lz] = B_LIP, w = k.water(B_PLUNGE[0], B_PLUNGE[1]) ?? s.lift(3);
    // Water spills off the lip and falls the full height of the cliff into the plunge pool.
    let fx: number = lx, fz: number = lz;
    for (let i = 0; i < 26 && k.G(fx, fz) >= top; i++) { fx += 0.6; fz += 0.5; }
    fx = Math.round(fx); fz = Math.round(fz);
    for (let yy = w + 1; yy <= top + 1; yy++) for (const d of [-1, 0, 1, 2]) {
      const t = (top + 1 - yy) / Math.max(1, top - w);
      k.put(fx + d, yy, fz + Math.round(t * 3), pickC(["#cfeef6", "#a9dff0", "#ffffff"], d, yy, 0), 0.08);
    }
    for (let i = 0; i < 10; i++) blob(k, B_PLUNGE[0] - 8 + i * 1.8, w + 1, B_PLUNGE[1] - 8 + (i % 3), 1.4, 0.8, ["#ffffff", "#e6f6fa"], 0.3);
  }
  if (s.on("tower")) {
    const yy = k.at(-63, -63);
    for (let h = 0; h < 34; h++) for (let x = -66; x < -60; x++) for (let z = -66; z < -60; z++) {
      const rim = x === -66 || x === -61 || z === -66 || z === -61;
      if (rim) k.put(x, yy + h, z, h > 28 ? GLASS : (x + z + h) % 5 ? FRAME : "#3a3c44", h > 28 ? 0.25 : 0);
    }
    k.put(-63, yy + 34, -63, "#ffe9a8", 0.9);
    const [bx, bz] = k.L(-63, -63);
    if (k.ok(-63, -63)) k.c.blink(bx, yy + 35, bz, "#ff5a4a");
  }
  // Gardens on the mesa; ferns, boulders and tree ferns on the apron.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = k.zone(x, z), rr = hash2(x, z, 41);
    if (zn === BZ.garden) { if (rr < 0.06) treeFern(k, x, z); else if (rr < 0.2) shrub(k, x, z, FERN, 1.2); else if (rr < 0.24) k.put(x, k.at(x, z), z, "#e9e6de"); }
    else if (zn === BZ.fern) { if (rr < 0.02) treeFern(k, x, z); else if (rr < 0.03) palm(k, x, z, 10); else if (rr < 0.08) shrub(k, x, z, FERN, 1.3); else if (rr < 0.1) blob(k, x + 0.5, k.at(x, z) + 0.3, z + 0.5, 1.6, 1.1, BASALT, 0); }
    else if (zn === BZ.apron && rr < 0.12) blob(k, x + 0.5, k.at(x, z), z + 0.5, 1.2, 0.8, BASALT, 0);
  }
  if (L >= 6) for (const [x, z, col] of [[0, -6, "#e9e6de"], [-20, 0, "#c8452f"]] as const) figure(k, x, z, col);
}
