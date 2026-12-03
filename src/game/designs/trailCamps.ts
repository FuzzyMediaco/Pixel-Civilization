import { disc } from "./commerceKit";
import { bench, tree, PixelVox, type Ctx } from "./kit";
import { leanRoof, trailBeam, trailFeature } from "./outdoorTrailKit";

const cloths = ["#d7b297", "#688d69", "#e2c89d", "#5c797d"];

function pitchedTent(c: Ctx, x: number, z: number, form: number, lv: number, size = 1) {
  const { v } = c;
  const w = 3 + Number(lv >= 5 && size >= 1);
  const rear = z - (form === 3 ? 4 : 3);
  const front = z + (form === 2 ? 2 : 3);
  const color = cloths[form];
  const peak = (form === 2 ? 6 : form === 1 ? 4 : 5) + Number(lv >= 5);
  for (let zz = rear; zz <= front; zz++) {
    for (let xx = -w; xx <= w; xx++) {
      const across = Math.abs(xx / (w + .5));
      const along = Math.abs((zz - z) / (Math.max(z - rear, front - z) + .5));
      let shape: number;
      if (form === 0) shape = 1 - across;
      else if (form === 1) shape = Math.sqrt(Math.max(0, 1 - across ** 2 - along ** 2 * .8)) - .06;
      else if (form === 2) shape = 1 - Math.hypot(across * .86, along * .8);
      else shape = Math.sqrt(1 - across ** 2) * (zz === rear ? .7 : 1);
      const y = Math.floor(peak * shape * size);
      if (y <= 0) continue;
      if (zz === front && Math.abs(xx) <= 1 && form !== 3) v.box(x + xx, 3, zz, x + xx + 1, y + 1, zz + 1, color);
      else if (zz === front || zz === rear || Math.abs(xx) === w) {
        v.box(x + xx, 0, zz, x + xx + 1, y + 1, zz + 1, color);
      }
      const seam = lv >= 2 && (form === 1 ? Math.abs(zz - z) === 1 || xx === 0 : form === 2 ? xx === 0 : (zz - rear) % 3 === 0);
      v.put(x + xx, y, zz, seam ? "cream" : color);
    }
  }
  if (form === 3) {
    v.clear(x - 1, 0, front, x + 2, 4, front + 1);
    for (const side of [-1, 1]) v.box(x + side * 2, 0, front, x + side * 2 + 1, 5, front + 1, "wood");
  }
  const top = Math.floor(peak * size);
  if (form === 2 && top > 1) v.put(x, top - 1, z, color);
  v.box(x - 1, 0, front, x + 2, 1, front + 1, "woodLight");
  if (lv >= 2) {
    v.box(x - 1, 3, front, x + 2, 4, front + 1, "cream");
    v.put(x - 1, 2, front + 1, "warmGlow", .55);
  }
  if (lv >= 3) {
    const root = front + 2;
    for (const a of [-w - 1, w + 1]) {
      trailBeam(v, [x, Math.max(3, top - 1), front - 1], [x + a, 0, root], "#af9d78");
      v.put(x + a, 0, root, "iron");
    }
  }
  if (lv >= 4) {
    if (form === 1) {
      for (const a of [-2, 2]) v.box(x + a, 0, front + 1, x + a + 1, 3, front + 2, "oak");
      v.box(x - 2, 3, front - 1, x + 3, 4, front + 3, color);
    } else if (form === 2) {
      leanRoof(v, x - 4, x, front - 2, front + 2, 3, 1, color, "x");
      v.box(x - 4, 0, front + 1, x - 3, 3, front + 2, "oak");
    } else {
      for (const a of [-2, 2]) v.box(x + a, 0, front + 2, x + a + 1, 4, front + 3, "oak");
      v.box(x - 2, 3, front, x + 3, 4, front + 3, color);
    }
  }
  if (lv >= 5) v.box(x + 1, 0, front + 2, x + 3, 2, front + 3, "crate");
}

