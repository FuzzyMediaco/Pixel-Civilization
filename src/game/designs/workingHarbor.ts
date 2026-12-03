import { disc } from "./commerceKit";
import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";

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
    if (rise > 0 && (x === left || x === right - 1) && (z - back) % 4 === 0) {
      v.box(x, y, z, x + 1, y + rise, z + 1, structure);
    }
  }
}

function bench(c: Ctx, x: number, z: number, w: number) {
  c.v.box(x, 2, z, x + w, 3, z + 1, "woodLight");
  for (const end of [x, x + w - 1]) c.v.put(end, 1, z, "iron");
}

export function coveredHarborTerminal(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 3, 7 + lv), z = Math.min(hz - 5, 8 + lv);
  const roof = (["wave", "sawtooth", "vault", "glass"] as const)[variant];
  dock(c, -x, -z, x + 1, z + 1);
  canopy(c, -x + 1, -z + 2, x, z - (variant === 3 ? 2 : 4), 5 + Number(lv >= 4), roof);
  dock(c, -2, z + 1, 2, z + 4, true);
  if (lv >= 2) {
    bench(c, -x + 2, -z + 3, 4);
    bench(c, x - 5, -z + 3, 4);
  }
  if (lv >= 3) for (const side of [-1, 1]) {
    const a = side * (x - 4);
    dock(c, a - 1, z, a + 2, z + 4, true);
    v.box(a, 1, z + 2, a + 1, 4, z + 3, "iron");
    v.put(a, 4, z + 2, "warmGlow", .6);
  }
  if (lv >= 4) v.box(-3, 1, -z + 4, 4, 3, -z + 6, "tealDark");
  if (lv === 5) canopy(c, -x + 2, z - 5, x - 1, z + 1, 4, variant === 3 ? "glass" : "wave");
}

export function communityBoathouse(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 5 + Math.floor(lv / 2)), b = -Math.min(hz - 2, 6 + lv), f = 1;
  dock(c, -x, b, x + 1, f);
  const y = 4 + lv;
  for (const side of [-x + 1, x - 1]) for (const z of [b, f - 1]) v.box(side, 1, z, side + 1, y, z + 1, "oak");

  switch (variant) {
    case 0: gable(c, -x, y, b, 2 * x + 1, f - b + 1, .8, "slate", "wood"); break;
    case 1: canopy(c, -x, b, x + 1, f, y, "sawtooth"); break;
    case 2: gable(c, -x, 2, b, 2 * x + 1, f - b + 1, 1.6, "terracotta", "oak"); break;
    case 3:
      for (let i = 0; i < 2 + Number(lv >= 3); i++) {
        v.box(-x + 1, 2 + 2 * i, b + 1, x, 3 + 2 * i, b + 2, "woodDark");
        v.box(-3, 3 + 2 * i, b + 1, 4, 4 + 2 * i, b + 2, "cream");
      }
      v.box(-x, y - 1, b - 1, x + 1, y, f - 1, "slate");
      break;
  }
  for (let z = f; z < Math.min(hz - 1, 5 + lv); z++) {
    v.box(-2, -Math.floor((z - f) / 3), z, 3, 1 - Math.floor((z - f) / 3), z + 1, "oak");
  }
  if (lv >= 2) v.box(-x + 1, 1, b + 1, -x + 2, 4, f, "wood");
  if (lv >= 3) for (const z of [-3, -1]) v.box(x - 2, 1, z, x, 3, z + 1, "crate");
  if (lv >= 4) v.box(-x, 1, f, -2, 2, f + 3, "woodLight");
  if (lv === 5) for (const a of [-x + 1, x - 1]) v.put(a, 4, f - 1, "warmGlow", .65);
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
  if (variant === 3 || lv >= 3) {
    dock(c, -3, front - 7, 4, front - 1);
    canopy(c, -3, front - 6, 4, front - 2, 4, variant === 3 ? "vault" : "glass");
  }
  if (lv >= 2) for (const x of [-2, 2]) v.box(x, -2, front - 2, x + 1, 2, front - 1, "oak");
  if (lv >= 4) bench(c, -2, front - 4, 4);
  if (lv === 5) for (const x of [-3, 3]) {
    v.put(x, 1, front - 3, "iron");
    v.put(x, 2, front - 3, "warmGlow", .75);
  }
}

