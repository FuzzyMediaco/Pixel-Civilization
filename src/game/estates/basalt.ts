// Basalt Sky Garden: a jagged basalt mesa raised out of the island, dark glass pavilions and
// sky pools on top, and a waterfall pouring off the face into a plunge-pool lobe below.
import { COMMON_RECTS, M, fbm, sdEllipse, type EstateStyle, type GroundCol, type Rect } from "../villaEstate";

export const BZ = { mesa: 0, deck: 1, sky: 2, apron: 3, plunge: 4, garden: 5, fern: 6, channel: 7 } as const;
export const B_CENTER = [4, -14] as const;
export const B_SKY: Rect = [-30, 6, 18, 18];
export const B_SKY2: Rect = [-58, -40, -34, -22];
export const B_PLUNGE = [70, 72, 18, 15] as const;
const inR = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];
export const mesaRadius = (x: number, z: number) => {
  const a = Math.atan2(z - B_CENTER[1], x - B_CENTER[0]);
  return 78 + 10 * Math.cos(a * 6) + 6 * Math.cos(a * 11 + 1) + (fbm(x, z, 15) - 0.5) * 16;
};
export const mesaSd = (x: number, z: number) => Math.hypot(x - B_CENTER[0], z - B_CENTER[1]) - mesaRadius(x, z);
/** The channel carrying water from the sky pool to the lip of the falls. */
export const B_LIP = [56, 42] as const;

export const basalt: EstateStyle = {
  name: "Basalt Sky Garden",
  anchor: [8, -16],
  rects: COMMON_RECTS,
  shape: (x, z) => Math.min(
    sdEllipse(x, z, 4, -14, 108, 104),
    sdEllipse(x, z, 76, 80, 40, 36),
    sdEllipse(x, z, -96, 74, 28, 30),
  ) + (fbm(x, z, 66) - 0.5) * 24,
  features: {
    pavilion2: { rect: [30, -46, 60, -22], min: 7 },
    skyPool: { rect: B_SKY, min: 10 },
    falls: { rect: [44, 32, 92, 90], min: 12 },
    tower: { rect: [-70, -70, -56, -56], min: 13 },
    skyPool2: { rect: B_SKY2, min: 14 },
  },
  ground(s, x, z): GroundCol {
    const top = s.lift(34);
    const sd = mesaSd(x, z);
    if (sd < 0) {
      if (s.on("skyPool") && inR(x, z, B_SKY)) {
        if (x > B_SKY[0] && x < B_SKY[2] - 1 && z > B_SKY[1] && z < B_SKY[3] - 1) return { h: top - 3, m: M.rock, w: top, z: BZ.sky, built: true };
        return { h: top, m: M.rock, z: BZ.deck, built: true };
      }
      if (s.on("skyPool2") && inR(x, z, B_SKY2)) {
        if (x > B_SKY2[0] && x < B_SKY2[2] - 1 && z > B_SKY2[1] && z < B_SKY2[3] - 1) return { h: top - 3, m: M.rock, w: top, z: BZ.sky, built: true };
        return { h: top, m: M.rock, z: BZ.deck, built: true };
      }
      if (s.on("falls")) {
        // A channel from the sky pool to the lip of the falls.
        const t = Math.max(0, Math.min(1, ((x - 18) * 38 + (z - 12) * 30) / (38 * 38 + 30 * 30)));
        if (Math.hypot(x - 18 - 38 * t, z - 12 - 30 * t) < 1.6) return { h: top - 2, m: M.rock, w: top, z: BZ.channel, built: true };
      }
      const garden = fbm(x, z, 21) > 0.56 && sd < -6;
      return { h: top, m: garden ? M.grass : M.rock, z: garden ? BZ.garden : BZ.deck, built: true };
    }
    if (s.on("falls")) {
      const [px, pz, rx, rz] = B_PLUNGE, w = s.lift(3);
      const dd = ((x - px) / rx) ** 2 + ((z - pz) / rz) ** 2 + (fbm(x, z, 9) - 0.5) * 0.4;
      if (dd < 0.85) return { h: w - 4, m: M.rock, w, z: BZ.plunge };
      if (dd < 1.4) return { h: w + 1, m: M.rock, z: BZ.apron };
    }
    // The apron: ferns and boulders falling away from the cliff.
    const h = Math.max(1, s.lift(6 - Math.min(5, sd * 0.12) + (fbm(x, z, 3) - 0.5) * 6));
    return { h, m: fbm(x, z, 5) > 0.55 ? M.wetland : M.grass, z: BZ.fern, wild: true };
  },
};
