// Orchard Conservatory: a brick house and a great glasshouse on an oval plateau ringed by a
// canal moat, with orchard rows on ridge-and-furrow fingers reaching out along the land.
import { COMMON_RECTS, M, fbm, sdEllipse, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const OZ = { lawn: 0, house: 1, glass: 2, moat: 3, orchard: 4, furrow: 5, walk: 6, wild: 7, bridge: 8, hives: 9 } as const;
export const O_OVAL = [8, -10, 70, 50] as const;
export const O_GLASS: Rect = [-22, -14, 38, 14];
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];
export const ovalD = (x: number, z: number) => Math.hypot((x - O_OVAL[0]) / O_OVAL[2], (z - O_OVAL[1]) / O_OVAL[3]);

export const orchard: EstateStyle = {
  name: "Orchard Conservatory",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdEllipse(x, z, 8, -10, 96, 76),
    sdEllipse(x, z, -88, 70, 46, 22),
    sdEllipse(x, z, 92, -78, 42, 22),
    sdEllipse(x, z, 22, 104, 24, 42),
    sdEllipse(x, z, -92, -60, 30, 40),
    sdEllipse(x, z, 100, 64, 26, 32),
  ) + (fbm(x, z, 27) - 0.5) * 24,
  features: {
    glasshouse: { rect: [-6, -12, 22, 8], min: 3, max: 9 },
    palmHouse: { rect: O_GLASS, min: 10 },
    moat: { rect: [-66, -64, 82, 44], min: 10 },
    fingers: { rect: [-120, 40, -50, 100], min: 13 },
    windpump: { rect: [92, -84, 104, -72], min: 12 },
    hives: { rect: [-100, -70, -84, -54], min: 14 },
  },
  ground(s, x, z): GroundCol {
    const plateau = s.lift(10), low = s.lift(3);
    const d = ovalD(x, z);
    if (s.on("moat")) {
      const onAxis = Math.abs(x - O_OVAL[0]) < 3 || Math.abs(z - O_OVAL[1]) < 3;
      if (d >= 1 && d < 1.1) return onAxis ? { h: plateau, m: M.rock, z: OZ.bridge, built: true } : { h: low - 3, m: M.clay, w: low, z: OZ.moat, built: true };
      if (d >= 1.1 && d < 1.16) return { h: low + 1, m: M.rock, z: OZ.walk, built: true };
    }
    if (d < 1 || (!s.on("moat") && d < 1.1)) {
      if (x >= -10 && x < 26 && z >= -46 && z < -22) return { h: plateau, m: M.rock, z: OZ.house, built: true };
      if (s.on("palmHouse") ? inR(x, z, O_GLASS) : s.on("glasshouse") && inR(x, z, [-6, -12, 22, 8])) return { h: plateau, m: M.sand, z: OZ.glass, built: true };
      if (Math.abs(x - O_OVAL[0]) < 3 || Math.abs(z - O_OVAL[1]) < 3) return { h: plateau, m: M.sand, z: OZ.walk, built: true };
      return { h: plateau, m: M.grass, z: Math.abs(z - O_OVAL[1]) > 18 || Math.abs(x - O_OVAL[0]) > 40 ? OZ.orchard : OZ.lawn, built: true };
    }
    // Ridge-and-furrow orchard ground beyond the moat.
    const ridge = ((Math.floor((x + z * 0.35) / 4)) & 1) === 0;
    const h = Math.max(1, s.lift(3 + (fbm(x, z, 8) - 0.5) * 6));
    return { h: ridge ? h + 1 : h, m: ridge ? M.grass : M.clay, z: ridge ? OZ.orchard : OZ.furrow, wild: true };
  },
};
