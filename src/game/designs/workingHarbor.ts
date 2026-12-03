import { disc } from "./commerceKit";
import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export { bargeLoadingRamp, coveredHarborTerminal, deepWaterFreightPier } from "./harborTerminals";
import { trailBeam, trailFeature } from "./outdoorTrailKit";

function dock(c: Ctx, left: number, back: number, right: number, front: number, floating = false) {
  const { v } = c;
  for (let z = back; z < front; z++) v.box(left, 0, z, right, 1, z + 1, z % 3 === 0 ? "woodLight" : "wood");
  for (const x of [left, right - 1]) {
    if (floating) v.box(x, -1, back, x + 1, 0, front, "rubber");
    else for (let z = back; z < front; z += 4) v.box(x, -3, z, x + 1, 1, z + 1, "oak");
  }
}

function canopy(c: Ctx, left: number, back: number, right: number, front: number, y: number,
  form: "wave" | "sawtooth" | "vault" | "glass") {
  const { v } = c;
  const depth = front - back;
  const width = right - left;
  const glass = "glass", structure = "steelDark", roof = "slate";
  for (const x of [left, right - 1]) {
    for (let z = back; z < front; z += 4) v.box(x, 1, z, x + 1, y + 1, z + 1, structure);
    v.box(x, y, back, x + 1, y + 1, front, structure);
  }
  for (let z = back; z < front; z++) for (let x = left; x < right; x++) {
    const a = (x - left) / Math.max(1, width - 1);
    const b = (z - back) / Math.max(1, depth - 1);
    const rise = form === "wave" ? Math.round(2 + 2 * Math.sin((2 * b + a) * Math.PI)) :
      form === "sawtooth" ? (z - back) % 4 : form === "vault" ? Math.round(4 * Math.sin(a * Math.PI)) : 0;
    const roofColor = form === "glass" || form === "sawtooth" && rise === 3 ? glass : roof;
    v.put(x, y + rise, z, roofColor, roofColor === glass ? .08 : 0);
    if (form === "vault" && z === back) v.box(x, y, z, x + 1, y + rise, z + 1, structure);
    if (rise > 0 && (x === left || x === right - 1) && (z - back) % 4 === 0) {
      v.box(x, y, z, x + 1, y + rise, z + 1, structure);
    }
  }
}

function bench(c: Ctx, x: number, z: number, w: number) {
  c.v.box(x, 2, z, x + w, 3, z + 1, "woodLight");
  for (const end of [x, x + w - 1]) c.v.put(end, 1, z, "iron");
}

function mooredSkiff(c: Ctx, x: number, z: number, y: number, length: number, trimmedSail = false) {
  const { v } = c;
  const bow = z - length, stern = z + length;
  for (let p = bow; p <= stern; p++) {
    const half = p > bow && p < stern ? 1 : 0;
    v.box(x - half, y, p, x + half + 1, y + 1, p + 1, "oak");
    v.put(x - half, y + 1, p, "cream");
    v.put(x + half, y + 1, p, "cream");
  }
  v.box(x - 1, y + 1, z + 1, x + 2, y + 2, z + 2, "woodLight");
  if (trimmedSail) {
    const height = 5 + Number(c.lv >= 4);
    v.box(x, y + 1, z, x + 1, y + height + 1, z + 1, "woodDark");
    for (let h = 2; h < height; h++) v.box(x + 1, y + h, z, x + 2, y + h + 1, z + Math.max(1, height - h - 1), "cream");
    v.put(x, y + height, z - 1, "red");
  }
}

