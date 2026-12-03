import { disc, spinner } from "./commerceKit";
import type { Ctx } from "./kit";

type Point = [number, number, number];

function brace(c: Ctx, a: Point, b: Point, paint: string) {
  const steps = Math.max(...a.map((start, axis) => Math.abs(start - b[axis])));
  for (let i = 0; i <= steps; i++) {
    const along = steps ? i / steps : 0;
    c.v.put(a[0] + (b[0] - a[0]) * along, a[1] + (b[1] - a[1]) * along,
      a[2] + (b[2] - a[2]) * along, paint);
  }
}

function lantern(c: Ctx, x: number, y: number, z: number, size: number, cap: string, lens: string,
  peaked = false, rotating = false) {
  const { v, lv } = c;
  const tall = lv >= 3 ? 3 : 2;
  disc(v, x + .5, z + .5, y, y + 1, size + .4, cap);
  for (const dx of [-size + 1, size - 1]) for (const dz of [-size + 1, size - 1]) {
    v.box(x + dx, y + 1, z + dz, x + dx + 1, y + tall + 1, z + dz + 1, cap);
  }
  const lightY = y + Math.ceil(tall / 2);
  if (rotating) {
    spinner(c, x, lightY, z, "y", .7).box(0, 0, 0, size, 1, 1, lens, 1);
  } else {
    v.put(x, lightY, z, lens, .95);
    c.blink(x, lightY, z, lens);
  }
  disc(v, x + .5, z + .5, y + tall + 1, y + tall + 2, size + .5, cap);
  if (peaked || lv >= 5) {
    disc(v, x + .5, z + .5, y + tall + 2, y + tall + 3, Math.max(1, size - .6), cap);
    v.put(x, y + tall + 3, z, cap);
  }
}

function gallery(c: Ctx, x: number, y: number, z: number, size: number, paint: string) {
  disc(c.v, x + .5, z + .5, y, y + 1, size, paint);
  if (c.lv >= 4) {
    for (const [dx, dz] of [[-size + 1, 0], [size - 1, 0], [0, size - 1], [0, -size + 1]]) {
      c.v.put(x + dx, y + 1, z + dz, paint);
    }
  }
}

function riverBend(c: Ctx) {
  const { v, lv, variant } = c;
  const top = 3 + lv;
  let center = 0;
  switch (variant) {
    case 0:
      v.box(-1, 0, -1, 2, top, 2, "stone");
      break;
    case 1:
      center = 2;
      v.box(-2, 0, 0, -1, top - 1, 1, "oak");
      brace(c, [-2, 1, 0], [2, top - 1, 0], "woodDark");
      v.box(-2, top - 1, 0, 3, top, 1, "oak");
      break;
    case 2:
      for (const [x, z] of [[-2, 1], [2, 1], [0, -2]]) brace(c, [x, 0, z], [0, top, 0], "iron");
      break;
    case 3:
      v.box(-2, 0, -1, 3, 2, 2, "stone");
      for (const z of [-1, 1]) v.box(0, 2, z, 1, top, z + 1, "oak");
      v.box(-1, 2, 1, 2, 4, 2, "woodLight");
      v.put(0, 3, 2, "tealDark");
      break;
  }
  if (lv >= 2) gallery(c, center, top - 1, 0, 2.1, "iron");
  if (lv >= 4) brace(c, [center - 2, 0, 1], [center - 2, top - 1, 0], "steelLight");
  lantern(c, center, top, 0, 2, "steelDark", "warmGlow", variant === 3);
}

function timberPier(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const end = hz - 1, z = -2;
  const top = 5 + lv;
  for (let p = z - 2; p < end; p++) {
    v.box(-2, 0, p, 3, 1, p + 1, p % 3 === 0 ? "woodLight" : "wood");
    if (p % 3 === 0) for (const x of [-2, 2]) v.box(x, -3, p, x + 1, 1, p + 1, "woodDark");
  }
  let x = 0;
  switch (variant) {
    case 0:
      for (const a of [-2, 2]) for (const zz of [z - 1, z + 1]) {
        v.box(a, 1, zz, a + 1, top, zz + 1, "oak");
        brace(c, [a, 1, zz], [-a, Math.min(5, top - 1), zz], "woodDark");
      }
      break;
    case 1:
      v.hollowBox(-2, 1, z - 2, 3, top, z + 2, "wood");
      v.box(-1, 1, z + 1, 1, 4, z + 2, "woodDark");
      v.box(-2, 3, z, -1, 5, z + 1, "glass", .1);
      break;
    case 2:
      for (const dx of [-2, 2]) {
        brace(c, [dx, 1, z - 1], [0, top, z], "oak");
        brace(c, [dx, 1, z + 1], [0, top, z], "oak");
      }
      v.box(-2, 3, z, 3, 4, z + 1, "wood");
      break;
    case 3:
      x = 2;
      v.box(-2, 1, z, -1, top, z + 1, "oak");
      brace(c, [-2, 2, z], [2, top - 1, z], "woodDark");
      v.box(-2, top - 1, z, 3, top, z + 1, "oak");
      break;
  }
  if (lv >= 2) gallery(c, x, top - 1, z, 2.3, "woodLight");
  if (lv >= 4) for (const dx of [-2, 2]) v.box(dx, 1, z + 4, dx + 1, 2, end, "woodDark");
  lantern(c, x, top, z, 2, "woodDark", "warmGlow", variant !== 0);
}