export function floatingRepairDock(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 1, 5 + Math.floor(lv / 2)), d = Math.min(hz - 2, 9 + lv);
  dock(c, -x, -d, -x + 3, d, true);
  dock(c, x - 2, -d, x + 1, d, true);
  const lift = 4 + lv;
  if (variant === 0 || variant === 3) dock(c, -x + 1, d - 2, x, d, true);
  if (variant === 0) for (const edge of [-x, x]) v.box(edge, 1, -d, edge + 1, lift, d, "steelDark");
  if (variant === 1 || lv >= 2) for (const edge of [-x + 1, x - 1]) v.box(edge, 1, -d, edge + 1, 2, d, "iron");
  if (variant === 1 && lv >= 3) {
    for (const a of [-x + 1, x - 1]) {
      v.box(a, 2, -d + 2, a + 1, 4, d - 1, "steelLight");
      for (const z of [-4, 2]) v.box(a - 1, 3, z, a + 2, 5, z + 1, "amber");
    }
  } else if (variant === 2 || lv >= 3) {
    for (const a of [-x + 1, x - 1]) for (const z of [-4, 2]) v.box(a, 1, z, a + 1, lift, z + 1, "amber");
    for (const z of [-4, 2]) v.box(-x + 1, lift - 1, z, x, lift, z + 1, "steelDark");
  }
  if (variant === 3) canopy(c, -x, -d + 1, -x + 3, 1, 4 + Number(lv >= 3), "sawtooth");
  if (lv >= 4) for (const a of [-x + 1, x - 1]) v.box(a, 1, d - 4, a + 1, 3, d - 2, "crate");
  if (lv === 5) for (const a of [-x + 1, x - 1]) v.put(a, lift - 2, 2, "warmGlow", .8);
}

export function shorePowerPier(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 5), d = Math.min(hz - 2, 6 + lv);
  dock(c, -x, -d, x + 1, d);
  const mount = variant === 0 ? -x + 1 : 2;
  for (let i = 0; i < 2 + Math.floor(lv / 2); i++) {
    const z = -d + 2 + i * 4;
    v.box(mount, 1, z, mount + 2, variant === 3 ? 4 : 3, z + 2, "tealDark");
    v.put(mount + 1, 3, z, "amber", .55);
    if (lv >= 2) for (let x = -2; x < 2; x++) v.put(x, 1, z, "steelLight");
    if (variant === 3 || lv >= 3) disc(v, mount + .5, z + 2.5, 1, 2, 1.4, "rubber");
  }
  if (variant === 1) {
    for (const x of [-3, 0, 3]) v.box(x, 1, 1, x + 1, 7, 2, "steelDark");
    v.box(-4, 6, 1, 5, 7, 2, "amber");
  }
  if (variant === 2) {
    canopy(c, 1, -d + 1, 5, d - 1, 5, "glass");
    for (let z = -d + 1; z < d - 1; z += 3) v.box(1, 5, z, 5, 6, z + 2, "#273b54");
  }
  if (lv >= 4) v.box(-3, 1, d - 4, 1, 3, d - 2, "steelDark");
  if (lv === 5) {
    v.box(-3, 3, d - 4, 1, 4, d - 2, "tealDark");
    v.put(-2, 3, d - 2, "warmGlow", .65);
  }
}

