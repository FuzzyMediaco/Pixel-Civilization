import { disc } from "./commerceKit";
import type { Ctx } from "./kit";

export function waterTaxiJetty(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const end = hz - 1, launch = -hz + 3;
  const dock = (x: number, z: number, x1: number, z1: number, piles: boolean) => {
    for (let p = z; p < z1; p++) v.box(x, 0, p, x1, 1, p + 1, p % 3 === 0 ? "woodLight" : "wood");
    if (piles) for (let p = z + 1; p < z1; p += 4) for (const edge of [x, x1 - 1]) {
      v.box(edge, -3, p, edge + 1, 2, p + 1, "woodDark");
    }
  };
  const post = (x: number, z: number, h: number) => v.box(x, 1, z, x + 1, h, z + 1, "steelDark");
  const width = Math.min(6, hx - 2);
  const center = Math.max(launch + 3, -3);
  dock(-2, launch, 3, end, true);
  dock(2, center - 1, width + 1, center + 2, true);
  if (lv >= 3) dock(-width, center + 2, -1, center + 4, true);

  switch (variant) {
    case 0:
      for (const z of [center - 2, center + 2]) post(-2, z, 6);
      v.box(-2, 5, center - 3, 3, 6, center + 3, "slate");
      v.box(2, 4, center - 3, 4, 5, center + 3, "teal");
      break;
    case 1:
      post(0, center - 1, 6);
      disc(v, .5, center - .5, 5, 6, 3.4, "terracotta");
      disc(v, .5, center - .5, 6, 7, 1.9, "copper");
      break;
    case 2:
      for (const x of [-2, 2]) {
        for (const z of [center - 2, center + 2]) post(x, z, 5);
        v.box(x - 1, 4, center - 3, x + 2, 5, center + 3, "slate");
      }
      break;
    case 3:
      for (const z of [center - 2, center + 2]) post(-2, z, 6);
      v.box(-2, 2, center - 1, -1, 5, center + 2, "glass");
      v.box(-2, 5, center - 3, 3, 6, center + 3, "glass");
      v.box(-2, 5, center + 2, 3, 6, center + 3, "steelLight");
      break;
  }

  post(2, center + 4, 5);
  v.box(1, 4, center + 4, 4, 6, center + 5, "tealDark");
  v.put(2, 4, center + 4, "cream");
  if (lv >= 2) {
    v.box(-2, 2, center, 0, 3, center + 2, "woodLight");
    v.box(-2, 1, center, -1, 2, center + 2, "woodDark");
    post(width - 1, center + 1, 4);
    v.put(width - 1, 4, center + 1, "amber");
  }
  if (lv >= 4) {
    v.box(-2, 1, end - 3, 3, 2, end, "steelLight");
    post(-2, end - 4, 5);
    v.put(-2, 5, end - 4, "warmGlow", .65);
  }
  if (lv === 5) {
    v.box(3, 1, center - 1, width + 1, 2, center, "steelLight");
    v.box(-width, 1, center + 3, -1, 2, center + 4, "steelLight");
    v.box(-1, 3, center + 4, 1, 5, center + 5, "glass", .15);
  }
}
