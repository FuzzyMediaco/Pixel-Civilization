// Lotus Ridge: tiered pavilions along a ridge whose flanks drop in flooded paddy steps,
// each holding still water, down to lotus ponds at the foot. A pagoda crowns the eastern end.
import { COMMON_RECTS, M, fbm, sdEllipse, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const LZ = { spine: 0, hall: 1, paddy: 2, bund: 3, lotus: 4, shore: 5, wild: 6, bridge: 7, court: 8 } as const;
export const spineZ = (x: number) => -16 + 16 * Math.sin(x / 46);
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];
const halfWidth = (x: number) => 150 * Math.max(0, 1 - (x / 150) ** 2);

export const lotus: EstateStyle = {
  name: "Lotus Ridge",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => {
    const leaf = (Math.abs(z - spineZ(x)) - halfWidth(x)) * 0.8;
    return Math.min(leaf, sdEllipse(x, z, 8, -16, 70, 60)) + (fbm(x, z, 44) - 0.5) * 24;
  },
  features: {
    hall: { rect: [-14, -30, 30, -6], min: 2, max: 6 },
    hallFull: { rect: [-30, -36, 46, 2], min: 7 },
    pagoda: { rect: [58, -24, 78, -4], min: 12 },
    gate: { rect: [-66, -30, -52, -8], min: 11 },
    bridge: { rect: [-30, 70, 40, 100], min: 14 },
  },
  ground(s, x, z): GroundCol {
    const top = s.lift(28), dz = Math.abs(z - spineZ(x));
    const hall: Rect = s.level >= 7 ? [-30, -36, 46, 2] : s.level >= 2 ? [-14, -30, 30, -6] : [-8, -28, 12, -20];
    if (inR(x, z, hall)) return { h: top, m: M.rock, z: LZ.hall, built: true };
    if (dz < 14 || (s.on("pagoda") && inR(x, z, [56, -26, 80, -2]))) return { h: top, m: M.sand, z: LZ.spine, built: true };
    // Paddies: steps 9 voxels wide following the ridge, each flooded behind a mud bund.
    const t = dz - 14, band = Math.floor(t / 9) + 1, lip = t % 9;
    const level = Math.max(s.lift(4), top - Math.max(1, s.lift(4)) * band);
    if (level <= s.lift(4) + 1) {
      const lotusPond = fbm(x, z, 12) > 0.5;
      return lotusPond ? { h: level - 3, m: M.clay, w: level, z: LZ.lotus } : { h: level, m: M.grass, z: LZ.shore, wild: true };
    }
    if (lip >= 8) return { h: level + 1, m: M.grass, z: LZ.bund, built: true };
    return { h: level - 1, m: M.clay, w: level, z: LZ.paddy, built: true };
  },
};
