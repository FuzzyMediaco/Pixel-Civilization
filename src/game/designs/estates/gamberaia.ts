import { hash2 } from "../../villaEstate";
import { GZ, G_AXIS, G_EXEDRA, G_FOUNTAIN, G_POND, G_POOLS } from "../../estates/gamberaia";
import {
  BALUS, BOX, MARBLE, YEW, arcade, balustrade, blob, block, coping, cypress, dog, door, drawGround, fountainJet, figure,
  hedgeBox, hedgeRing, hipRoof, ilex, lemonPot, olive, pickC, roundCoping, shrub, statue, stonePine, topiaryBall, vase, win, type Kit,
} from "../estateKit";

const WALL = "#ead39c", QUOIN = "#d2c29a", ROOF = "#b8603f", ROOF_EDGE = "#ad5a3b", EAVE = "#7b5238";
const ROCAILLE = ["#9a8c74", "#86796a", "#b1a48a", "#7a6f5f", "#c9bfa8", "#6f6556"];
const ROSES = ["#d9566b", "#f0a6b4", "#e9e2d0"];

export function buildGamberaia(k: Kit) {
  const s = k.s, L = s.level;
  const b = s.lift(16), c = s.lift(25), d = s.lift(31);
  drawGround(k, (x, z, _h, zone) => {
    if (zone === GZ.bowling && ((x + s.rect[0] + s.hx) & 3) < 2) return "#8cc46a";
    if (zone === GZ.grotto) return "#76ad54";
    return undefined;
  });

  house(k, b, L);
  backTerrace(k, b, c, L);
  frontTerrace(k, b, L);
  if (s.on("parterre")) parterre(k, b);
  else kitchenGarden(k, b, L);
  if (s.on("fattoria")) fattoria(k, b);
  if (s.on("grotto")) grotto(k, b, c, d);
  if (s.on("lemon")) lemonGarden(k, c);
  if (s.on("bosco")) bosco(k, d);
  countryside(k, b, L);
}