export function campTent(c: Ctx) {
  pitchedTent(c, 0, -1, c.variant, c.lv);
  if (c.lv >= 3) c.v.box(-4, 0, 4, -2, 1, 5, "crate");
}

function flame(c: Ctx, x: number, y: number, z: number, height: number) {
  const { v } = c;
  v.box(x - 1, y, z, x + 2, y + 1, z + 1, "charcoal");
  v.box(x, y, z - 1, x + 1, y + 1, z + 2, "woodDark");
  v.put(x - 1, y + 1, z, "lava", .76);
  v.put(x, y + 1, z, "fire", 1.04);
  v.put(x, y + 1, z + 1, "gold", .84);
  for (let i = 0; i < height; i++) {
    const yy = y + i + 1;
    v.put(x, yy, z, i === 0 ? "fire" : i < height - 1 ? "orange" : "gold", 1.2);
    if (i < height - 2) v.put(x + 1, yy, z, "lava", .85);
  }
  const ember = new PixelVox(v.seed + 27);
  ember.put(0, 0, 0, "warmGlow", 1);
  c.addRotor({
    vox: ember, pivot: [x, y + height, z], axis: "y", speed: 0,
    path: { period: 2.3, hideAtRest: true, keys: [[0, 0, 0, 0, 1], [.44, .6, 1.7, -.4, 1], [.68, 1, 3, -.7, 0]] },
  });
  c.smoke(x, y + height, z);
}

function hearth(c: Ctx, x: number, z: number, lv: number, variant: number) {
  const { v } = c;
  let y = 0;
  switch (variant) {
    case 0:
      disc(v, x + .5, z + .5, 0, lv >= 3 ? 2 : 1, 2.9,
        (xx, yy, zz) => (xx + yy + zz) % 3 === 0 ? "granite" : "stone", 1.75);
      break;
    case 1:
      for (const [dx, dz] of [[-2,0],[2,1],[0,-2]]) {
        trailBeam(v, [x + dx, 0, z + dz], [x, 2 + Number(lv >= 3), z], "woodDark");
      }
      if (lv >= 2) v.box(x - 2, 0, z - 1, x - 1, 1, z + 2, "oak");
      break;
    case 2:
      for (const [dx, dz] of [[-1,1],[1,1],[0,-1]]) trailBeam(v, [x + dx, 0, z + dz], [x, 2, z], "iron");
      disc(v, x + .5, z + .5, 2, 3, lv >= 3 ? 2.4 : 1.7, "steelDark");
      disc(v, x + .5, z + .5, 3, 4, lv >= 3 ? 2.7 : 2, "iron", 1.25);
      y = 3;
      break;
    case 3:
      disc(v, x + .5, z + .5, -1, 0, 1.8, "soilDark");
      disc(v, x + .5, z + .5, 0, 1, 2.2 + Number(lv >= 3) * .5, "soil", 1.55);
      v.put(x - 2, 0, z - 1, "granite");
      break;
  }
  flame(c, x, y, z, lv > 2 ? 3 : lv === 2 ? 2 : 1);
  if (lv >= 4) for (const dx of [-3,3]) v.box(x + dx, 0, z, x + dx + 1, 2, z + 2, "stone");
  if (lv >= 5) {
    v.put(x + 2, y + 1, z - 1, "lava", .82);
    v.box(x - 2, 0, z - 3, x + 1, 1, z - 2, "woodLight");
  }
}

export function campfireDesign(c: Ctx) {
  hearth(c, 0, 0, c.lv, c.variant);
}

