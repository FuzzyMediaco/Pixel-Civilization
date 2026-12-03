import { disc } from "./commerceKit";
import { bench, door, gable, PixelVox, type Ctx } from "./kit";
import { leanRoof, trailBeam, trailFeature } from "./outdoorTrailKit";

export function trailheadKiosk(c: Ctx) {
  const { v, lv, variant } = c;
  const top = 5 + Number(lv >= 3);
  const map = (left: number, right: number, y: number, z: number, height: number) => {
    v.box(left - 1, y - 1, z - 1, right + 1, y + height + 1, z, "woodDark");
    v.box(left, y, z, right, y + height, z + 1, "cream");
    for (let a = left; a < right; a++) v.put(a, y + Math.floor(Math.abs(a) / 2), z, "tealDark");
    if (lv >= 3) v.put(right - 1, y + height - 1, z, "terracotta");
  };
  if (variant === 1) {
    v.hollowBox(-4, 0, -2, 4, 3, 2, "granite");
    for (let x = -4; x < 4; x += 2) v.put(x, 2, 1, "stone");
    map(-3, 3, 2, 2, 2);
    v.box(4, 0, 1, 5, top, 2, "woodDark");
    v.box(3, top - 1, 1, 6, top, 2, "tealDark");
  } else if (variant === 3) {
    for (const [x, z] of [[-3, 0], [3, 0], [0,-3]]) {
      v.box(x, 0, z, x + 1, top, z + 1, "oak");
    }
    map(-2, 2, 2, 1, 3);
    v.box(2, 1, -2, 3, 5, 2, "woodLight");
    disc(v, .5, .5, top, top + 1, 4.4, "slate");
    if (lv >= 2) disc(v, .5, .5, top + 1, top + 2, 2.45, "slateLight");
  } else if (variant === 2) {
    v.box(-2, 0, -2, -1, top + 1, -1, "steelDark");
    trailBeam(v, [2, 0, 1], [0, top + 1, -1], "steelDark");
    map(-1, 2, 2, 1, 3);
    leanRoof(v, -3, 4, -2, 3, top, 2, "steelLight", "x");
  } else {
    for (const x of [-3, 3]) v.box(x, 0, 0, x + 1, top, 1, "oak");
    map(-2, 3, 2, 1, 3);
    if (lv >= 2) gable(v, -4, top, -2, 4, 3, "x", "slate", "woodDark");
    else v.box(-3, top, 0, 4, top + 1, 1, "woodDark");
  }
  if (lv >= 2 && variant !== 0) v.box(-4, 0, 2, -3, 3, 3, "woodDark");
  if (lv >= 3) {
    v.box(-4, 0, -2, -3, 4 + Number(variant > 1), -1, "iron");
    v.box(-5, 3, -2, -1, 4, -1, "tealDark");
    v.put(-1, 3, -2, "cream");
  }
  if (lv >= 4) bench(v, -2, 0, 4, "x", "woodLight");
  if (lv === 5) {
    v.box(3, 0, 2, 4, 5, 3, "oak");
    v.put(3, 4, 3, "warmGlow", .5);
  }
  if (variant !== 1) trailFeature(c, "eave", 0, top, 1, 2);
}