export function bargeLoadingRamp(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 5), d = Math.min(hz - 2, 7 + lv);
  const steel = "steelDark";
  dock(c, -x, 2, x + 1, d);
  for (let z = -d; z <= 2; z++) {
    const rise = variant === 3 ? Math.floor((z + d) / 4) - 1 : Math.min(1, Math.floor(z / 3));
    const width = variant === 1 ? 1 : variant === 3 ? 3 : x - 1;
    v.box(-width, rise, z, width + 1, rise + 1, z + 1, variant === 2 ? "wood" : "steelLight");
    for (const edge of [-width, width]) {
      if (variant === 1) v.put(edge, rise + 1, z, "iron");
      if (z % 4 === 0) v.box(edge, -4, z, edge + 1, rise, z + 1, "oak");
    }
  }
  if (variant === 1 || lv >= 2) {
    v.box(-3, 1, 2, 4, 4, 5, variant === 1 ? "tealDark" : "iron");
    v.clear(-1, 1, 4, 2, 3, 5);
  }
  if (variant === 2) {
    v.box(-x, 1, 1, -x + 1, 6, 2, "oak");
    v.box(-x, 5, 1, 1, 6, 2, "woodDark");
  }
  if (variant === 3) {
    for (const side of [-1, 1]) v.box(side * x, -2, -2, side * x + 1, 6 + lv, -1, steel);
    v.box(-x, 5 + lv, -2, x + 1, 6 + lv, -1, "amber");
  }
  if (lv >= 3) for (const side of [-1, 1]) v.box(side * (x - 1), 1, 5, side * (x - 1) + 1, 3, 7, "crate");
  if (lv >= 4) v.box(-x, 1, -2, -x + 1, 3, 2, "iron");
  if (lv === 5) for (const dx of [-x, x]) v.put(dx, 3, 4, "warmGlow", .65);
}

export function deepWaterFreightPier(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 3, 8 + lv), d = Math.min(hz - 3, 9 + lv);
  const top = 8 + lv;
  dock(c, -x, -d, x + 1, d);
  switch (variant) {
    case 0:
      for (const a of [-x + 1, x - 1]) for (const z of [-5, 0]) v.box(a, 1, z, a + 2, top, z + 1, "iron");
      for (const z of [-5, 0]) v.box(-x + 1, top, z, x + 1, top + 2, z + 1, "amber");
      v.box(-2, top - 1, -d - 1, 1, top + 1, 1, "steelDark");
      v.box(-1, 3, -d, 0, top, -d + 1, "iron");
      break;
    case 1:
      for (let z = -d - 1; z < 5; z++) {
        const y = 3 + Math.floor((4 - z) / 3);
        v.box(-2, y, z, 2, y + 2, z + 1, "steelDark");
        if (z % 4 === 0) for (const a of [-2, 1]) v.box(a, 1, z, a + 1, y, z + 1, "iron");
      }
      v.hollowBox(-4, 1, 4, 3, 7, 8, "tealDark");
      break;
    case 2:
      v.box(-x + 3, 1, -2, -x + 6, top, 1, "iron");
      for (let z = -d; z < 0; z++) {
        const y = top + Math.floor(z / 4);
        v.box(-x + 4, y, z, -x + 6, y + 1, z + 1, "amber");
      }
      v.box(-x + 4, 3, -d, -x + 5, top + Math.floor(-d / 4), -d + 1, "iron");
      canopy(c, 3, -4, x, 4, 5, "sawtooth");
      break;
    case 3:
      for (let z = -d - 1; z < -d + 5; z++) {
        const y = Math.floor((z + d) / 3);
        v.box(-5, y, z, 6, y + 1, z + 1, "steelLight");
      }
      for (const a of [-5, 5]) v.box(a, 1, -d + 3, a + 1, 6, -d + 4, "iron");
      v.box(-5, 5, -d + 3, 6, 6, -d + 4, "amber");
      for (let z = -d + 2; z < d; z += 3) v.put(0, 1, z, "cream");
      break;
  }
  for (let n = 0; n < lv; n++) {
    const z = d - 2 - n * 3;
    v.box(-x + 2, 1, z, -x + 6, 3 + Number(lv >= 4 && n % 2 === 0), z + 2, n % 2 ? "tealDark" : "brick");
  }
  if (lv >= 2) v.box(x - 3, 1, 3, x, 3, 7, "crate");
  if (lv === 5) for (const a of [-x + 1, x - 1]) v.put(a, 3, d - 2, "warmGlow", .75);
}