export function communityBoathouse(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 5 + Math.floor(lv / 2)), b = -Math.min(hz - 2, 6 + lv), f = variant === 2 ? 3 : 1;
  dock(c, -x, b, x + 1, f);
  const y = 5 + Math.floor(lv / 2);
  for (const side of [-x + 1, x - 1]) for (const z of [b, f - 1]) v.box(side, 1, z, side + 1, y, z + 1, "oak");

  switch (variant) {
    case 0:
      gable(c, -x, y, b, 2 * x + 1, f - b + 1, .68, "woodDark", "wood");
      for (const side of [-x + 1, x - 1]) v.box(side, 1, b, side + 1, y, f, "wood");
      for (const a of [-4, 3]) v.box(a, 1, f - 1, a + 1, y, f, "cream");
      break;
    case 1:
      canopy(c, -x, b, 0, f, y + 2, "sawtooth");
      canopy(c, 1, b + 2, x + 1, f + 1, y - 1, "glass");
      v.box(-1, 1, b, 0, y, f, "tealDark");
      v.box(1, 2, f - 1, x, 4, f, "glass", .1);
      break;
    case 2:
      gable(c, -x, 1, b, 2 * x + 1, f - b + 1, 2, "terracotta", "oak");
      v.clear(-2, 1, f - 1, 3, 6, f + 1);
      for (const a of [-3, 3]) trailBeam(v, [a, 1, f + 1], [Math.trunc(a / 2), 5, f], "oak");
      break;
    case 3:
      for (const a of [-x + 1, -x + 5]) for (const z of [b + 1, f]) v.box(a, 0, z, a + 1, y + 4, z + 1, "oak");
      for (let i = 0; i < 2 + Number(lv >= 3); i++) {
        const shelf = 2 + 3 * i;
        v.box(-x + 1, shelf - 1, b + 1, -x + 6, shelf, f + 1, "woodDark");
        mooredSkiff(c, -x + 3, -2, shelf, 3);
      }
      canopy(c, 1, b, x + 1, f, y - 2, "glass");
      break;
  }
  dock(c, -2, f - 1, 3, f + 4, true);
  mooredSkiff(c, variant === 1 ? 2 : 0, f + 1, 1, 3);
  if (lv >= 2) for (let z = f + 4; z < Math.min(hz - 1, f + 7 + lv); z++) {
    const y = -Math.floor((z - f - 3) / 2);
    v.box(-2, y - 1, z, 3, y + 1, z + 1, "oak");
  }
  if (lv >= 3) {
    const a = x - 3;
    v.hollowBox(a, 1, b, x + 1, 5, f - 1, "wood");
    v.box(a + 1, 2, f - 2, x, 4, f - 1, "glass", .12);
    v.box(a - 1, 5, b - 1, x + 2, 6, f, "slate");
  }
  if (lv >= 4) {
    dock(c, -x, f, -2, f + 5);
    canopy(c, -x, f, -2, f + 5, 5, "glass");
    mooredSkiff(c, -x + 2, f + 1, 1, 3);
  }
  if (lv === 5) {
    dock(c, 3, f, x + 1, f + 6);
    for (const a of [3, x]) v.box(a, 1, f + 5, a + 1, 4, f + 6, "oak");
    v.box(3, 4, f + 5, x + 1, 5, f + 6, "woodLight");
    v.put(3, 4, f + 6, "warmGlow", .65);
  }
  trailFeature(c, "eave", 0, y, f - 1, 3);
}

export function sailingMarina(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 2, 7 + 2 * lv), back = -Math.min(hz - 2, 8 + lv), front = Math.min(hz - 1, 8 + lv);
  const fingers = 2 + Math.floor(lv / 2);
  if (variant === 2) {
    for (const x of [-width + 1, width - 3]) {
      dock(c, x, back, x + 2, front, true);
      for (let n = 0; n < fingers; n++) {
        const z = back + 2 + 4 * n;
        const start = x < 0 ? x : 4;
        const end = x < 0 ? -4 : x + 1;
        dock(c, start, z, end, z + 2, true);
      }
    }
    dock(c, -width + 1, front - 2, width - 1, front, true);
  } else {
    for (let z = back; z < front; z++) {
      const x = variant === 1 ? Math.round(4 * Math.sin((z - back) / (front - back) * Math.PI)) : 0;
      dock(c, x - 1, z, x + 2, z + 1, true);
    }
    for (let i = 0; i < fingers; i++) {
      const z = back + 3 + i * 4;
      if (variant === 3) for (let x = -width; x < 0; x++) {
        const at = z + Math.floor((x + width) / 3);
        dock(c, x, at, x + 1, at + 2, true);
      } else if (variant === 1) {
        const center = Math.round(4 * Math.sin((z - back) / (front - back) * Math.PI));
        const end = i % 2 === 0 ? Math.min(width, center + 7) : center + 2;
        const start = i % 2 === 0 ? center - 1 : Math.max(-width, center - 7);
        dock(c, start, z, end, z + 2, true);
      } else dock(c, -width, z, width, z + 2, true);
    }
  }
  const skiffSide = variant === 0 ? -1 : 1;
  const hullX = (variant === 2 ? Math.max(2, width - 6) : variant === 1 ? 7 : 4) * skiffSide;
  mooredSkiff(c, hullX, back + 1, -1, 2, true);
  if (lv >= 2) mooredSkiff(c, -hullX, back + 5, -1, 2, true);
  if (variant === 3 || lv >= 3) {
    dock(c, -3, front - 7, 4, front - 1);
    canopy(c, -3, front - 6, 4, front - 2, 4, variant === 3 ? "vault" : "glass");
  }
  if (lv >= 2) for (const x of [-2, 2]) v.box(x, -2, front - 2, x + 1, 2, front - 1, "oak");
  if (lv >= 4) {
    bench(c, -2, front - 4, 4);
    dock(c, -width + 1, front - 3, 4, front - 1, true);
  }
  if (lv === 5) {
    mooredSkiff(c, -width + 3, front - 5, -1, 3, true);
    for (const x of [-3, 3]) {
      v.put(x, 1, front - 3, "iron");
      v.put(x, 2, front - 3, "warmGlow", .75);
    }
  }
}

