// Marbella Cascade: a white modernist villa at the crown of a hillside fan, its curved terraces
// cut into the slope, an infinity pool cantilevered over a retaining wall, palms, a tennis court
// and a switchback drive.
import { COMMON_RECTS, M, fbm, sdEllipse, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const MZ = { crown: 0, lawn: 1, stone: 2, planter: 3, pool: 4, court: 5, drive: 6, wild: 7, spa: 8 } as const;
export const MB_POOL: Rect = [-34, 10, 50, 22];
export const MB_LOWER_POOL: Rect = [-60, 52, -20, 62];
export const MB_TENNIS: Rect = [62, -48, 102, -6];
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];
const CX = 8, CZ_ = -150;
export const marbellaBand = (x: number, z: number) => Math.max(0, Math.floor((Math.hypot(x - CX, z - CZ_) - 156) / 16) + 1);

export const marbella: EstateStyle = {
  name: "Marbella Cascade",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdEllipse(x, z, 8, -18, 112, 110),
    sdEllipse(x, z, 8, 74, 124, 66),
    sdEllipse(x, z, 92, -36, 34, 40),
  ) + (fbm(x, z, 83) - 0.5) * 22,
  features: {
    poolDeck: { rect: [MB_POOL[0] - 2, MB_POOL[1] - 2, MB_POOL[2] + 2, MB_POOL[3] + 2], min: 9 },
    tennis: { rect: MB_TENNIS, min: 12 },
    lowerPool: { rect: [MB_LOWER_POOL[0] - 2, MB_LOWER_POOL[1] - 2, MB_LOWER_POOL[2] + 2, MB_LOWER_POOL[3] + 2], min: 13 },
    guest: { rect: [-96, -40, -62, -10], min: 13 },
    drive: { rect: [70, 0, 110, 120], min: 14 },
  },
  ground(s, x, z): GroundCol {
    const top = s.lift(30), step = Math.max(1, s.lift(6));
    if (x >= -36 && x < 52 && z >= -52 && z < 8) return { h: top, m: M.snow, z: MZ.crown, built: true };
    if (s.on("tennis") && inR(x, z, MB_TENNIS)) return { h: top, m: M.clay, z: MZ.court, built: true };
    if (s.on("guest") && inR(x, z, [-96, -40, -62, -10])) return { h: top - step, m: M.snow, z: MZ.crown, built: true };
    if (z < -52) return { h: top + s.lift(Math.max(0, (-52 - z) * 0.14 + (fbm(x, z, 4) - 0.5) * 5)), m: M.grass, z: MZ.wild, wild: true };
    const band = marbellaBand(x, z);
    const h = Math.max(s.lift(2), top - step * band);
    if (s.on("poolDeck") && inR(x, z, MB_POOL)) {
      const w = top - step * marbellaBand(8, 16);
      if (x > MB_POOL[0] && x < MB_POOL[2] - 1 && z > MB_POOL[1] && z < MB_POOL[3] - 1) return { h: w - 3, m: M.snow, w, z: MZ.pool, built: true };
      return { h: w, m: M.snow, z: MZ.stone, built: true };
    }
    if (s.on("lowerPool") && inR(x, z, MB_LOWER_POOL)) {
      const w = top - step * marbellaBand(-40, 57);
      if (x > MB_LOWER_POOL[0] && x < MB_LOWER_POOL[2] - 1 && z > MB_LOWER_POOL[1] && z < MB_LOWER_POOL[3] - 1) return { h: w - 3, m: M.snow, w, z: MZ.pool, built: true };
      return { h: w, m: M.snow, z: MZ.stone, built: true };
    }
    if (s.on("drive") && x >= 70) {
      // Switchbacks: the drive zig-zags down the eastern flank.
      const leg = Math.floor((z + 20) / 28), along = leg % 2 ? 110 - (x - 70) : x - 70;
      if (((z + 20) % 28 + 28) % 28 < 6 || along < 6) return { h, m: M.rock, z: MZ.drive, built: true };
    }
    // Each curved terrace: a pale stone walk along its outer lip, lawn behind, a planted strip at the wall.
    const r = Math.hypot(x - CX, z - CZ_) - 156, lip = ((r % 16) + 16) % 16;
    if (lip > 13) return { h, m: M.sand, z: MZ.stone, built: true };
    if (lip < 3) return { h: h + 1, m: M.wetland, z: MZ.planter, built: true };
    return { h, m: M.grass, z: MZ.lawn, built: true };
  },
};