function house(k: Kit, b: number, L: number) {
  const y = b + 1;
  if (L === 1) {
    // Zanobi Lapi's farmhouse: a low ochre casa colonica with a tiled roof and a vegetable plot.
    const top = block(k, 6, -28, 22, -20, y, 1, { wall: "#e2c182", roof: ROOF, roofEdge: ROOF_EDGE, floorH: 6, spacing: 5 });
    k.box(18, top - 1, -25, 20, top + 2, -23, "#d9c497");
    for (let x = 23; x < 27; x += 2) for (let z = -28; z < -21; z++) k.put(x, y - 1, z, z % 2 ? "#7a9b44" : "#9a7d55");
    olive(k, 25, -18);
    return;
  }
  if (L === 2) {
    block(k, 6, -28, 26, -12, y, 2, { wall: "#e7cb8f", roof: ROOF, roofEdge: ROOF_EDGE, floorH: 6, spacing: 5, quoin: QUOIN });
    door(k, 15, y, -13, "x", 1);
    for (const x of [7, 25]) lemonPot(k, x, -9);
    olive(k, 28, -6);
    return;
  }
  // The villa: a compact cream block with heavy quoins, bracketed windows and deep eaves.
  const x0 = 7, x1 = 41, z0 = -29, z1 = -3;
  const floors = L >= 5 ? 3 : 2, fh = 7;
  const top = y + floors * fh - (floors === 3 ? 1 : 0);
  k.box(x0, y, z0, x1, top, z1, WALL);
  for (let x = x0; x < x1; x++) for (const z of [z0, z1 - 1]) k.put(x, y, z, "#c9b992");
  for (let yy = y; yy < top; yy++) {
    const long = Math.floor((yy - y) / 2) % 2 === 0;
    for (const [cx, cz, dx, dz] of [[x0, z0, 1, 1], [x1 - 1, z0, -1, 1], [x0, z1 - 1, 1, -1], [x1 - 1, z1 - 1, -1, -1]]) {
      k.put(cx, yy, cz, QUOIN); k.put(cx + dx, yy, cz, QUOIN); k.put(cx, yy, cz + dz, QUOIN);
      if (long) k.put(cx + dx * 2, yy, cz, QUOIN); else k.put(cx, yy, cz + dz * 2, QUOIN);
    }
  }
  for (let f = 1; f < floors; f++) {
    const sy = y + f * fh - 1;
    for (let x = x0 - 1; x <= x1; x++) { k.put(x, sy, z0 - 1, QUOIN); k.put(x, sy, z1, QUOIN); }
    for (let z = z0 - 1; z <= z1; z++) { k.put(x0 - 1, sy, z, QUOIN); k.put(x1, sy, z, QUOIN); }
  }
  for (const [z, out] of [[z1 - 1, 1], [z0, -1]] as const) {
    for (let i = 0; i < 5; i++) {
      const x = x0 + 4 + i * 6;
      if (i !== 2) win(k, x, y + 2, z, "x", out, 3, { bracket: true, lit: L >= 8 });
      win(k, x, y + fh + 2, z, "x", out, 4, { lit: L >= 8 });
      if (floors === 3) win(k, x, y + fh * 2 + 1, z, "x", out, 2);
    }
    door(k, x0 + 16, y, z, "x", out);
  }
  for (const [x, out] of [[x1 - 1, 1], [x0, -1]] as const) for (let i = 0; i < 4; i++) {
    const z = z0 + 3 + i * 6;
    win(k, x, y + 2, z, "z", out, 3, { bracket: true });
    win(k, x, y + fh + 2, z, "z", out, 4);
    if (floors === 3) win(k, x, y + fh * 2 + 1, z, "z", out, 2);
  }
  if (floors === 3) {
    // The open top-floor loggia over the garden front.
    const ly = y + fh * 2;
    for (let x = x0 + 2; x < x0 + 15; x++) for (let yy = ly; yy < top; yy++) for (let z = z1 - 3; z <= z1; z++) k.put(x, yy, z, z === z1 - 3 ? "#cdb381" : null);
    for (let x = x0 + 2; x < x0 + 15; x++) k.put(x, ly, z1 - 1, BALUS);
    for (let x = x0 + 2; x < x0 + 15; x += 4) k.box(x, ly, z1 - 1, x + 1, top, z1, WALL);
  }
  k.box(x0 - 2, top, z0 - 2, x1 + 2, top + 1, z1 + 2, EAVE);
  const roof = hipRoof(k, x0 - 2, top + 1, z0 - 2, x1 + 2, z1 + 2, ROOF, ROOF_EDGE);
  for (const [x, z] of [[x0 + 7, z0 + 5], [x1 - 8, z1 - 6], [x1 - 6, z0 + 7]]) {
    k.box(x, top + 1, z, x + 2, roof + 3, z + 2, "#d9c497");
    k.box(x - 1, roof + 3, z - 1, x + 3, roof + 4, z + 3, ROOF);
  }
  if (k.s.on("loggia")) arcade(k, -5, x0, -25, -15, y, 8, WALL, ROOF, ROOF_EDGE);
  if (k.s.on("chapel")) {
    arcade(k, x1, 53, -25, -15, y, 8, WALL, ROOF, ROOF_EDGE);
    k.box(53, y, -31, 63, y + 12, -15, "#e1c88f");
    win(k, 57, y + 3, -16, "x", 1, 5);
    hipRoof(k, 52, y + 12, -32, 64, -14, ROOF, ROOF_EDGE);
    k.box(55, y + 11, -18, 61, y + 20, -15, "#e1c88f");
    k.box(57, y + 14, -16, 59, y + 18, -15, "#2f2a24");
    k.put(57, y + 16, -16, "#c9a64a"); k.put(58, y + 16, -16, "#c9a64a");
    hipRoof(k, 54, y + 20, -19, 62, -14, ROOF, ROOF_EDGE);
  }
}

function backTerrace(k: Kit, b: number, c: number, L: number) {
  if (L < 4) return;
  // The bowling green: a long turf alley behind the house, statues against its retaining wall.
  for (let x = -88; x < 88; x += 12) if (k.fits(x, -50, x + 2, -48, 0) && (x < 4 || x > 42) && k.G(x, -50) === b && k.G(x + 1, -49) === b) statue(k, x, -50, b + 1);
  for (let x = -92; x < 92; x++) if (x < 4 || x > 42) { if (k.ok(x, -36) && k.G(x, -36) === b) k.put(x, b + 1, -36, "#cdbf9f"); }
  if (k.s.on("nymphaeum")) {
    for (let z = -52; z < -36; z++) for (let y = b + 1; y < b + 12; y++) for (let x = -92; x < -90; x++) k.put(x, y, z, pickC(ROCAILLE, x, y, z));
    for (let z = -47; z < -41; z++) for (let y = b + 2; y < b + 8; y++) k.put(-90, y, z, "#6b5f50");
    k.put(-90, b + 4, -44, MARBLE); k.put(-90, b + 5, -44, MARBLE); k.put(-90, b + 6, -44, "#e3ddcd");
    for (let z = -48; z < -40; z++) for (let x = -90; x < -86; x++) k.put(x, b + 1, z, x === -87 || z === -48 || z === -41 ? "#d8ccad" : "#5fb6b0");
    balustrade(k, -92, -52, -92, -36, b + 12);
    for (const z of [-56, -34]) cypress(k, -88, z, 18);
  }
  if (L >= 12 && k.fits(89, -50, 92, -37, 0)) {
    balustrade(k, 91, -51, 91, -37, b + 1);
    statue(k, 88, -51, b + 1); statue(k, 88, -38, b + 1);
  }
  void c;
}

