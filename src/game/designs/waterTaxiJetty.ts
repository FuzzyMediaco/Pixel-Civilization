import { disc } from "./commerceKit";
import type { Ctx } from "./kit";
import { trailFeature } from "./outdoorTrailKit";

export function waterTaxiJetty(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const shore = hz - 1;
  const center = hz > 8 ? -5 : -2;
  const reach = Math.min(hx - 1, 5 + Number(lv >= 3) + Number(lv >= 5));
  const pavilion = 5 + Number(lv >= 2);
  const deck = (left: number, back: number, right: number, front: number) => {
    for (let z = back; z < front; z++) {
      v.box(left, 0, z, right, 1, z + 1, z % 3 === 0 ? "woodLight" : "wood");
    }
    for (const x of [left, right - 1]) for (let z = back; z < front; z += 4) {
      v.box(x, -3, z, x + 1, 1, z + 1, "woodDark");
    }
  };
  const post = (x: number, z: number, top: number, material = "steelDark") => {
    v.box(x, 1, z, x + 1, top, z + 1, material);
  };
  const seat = (x: number, z: number, width: number, material = "woodLight") => {
    post(x, z, 2);
    post(x + width - 1, z, 2);
    v.box(x, 2, z, x + width, 3, z + 1, material);
  };
  const boarding = (left: number, z: number, right: number, opposite: boolean) => {
    deck(left, z, right, z + 3);
    const edge = opposite ? z + 2 : z;
    v.box(left, 1, edge, right, 2, edge + 1, "cream");
    const end = opposite ? left : right - 1;
    post(end, edge, 3, "tealDark");
    v.put(end, 3, edge, "cream");
    v.box(left, -1, edge, right, 0, edge + 1, "rubber");
  };

  switch (variant) {
    case 0: {
      deck(-2, center - 2, 2, shore);
      boarding(1, center - 2, reach, false);
      const back = center - 2 - Number(lv >= 2), front = center + 1 + Number(lv >= 2);
      for (const z of [center - 2, center]) post(-2, z, pavilion + 2);
      for (let x = -2; x < (lv >= 2 ? 4 : 3); x++) {
        const y = pavilion + Math.floor((x + 2) / 2);
        v.box(x, y, back, x + 1, y + 2, front, x === -2 ? "tealDark" : "slate");
      }
      trailFeature(c, "eave", 0, pavilion + 2, front - 1, 2);
      if (lv >= 2) seat(-2, center, 3);
      break;
    }
    case 1: {
      const pod = -2;
      deck(-1, center, 2, shore);
      disc(v, pod + .5, center + .5, 0, 1, lv >= 2 ? 4 : 3.1, "woodLight");
      for (const x of [pod - 2, pod + 2]) v.box(x, -3, center, x + 1, 1, center + 1, "woodDark");
      boarding(1, center - 1, reach - 1, false);
      post(pod, center, pavilion + 2, "brick");
      disc(v, pod + .5, center + .5, pavilion, pavilion + 1, lv >= 2 ? 3.75 : 3.1, "terracotta");
      disc(v, pod + .5, center + .5, pavilion + 1, pavilion + 2, 2.6, "copper");
      disc(v, pod + .5, center + .5, pavilion + 2, pavilion + 3, 1.3, "terracotta");
      trailFeature(c, "pavilion", pod, pavilion + 1, center + 2, 2);
      if (lv >= 2) disc(v, pod + .5, center + .5, 1, 3, 1.6, "woodLight");
      break;
    }
    case 2: {
      deck(-4, center - 3, -1, shore - 2);
      deck(1, center - 2, 4, shore);
      deck(-4, shore - 3, 2, shore - 1);
      boarding(3, center - 1, reach, false);
      for (const [x, rise] of [[-3, 2], [2, 0]]) {
        for (const z of [center - 1, center + 1]) post(x, z, pavilion + rise + 1);
        v.box(x - 1, pavilion + rise, center - 2, x + 2, pavilion + rise + 1, center + 2 + Number(lv >= 2), "slate");
        v.box(x - 1, pavilion + rise, center - 2, x + 2, pavilion + rise + 1, center - 1, "teal");
        if (lv >= 2) seat(x - 1, center + 1, 3);
      }
      trailFeature(c, "eave", -3, pavilion + 2, center + 1 + Number(lv >= 2), 1);
      break;
    }
    case 3: {
      deck(-2, center, 2, shore);
      deck(-1, center - 3, reach, center + 3);
      boarding(reach - 1, center, reach + 1, false);
      const left = 1, right = Math.min(reach, 5), back = center - 2;
      for (const x of [left, right - 1]) post(x, back, pavilion + 3, "steelLight");
      v.box(left, 1, back, right, pavilion + 2, back + 1, "glass");
      v.box(right - 1, 1, back, right, pavilion + 2, center + 2, "glass");
      v.box(left, pavilion + 2, back, right, pavilion + 3, center, "steelLight");
      if (lv >= 2) {
        for (let z = center; z <= center + 1; z++) {
          const y = pavilion + 2 - (z - center);
          v.box(left, y - 1, z, right, y + 1, z + 1, "glass");
        }
        post(right - 1, center + 1, pavilion + 2, "steelLight");
        seat(left, center - 1, right - left, "teal");
      }
      trailFeature(c, "eave", 2, pavilion + (lv >= 2 ? 1 : 2), center + (lv >= 2 ? 1 : -1), 1);
      break;
    }
  }

  const callX = variant === 2 ? 1 : 0;
  const callZ = center + (variant === 2 ? 2 : 1);
  post(callX, callZ, lv >= 5 ? 6 : 4, "tealDark");
  v.box(callX, 3, callZ, callX + 2, 5, callZ + 1, "tealDark");
  v.put(callX, 4, callZ, "cream");
  if (lv >= 2) {
    v.box(callX, 1, callZ, callX + 1, 3, callZ + 2, "teal");
    v.put(callX, 2, callZ + 1, "amber");
  }
  if (lv >= 3) boarding(-reach, center + 2, variant === 2 ? -1 : 0, true);
  if (lv >= 4) {
    deck(-2, shore - 5, 4, shore);
    for (const [x, z] of [[-2, shore - 1], [3, shore - 4]]) {
      post(x, z, 5);
      v.put(x, 5, z, "warmGlow", .65);
    }
    v.box(-2, 2, shore - 4, -1, 3, shore, "steelLight");
    post(-2, shore - 4, 3);
  }
  if (lv >= 5) {
    const x = variant === 2 ? 2 : 1;
    v.box(x, 1, callZ, x + 2, 3, callZ + 2, "tealDark");
    v.box(x, 3, callZ, x + 3, 5, callZ + 1, "glass", .16);
    v.box(x - 1, 5, callZ, x + 3, 6, callZ + 1, "steelDark");
    if (variant === 0) deck(2, center - 4, reach, center - 1);
    if (variant === 1) deck(-reach, center, -2, center + 3);
    if (variant === 2) {
      deck(3, center + 1, reach, center + 4);
      for (const z of [center + 3, center + 7]) post(2, z, 5);
      v.box(1, 4, center + 3, 4, 5, center + 8, "slate");
      v.box(3, 4, center + 3, 4, 5, center + 8, "teal");
    }
    if (variant === 3) deck(2, center + 2, reach, center + 4);
  }
}