export function fishermensWharf(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 6 + Math.floor(lv / 2)), d = Math.min(hz - 3, 7 + lv);
  dock(c, -x, -d, x + 1, d);
  switch (variant) {
    case 0:
      for (const a of [-x + 1, -1]) for (const z of [-d + 2, 1]) v.box(a, 1, z, a + 1, 6, z + 1, "woodDark");
      v.box(-x + 1, 5, -d + 2, 0, 6, -d + 3, "oak");
      for (let y = 2; y < 5; y++) for (let a = -x + 1; a < 0; a++) {
        if ((a + y) % 2 === 0) v.put(a, y, -d + 3, "woodLight");
      }
      break;
    case 1:
      canopy(c, -x + 1, -d + 2, 0, 2, 5, "wave");
      for (let z = -d + 2; z < 4; z += 3) {
        v.hollowBox(1, 1, z, 4, 4, z + 3, "iron");
        v.clear(2, 2, z, 3, 3, z + 3);
      }
      break;
    case 2:
      for (let z = -d + 2; z < d - 3; z += 5) {
        v.box(-x + 1, 1, z, -1, 3, z + 2, "woodLight");
        for (const a of [-x + 1, -2]) v.box(a, 1, z, a + 1, 6, z + 1, "woodDark");
        for (let a = -x + 1; a < 0; a++) v.box(a, 5, z - 1, a + 1, 6, z + 3, a % 2 === 0 ? "brick" : "cream");
      }
      break;
    case 3:
      v.hollowBox(-x + 1, 1, -d + 2, 2, 6 + Number(lv >= 3), 1, "plaster");
      v.box(-3, 1, 1, 0, 5, 2, "steelDark");
      v.box(1, 1, -d + 3, 2, 8, -d + 4, "iron");
      v.box(1, 7, -d + 2, 5, 8, -d + 4, "amber");
      break;
  }
  for (let n = 0; n < lv; n++) bench(c, -x + 2, d - 2 - n * 2, 3);
  if (lv >= 2) v.box(1, 1, -2, 3, 3, 0, "crate");
  if (lv >= 4) dock(c, 2, -d - 2, x - 1, -d + 1, true);
  if (lv === 5) v.put(-x + 1, 3, d - 2, "warmGlow", .65);
}

export function fishAuctionHall(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const x = Math.min(hx - 2, 6 + lv), d = Math.min(hz - 3, 7 + lv);
  dock(c, -x, -d, x + 1, d);
  const y = 5 + Math.floor(lv / 2);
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
    canopy(c, -x + 1, -d + 2, -1, d - 2, y, "vault");
    canopy(c, 2, -d + 4, x, d - 3, y - 1, "sawtooth");
  } else {
    canopy(c, -x + 1, -d + 2, x, d - 4, y, variant === 0 ? "vault" : "sawtooth");
  }
  for (let n = 0; n < lv; n++) bench(c, -x + 2, -d + 4 + 3 * n, 3);
  if (lv >= 2) v.box(2, 1, d - 4, 5, 4, d - 2, "crate");
  if (lv >= 3) v.box(-2, 1, d - 3, 2, 3, d - 2, "woodLight");
  if (lv >= 4) canopy(c, -3, d - 4, 4, d - 1, 4, "glass");
  if (lv === 5) for (const a of [-3, 3]) v.put(a, 3, d - 2, "warmGlow", .6);
}