function frontTerrace(k: Kit, b: number, L: number) {
  if (L < 3) return;
  for (let x = 4; x < 46; x += 8) { if (k.fits(x, -1, x + 1, 0)) lemonPot(k, x, -1); if (k.fits(x, 28, x + 1, 29)) lemonPot(k, x, 28); }
  // Parapet over the valley: stone vases alternating with the villa's stone dogs.
  for (let x = -70; x < 62; x++) if (k.fits(x, 31, x + 1, 32, 0) && k.G(x, 31) === b) k.put(x, b + 1, 31, "#d8ccad");
  for (let x = -70; x < 62; x += 4) {
    if (!k.fits(x, 31, x + 3, 32, 0) || k.G(x, 31) !== b) continue;
    if (x >= 2 && x < 44 && (x & 7) === 2) dog(k, x, b + 2, 31, "x");
    else vase(k, x, b + 2, 31);
  }
}

function kitchenGarden(k: Kit, b: number, L: number) {
  if (L < 6) return;
  // Before the water parterre: a working garden of vegetable beds and fruit trees.
  for (let x = -66; x < -6; x += 5) for (let z = -30; z < 24; z++) {
    if (!k.fits(x, z, x + 3, z + 1, 0)) continue;
    for (let i = 0; i < 3; i++) k.put(x + i, b + 1, z, (z & 1) ? pickC(["#6f9a44", "#7fa94c", "#5e8a3a"], x + i, 1, z) : "#9a7d55");
  }
  for (let x = -66; x < -6; x += 14) for (const z of [-34, 26]) if (k.fits(x, z, x + 1, z + 1, 2)) blob(k, x + 0.5, b + 4, z + 0.5, 2.2, 1.6, ["#5d8a3c", "#6b9a45", "#e9a03b"], 0.2);
}

function parterre(k: Kit, b: number) {
  const y = b + 1;
  // The great yew wall on the valley side, rounded on top.
  hedgeBox(k, -70, 26, -4, 31, 9, YEW, y);
  for (let x = -69; x < -4; x += 6) blob(k, x + 0.5, y + 9, 28.5, 2.3, 1.3, YEW, 0);
  for (const [x0, z0, x1, z1] of G_POOLS) {
    coping(k, x0, z0, x1, z1, b);
    hedgeRing(k, x0 - 2, z0 - 2, x1 + 2, z1 + 2, 2, [[Math.floor((x0 + x1) / 2), z0 < G_AXIS ? z1 + 1 : z0 - 2]]);
    for (const x of [x0 - 3, x1 + 2]) for (const z of [z0 - 3, z1 + 2]) cypress(k, x, z, 9, y);
  }
  for (const x of [-25, -15, -51, -41]) for (const z of [-4, 0]) topiaryBall(k, x, z, 1.4, y);
  const [fx, fz, fr] = G_FOUNTAIN;
  roundCoping(k, fx, fz, fr, b);
  fountainJet(k, Math.floor(fx), Math.floor(fz), b);
  // Cypress-arch hemicycle with a crescent of irises.
  const [ex, ez, er] = G_EXEDRA;
  for (let x = ex - er - 4; x < ex; x++) for (let z = ez - er - 4; z <= ez + er + 4; z++) {
    const dd = Math.hypot(x - ex, z - ez), a = Math.atan2(z - ez, x - ex);
    if (dd >= er && dd < er + 3) {
      const cell = ((a * er) / 7 + 50) % 1;
      for (let yy = y; yy < y + 11; yy++) {
        const open = cell > 0.28 && cell < 0.72 && yy < y + 6 + (Math.abs(cell - 0.5) < 0.12 ? 1 : 0);
        if (!open) k.put(x, yy, z, pickC(YEW, x, yy, z));
      }
    } else if (x < ex - 1 && dd >= er - 4.3 && dd <= er - 1.7 && hash2(x, z, 11) < 0.35) {
      k.put(x, b + 1, z, "#4f7a3a");
      if (hash2(x, z, 12) < 0.45) k.put(x, b + 2, z, "#6f5bb5");
    }
  }
  for (let x = -69; x < -4; x += 5) for (const z of [-33, 25]) k.put(x, y, z, pickC(ROSES, x, 0, z));
  for (let x = -28; x < -12; x += 2) for (const z of [-21, 17]) k.put(x, y, z, "#9a86c4");
  for (let x = -26; x < -10; x += 6) lemonPot(k, x, G_AXIS - 1, y);
  for (let x = -69; x < -4; x += 3) for (const z of [-35, 23]) if (x % 9) { k.put(x, y, z, pickC(BOX, x, 1, z)); k.put(x, y + 1, z, pickC(BOX, x, 2, z)); }
  figure(k, -24, 18, "#3f6fb0");
}