function tidalFlats(c: Ctx) {
  const { v, lv, variant } = c;
  const deck = 3 + lv + (variant === 2 ? 2 : 0);
  const round = variant <= 1;
  const cabin = variant === 2 ? 0 : 3;
  const legs = variant === 0 ? 6 : variant === 1 ? 8 : 4;
  const reach = variant === 1 ? 5 : 4;
  for (let i = 0; i < legs; i++) {
    const angle = (i + .5) * Math.PI * 2 / legs;
    const x = Math.round(Math.cos(angle) * reach), z = Math.round(Math.sin(angle) * reach);
    const dx = Math.round(x * .56), dz = Math.round(z * .56);
    brace(c, [x, -4, z], [dx, deck, dz], "iron");
    if (lv >= 2) brace(c, [dx, -1, dz], [x, deck - 1, z], "steelDark");
    if (lv >= 4) disc(v, x + .5, z + .5, -4, -3, 1.4, "iron");
  }
  if (round) {
    gallery(c, 0, deck, 0, reach, "wood");
    disc(v, .5, .5, deck + 1, deck + cabin + 1, reach - 1, "plaster");
    for (let x = -2; x <= 2; x += 2) v.put(x, deck + 2, reach - 2, "glass", .1);
  } else if (cabin) {
    v.box(-3, deck, -3, 4, deck + 1, 4, "wood");
    v.hollowBox(-2, deck + 1, -2, 3, deck + 1 + cabin, 3, "woodLight");
    v.box(-1, deck + 2, 2, 2, deck + 3, 3, "glass", .1);
  } else gallery(c, 0, deck, 0, 2.8, "iron");
  if (cabin) gallery(c, 0, deck + cabin + 1, 0, reach - .5, "slate");
  const lanternBase = deck + cabin + (cabin ? 2 : 1);
  lantern(c, 0, lanternBase, 0, 2, "slate", "warmGlow", true);
}

function offshoreTower(c: Ctx, offshore: boolean) {
  const { v, lv, variant, hz } = c;
  const height = (offshore ? 6 : 11) + 2 * lv;
  const extent = offshore ? 4 : 5;
  const stone = offshore ? "granite" : "stone";
  const accent = offshore ? "tealDark" : "brickDark";
  for (let y = offshore ? -3 : 0; y < height; y++) {
    const t = Math.max(0, y / height);
    const size = extent - 2 * Math.pow(t, variant === 0 ? .42 : .83);
    const color = y === height - 3 && lv >= 3 ? accent : stone;
    if (variant === 1 && !offshore) {
      const inset = Math.floor(size);
      v.box(-inset, y, -inset, inset + 1, y + 1, inset + 1, color);
    } else {
      const paint = variant === 1 ? (y > 2 ? "iron" : "steelDark") : color;
      disc(v, .5, .5, y, y + 1, variant === 1 ? (y > 2 ? 2.7 : 3.7) : size, paint);
    }
    if (y < height - 4 && y % 5 === 2) v.put(0, y, Math.floor(size), "glass", .14);
  }
  if (variant === 2 && offshore) {
    for (const s of [-1, 1]) brace(c, [s * 4, -1, 2], [s * 2, height - 4, 1], "granite");
  } else if (variant === 2) {
    const back = -Math.min(hz - 2, 8);
    v.hollowBox(-3, 0, back, 4, 4, 0, "stone");
    v.box(-4, 4, back, 5, 5, -1, "slate");
    v.box(-2, 5, back + 1, 3, 6, -2, "slate");
  } else if (variant === 3 && !offshore) {
    for (let z = -7; z < 5; z++) {
      const h = Math.max(1, 7 - Math.abs(z + 1));
      v.box(-5, 0, z, -2, h, z + 1, z % 2 ? "granite" : "slate");
    }
  } else if (variant === 3) {
    gallery(c, 0, height - 3, 0, 3.2, "steelDark");
    disc(v, .5, .5, height - 2, height, 2.6, "plaster");
  }
  if (lv >= 2) gallery(c, 0, height - 1, 0, 3.8, accent);
  if (lv >= 4) for (let n = 0; n < 3; n++) v.put(-2, n, extent + 2 - n, "iron");
  lantern(c, 0, height, 0, 3, accent, "#fff2b5", variant === 3, lv >= 3);
}

function twinRange(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const positions: [number, number][] = [[-hz + 4, 8 + lv * 2], [hz - 4, 3 + lv]];
  for (const [z, top] of positions) {
    if (variant === 1) {
      v.box(-2, 0, z - 1, 3, 2, z + 2, "granite");
      v.box(-1, 2, z - 1, 2, top, z + 2, "limestone");
    } else {
      const frame = variant === 2 ? "oak" : "iron";
      for (const dx of [-2, 2]) for (const dz of [-1, 1]) {
        brace(c, [dx, 0, z + dz], [Math.sign(dx), top, z], frame);
        if (variant !== 3) brace(c, [dx, 0, z + dz], [-Math.sign(dx), Math.floor(top / 2), z + dz], frame);
      }
      if (variant >= 2) {
        for (let y = 1; y <= 3; y++) {
          const reach = variant === 2 ? 3 - y : 1 + (y === 2 ? 1 : 0);
          v.box(-reach, top - 4 + y, z + 1, reach + 1, top - 3 + y, z + 2, y === 2 ? "cream" : "brick");
        }
      }
    }
    if (lv >= 2) gallery(c, 0, top - 1, z, 2.6, variant === 2 ? "wood" : "iron");
    if (lv >= 4) for (let y = 0; y < top; y += 2) v.put(0, y, z - 1, "steelLight");
    lantern(c, 0, top, z, 2, "iron", "warmGlow", variant === 3);
  }
}

export function harborLight(c: Ctx, form: string) {
  switch (form) {
    case "river": return riverBend(c);
    case "pier": return timberPier(c);
    case "flats": return tidalFlats(c);
    case "cliff": return offshoreTower(c, false);
    case "reef": return offshoreTower(c, true);
    case "range": return twinRange(c);
  }
}