export function floatingRepairDock(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 1, 5 + Math.floor(lv / 2)), d = Math.min(hz - 2, 9 + lv);
  dock(c, -x, -d, -x + 3, d, true);
  dock(c, x - 2, -d, x + 1, d, true);
  const lift = 5 + lv;
  if (variant === 0 || variant === 3) dock(c, -x + 1, d - 2, x, d, true);
  if (variant === 0) for (const edge of [-x, x]) {
    v.box(edge, 1, -d, edge + 1, 4 + Number(lv >= 4), d, "steelDark");
    for (const z of [-d + 1, d - 3]) v.box(edge, 1, z, edge + 1, lift, z + 2, "steelLight");
    if (lv >= 2) for (let z = -d + 3; z < d - 2; z += 4) {
      const inside = edge - Math.sign(edge);
      v.box(Math.min(edge, inside), 1, z, Math.max(edge, inside) + 1, 3, z + 1, "amber");
    }
  }
  if (variant === 1 || lv >= 2) for (const edge of [-x + 1, x - 1]) v.box(edge, 1, -d, edge + 1, 2, d, "iron");
  if (variant === 1) {
    for (const a of [-x + 1, x - 1]) {
      const side = Math.sign(a);
      v.box(a, 2, -d + 2, a + 1, 3 + Number(lv >= 3), d - 1, "steelLight");
      for (const z of [-4, 2]) {
        v.box(a - 1, 1, z, a + 2, 5 + Number(lv >= 3), z + 2, "amber");
        trailBeam(v, [a, 3, z], [a - side * 2, -1, z], "steelDark", 2);
      }
      if (lv >= 2) v.box(a - 1, 1, d - 4, a + 2, 4, d - 1, "tealDark");
    }
  } else if (variant === 2 || lv >= 3) {
    for (const a of [-x + 1, x - 1]) for (const z of [-4, 2]) v.box(a, 1, z, a + 1, lift, z + 1, "amber");
    for (const z of [-4, 2]) v.box(-x + 1, lift - 1, z, x, lift, z + 1, "steelDark");
  }
  if (variant === 3) canopy(c, -x, -d + 1, -x + 3, 1, 4 + Number(lv >= 3), "sawtooth");
  if (lv >= 4) {
    const right = Math.min(hx - 1, x + 3);
    dock(c, x - 1, d - 6, right, d - 1, true);
    canopy(c, x - 1, d - 5, right, d - 1, 4, "vault");
    v.box(x, 1, d - 5, x + 1, 4, d - 2, "steelDark");
  }
  if (lv === 5) for (const a of [-x + 1, x - 1]) {
    v.box(a, 1, d - 2, a + 1, 6, d - 1, "steelDark");
    v.put(a, 6, d - 2, "warmGlow", .8);
    v.box(a - 1, 5, d - 3, a + 2, 6, d - 2, "amber");
  }
}

