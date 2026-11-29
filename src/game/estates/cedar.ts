// Cedar Courtyard: timber halls on a raised stone base, a raked-gravel court, moss and mounded
// hills, a carved koi lake with an island and arched bridge, and a stream falling from the hills.
import { COMMON_RECTS, M, fbm, sdEllipse, sdRoundRect, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const CZ = { moss: 0, hall: 1, gravel: 2, lake: 3, shore: 4, island: 5, stream: 6, hill: 7, bamboo: 8, path: 9 } as const;
export const C_LAKE = [-8, 34, 34, 18] as const;
export const C_ISLAND = [-14, 32, 6] as const;
export const C_GRAVEL: Rect = [26, -44, 58, -8];
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];
export const cedarHall = (level: number): Rect => level >= 7 ? [-26, -46, 24, -6] : level >= 2 ? [-10, -29, 26, -6] : [-6, -28, 10, -20];

// The stream runs from the western hills to the lake: a polyline in master voxels.
export const C_STREAM: readonly [number, number][] = [[-96, -84], [-80, -60], [-70, -36], [-52, -18], [-44, 6], [-36, 22]];
export function streamDist(x: number, z: number) {
  let best = 1e9;
  for (let i = 0; i < C_STREAM.length - 1; i++) {
    const [ax, az] = C_STREAM[i], [bx, bz] = C_STREAM[i + 1];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return best;
}

export const cedar: EstateStyle = {
  name: "Cedar Courtyard",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdRoundRect(x, z, -4, -14, 104, 96, 56),
    sdEllipse(x, z, -86, -96, 40, 34),
    sdEllipse(x, z, 96, 70, 30, 46),
    sdEllipse(x, z, 0, 108, 70, 30),
  ) + (fbm(x, z, 52) - 0.5) * 26,
  features: {
    hall: { rect: [-10, -29, 26, -6], min: 2, max: 6 },
    hallFull: { rect: [-26, -46, 24, -6], min: 7 },
    gravel: { rect: C_GRAVEL, min: 8 },
    lake: { rect: [-44, 14, 28, 54], min: 11 },
    stream: { rect: [-100, -88, -30, 26], min: 12 },
    pagoda: { rect: [-96, -104, -76, -84], min: 13 },
    bamboo: { rect: [80, 30, 112, 104], min: 14 },
    falls: { rect: [-104, -96, -84, -76], min: 15 },
  },
  ground(s, x, z): GroundCol {
    const base = s.lift(6);
    if (inR(x, z, cedarHall(s.level))) return { h: base, m: M.rock, z: CZ.hall, built: true };
    if (s.on("gravel") && inR(x, z, C_GRAVEL)) return { h: base, m: M.sand, z: CZ.gravel, built: true };
    if (s.on("lake")) {
      const [lx, lz, rx, rz] = C_LAKE, w = s.lift(3);
      const dd = ((x - lx) / rx) ** 2 + ((z - lz) / rz) ** 2 + (fbm(x, z, 2) - 0.5) * 0.45;
      const [ix, iz, ir] = C_ISLAND;
      if (Math.hypot(x - ix, z - iz) < ir) return { h: w + 2, m: M.wetland, z: CZ.island };
      if (dd < 0.82) return { h: w - 4, m: M.sand, w, z: CZ.lake };
      if (dd < 1.05) return { h: w + 1, m: M.rock, z: CZ.shore };
    }
    if (s.on("stream") && streamDist(x, z) < 2.2) {
      const h = Math.round(s.lift(3) + Math.max(0, (-z - 20) * 0.12));
      return { h: h - 1, m: M.rock, w: h, z: CZ.stream };
    }
    if (s.on("bamboo") && sdEllipse(x, z, 96, 70, 22, 34) < 0) return { h: s.lift(5), m: M.wetland, z: CZ.bamboo, wild: true };
    // Mounded garden hills, higher toward the north-west.
    const mound = (fbm(x, z, 61) - 0.35) * 22 + Math.max(0, (-z - 40) * 0.12) + Math.max(0, (-x - 50) * 0.08);
    const h = Math.max(1, s.lift(4 + mound));
    return { h, m: h > s.lift(12) ? M.grass : M.wetland, z: h > s.lift(12) ? CZ.hill : CZ.moss, wild: true };
  },
};