export function campCookstation(c: Ctx) {
  const { v, lv, variant } = c;
  const y = variant === 0 ? 2 : 3;
  let grateX = -2;
  switch (variant) {
    case 0:
      for (const x of [-4,-1]) v.box(x, 0, -2, x + 1, y + 1, 2, "brick");
      v.box(-4, 0, -2, 0, y + 1, -1, "stone");
      v.box(-4, y, -2, 0, y + 1, 2, "granite");
      if (lv >= 3) v.box(-4, 2, -2, -3, 5, 0, "stone");
      break;
    case 1:
      grateX = 0;
      for (const [x, z] of [[-2,1],[2,1],[0,-2]]) trailBeam(v, [x, 0, z], [0, y, 0], "iron");
      disc(v, .5, .5, y - 1, y, 1.7, "iron");
      disc(v, .5, .5, y, y + 1, 2.4, "steelDark");
      if (lv >= 3) disc(v, .5, .5, y + 1, y + 2, 2.3, "iron", 1.6);
      break;
    case 2:
      for (const x of [-4, 3]) for (const z of [-2,1]) v.box(x, 0, z, x + 1, y, z + 1, "iron");
      v.box(-4, y - 1, -2, 4, y + 1, 2, "steelDark");
      for (const x of [-2, 2]) disc(v, x + .5, .5, y + 1, y + 2, 1.3, "charcoal");
      if (lv >= 3) v.box(1, y, -1, 4, y + 1, 1, "brass");
      break;
    case 3:
      v.hollowBox(-4, 0, -2, 0, y + 1, 2, "oak");
      v.box(-4, y, -2, 0, y + 1, 2, "steelDark");
      for (const x of [-5,1]) v.box(x, 0, -3, x + 1, 6, -2, "oak");
      leanRoof(v, -5, 2, -4, 3, 6, 1, "slate");
      if (lv >= 3) v.box(-5, 0, -2, -4, 4, 1, "woodDark");
      trailFeature(c, "eave", -2, 6, 1, 2);
      break;
  }
  if (variant !== 1) for (const zz of [-1, 1]) v.box(grateX - 1, y + 1, zz, grateX + 2, y + 2, zz + 1, "iron");
  v.put(grateX, y + 1, 0, "lava", .55);
  if (lv >= 2) {
    v.box(grateX - 1, y + 2, 1, grateX + 2, y + 3, 2, "iron");
    if (variant === 1) trailBeam(v, [grateX - 1, y, -1], [grateX - 2, y + 2, -2], "iron");
    v.box(grateX - 2, y + 2, -2, grateX - 1, y + 4, -1, "steelDark");
    v.put(grateX - 1, y + 3, -2, "steelLight");
  }
  if (lv >= 3) {
    v.box(grateX - 1, y + 2, -1, grateX + 1, y + 3, 1, "iron");
    c.smoke(grateX, y + 3, 0, "steam");
  }
  if (lv >= 4) {
    for (const x of [2,5]) for (const z of [-1,2]) v.box(x, 0, z, x + 1, 3, z + 1, "oak");
    v.box(2, 3, -1, 6, 4, 3, "woodLight");
  }
  if (lv === 5) {
    v.box(4, 4, 1, 6, 5, 3, "crate");
    v.put(3, 4, -1, "cream");
    if (variant !== 3) {
      for (const x of [2, 5]) v.box(x, 3, -1, x + 1, 7 + Number(x > 2), 0, "oak");
      leanRoof(v, 2, 7, -3, 2, 6, 2, "slate", "x");
    }
  }
}

export function campWaterPump(c: Ctx) {
  const { v, lv, variant } = c;
  const top = [4, 6, 3, 5][variant];
  const body = variant === 0 ? "tealDark" : variant === 1 ? "woodDark" : "copper";
  if (variant === 2) {
    v.box(-4, 0, -1, 1, 1, 2, "steelDark");
    v.box(-1, 1, -1, 1, top, 2, body);
    v.box(-2, 2, -1, 2, 3, 1, "iron");
    const pedal = new PixelVox(v.seed + 13);
    trailBeam(pedal, [0, 0, 0], [-2, -1, 1], "iron", 2);
    c.addRotor({ vox: pedal, pivot: [-2, 1.8, 0], speed: 0, axis: "x",
      path: { period: 3.3, keys: [[0,0,0,0,1],[.55,0,-.35,0,1],[.8,0,0,0,1]] } });
  } else if (variant === 3) {
    v.box(-2, 0, -2, 2, 3, 1, "granite");
    v.box(-1, 3, -1, 1, top, 1, "stone");
    disc(v, .5, 2.5, 0, 1, 2.35, "stone");
    disc(v, .5, 2.5, 1, 2, 2.25, "granite", 1.36);
  } else if (variant === 1) {
    for (const x of [-2,2]) v.box(x, 0, -1, x + 1, top, 0, "oak");
    v.box(-2, top - 1, -1, 3, top, 0, "woodDark");
    v.box(0, 0, 0, 1, top, 1, "iron");
  } else {
    disc(v, .5, .5, 0, 1, 1.9, "stone");
    disc(v, .5, .5, 1, top, 1.2, body);
  }
  const outlet = variant === 2 ? 4 : 0;
  const lip = variant === 2 ? 0 : 2;
  trailBeam(v, [0, top - 1, 0], [outlet, top - 1, lip], "iron");
  v.put(outlet, top - 2, lip, "steelLight");
  if (lv >= 2 && variant !== 2) {
    trailBeam(v, [0, top - 1, 0], [-3, top + Number(variant === 1), 0], "iron");
    v.put(-3, top + Number(variant === 1), 0, "woodDark");
  }
  if (lv >= 2 && variant === 2) v.box(-1, top, -1, 1, top + 2, 1, "copper");
  if (lv >= 3) {
    if (variant === 2) {
      v.box(2, 0, -2, 7, 1, 2, "steelDark");
      v.hollowBox(2, 1, -2, 7, 2, 2, "steelLight");
      v.box(3, 1, -1, 6, 2, 1, "water");
    } else {
      const shape = variant === 1 ? 2 : 1.5;
      disc(v, .5, 3.5, 0, 1, shape, "wood");
      disc(v, .5, 3.5, 1, 2, shape, variant === 3 ? "stone" : "steelDark", .8);
      v.put(0, 1, 3, "water");
    }
  }
  if (lv >= 4) {
    if (variant === 2) v.box(2, 0, -3, 7, 2, -2, "oak");
    else v.box(-2, 0, 2, -1, 1, 5, variant === 3 ? "granite" : "wood");
  }
  if (lv === 5) {
    if (variant !== 2) v.put(outlet, top - 3, lip, "water", .12);
    v.box(1, 0, -2, 3, variant === 2 ? 3 : 2, -1, "stone");
  }
}

