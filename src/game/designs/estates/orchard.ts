import { hash2 } from "../../villaEstate";
import { OZ, O_GLASS, O_OVAL, ovalD } from "../../estates/orchard";
import { blob, block, drawGround, figure, palm, pickC, roundTree, type Kit } from "../estateKit";

const BRICK = "#9c4a3a", TRIM = "#f2ead8", SLATE = "#5a5f66", GLASSC = "#a6d8d0";
const FRUIT = ["#e0453a", "#f08c1e", "#f2d33a", "#e9e2d0"];

function glassBarrel(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, h: number) {
  const cz = (z0 + z1 - 1) / 2, rz = (z1 - z0) / 2;
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const t = Math.abs(z + 0.5 - cz - 0.5) / rz, top = y + Math.round(h * Math.sqrt(Math.max(0, 1 - t * t)));
    for (let yy = y; yy <= top; yy++) {
      const shell = yy === top || x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      if (!shell) continue;
      k.put(x, yy, z, (x - x0) % 4 === 0 || yy === y ? "#e8efe9" : GLASSC, 0.12);
    }
  }
}
function fruitTree(k: Kit, x: number, z: number, r = 2) {
  roundTree(k, x, z, r, ["#4f7d3a", "#5d8a3c", "#467233"], 2, hash2(x, z, 3) < 0.6 ? pickC(FRUIT, x, 0, z) : undefined);
}

export function buildOrchard(k: Kit) {
  const s = k.s, L = s.level, plateau = s.lift(10), y = plateau + 1;
  drawGround(k, undefined, ["#a8543f", "#9c4a3a", "#b05c46"], "#d9cfba");
  // The brick house with white trim and a slate roof.
  const roofOpts = { wall: BRICK, roof: SLATE, roofEdge: "#4a4f56", floorH: 6, quoin: TRIM };
  if (L === 1) block(k, -6, -29, 10, -20, y, 1, { ...roofOpts, spacing: 5, win: { frame: TRIM } });
  else if (L < 4) block(k, -8, -29, 16, -15, y, 2, { ...roofOpts, spacing: 6, win: { frame: TRIM } });
  else {
    block(k, -8, -44, 24, -26, y, L >= 5 ? 3 : 2, { ...roofOpts, spacing: 6, win: { frame: TRIM, lit: L >= 8 } });
    for (const x of [-4, 20]) k.box(x, y + 12, -38, x + 2, y + (L >= 5 ? 26 : 20), -36, BRICK);
  }
  if (s.on("glasshouse")) glassBarrel(k, -6, -12, 22, 8, y, 7);
  if (s.on("palmHouse")) {
    glassBarrel(k, O_GLASS[0], O_GLASS[1], O_GLASS[2], O_GLASS[3], y, 10);
    const cx = (O_GLASS[0] + O_GLASS[2]) >> 1, cz = (O_GLASS[1] + O_GLASS[3]) >> 1;
    for (let x = cx - 10; x <= cx + 10; x++) for (let z = cz - 10; z <= cz + 10; z++) for (let yy = 0; yy < 16; yy++) {
      const d = Math.hypot(x - cx, z - cz, yy * 1.05);
      if (d > 9.4 && d < 10.5 && yy > 8) k.put(x, y + yy, z, (x + z) % 3 ? GLASSC : "#e8efe9", 0.12);
    }
    for (const [px, pz] of [[cx - 6, cz], [cx + 6, cz + 2], [cx, cz - 4]]) palm(k, px, pz, 14);
  }
  if (L >= 3) for (let x = O_OVAL[0] - 60; x <= O_OVAL[0] + 60; x += 8) for (let z = O_OVAL[1] - 44; z <= O_OVAL[1] + 44; z += 8) {
    if (k.zone(x, z) === OZ.orchard && ovalD(x, z) < 0.95) fruitTree(k, x, z, 1.8);
  }
  if (s.on("moat")) {
    for (let a = 0; a < 3; a++) {
      const t = 0.8 + a * 1.7, x = Math.round(O_OVAL[0] + Math.cos(t) * O_OVAL[2] * 1.05), z = Math.round(O_OVAL[1] + Math.sin(t) * O_OVAL[3] * 1.05);
      const w = k.water(x, z);
      if (w !== undefined) { blob(k, x + 0.5, w + 1, z + 0.5, 1.2, 0.7, ["#ffffff"], 0); k.put(x + 1, w + 2, z, "#ffffff"); k.put(x + 2, w + 2, z, "#f08c1e"); }
    }
    for (const [x, z] of [[O_OVAL[0], O_OVAL[1] - O_OVAL[3] * 1.05], [O_OVAL[0], O_OVAL[1] + O_OVAL[3] * 1.05], [O_OVAL[0] - O_OVAL[2] * 1.05, O_OVAL[1]], [O_OVAL[0] + O_OVAL[2] * 1.05, O_OVAL[1]]]) {
      for (const d of [-3, 3]) { const xx = Math.round(x + (Math.abs(x - O_OVAL[0]) < 1 ? d : 0)), zz = Math.round(z + (Math.abs(z - O_OVAL[1]) < 1 ? d : 0)); k.put(xx, k.at(xx, zz), zz, TRIM); }
    }
  }
  if (s.on("windpump")) {
    const x = 98, z = -78, yy = k.at(x, z);
    for (let i = 0; i < 18; i++) for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) k.put(x + Math.round(dx * (1 - i / 22)), yy + i, z + Math.round(dz * (1 - i / 22)), "#6f6863");
    k.rotor(v => { for (let a = 0; a < 12; a++) { const t = a * Math.PI / 6; for (let r = 1; r < 5; r++) v.put(Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r), 0, r === 4 ? "#c0392b" : "#d9d4c8"); } }, x, yy + 18, z + 3, "z", 2, true);
  }
  if (s.on("hives")) for (let i = 0; i < 5; i++) { const x = -98 + i * 3, z = -62, yy = k.at(x, z); k.box(x, yy, z, x + 2, yy + 3, z + 2, i % 2 ? "#f2ead8" : "#e9c46a"); k.put(x, yy + 3, z, "#8a6d4c"); }
  // Orchard rows on the ridges outside the moat.
  for (let x = -128; x < 128; x += 7) for (let z = -144; z < 144; z += 4) {
    if (k.zone(x, z) !== OZ.orchard || ovalD(x, z) < 1.2) continue;
    if (hash2(x, z, 7) < 0.6) fruitTree(k, x, z, 1.5 + hash2(x, z, 2) * 0.5);
  }
  if (L >= 6) for (const [x, z, col] of [[8, 24, "#3f6fb0"], [-30, 16, "#e8e2d0"], [40, -10, "#b0453a"]] as const) figure(k, x, z, col);
}