function fattoria(k: Kit, b: number) {
  const y = b + 1;
  k.box(56, y, -36, 77, y + 14, -12, "#e2c182");
  for (let x = 56; x < 77; x++) for (let yy = y; yy < y + 6; yy++) if ((x - 56) % 5 > 1) k.put(x, yy, -13, yy === y + 5 && (x - 56) % 5 !== 3 ? "#e2c182" : "#4e3a2a");
  for (let i = 0; i < 3; i++) win(k, 59 + i * 6, y + 8, -13, "x", 1, 3);
  for (let i = 0; i < 3; i++) win(k, 76, y + 8, -32 + i * 7, "z", 1, 3);
  k.box(55, y + 14, -37, 78, y + 15, -11, EAVE);
  hipRoof(k, 55, y + 15, -37, 78, -11, ROOF_EDGE, ROOF);
  k.box(70, y + 14, -34, 74, y + 24, -30, "#e2c182");
  hipRoof(k, 69, y + 24, -35, 75, -29, ROOF, ROOF_EDGE);
  roundCoping(k, 64, 10, 3, b);
  fountainJet(k, 64, 10, b);
  for (const [x, z] of [[50, 0], [50, 20], [74, 24]]) stonePine(k, x, z);
  for (let x = 48; x < 77; x += 6) lemonPot(k, x, -7);
  // The exedra gate onto the avenue.
  if (k.s.on("avenue")) {
    for (let a = 0; a <= 16; a++) {
      const t = Math.PI * a / 16, x = Math.round(66 + Math.cos(t) * 11), z = Math.round(29 - Math.sin(t) * 5);
      if (Math.abs(x - 66) < 5) continue;
      k.box(x, y, z, x + 1, y + 3, z + 1, WALL); k.put(x, y + 3, z, QUOIN);
    }
    k.box(59, y, 29, 61, y + 6, 31, QUOIN); k.box(71, y, 29, 73, y + 6, 31, QUOIN);
    vase(k, 59, y + 6, 29); vase(k, 72, y + 6, 29);
    for (let x = 61; x < 71; x++) for (let yy = y; yy < y + 6; yy++) if (x % 2 === 0 || yy === y + 5 || yy === y + 2) k.put(x, yy, 30, "#2f2c28");
  }
  figure(k, 60, 4, "#b0453a"); figure(k, 70, 16, "#e0d6b8");
}