export function picnicTable(c: Ctx) {
  const { v, lv, variant } = c;
  const length = 3 + Number(lv >= 3);
  const benchLen = length + Number(lv === 5);
  if (variant === 1) {
    disc(v, .5, .5, 3, 4, length - .2, "woodLight");
    v.box(-1, 0, -1, 2, 3, 2, "woodDark");
    for (const [x, z] of [[-4,-1],[4,0],[0,4]]) {
      disc(v, x + .5, z + .5, 0, 2, 1.1 + Number(lv >= 3) * .5, "oak");
    }
  } else {
    for (let z = -2; z <= 2; z++) {
      const end = variant === 3 && z % 2 === 0 ? length - 1 : length;
      v.box(-end, 3, z, end + 1, variant === 3 ? 5 : 4, z + 1, z % 2 ? "wood" : "woodLight");
    }
    for (const x of [-length + 1, length - 1]) {
      if (variant === 3) {
        for (const z of [-1,1]) v.box(x - 1, 0, z, x + 2, 3, z + 1, "woodDark");
        if (lv >= 2) v.box(x - 1, 1, -1, x + 2, 2, 2, "iron");
      } else {
        for (const side of [-1,1]) trailBeam(v, [x, 0, side * 3], [variant === 2 ? 0 : x, 3, side], "oak");
        if (lv >= 2) v.box(x, 1, -3, x + 1, 2, 4, "woodDark");
      }
    }
    for (const side of variant === 2 ? [-1] : [-1,1]) {
      const z = side * 4;
      const from = variant === 2 ? -benchLen + 1 : -benchLen;
      v.box(from, 1, z, benchLen + 1, 2, z + 1, variant === 3 ? "woodDark" : "oak");
      for (const x of [from, benchLen]) v.put(x, 0, z, variant === 3 ? "wood" : "iron");
    }
  }
  const top = variant === 3 ? 5 : 4;
  if (lv >= 2 && variant === 1) v.box(-2, 1, 0, 3, 2, 1, "woodDark");
  if (lv >= 4) {
    v.box(-1, top, 0, 2, top + 1, 2, "crate");
    v.put(-1, top + 1, 1, "terracotta");
  }
  if (lv === 5) {
    if (variant === 1) {
      v.box(0, 4, 0, 1, 8, 1, "woodDark");
      disc(v, .5, .5, 8, 9, 4.1, "#d9b559");
      disc(v, .5, .5, 9, 10, 2.2, "cream");
    } else {
      v.box(2, top, -1, 4, top + 1, 1, "cream");
      v.put(2, top + 1, 0, "red");
    }
  }
}

export function leanToShelter(c: Ctx) {
  const { v, lv, variant } = c;
  const left = [-5, -4, -4, -6][variant], right = [5, 4, 6, 7][variant];
  const back = [-3, -5, -4, -2][variant];
  const front = [3, 5, 4, 3][variant] + Number(lv >= 4);
  const low = [3, 3, 4, 2][variant] + Number(lv >= 3);
  const rise = [3, 5, 3, 2][variant];
  const vertical = ["oak", "woodDark", "steelDark", "granite"][variant];
  leanRoof(v, left - 1, right + 1, back, front, low, rise,
    ["slate", "woodDark", "steelLight", "stone"][variant], variant === 2 ? "x" : "z");
  for (const x of [left, right - 1]) for (const z of [back, front - 1]) {
    const y = variant === 2 ? low + Number(x > 0) * rise : low + Number(z > 0) * rise;
    v.box(x, 0, z, x + 1, y + 1, z + 1, vertical);
    if (lv >= 2) trailBeam(v, [x, y - 2, z], [x - Math.sign(x) * 2, y, z], vertical);
  }
  if (variant !== 2) v.box(left, 0, back, right, low, back + 1, variant === 3 ? "stone" : "wood");
  if (variant === 1) for (const x of [left, right - 1]) {
    for (let z = back + 1; z < front - 1; z++) {
      const height = low + Math.floor((z - back) * rise / (front - back));
      v.box(x, 0, z, x + 1, height, z + 1, z % 2 ? "oak" : "wood");
    }
  }
  if (variant === 3) {
    for (const x of [left, right - 1]) v.box(x, 0, back + 1, x + 1, 3, front, "granite");
    v.box(left, 0, front - 2, left + 3, low + 1, front, "granite");
    v.box(right - 3, 0, front - 2, right, low + 1, front, "granite");
  }
  if (lv >= 2) {
    bench(v, left + 1, 0, back + 2, "x", "woodLight");
    const x = variant === 1 ? right - 2 : left + 1;
    v.box(x, 0, back + 1, x + 1, 3, front - 1, vertical);
  }
  if (lv >= 3 && variant === 2) {
    const x = right - 2;
    v.box(x, 0, back, x + 1, low + 2, front - 1, "glass", .14);
  }
  if (lv >= 4) {
    v.box(left + 1, 0, front - 1, right - 1, 1, front + 1, variant === 3 ? "stone" : "woodLight");
    v.box(right - 2, 1, back + 1, right, 3, back + 3, "crate");
  }
  if (lv === 5) {
    const x = variant === 1 || variant === 2 ? right - 4 : left;
    const height = variant === 2 ? low + rise : low + 2;
    v.box(x, 0, front + 1, x + 1, height, front + 2, vertical);
    v.box(x, height - 1, front - 1, x + 4, height, front + 2, vertical);
    v.put(x + 1, height - 2, front, "warmGlow", .58);
  }
  trailFeature(c, "eave", 0, low + rise, front - 1, 3);
}