export function shorePowerPier(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 5), d = Math.min(hz - 2, 6 + lv);
  dock(c, -x, -d, x + 1, d);
  const mount = variant === 0 ? -x + 1 : 2;
  for (let i = 0; i < (variant === 3 ? 0 : 2 + Math.floor(lv / 2)); i++) {
    const z = -d + 2 + i * 4;
    v.box(mount, 1, z, mount + 2, 3, z + 2, "tealDark");
    v.put(mount + 1, 3, z, "amber", .55);
    if (lv >= 2) for (let x = -2; x < 2; x++) v.put(x, 1, z, "steelLight");
    if (lv >= 3) disc(v, mount + .5, z + 2.5, 1, 2, 1.4, "rubber");
  }
  if (variant === 3) {
    const back = -d + 1, front = Math.min(d - 2, 2 + lv);
    v.hollowBox(0, 1, back, x, 5, front, "steelDark");
    v.box(0, 5, back - 1, x + 1, 6, front + 1, "tealDark");
    for (let z = back + 1; z < front; z += 3) {
      v.box(0, 2, z, 1, 4, z + 2, "glass", .13);
      v.put(x, 3, z, "amber", .6);
    }
    v.box(1, 5, back + 1, x - 1, 7, back + 3, "steelLight");
  }
  if (variant === 1) {
    for (const x of [-3, 0, 3]) v.box(x, 1, 1, x + 1, 7, 2, "steelDark");
    v.box(-4, 6, 1, 5, 7, 2, "amber");
  }
  if (variant === 2) {
    canopy(c, 1, -d + 1, 5, d - 1, 5, "glass");
    for (let z = -d + 1; z < d - 1; z += 3) v.box(1, 5, z, 5, 6, z + 2, "#273b54");
  }
  if (lv >= 2) dock(c, -x - 1, -2, -x + 1, 3, true);
  if (lv >= 3) {
    const z = d - 3;
    v.box(-x, 1, z, -x + 4, 2, z + 3, "steelDark");
    for (const a of [-x, -x + 3]) disc(v, a + .5, z + 1.5, 2, 4, 1.5, "rubber", .7);
    v.box(-x, 3, z + 1, -x + 4, 4, z + 2, "steelLight");
  }
  if (lv >= 4) {
    v.box(-3, 1, d - 4, 1, 4, d - 2, "steelDark");
    v.box(-4, 4, d - 5, 2, 5, d - 1, "tealDark");
  }
  if (lv === 5) {
    v.box(-3, 3, d - 4, 1, 4, d - 2, "tealDark");
    v.put(-2, 3, d - 2, "warmGlow", .65);
  }
}

export function fishermensWharf(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 6 + Math.floor(lv / 2)), d = Math.min(hz - 3, 7 + lv);
  dock(c, -x, -d, variant === 0 ? 2 : x + 1, d);
  if (variant === 0) dock(c, 1, -d, x + 1, -d + 5);
  switch (variant) {
    case 0:
      for (const a of [-x + 1, -1]) for (const z of [-d + 2, 1]) v.box(a, 1, z, a + 1, 6, z + 1, "woodDark");
      v.box(-x + 1, 6, -d + 2, 0, 7, 2, "oak");
      for (const z of [-d + 2, -d + 5, 1]) for (let y = 2; y < 6; y++) for (let a = -x + 1; a < 0; a++) {
        if ((a + y) % 2 === 0) v.put(a, y, z, "woodLight");
      }
      break;
    case 1:
      for (let z = -d + 2; z < 3; z += 4) {
        for (let i = 0; i < 2 + Number(lv >= 3); i++) {
          const y = 1 + 2 * i;
          const a = -x + 2 + i;
          v.hollowBox(a, y, z, a + 4, y + 2, z + 3, "woodLight");
          v.clear(a + 1, y + 1, z, a + 3, y + 2, z + 3);
          v.box(a, y + 1, z, a + 4, y + 2, z + 1, "oak");
        }
      }
      mooredSkiff(c, x - 1, 0, 1, 4);
      break;
    case 2:
      for (let z = -d + 2; z < d - 3; z += 5) {
        const left = z < 0 ? -x : 1;
        for (const a of [left, left + 4]) v.box(a, 1, z, a + 1, 5, z + 1, "woodDark");
        v.box(left, 1, z + 1, left + 4, 3, z + 3, "woodLight");
        for (let a = left; a <= left + 4; a++) v.box(a, 4, z - 1, a + 1, 5, z + 4, a % 2 === 0 ? "brick" : "cream");
        for (const a of [left + 1, left + 3]) v.box(a, 3, z + 2, a + 1, 4, z + 3, "steelLight");
      }
      break;
    case 3:
      v.hollowBox(-x + 1, 1, -d + 2, 2, 6 + Number(lv >= 3), 1, "plaster");
      gable(c, -x, 6 + Number(lv >= 3), -d + 1, x + 3, d + 1, .55, "steelDark", "plaster");
      v.box(-3, 1, 1, 0, 5, 2, "steelDark");
      v.box(x - 1, 1, -d + 3, x + 1, 9, -d + 5, "iron");
      trailBeam(v, [x - 1, 7, -d + 3], [x, 10, -d + 7], "amber", 2);
      v.box(x, 4, -d + 7, x + 1, 11, -d + 8, "iron");
      v.put(x, 4, -d + 8, "amber");
      break;
  }
  if (lv >= 2) {
    dock(c, -x + 1, d - 1, 1, d + 2);
    v.box(-x + 1, 1, d - 2, 0, 3, d - 1, "woodLight");
    for (let a = -x + 1; a < 0; a += 2) v.put(a, 3, d - 2, "steelLight");
  }
  if (lv >= 3) {
    const right = variant === 0 ? 1 : x - 1;
    canopy(c, -x + 1, d - 5, right, d - 1, 4, variant === 2 ? "glass" : "wave");
  }
  if (lv >= 4) {
    dock(c, 2, -d - 2, x - 1, -d + 1, true);
    v.box(2, 1, -d, 3, 7, -d + 1, "steelDark");
    v.box(2, 6, -d - 1, x - 1, 7, -d + 1, "amber");
    v.box(x - 2, 3, -d - 1, x - 1, 6, -d, "iron");
  }
  if (lv === 5) {
    v.box(-x + 1, 1, d, -x + 2, 6, d + 1, "woodDark");
    v.box(-x + 1, 5, d, 1, 6, d + 1, "oak");
    for (const a of [-x + 1, -1]) v.put(a, 4, d, "warmGlow", .65);
  }
}