export function campOuthouse(c: Ctx) {
  const { v, lv, variant } = c;
  const w = variant === 2 ? 3 : 2;
  const ht = variant === 0 ? 5 : variant === 3 ? 6 : 4 + Number(lv >= 3);
  const back = variant === 3 ? -3 : -2;
  const wall = ["oak", "wood", "granite", "#a5aba2"][variant];
  v.hollowBox(-w, 0, back, w + 1, ht, 3, wall);
  door(v, -1, 0, 2, variant === 2 ? "woodDark" : "woodLight", 2, 3, false);
  v.put(1, 1, 2, "iron");
  if (variant === 0) gable(v, -3, ht - 1, -3, 3, 3, "x", "slate", "oak");
  if (variant === 1) leanRoof(v, -3, 4, -3, 4, ht, 2, "slate");
  if (variant === 2) {
    v.box(-4, ht - 1, -3, 5, ht, 4, "stone");
    for (const x of [-3,3]) v.box(x, 0, 2, x + 1, ht, 4, "limestone");
  }
  if (variant === 3) {
    leanRoof(v, -3, 5, back - 1, 4, ht - 1, 3, "steelDark", "x");
    v.box(3, 0, 1, 4, ht, 5, "woodDark");
    v.box(-3, 1, back, -2, 4, 1, "slate");
  }
  if (lv >= 2) {
    v.box(-w, ht, back, -w + 1, ht + 3, back + 1, "iron");
    v.put(0, ht - 2, 2, "charcoal");
  }
  if (lv >= 3) {
    for (const x of [-2, 1]) v.box(x, 0, 3, x + 1, 4, 4, variant === 2 ? "stone" : "woodDark");
    v.box(-1, 0, 3, 1, 1, 4, "stone");
  }
  if (lv >= 4) {
    const side = variant === 1 ? -3 : w + 1;
    v.box(side, 0, 3, side + 1, ht - 1, 6, wall);
    if (variant === 2) v.box(-w - 1, 1, -1, -w, 4, 1, "glass", .08);
  }
  if (lv === 5) {
    v.box(-2, 4, 2, 3, 5, 5, variant === 2 ? "granite" : "woodDark");
    v.put(1, 3, 4, "warmGlow", .4);
  }
  trailFeature(c, "eave", 0, ht, 2, 2);
}