export function trailHammock(c: Ctx) {
  const { v, lv, variant } = c;
  const end = variant === 2 ? 5 : 4;
  const top = 5 + Number(lv >= 4);
  const cloth = variant === 1 ? "#af9b72" : cloths[variant];
  for (const side of [-1,1]) {
    const x = side * end;
    if (variant === 3) {
      trailBeam(v, [side * (end - 1), 0, 0], [side * (end + 2), 2, 0], "steelDark");
      trailBeam(v, [side * (end + 2), 2, 0], [x, top, 0], "steelDark");
      v.box(x - 1, 0, -2, x + 2, 1, 3, "iron");
      if (lv >= 2) for (const z of [-2, 2]) {
        trailBeam(v, [x, 1, z], [side * (end + 1), 3, 0], "steelLight");
      }
    } else {
      const wood = variant === 2 ? "oak" : "woodDark";
      const girth = variant === 2 ? 2 : 1;
      if (variant === 1) trailBeam(v, [x + side, 0, 0], [x, top, 0], "oak");
      else v.box(x, 0, 0, x + girth, top + girth, girth, wood);
      if (variant === 2) {
        trailBeam(v, [x, top - 1, 0], [x + side, top + 2, -2], "woodDark");
        disc(v, x + .5, -.5, top + 2, top + 3, 1.45, "leaf");
      }
    }
    if (lv >= 2 || variant === 3) {
      v.box(x - 1, top - 2, 0, x + 2, top - 1, 2, "cream");
      trailBeam(v, [x, top - 1, 0], [side * (end - 2), 2, 0], "cream");
    }
    if (lv >= 3) for (const z of [-1, 1]) v.put(x, 0, z, variant === 3 ? "steelDark" : "stone");
    if (lv >= 4 && variant !== 3) trailBeam(v, [x, 1, 0], [side * (end - 2), 0, 2], "oak");
  }
  const sling = new PixelVox(v.seed + 43);
  for (let x = -end; x <= end; x++) {
    const distance = end - Math.abs(x);
    const rise = Math.floor(x * x / (variant === 2 ? 5 : 4));
    const y = distance === 0 ? top - 1 : 2 + Math.min(top - 3, rise);
    const width = variant === 1 ? Math.min(3, distance) : distance <= 1 ? 0 : lv >= 3 ? 2 : 1;
    // The load-bearing cord joins the posts and keeps the animated fabric in their terrain group.
    v.put(x, y, 0, variant === 1 ? "oak" : "cream");
    for (let z = -width; z <= width; z++) {
      if (z === 0 || variant === 1 && x % 2 === 0 && Math.abs(z) !== width) continue;
      sling.put(x, y, z, Math.abs(z) === width ? (variant === 1 ? "oak" : "cream") : cloth);
    }
  }
  if (lv >= 5) {
    sling.box(-1, 3, -1, 1, 4, 2, "cream");
    if (variant === 0) {
      v.box(-3, 0, 3, -2, 3, 6, "oak");
      v.box(-4, 3, 3, -1, 4, 6, "woodLight");
      v.put(-3, 4, 4, "cream");
    } else if (variant === 1) {
      for (const x of [-2, 2]) {
        sling.box(x, 3, -4, x + 1, 4, 0, "woodLight");
        v.put(x, 3, 0, "woodLight");
        sling.box(x, 3, 1, x + 1, 4, 5, "woodLight");
      }
    } else if (variant === 2) {
      trailBeam(v, [end, top, 0], [end - 1, top + 2, 3], "woodDark");
      v.box(end - 1, top, 3, end, top + 3, 4, "iron");
      v.put(end - 1, top, 3, "warmGlow", .48);
    } else {
      for (const x of [-end, end]) {
        v.box(x - 1, 0, -3, x + 2, 1, 4, "steelDark");
        v.box(x - 1, 1, -3, x + 2, 2, -2, "steelLight");
      }
      sling.box(1, 3, 1, 3, 4, 2, "#7e9b98");
    }
  }
  c.addRotor({
    vox: sling, pivot: [0, 0, 0], axis: "x", speed: 0,
    path: { period: 5, keys: [[0,0,0,0,1],[.25,0,.15,.24,1],[.5,0,0,0,1],[.75,0,.15,-.24,1]] },
  });
}