function grotto(k: Kit, b: number, c: number, d: number) {
  for (let z = -92; z < -51; z++) for (const x of [4, 5, 34, 35]) for (let y = b + 1; y <= (x < 20 ? d : c); y++) k.put(x, y, z, pickC(ROCAILLE, x, y, z));
  for (let z = -90; z < -54; z += 8) for (const x of [5, 34]) for (let y = b + 3; y < b + 7; y++) k.put(x, y, z, "#6b5f50");
  balustrade(k, 4, -92, 4, -52, d + 1); balustrade(k, 35, -92, 35, -52, c + 1);
  // The end wall: grotto fountain under an arch, twin balustraded stairs climbing to the bosco and lemons.
  for (let x = 6; x < 34; x++) for (let y = b + 1; y < d + 1; y++) for (let z = -92; z < -88; z++) k.put(x, y, z, pickC(ROCAILLE, x, y, z));
  for (let x = 16; x < 24; x++) for (let y = b + 1; y < b + 9; y++) {
    if (y < b + 9 - Math.round(Math.abs(x - 19.5) * 0.7)) { k.put(x, y, -88, null); k.put(x, y, -89, y < b + 2 ? "#6b5f50" : "#5f5446"); }
  }
  k.box(17, b + 1, -88, 23, b + 2, -84, "#d8ccad"); k.box(18, b + 1, -87, 22, b + 2, -85, "#5fb6b0");
  k.box(19, b + 2, -88, 21, b + 5, -87, "#d4c9b0"); k.put(19, b + 5, -88, MARBLE); k.put(20, b + 6, -88, MARBLE);
  const rise = d - b;
  for (let i = 0; i < rise; i++) {
    const y = b + 1 + i, zs = -88 + i * 2;
    if (zs >= -54) break;
    for (const x0 of [6, 28]) for (let x = x0; x < x0 + 6; x++) for (let z = zs; z < zs + 2; z++) for (let yy = b + 1; yy <= y; yy++) k.put(x, yy, z, yy === y ? "#d7ccb1" : pickC(ROCAILLE, x, yy, z));
    k.put(12, y + 1, zs, BALUS); k.put(27, y + 1, zs, BALUS);
  }
  balustrade(k, 6, -88, 34, -88, d + 1);
  for (const x of [8, 19, 31]) { k.put(x, d + 4, -88, MARBLE); k.put(x, d + 5, -88, MARBLE); k.put(x, d + 6, -88, "#e3ddcd"); }
  for (let z = -82; z < -58; z += 8) { lemonPot(k, 14, z); lemonPot(k, 25, z); }
  for (let x = 14; x < 26; x++) for (let y = b + 1; y < b + 6; y++) if (x % 2 === 0 || y === b + 5) k.put(x, y, -52, "#2f2c28");
}

function lemonGarden(k: Kit, c: number) {
  const y = c + 1;
  k.box(40, y, -92, 90, y + 8, -82, "#e7cf98");
  for (let x = 42; x < 88; x += 6) for (let yy = y; yy < y + 6; yy++) for (const w of [0, 1, 2]) {
    if (yy < y + 5 - (w === 1 ? 0 : 1)) k.put(x + w, yy, -83, "#5a4430");
  }
  k.box(39, y + 8, -93, 91, y + 9, -81, EAVE);
  hipRoof(k, 39, y + 9, -93, 91, -81, ROOF, ROOF_EDGE, 4);
  for (let x = 40; x < 90; x += 5) for (let z = -78; z < -54; z += 5) if (!(x > 58 && x < 72 && z > -74 && z < -60)) lemonPot(k, x, z, y);
  roundCoping(k, 65.5, -66.5, 4, c);
  for (let x = 62; x < 70; x++) for (let z = -71; z < -62; z++) if (Math.hypot(x + 0.5 - 65.5, z + 0.5 + 66.5) < 3.4) k.put(x, c + 1, z, "#5fb6b0");
  fountainJet(k, 65, -67, c + 1, 2);
  balustrade(k, 36, -52, 91, -52, c + 1);
  for (let x = 40; x < 91; x += 10) vase(k, x, c + 4, -52);
  figure(k, 50, -60, "#e8e2d0");
}

function bosco(k: Kit, d: number) {
  for (let x = -92; x < 4; x++) for (let z = -76; z < -73; z++) k.paint(x, z, pickC(["#d3c4a0", "#cbbb96"], x, 0, z));
  for (let z = -92; z < -55; z++) for (let x = -47; x < -44; x++) k.paint(x, z, pickC(["#d3c4a0", "#cbbb96"], x, 0, z));
  for (let x = -90; x < 0; x += 8) for (let z = -90; z < -58; z += 8) {
    const ox = x + Math.floor(hash2(x, z) * 4), oz = z + Math.floor(hash2(z, x) * 4);
    if (Math.abs(oz + 75) < 4 || Math.abs(ox + 46) < 4) continue;
    ilex(k, ox, oz, 3.3 + hash2(x, z, 2) * 1.2);
  }
  for (const [x, z] of [[-62, -72], [-32, -72], [-48, -88]]) k.box(x, d + 1, z, x + 4, d + 2, z + 1, "#cfc4a8");
  statue(k, -47, -66, d + 1);
  for (let x = -92; x < 4; x += 5) { k.put(x, d + 1, -53, pickC(BOX, x, 0, 0)); k.put(x + 1, d + 1, -53, pickC(BOX, x, 1, 0)); }
  for (const x of [-80, -20]) cypress(k, x, -54, 16, d + 1);
}