export function fishAuctionHall(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 6 + lv), d = Math.min(hz - 3, 7 + lv);
  dock(c, -x, -d, x + 1, d);
  const y = 6 + Math.floor(lv / 2);
  if (variant === 2) {
    const radius = Math.min(x - 1, 3 + lv);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const px = Math.round(Math.cos(a) * (radius - 1)), pz = Math.round(Math.sin(a) * (radius - 1));
      v.box(px, 1, pz, px + 1, y + 1, pz + 1, "iron");
      if (pz < radius - 1) bench(c, px, pz, 2);
    }
    disc(v, .5, .5, y, y + 1, radius, "tealDark");
    disc(v, .5, .5, y + 1, y + 2, radius - 2, "glass");
  } else if (variant === 3) {
    canopy(c, -x + 1, -d + 2, -1, d - 2, y + 1, "vault");
    canopy(c, 3, -d + 4, x + 1, d, y - 2, "sawtooth");
    v.hollowBox(3, 1, -d + 5, x + 1, 4, d - 2, "brick");
    v.clear(4, 1, d - 3, x, 4, d - 2);
  } else if (variant === 0) {
    canopy(c, -x + 2, -d + 2, x - 1, d - 3, y, "vault");
    for (const a of [-x + 2, x - 2]) v.box(a, 1, -d + 3, a + 1, y, d - 3, "brick");
    v.box(-x + 3, y, d - 4, x - 2, y + 2, d - 3, "glass", .14);
  } else {
    canopy(c, -x + 1, -d + 2, 1, d - 2, y, "sawtooth");
    canopy(c, 1, -d + 5, x, d - 3, y - 3, "glass");
    v.box(0, 4, -d + 4, 1, y, d - 2, "glass", .16);
  }
  for (const a of [-3, 1]) {
    v.box(a, 1, d - 4, a + 3, 3, d - 2, "woodLight");
    v.box(a + 1, 3, d - 3, a + 3, 4, d - 2, "steelLight");
  }
  if (lv >= 2) for (let i = 0; i < 3; i++) {
    v.box(-x + 1 + i, 1, -d + 4, -x + 2 + i, 4 - i, Math.min(3, d - 1), "woodLight");
  }
  if (lv >= 3) {
    v.hollowBox(x - 4, 1, d - 5, x, 4, d - 1, "tealDark");
    v.box(x - 4, 4, d - 5, x + 1, 5, d, "glass", .12);
    v.box(x - 3, 2, d - 1, x - 1, 4, d, "glass", .12);
  }
  if (lv >= 4) {
    dock(c, -3, d - 1, 4, d + 2, true);
    canopy(c, -3, d - 1, 4, d + 2, 4, "glass");
  }
  if (lv === 5) {
    v.box(-3, 1, d + 1, -2, 7, d + 2, "iron");
    v.box(3, 1, d + 1, 4, 7, d + 2, "iron");
    v.box(-3, 6, d + 1, 4, 7, d + 2, "tealDark");
    for (const a of [-3, 3]) v.put(a, 6, d + 2, "warmGlow", .6);
  }
}
