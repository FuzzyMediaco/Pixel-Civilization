// Starwater Riad: a rammed-earth riad whose garden court is sunk below the dunes, with a
// star fountain and four orange-tree beds, trailing a comet tail of palm oasis.
import { COMMON_RECTS, M, fbm, sdEllipse, sdRoundRect, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const SZ = { dune: 0, wall: 1, court: 2, pool: 3, bed: 4, grove: 5, oasis: 6, qanat: 7, plaza: 8 } as const;
export const S_OASIS = [74, 88, 26, 16] as const;
export const S_AGDAL: Rect = [-88, -64, -28, 40];
export const S_BASIN: Rect = [-74, -30, -42, 14];
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];

export function riadRect(level: number, on: (n: string) => boolean): Rect {
  if (on("riadFull")) return [-24, -48, 32, 0];
  if (on("riad")) return [-12, -29, 28, -4];
  if (level >= 2) return [-12, -29, 12, -5];
  return [-8, -29, 12, -19];
}
export const star = (x: number, z: number, r: number) => Math.abs(x) + Math.abs(z) < r * 1.35 || Math.max(Math.abs(x), Math.abs(z)) < r;

export const starwater: EstateStyle = {
  name: "Starwater Riad",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdRoundRect(x, z, 4, -20, 96, 92, 40),
    sdEllipse(x, z, 64, 74, 60, 46),
    sdEllipse(x, z, 104, 118, 30, 24),
    sdEllipse(x, z, -86, 70, 34, 30),
  ) + (fbm(x, z, 33) - 0.5) * 22,
  features: {
    riad: { rect: [-12, -29, 28, -4], min: 3, max: 6 },
    riadFull: { rect: [-24, -48, 32, 0], min: 7 },
    tower: { rect: [32, -48, 44, -36], min: 9 },
    plaza: { rect: [-24, 0, 32, 20], min: 8 },
    qanat: { rect: [30, -2, 80, 80], min: 12 },
    oasis: { rect: [44, 68, 104, 108], min: 11 },
    caravan: { rect: [-104, 52, -70, 88], min: 14 },
    agdal: { rect: S_AGDAL, min: 12 },
  },
  ground(s, x, z): GroundCol {
    const sunk = -Math.max(2, s.lift(7));
    const r = riadRect(s.level, n => s.on(n));
    if (inR(x, z, r)) {
      const wall = s.level >= 7 ? 4 : 2;
      const inner: Rect = [r[0] + wall, r[1] + wall, r[2] - wall, r[3] - wall];
      if (s.level >= 2 && inR(x, z, inner)) {
        const cx = (inner[0] + inner[2]) / 2 - 0.5, cz = (inner[1] + inner[3]) / 2 - 0.5;
        const pr = Math.max(2, Math.min(inner[2] - inner[0], inner[3] - inner[1]) * 0.16);
        if (star(x - cx, z - cz, pr)) return { h: sunk - 3, m: M.sand, w: sunk, z: SZ.pool, built: true };
        const bed = s.level >= 4 && Math.abs(x - cx) > pr + 2 && Math.abs(z - cz) > pr + 2 && Math.abs(x - cx) < (inner[2] - inner[0]) / 2 - 3 && Math.abs(z - cz) < (inner[3] - inner[1]) / 2 - 3;
        return { h: bed ? sunk - 1 : sunk, m: bed ? M.grass : M.sand, z: bed ? SZ.bed : SZ.court, built: true };
      }
      return { h: 0, m: M.clay, z: SZ.wall, built: true };
    }
    if (s.on("agdal") && inR(x, z, S_AGDAL)) {
      if (x > S_BASIN[0] && x < S_BASIN[2] - 1 && z > S_BASIN[1] && z < S_BASIN[3] - 1) return { h: -4, m: M.sand, w: -1, z: SZ.pool, built: true };
      const rim = x < S_AGDAL[0] + 2 || x >= S_AGDAL[2] - 2 || z < S_AGDAL[1] + 2 || z >= S_AGDAL[3] - 2;
      return { h: 0, m: rim ? M.clay : M.grass, z: rim ? SZ.wall : SZ.bed, built: true };
    }
    if (s.on("plaza") && inR(x, z, [-24, 0, 32, 20])) return { h: 0, m: M.sand, z: SZ.plaza, built: true };
    if (s.on("oasis")) {
      const [ox, oz, rx, rz] = S_OASIS, w = -s.lift(3);
      const dd = ((x - ox) / rx) ** 2 + ((z - oz) / rz) ** 2 + (fbm(x, z, 7) - 0.5) * 0.4;
      if (dd < 0.8) return { h: w - 3, m: M.sand, w, z: SZ.oasis };
      if (dd < 2.6) return { h: Math.round(w + (dd - 0.8) * 1.2), m: dd < 1.4 ? M.grass : M.sand, z: SZ.grove };
    }
    if (s.on("qanat")) {
      // A shaded channel carrying water from the riad to the oasis.
      const t = Math.max(0, Math.min(1, ((x - 30) * 44 + (z + 2) * 82) / (44 * 44 + 82 * 82)));
      const px = 30 + 44 * t, pz = -2 + 82 * t, d = Math.hypot(x - px, z - pz);
      if (d < 1.6) return { h: -2, m: M.clay, w: 0, z: SZ.qanat, built: true };
      if (d < 3) return { h: 0, m: M.clay, z: SZ.qanat, built: true };
    }
    return { h: Math.max(0, s.lift((fbm(x, z, 19) - 0.4) * 18)), m: M.sand, z: SZ.dune, wild: true };
  },
};