function countryside(k: Kit, b: number, L: number) {
  const s = k.s;
  const zoneAt = (x: number, z: number) => s.Z(x - s.rect[0] - s.hx, z - s.rect[1] - s.hz);
  const flat = (x: number, z: number, r: number) => {
    const h = k.G(x, z);
    return [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, c]) => k.G(x + a, z + c) === h);
  };
  // Olive groves on the lower terraces.
  for (let x = -126; x < 128; x += 7) for (let z = 36; z < 144; z += 7) {
    const ox = x + Math.floor(hash2(x, z) * 4), oz = z + Math.floor(hash2(z, x) * 4);
    if (zoneAt(ox, oz) !== GZ.ag || (ox > 56 && ox < 80) || !flat(ox, oz, 2)) continue;
    olive(k, ox, oz);
  }
  // Vines in rows along each terrace.
  if (L >= 9) for (let x = -16; x < 58; x++) for (let z = 36; z < 144; z += 4) {
    if (zoneAt(x, z) !== GZ.vine || k.G(x, z) !== k.G(x, z + 1) || k.G(x, z) !== k.G(x, z - 1)) continue;
    const y = k.at(x, z);
    if (x % 6 === 0) k.put(x, y, z, "#7d6a52");
    k.put(x, y + 1, z, pickC(["#6f923a", "#7d9f42", "#668a35"], x, 1, z));
    if (hash2(x, z) < 0.7) k.put(x, y, z, pickC(["#6f923a", "#7d9f42"], x, 0, z));
    if (L >= 12 && hash2(x, z, 3) < 0.13) k.put(x, y, z + 1, "#5b2e4b");
  }
  if (L >= 12) for (const [x, z] of [[-60, 46], [-30, 66], [40, 86], [10, 46], [-96, 70], [88, 54]]) if (zoneAt(x, z) >= 0 && flat(x, z, 3)) stonePine(k, x, z);
  if (s.on("avenue")) for (let z = 36; z < 142; z += 5) { if (zoneAt(58, z) >= 0) cypress(k, 58, z, 13); if (zoneAt(73, z) >= 0) cypress(k, 73, z, 13); }
  if (s.on("pond")) {
    const [px, pz, rx, rz] = G_POND;
    for (let x = px - rx - 3; x <= px + rx + 3; x++) for (let z = pz - rz - 3; z <= pz + rz + 3; z++) {
      if (zoneAt(x, z) !== GZ.pond) continue;
      const y = k.at(x, z), w = s.water(x - s.rect[0] - s.hx, z - s.rect[1] - s.hz);
      if (w === undefined) { if (hash2(x, z) < 0.3) { k.put(x, y, z, "#6d8b3f"); k.put(x, y + 1, z, "#7d9b4a"); } }
      else if (hash2(x, z, 5) < 0.05) k.put(x, w + 1, z, hash2(x, z, 6) < 0.5 ? "#f3c6d2" : "#5f9a48");
    }
    for (const [x, z] of [[82, 90], [106, 104], [96, 111]]) cypress(k, x, z, 12);
  }
  // Wild margins: olives, cypress clumps, broom and poppies.
  for (let x = -128; x < 128; x += 2) for (let z = -144; z < 144; z += 2) {
    const zn = zoneAt(x, z);
    if (zn !== GZ.slope && zn !== GZ.knoll && zn !== GZ.woods) continue;
    const r = hash2(x, z, 21);
    if (zn === GZ.woods) { if (r < 0.06) ilex(k, x, z, 3 + hash2(x, z, 2) * 1.6); else if (r < 0.07) cypress(k, x, z, 14); continue; }
    if (zn === GZ.knoll && r < 0.03) { if (hash2(x, z, 6) < 0.6) cypress(k, x, z, 12 + Math.floor(hash2(x, z, 7) * 8)); else stonePine(k, x, z); continue; }
    if (r < 0.012) olive(k, x, z);
    else if (r < 0.018) cypress(k, x, z, 10 + Math.floor(hash2(x, z, 2) * 8));
    else if (r < 0.04) shrub(k, x, z, hash2(x, z, 4) < 0.5 ? ["#c9b43c", "#d8c24a", "#7f9a45"] : ["#6f9447", "#7ea14f"]);
    else if (r < 0.08) k.put(x, k.at(x, z), z, pickC(["#d8453b", "#f0e2b0", "#b98ad0"], x, 0, z));
  }
  void b;
}
