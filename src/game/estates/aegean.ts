// Aegean Cloister: a whitewashed cloister on a hilltop, its terraces stepping down in crescent
// arcs to a sandy lagoon cove. Windmill knoll behind, a spring cave in the western lobe.
import { COMMON_RECTS, M, fbm, sdEllipse, type EstateStyle, type GroundCol } from "../villaEstate";

export const AZ = { wild: 0, court: 1, paved: 2, garden: 3, hill: 4, lagoon: 5, beach: 6, pool: 7, cave: 8 } as const;
export const A_POOL = [-24, 18, 40, 28] as const;
export const A_LAGOON = [8, 112, 44, 22] as const;
export const A_CAVE = [-70, 62, 8] as const;
const CREST = 176;

export const aegeanBand = (x: number, z: number) => Math.max(0, Math.floor((Math.hypot(x - 8, z + 170) - CREST) / 14) + 1);

export const aegean: EstateStyle = {
  name: "Aegean Cloister",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdEllipse(x, z, 8, -10, 118, 118),
    sdEllipse(x, z, -84, 70, 46, 44),
    sdEllipse(x, z, 90, 76, 44, 40),
    sdEllipse(x, z, 8, 104, 64, 42),
    sdEllipse(x, z, 8, -118, 90, 30),
  ) + (fbm(x, z, 71) - 0.5) * 26,
  features: {
    house1: { rect: [-8, -29, 12, -19], min: 1, max: 1 },
    house2: { rect: [-12, -29, 12, -4], min: 2, max: 2 },
    cloister: { rect: [-12, -29, 24, -4], min: 3, max: 6 },
    cloisterFull: { rect: [-24, -44, 28, -4], min: 7 },
    pergola: { rect: [-24, 4, 28, 12], min: 8 },
    chapel: { rect: [32, -36, 46, -20], min: 9 },
    infinityPool: { rect: [A_POOL[0], A_POOL[1], A_POOL[2], A_POOL[3]], min: 10 },
    windmill: { rect: [-76, -76, -60, -60], min: 12 },
    cave: { rect: [-80, 52, -60, 72], min: 13 },
    lagoon: { rect: [-36, 90, 52, 134], min: 15 },
  },
  ground(s, x, z): GroundCol {
    const top = s.lift(26), step = Math.max(1, s.lift(5));
    if (s.on("lagoon")) {
      const [lx, lz, rx, rz] = A_LAGOON, w = s.lift(4);
      const dd = ((x - lx) / rx) ** 2 + ((z - lz) / rz) ** 2 + (fbm(x, z, 5) - 0.5) * 0.3;
      if (dd < 0.8) return { h: w - 3, m: M.sand, w, z: AZ.lagoon };
      if (dd < 1.35) return { h: w + 1, m: M.sand, z: AZ.beach };
    }
    if (x >= -28 && x < 48 && z >= -48 && z < 6) return { h: top, m: M.snow, z: AZ.court, built: true };
    if (z < -48) return { h: top + s.lift(Math.max(0, (-48 - z) * 0.16 + (fbm(x, z, 9) - 0.5) * 6)), m: M.grass, z: AZ.hill, wild: true };
    const band = aegeanBand(x, z), h = Math.max(s.lift(3), top - step * band);
    if (s.on("infinityPool") && x > A_POOL[0] && x < A_POOL[2] - 1 && z > A_POOL[1] && z < A_POOL[3] - 1) {
      const w = Math.max(s.lift(3), top - step * aegeanBand(8, 23));
      return { h: w - 3, m: M.snow, w, z: AZ.pool, built: true };
    }
    if (s.on("cave")) {
      const [cx, cz, r] = A_CAVE, dd = Math.hypot(x - cx, z - cz);
      const w = Math.max(s.lift(3), top - step * aegeanBand(cx, cz));
      if (dd < r - 2) return { h: w - 4, m: M.rock, w, z: AZ.cave, built: true };
      if (dd < r + 2) return { h: w + 1, m: M.rock, z: AZ.cave, built: true };
    }
    return { h, m: band % 2 ? M.grass : M.snow, z: band % 2 ? AZ.garden : AZ.paved, built: true };
  },
};
