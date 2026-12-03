import type { Ctx } from "./kit";
import { trailBeam } from "./outdoorTrailKit";

export { floatingFingerDock, tidalPontoonLanding } from "./harborBoardingWorks";
export { harborSalvageCrane, tideGaugeStation } from "./harborInstruments";

export function segmentedHarborBreakwater(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const limit = Math.min(hz - 3, 7 + lv * 2);
  const crest = 2 + Math.floor(lv / 2);
  switch (variant) {
    case 0:
      for (let z = -limit; z <= limit; z += 2) {
        const mid = Math.round(Math.sin(z / 4));
        for (let x = -4; x <= 4; x += 2) {
          const height = Math.max(1, crest - Math.abs(x / 2) + c.ri(0, 2));
          v.box(x + mid, -2, z, x + mid + 2, height, z + 2, (x + z) % 4 ? "slate" : "granite");
        }
      }
      break;
    case 1:
      for (let z = -limit; z <= limit; z += 4) {
        const center = z % 8 < 0 ? -1 : 1;
        for (const side of [-1,1]) {
          const a = center + side;
          const height = crest + Number(z % 3 === 0);
          v.box(a, -2, z, a + 1, height + 1, z + 2, "granite");
          trailBeam(v, [a, height - 1, z], [a + side * 2 - 1, 0, z - 1], "stone", 2);
          trailBeam(v, [a, height - 1, z + 1], [a - side - 1, -1, z + 3], "stone", 2);
        }
      }
      break;
    case 2:
      for (let z = -limit; z <= limit; z++) {
        const seam = (z + limit) % 5 === 0;
        v.box(-3, -2, z, 3, 1, z + 1, "granite");
        v.box(-2, 1, z, 2, crest + 2, z + 1, seam ? "marbleShade" : "limestone");
        if (seam) v.box(2, 0, z, 3, crest + 1, z + 1, "stone");
        if (lv >= 3) v.box(-3, crest + 2, z, 3, crest + 3, z + 1, "slateLight");
      }
      break;
    case 3:
      for (let z = -limit; z <= limit; z++) {
        const offset = z > 3 ? -1 : 0;
        for (let stair = 0; stair < crest; stair++) {
          const left = Math.max(-hx + 1, -5 + stair * 2 + offset);
          v.box(left, stair - 1, z, 3 + offset, stair + 1, z + 1, stair % 2 ? "slateLight" : "granite");
        }
        if ((z + limit) % 5 === 0) v.box(2 + offset, -2, z, 3 + offset, crest + 2, z + 1, "oak");
      }
      break;
  }
  if (lv >= 2) {
    const x = variant === 3 ? 1 : 0;
    v.box(x - 1, -1, -limit, x + 2, 2, -limit + 2, "granite");
    v.box(x, 1, -limit, x + 1, crest + 5, -limit + 1, "iron");
    v.put(x, crest + 5, -limit, "warmGlow", .65);
    c.blink(x, crest + 5, -limit, "warmGlow");
  }
  if (lv >= 4) {
    v.box(-2, -1, limit - 1, 2, 2, limit + 3, "stone");
    for (const x of [-2, 1]) v.box(x, 1, limit + 1, x + 1, 4, limit + 2, "woodDark");
  }
  if (lv === 5) {
    for (const z of [-limit + 3, limit - 3]) {
      v.box(-1, crest, z, 3, crest + 3, z + 2, "limestone");
      v.box(-2, -1, z, 3, crest + 1, z + 1, "granite");
    }
  }
}
