// Villa Gamberaia (Settignano, c. 1610; water parterre 1896–1913). A four-level Tuscan hillside:
// agricultural terraces below, the villa terrace with its water parterre and bowling green,
// the sunken grotto cabinet and lemon terrace, and the raised ilex bosco on top.
import { M, fbm, sdEllipse, sdRoundRect, type EstateStyle, type GroundCol } from "../villaEstate";

export const GZ = {
  wild: 0, terrace: 1, parterre: 2, bowling: 3, lawn: 4, court: 5, grotto: 6, lemon: 7, bosco: 8,
  woods: 9, knoll: 10, ag: 11, vine: 12, pond: 13, avenue: 14, slope: 15, pool: 16,
} as const;

export const G_POOLS: readonly (readonly [number, number, number, number])[] = [
  [-28, -17, -12, -7], [-28, 3, -12, 13], [-54, -19, -38, -7], [-54, 3, -38, 15],
];
export const G_FOUNTAIN = [-33, -2, 4] as const;
export const G_EXEDRA = [-58, -2, 9] as const;
export const G_POND = [94, 98, 13, 11] as const;
export const G_AXIS = -2;

export const natural = (x: number, z: number) => 20 - 0.16 * z - 0.03 * x + (fbm(x, z) - 0.5) * 12;
const wave = (x: number, z: number) => (fbm(x, z, 13) - 0.5) * 7;
export const agLevel = (x: number, z: number) => Math.max(2, Math.min(12, 4 * Math.floor((natural(x, z) + wave(x, z)) / 4)));
const inR = (x: number, z: number, r: readonly number[]) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];

export const gamberaia: EstateStyle = {
  name: "Villa Gamberaia",
  anchor: [24, -16],
  rects: [
    [0, -32, 32, -16], [0, -32, 32, 0], [0, -32, 48, 0], [0, -48, 48, 0], [0, -48, 48, 0],
    [-16, -48, 48, 16], [-32, -48, 48, 32], [-48, -64, 48, 32], [-64, -64, 48, 48], [-80, -64, 48, 64],
    [-80, -96, 80, 64], [-96, -112, 96, 80], [-112, -112, 96, 112], [-128, -128, 112, 128], [-128, -144, 128, 144],
  ],
  shape: (x, z) => Math.min(
    sdRoundRect(x, z, 0, -30, 106, 76, 48),
    sdEllipse(x, z, -66, 74, 64, 50),
    sdEllipse(x, z, 18, 72, 50, 42),
    sdEllipse(x, z, 94, 98, 26, 24),
    sdEllipse(x, z, -56, -106, 62, 34),
    sdEllipse(x, z, 76, -112, 34, 22),
  ) + (fbm(x, z, 91) - 0.5) * 30,
  features: {
    farmhouse: { rect: [5, -29, 27, -19], min: 1, max: 1 },
    casa: { rect: [5, -29, 27, -6], min: 2, max: 2 },
    villa: { rect: [7, -29, 41, -3], min: 3 },
    loggia: { rect: [-5, -25, 7, -15], min: 6 },
    parterre: { rect: [-70, -34, -4, 30], min: 10 },
    chapel: { rect: [41, -33, 64, -13], min: 11 },
    fattoria: { rect: [56, -36, 77, -10], min: 11 },
    court: { rect: [44, -10, 77, 30], min: 11 },
    grotto: { rect: [4, -92, 36, -51], min: 12 },
    lemon: { rect: [36, -92, 92, -51], min: 12 },
    bosco: { rect: [-92, -92, 4, -51], min: 12 },
    nymphaeum: { rect: [-92, -52, -84, -36], min: 12 },
    avenue: { rect: [60, 30, 72, 124], min: 14 },
    pond: { rect: [80, 86, 108, 110], min: 15 },
  },
  ground(s, x, z): GroundCol {
    const b = s.lift(16), c = s.lift(25), d = s.lift(31);
    if (s.on("avenue") && x >= 60 && x < 72 && z >= 30) {
      const end = s.lift(agLevel(66, 138)), t = Math.min(1, (z - 30) / 108);
      return { h: b + (end - b) * t, m: M.sand, z: GZ.avenue, built: true };
    }
    if (z >= -51 && z < 34 && x >= -92 && x < 92) {
      if (s.on("parterre")) {
        for (const p of G_POOLS) if (x > p[0] && x < p[2] - 1 && z > p[1] && z < p[3] - 1) return { h: b - 2, m: M.sand, w: b, z: GZ.pool, built: true };
        const [fx, fz, fr] = G_FOUNTAIN;
        if (Math.hypot(x + 0.5 - fx, z + 0.5 - fz) <= fr - 0.6) return { h: b - 2, m: M.sand, w: b, z: GZ.pool, built: true };
        const [ex, ez, er] = G_EXEDRA, de = Math.hypot(x - ex, z - ez);
        if (x < ex - 1 && de >= er - 4.3 && de <= er - 1.7) return { h: b - 1, m: M.wetland, w: b, z: GZ.pool, built: true };
      }
      let m: number = M.grass, zone: number = GZ.terrace;
      if (x >= -70 && x < -4 && z >= -34 && z < 30) { m = s.on("parterre") ? M.sand : M.grass; zone = s.on("parterre") ? GZ.parterre : GZ.lawn; }
      else if (z < -37) zone = GZ.bowling;
      else if (s.on("court") && inR(x, z, [44, -10, 78, 30])) { m = M.sand; zone = GZ.court; }
      else if (x >= 2 && x < 46 && z >= -1) zone = GZ.lawn;
      return { h: b, m, z: zone, built: true };
    }
    if (z >= -92 && z < -51 && x >= -92 && x < 92) {
      if (x >= 4 && x < 36) return s.on("grotto") ? { h: b, m: M.grass, z: GZ.grotto, built: true } : { h: c, m: M.grass, z: GZ.slope, built: true };
      if (x >= 36) return { h: c, m: s.on("lemon") ? M.sand : M.grass, z: GZ.lemon, built: true };
      return { h: d, m: M.wetland, z: GZ.bosco, built: true };
    }
    if (z < -51) {
      if (x < 4) return { h: d + s.lift(Math.max(0, (-92 - z) * 0.22 + (fbm(x, z, 41) - 0.5) * 4)), m: M.wetland, z: GZ.woods, wild: true };
      return { h: c + s.lift(Math.max(0, (-92 - z) * 0.3 + (fbm(x, z, 42) - 0.5) * 4)), m: M.grass, z: GZ.knoll, wild: true };
    }
    if (z >= 34) {
      if (s.on("pond")) {
        const [px, pz, rx, rz] = G_POND;
        const dd = ((x - px) / rx) ** 2 + ((z - pz) / rz) ** 2 + (fbm(x, z, 3) - 0.5) * 0.5;
        const pl = s.lift(agLevel(px, pz));
        if (dd < 0.74) return { h: pl - 2, m: M.sand, w: pl, z: GZ.pond };
        if (dd < 1.6) return { h: pl, m: M.grass, z: GZ.pond };
      }
      const vine = x > -16 && x < 58;
      return { h: s.lift(agLevel(x, z)), m: vine ? M.clay : M.grass, z: vine ? GZ.vine : GZ.ag, built: true };
    }
    return { h: Math.min(b, Math.max(s.lift(2), s.lift(natural(x, z)))), m: M.grass, z: GZ.slope, wild: true };
  },
};