export function woodlandCampsite(c: Ctx) {
  const { v, lv, variant } = c;
  const positions: readonly [number, number][] = [[-7,-5],[6,-6],[-5,-6],[5,-4]];
  const [x,z] = positions[variant];
  if (variant === 3) {
    leanRoof(v, x - 4, x + 4, z - 3, z + 4, 3, 2, "#6a7771");
    for (const dx of [-3,3]) for (const dz of [-3,3]) v.box(x + dx, 0, z + dz, x + dx + 1, dz < 0 ? 4 : 6, z + dz + 1, "oak");
    v.box(x - 2, 0, z - 3, x + 3, 3, z - 2, "woodDark");
  } else {
    pitchedTent(c, x, z, variant, Math.min(lv, 4));
  }
  hearth(c, variant === 0 ? 0 : x / 2 | 0, 4, Math.min(lv, 4), variant);
  if (lv >= 2) {
    const other = x < 0 ? 6 : -6;
    bench(v, other - 2, 0, 5, "x", "wood");
    v.box(other - 2, 1, 2, other + 2, 2, 4, "woodLight");
  }
  if (lv >= 3) {
    pitchedTent(c, -x, -5, variant === 0 ? 0 : (variant + 1) % 4, 2, .85);
    for (let n = -1; n < 7; n++) v.put(Math.round(Math.sin(n * .6)), 0, n, "path");
  }
  if (lv >= 4) {
    tree(v, -9, 0, 6, variant === 1 ? "oak" : "pine", .50, v.seed);
    tree(v, 9, 0, 5, "pine", .58, v.seed + 9);
    for (const [a, b] of [[-9,6],[9,5]]) v.box(a, 0, b, a + 1, 6, b + 1, "woodDark");
    v.box(x, 0, 6, x + 2, 2, 8, "crate");
  }
  if (lv === 5) for (const xx of [-8, 7]) {
    v.box(xx, 0, 0, xx + 1, 4, 1, "oak");
    v.put(xx, 4, 0, "warmGlow", .72);
  }
}