export function bearBox(c: Ctx) {
  const { v, lv, variant } = c;
  const bottom = variant === 3 ? 3 : 1;
  const top = variant === 1 ? 3 : bottom + (variant === 3 ? 5 : 3);
  const width = variant === 3 ? 2 : 3;
  const lid = variant === 1 ? "steelDark" : variant === 2 ? "granite" : "steelLight";
  const wall = variant === 2 ? "iron" : variant === 1 ? "oliveDrab" : "tealDark";
  if (variant === 3) {
    for (const x of [-1, 1]) {
      v.box(x, 0, -3, x + 1, 1, 4, "iron");
      v.box(x, 1, -1, x + 1, bottom + 1, 1, "iron");
    }
    v.box(-width, bottom - 1, -1, width + 1, bottom + 1, 1, "steelDark");
  } else for (const x of [-width, width]) for (const z of [-2,1]) v.box(x, 0, z, x + 1, bottom, z + 1, "iron");
  v.hollowBox(-width, bottom, -2, width + 1, top, 2, wall);
  if (variant === 2) {
    for (const x of [-4,4]) v.box(x, 0, -3, x + 1, 4, 2, "stone");
    v.box(-4, 4, -3, 5, 5, 2, lid);
  } else if (variant === 1) {
    for (let z = -2; z <= 2; z++) {
      v.box(-width, top + Number(z < 0), z, width + 1, top + 2, z + 1, lid);
    }
  } else {
    v.box(-width, top, -2, width + 1, top + 1, 2, lid);
  }
  if (variant === 0) v.box(0, bottom, 2, 1, top, 3, "iron");
  if (variant === 1) v.box(-width, top - 1, 2, width + 1, top, 3, "steelLight");
  if (variant === 3) {
    v.box(-width - 1, top - 3, 1, width + 2, top - 2, 3, lid);
    v.box(-2, bottom, 2, 3, bottom + 1, 3, "steelDark");
  }
  for (const x of variant === 0 ? [-2,2] : [0]) {
    v.put(x, top - 1, 2, "steelLight");
    if (lv >= 2) v.put(x, top - 2, 2, "iron");
  }
  if (lv >= 3) {
    for (const x of [-width, width]) v.put(x, top, -3, "iron");
    v.box(-width, top + 1, -2, width + 1, top + 2, -1, lid);
  }
  if (lv >= 4) {
    v.box(width + 1, bottom - 1, -1, width + 3, bottom + 1, 2, "iron");
    v.box(width + 1, 0, 1, width + 2, bottom, 2, "iron");
  }
  if (lv === 5) {
    v.box(-2, top + 1, 0, 3, top + 2, 2, lid);
    v.put(1, top - 1, 3, "cream");
  }
}

function woodStack(c: Ctx, x: number, right: number, z: number, front: number, bottom: number, rows: number) {
  const { v } = c;
  for (let y = 0; y < rows; y++) for (let xx = x + (y % 3 === 2 ? 1 : 0); xx < right; xx++) {
    if (y === rows - 1 && (xx + y) % 3 === 0) continue;
    v.box(xx, bottom + y, z, xx + 1, bottom + y + 1, front - 1, (xx + y) % 2 ? "woodDark" : "oak");
    v.put(xx, bottom + y, front - 1, (xx + 2 * y) % 3 === 0 ? "wood" : "woodLight");
  }
}

export function firewoodRack(c: Ctx) {
  const { v, lv, variant } = c;
  const count = 2 + Number(lv >= 2) + Number(lv >= 4);
  const z = -2, f = 2;
  const roof = ["woodDark", "slate", "oak", "terracotta"][variant];
  if (variant === 2) {
    const radius = 2.7 + Number(lv >= 4);
    for (let y = 0; y < count + 2; y++) {
      disc(v, .5, -.5, y, y + 1, Math.max(1.2, radius - Math.max(0, y - count + 1) * .7),
        (x, yy, zz) => (x + yy * 2 + zz * 3) % 3 === 0 ? "woodDark" : "woodLight");
    }
    if (lv >= 3) disc(v, .5, -.5, count + 1, count + 2, radius - .7, roof);
  } else {
    const w = variant === 3 ? 5 : 4;
    const top = 2 + count + Number(lv >= 3);
    for (const x of [-w,w]) for (const zz of [z, f - 1]) v.box(x, 0, zz, x + 1, top, zz + 1, "oak");
    v.box(-w, 1, z, w + 1, 2, f, "woodDark");
    if (variant === 3) {
      v.box(0, 0, z, 1, top, z + 1, "oak");
      woodStack(c, -w + 1, 0, z, f, 2, count);
      woodStack(c, 1, w, z + 1, f, 2, Math.max(1, count - 1));
    } else {
      woodStack(c, -w + 1, w, z, f, 2, count);
    }
    if (variant === 1) gable(v, -w - 1, top - 1, z - 1, w + 1, f + 1, "x", roof, "oak");
    else if (lv >= 3 || variant === 3) leanRoof(v, -w - 1, w + 2, z - 1, f + 1, top, 1, roof);
    if (lv >= 2) for (const side of [-w,w]) trailBeam(v, [side, 2, z], [side, top - 1, f - 1], "oak");
  }
  if (lv >= 4) {
    woodStack(c, -2, 3, 3, 5, 0, 1);
    for (const x of [-2,2]) v.put(x, 0, 3, "stone");
  }
  if (lv === 5) {
    woodStack(c, -3, 4, 3, 5, 1, 1);
    v.box(3, 0, 3, 4, 3, 4, "oak");
  }
}
