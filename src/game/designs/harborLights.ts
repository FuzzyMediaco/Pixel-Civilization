import { disc, spinner } from "./commerceKit";
import { bollard, pierRail, raisedPier } from "./harborWorksKit";
import type { Ctx } from "./kit";

type Point = [number, number, number];
type Cap = "flat" | "cone" | "dome" | "gable" | "capsule";

function brace(c: Ctx, from: Point, to: Point, paint: string) {
  const steps = Math.max(...from.map((start, axis) => Math.abs(start - to[axis])), 1);
  for (let i = 0; i <= steps; i++) {
    const part = i / steps;
    c.v.put(from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part,
      from[2] + (to[2] - from[2]) * part, paint);
  }
}

function ring(c: Ctx, x: number, y: number, z: number, r: number, paint: string, inner = -1) {
  disc(c.v, x + .5, z + .5, y, y + 1, r, paint, inner);
}

function canopy(c: Ctx, x: number, y: number, z: number, halfX: number, halfZ: number, rise: number, paint: string) {
  for (let offset = -halfX; offset <= halfX; offset++) {
    const top = y + Math.round(rise * (1 - Math.abs(offset) / Math.max(1, halfX)));
    c.v.box(x + offset, Math.max(y, top - 1), z - halfZ, x + offset + 1, top + 1, z + halfZ + 1, paint);
  }
}

function lantern(c: Ctx, x: number, y: number, z: number, r: number, cap: string, lens: string,
  crown: Cap = "flat", rotating = false) {
  const { v, lv } = c;
  const tall = crown === "capsule" ? 4 + Number(lv >= 4) : 2 + Number(lv >= 3);
  const reach = Math.max(1, Math.floor(r - .5));
  ring(c, x, y, z, r + .25, cap);
  for (const dx of [-reach, reach]) for (const dz of [-reach, reach])
    v.box(x + dx, y + 1, z + dz, x + dx + 1, y + tall + 1, z + dz + 1, cap);
  const lightY = y + Math.ceil(tall / 2);
  v.box(x, y, z, x + 1, lightY, z + 1, cap);
  if (rotating) spinner(c, x, lightY, z, "y", .7).box(0, 0, 0, Math.max(2, reach + 1), 1, 1, lens, 1);
  else {
    v.put(x, lightY, z, lens, .95);
    c.blink(x, lightY, z, lens);
  }
  const top = y + tall + 1;
  if (crown === "gable") canopy(c, x, top, z, reach + 1, reach + 1, 2, cap);
  else {
    ring(c, x, top, z, r + .35, cap);
    if (crown !== "flat") {
      ring(c, x, top + 1, z, Math.max(.75, r - (crown === "cone" ? .65 : .45)), cap);
      ring(c, x, top + 2, z, Math.max(.65, r - (crown === "cone" ? 1.3 : 1.05)), cap);
      if (crown === "cone") v.put(x, top + 3, z, cap);
    }
  }
  if (crown === "capsule") {
    v.box(x - reach, y + 1, z - reach, x + reach + 1, top, z - reach + 1, cap);
    v.box(x - reach, y + 1, z - reach + 1, x - reach + 1, top, z + reach + 1, cap);
    v.box(x + reach, y + 1, z - reach + 1, x + reach + 1, top, z + reach + 1, cap);
    v.box(x - reach + 1, y + 1, z + reach, x + reach, y + 2, z + reach + 1, "steelLight");
    v.box(x - reach + 1, top - 1, z + reach, x + reach, top, z + reach + 1, "steelLight");
  }
}

function gallery(c: Ctx, x: number, y: number, z: number, radius: number, paint: string, rails = true) {
  ring(c, x, y, z, radius, paint);
  if (!rails) return;
  ring(c, x, y + 2, z, radius, paint, radius - .85);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const length = Math.hypot(dx, dz);
    c.v.put(x + Math.round(dx / length * Math.floor(radius)), y + 1,
      z + Math.round(dz / length * Math.floor(radius)), paint);
  }
}

function ladder(c: Ctx, x: number, y: number, z: number, top: number, paint: string, alongX = true) {
  for (const side of [-1, 1]) {
    const xx = x + (alongX ? side : 0), zz = z + (alongX ? 0 : side);
    c.v.box(xx, y, zz, xx + 1, top + 1, zz + 1, paint);
  }
  for (let step = y + 1; step <= top; step += 2) c.v.put(x, step, z, paint);
}

function daymark(c: Ctx, x: number, y: number, z: number, width: number, shape: "arrow" | "triangle" | "diamond", frame: string) {
  if (shape === "arrow") {
    c.v.box(x - width, y, z, x + width + 1, y + 1, z + 1, "cream");
    c.v.box(x, y - 1, z, x + width, y + 2, z + 1, frame);
    c.v.put(x, y - 2, z, frame);
    c.v.put(x, y + 2, z, frame);
    return;
  }
  for (let step = -width; step <= width; step++) {
    const reach = shape === "triangle" ? Math.floor((width - step) / 2) : width - Math.abs(step);
    for (let offset = -reach; offset <= reach; offset++) {
      c.v.put(x + offset, y + step, z, Math.abs(offset) === reach ? frame : offset === 0 ? "cream" : "redDark");
    }
  }
}

function riverBend(c: Ctx) {
  const { v, lv, variant } = c;
  const top = [4, 5, 6, 4][variant] + Number(lv >= 3) + Number(lv === 5);
  const x = variant === 1 ? 3 : 0;
  const cap: Cap = (["dome", "cone", "flat", "gable"] as const)[variant];
  const frame = variant === 2 ? "steelDark" : variant === 1 || variant === 3 ? "oak" : "iron";
  switch (variant) {
    case 0:
      for (let y = -2; y < top; y++) ring(c, 0, y, 0, y < 1 ? 2.5 : y < 3 ? 2 : 1.45, y % 2 === 0 ? "granite" : "stone");
      v.box(-2, 0, -1, 0, 2, 2, "granite");
      break;
    case 1:
      v.box(-4, -2, 0, -2, top + 2, 2, "oak");
      brace(c, [-4, 1, 0], [x, top - 1, 0], "woodDark");
      v.box(-4, top - 1, 0, x + 1, top, 2, "oak");
      ring(c, -3, top + 2, 0, .65, "steelLight");
      break;
    case 2:
      for (const [xx, zz] of [[-4, 2], [4, 2], [0, -4]]) brace(c, [xx, -2, zz], [Math.sign(xx), top, 0], "iron");
      for (const [xx, zz] of [[-3, 1], [3, 1], [0, -3]]) ring(c, xx, 0, zz, 1.15, "steelDark");
      break;
    case 3:
      for (const xx of [-2, 2]) v.box(xx, -2, 1, xx + 1, top, 3, "oak");
      v.box(-2, 1, 1, 3, 2, 4, "woodLight");
      v.box(-2, top - 1, 0, 3, top, 3, "oak");
      break;
  }
  if (lv >= 2) {
    const front = variant === 1 || variant === 3 ? 3 : 2;
    if (variant === 0 || variant === 2) brace(c, [0, top - 2, 0], [0, top - 2, front], frame);
    if (variant === 1) v.box(-4, top - 2, 1, -2, top - 1, front + 1, frame);
    if (variant === 3) v.box(-2, top - 2, 2, 2, top - 1, front + 1, frame);
    daymark(c, variant === 1 ? -3 : 0, Math.max(3, top - 2), front, variant === 1 ? 1 : 2,
      variant === 2 ? "triangle" : variant === 0 ? "diamond" : "arrow", frame);
  }
  if (lv >= 3) {
    gallery(c, x, top - 1, 0, variant === 2 ? 2.85 : 2.15, frame, variant === 2);
    ladder(c, variant === 1 ? -3 : variant === 0 ? -1 : 1, 0, variant === 0 ? 2 : variant === 1 ? -1 : 1, top, "steelLight");
  }
  if (lv >= 4) {
    const bar = variant === 1 ? 2 : 3;
    v.box(x - bar, top - 1, 0, x + bar + 1, top, 1, frame);
    for (const side of [-1, 1]) {
      v.put(x + side * bar, top, 0, "warmGlow", .8);
      c.blink(x + side * bar, top, 0, "warmGlow");
    }
  }
  if (lv === 5) {
    const entry = variant === 1 ? -3 : variant === 2 ? -2 : 0;
    const deckZ = variant === 2 ? 3 : 4;
    raisedPier(v, entry - 2, deckZ - 2, entry + 3, deckZ + 3, 0);
    for (const xx of [entry - 2, entry + 2]) v.box(xx, 1, deckZ, xx + 1, 4, deckZ + 1, "oak");
    canopy(c, entry, 4, deckZ, 2, 1, 1, variant === 2 ? "steelDark" : "slate");
  }
  lantern(c, x, top, 0, [1.65, 1.26, 1.62, 2.15][variant], frame, "warmGlow", cap);
}

function timberPier(c: Ctx) {
  const { v, lv, variant } = c;
  const z = [-2, -2, -3, -2][variant];
  const x = variant === 3 ? 3 : variant === 1 ? -1 : 0;
  const top = [7, 7, 10, 6][variant] + Number(lv >= 3) * 2 + Number(lv === 5) * 2;
  const end = lv >= 2 ? 8 : 5;
  const left = [-3, -5, -1, -4][variant], right = [4, 4, 2, 1][variant];
  const deckY = variant === 1 ? 1 : 0;
  raisedPier(v, left, z - 2, right, end, deckY);
  if (variant === 0) {
    for (const xx of [-3, 3]) for (const zz of [z - 1, z + 2]) {
      v.box(xx, 0, zz, xx + 1, top, zz + 1, "oak");
      brace(c, [xx, 0, zz], [-xx, top - 2, zz], "woodDark");
      brace(c, [xx, 1, zz], [xx, top - 1, zz === z - 1 ? z + 2 : z - 1], "oak");
    }
    v.box(-3, top - 1, z - 1, 4, top, z + 3, "woodLight");
  } else if (variant === 1) {
    const wallTop = top - 3;
    v.hollowBox(-4, 1, -4, 3, wallTop, 2, "woodLight");
    v.box(-2, 2, 1, 0, 5, 2, "woodDark");
    v.box(1, 3, 1, 2, 5, 2, "glass", .15);
    v.box(-4, 3, -1, -3, 5, 1, "glass", .1);
    canopy(c, x, wallTop, -1, 4, 3, 3, "terracotta");
    v.box(x - 1, top - 2, z - 1, x + 2, top, z + 2, "woodDark");
  } else if (variant === 2) {
    raisedPier(v, -5, z - 3, 6, z + 2, 0);
    for (const xx of [-5, 5]) {
      brace(c, [xx, 0, z], [0, top, z], "oak");
      brace(c, [xx, 0, z - 1], [0, top, z - 1], "woodDark");
    }
    v.box(-3, 4, z - 1, 4, 5, z + 1, "woodLight");
  } else {
    raisedPier(v, -3, z - 2, 6, z + 1, 0);
    for (const zz of [z - 1, z + 1]) {
      v.box(-3, 0, zz, -1, top + 2, zz + 1, "oak");
      brace(c, [-3, 2, zz], [x, top - 1, zz], "woodDark");
    }
    v.box(-3, top - 1, z - 1, x + 2, top, z + 2, "oak");
  }
  if (lv >= 2) {
    const stairX = [-2, -2, 0, -2][variant], stairZ = [0, 2, -2, 0][variant];
    ladder(c, stairX, deckY + 1, stairZ, top, variant === 2 ? "oak" : "steelLight");
    pierRail(v, [left, deckY, 2], [left, deckY, end - 1], "woodDark");
  }
  if (lv >= 3) gallery(c, x, top - 1, z, [3.6, 2.8, 2.3, 2.3][variant], "woodDark");
  if (lv >= 4) {
    const shedX = [2, 2, -4, -3][variant], shedZ = [3, 4, 0, 4][variant];
    if (variant === 2) raisedPier(v, -6, -3, -1, 3, deckY);
    for (const xx of [shedX - 1, shedX + 1]) for (const zz of [shedZ - 1, shedZ + 1])
      v.box(xx, deckY + 1, zz, xx + 1, deckY + 4, zz + 1, "oak");
    v.box(shedX - 1, deckY + 1, shedZ - 1, shedX + 2, deckY + 4, shedZ, "wood");
    canopy(c, shedX, deckY + 4, shedZ, 2, 2, 2, variant === 1 ? "terracotta" : "slate");
  }
  if (lv === 5) {
    pierRail(v, [right - 1, deckY, 3], [right - 1, deckY, end - 2], "steelLight");
    for (const xx of [left, right - 1]) bollard(v, xx, deckY + 1, end - 2);
    const reach = variant === 2 ? 2 : 1;
    v.box(x - reach, top - 2, z, x + reach + 1, top - 1, z + 3, "iron");
    v.put(x, top - 3, z + 2, "amber");
  }
  lantern(c, x, top, z, [2.35, 1.68, 1.4, 1.45][variant], "woodDark", "warmGlow",
    (["dome", "gable", "cone", "flat"] as const)[variant]);
}

function tidalFlats(c: Ctx) {
  const { v, lv, variant } = c;
  const deck = [4, 3, 8, 4][variant] + Number(lv >= 3) + Number(lv >= 4) * 2;
  const cabin = lv === 1 ? 0 : variant === 2 ? 1 : variant === 1 ? 3 : 4;
  const legs = [6, 8, 4, 4][variant];
  const reach = [4, 6, 5, 5][variant];
  const paint = variant === 2 ? "steelDark" : variant === 3 ? "woodLight" : "wood";
  for (let i = 0; i < legs; i++) {
    const angle = (i + .5) * Math.PI * 2 / legs;
    const x = Math.round(Math.cos(angle) * reach), z = Math.round(Math.sin(angle) * reach);
    const dx = Math.round(x * (variant === 2 ? .42 : .58)), dz = Math.round(z * (variant === 2 ? .42 : .58));
    brace(c, [x, -4, z], [dx, deck, dz], "iron");
    if (lv >= 3) brace(c, [dx, -1, dz], [x, deck - 1, z], "steelDark");
    if (lv >= 4) disc(v, x + .5, z + .5, -4, -3, 1.35, "iron");
  }
  const diameter = [4, 5.6, 3.1, 4.5][variant];
  gallery(c, 0, deck, 0, diameter, paint, lv >= 3);
  if (cabin) {
    if (variant === 3) {
      v.hollowBox(-3, deck + 1, -3, 4, deck + 1 + cabin, 4, "woodLight");
      v.box(-2, deck + 2, 3, -1, deck + 4, 4, "glass", .1);
      v.box(1, deck + 2, 3, 3, deck + 4, 4, "glass", .1);
      canopy(c, 0, deck + cabin + 1, 0, 4, 4, 2, "slate");
    } else {
      const r = diameter - (variant === 2 ? 1.35 : .8);
      for (let y = 1; y <= cabin; y++) ring(c, 0, deck + y, 0, r, variant === 2 ? "iron" : "plaster");
      for (const x of [-2, 0, 2]) if (variant !== 2) v.put(x, deck + 2, Math.floor(r), "glass", .15);
      ring(c, 0, deck + cabin + 1, 0, diameter - .55, "slate");
    }
  }
  if (lv >= 4) {
    const z = Math.floor(diameter - .5);
    ladder(c, 0, -1, z, deck, "steelLight");
    v.box(-1, deck, z, 2, deck + 1, z + 2, "steelDark");
    if (lv === 5) {
      const x = Math.ceil(diameter) - 1;
      pierRail(v, [x, deck, -2], [x, deck, 3], "oak");
      brace(c, [x - 1, deck - 2, 0], [x + 1, deck, 0], "iron");
      v.box(x, deck, -2, x + 2, deck + 1, 3, "woodLight");
      bollard(v, x + 1, deck + 1, 0);
      const tooling = variant === 2 ? "iron" : "plaster";
      const roof = variant === 2 ? "steelDark" : "slate";
      const bay = variant === 1 ? x - 1 : x;
      v.hollowBox(bay - 1, deck + 1, -3, bay + 2, deck + 4, 1, tooling);
      v.box(bay, deck + 1, 0, bay + 1, deck + 3, 1, "glass", .1);
      canopy(c, bay, deck + 4, -1, 1, 2, 1, roof);
    }
  }
  const top = deck + cabin + (cabin ? 2 + Number(variant === 3) : 1);
  lantern(c, 0, top, 0, [1.9, 2.45, 1.55, 1.83][variant], "slate", "warmGlow",
    (["cone", "dome", "flat", "gable"] as const)[variant]);
}

function graniteCliff(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const x = variant === 3 ? 2 : 0;
  const top = [14, 11, 13, 15][variant] + (lv - 1) * 2;
  const reach = [4.7, 4.2, 3.7, 2.8][variant];
  const frame = variant === 1 ? "brickDark" : "#a85742";
  for (let y = 0; y < top; y++) {
    const spread = reach - 1.45 * (y / top) ** .7;
    const color = y % 5 === 0 ? "granite" : "stone";
    if (variant === 1) {
      const r = Math.floor(spread);
      v.box(x - r, y, -r, x + r + 1, y + 1, r + 1, color);
    } else ring(c, x, y, 0, spread, color);
    if (y > 1 && y < top - 3 && y % 5 === 2) v.put(x, y, Math.floor(spread), "glass", .15);
  }
  // Irregular blocks extend off the sides of the occupied rock and leave the shore visible.
  const cliff = variant === 3 ? [-5, -3, 1, 4] : [-3, -2, 0, 3];
  for (const [i, xx] of cliff.entries()) {
    const tip = [(variant === 3 ? -9 : -5), -4, 3, 4][i];
    for (let z = Math.min(-2, tip); z <= Math.max(-2, tip); z++) {
      const h = Math.max(1, (variant === 3 ? 9 : 4) - Math.abs(z + 1) - i);
      v.box(xx - 1, 0, z, xx + 2, h, z + 1, (z + i) % 3 === 0 ? "granite" : "slateLight");
    }
  }
  if (lv >= 2) gallery(c, x, top - 1, 0, variant === 1 ? 4.5 : 4.12, frame);
  if (variant === 2 || lv >= 3 && variant === 1) {
    const back = -Math.min(hz - 3, lv >= 4 ? 11 : 8);
    const wall = lv >= 3 ? 5 : 3;
    v.hollowBox(-3, 0, back, 4, wall, -1, "granite");
    v.box(-1, 1, back, 1, 4, back + 1, "woodDark");
    if (lv >= 3) v.box(-3, 2, back + 1, -2, 4, back + 3, "glass", .1);
    canopy(c, 0, wall, Math.floor((back - 1) / 2), 4, Math.max(2, Math.floor((-back) / 2)), 2, "slate");
  } else if (lv >= 3) {
    const r = Math.floor(reach) + 1;
    for (let n = 0; n < 9; n++) {
      const angle = n * .36 - .75;
      const xx = Math.round(Math.cos(angle) * r) + x, zz = Math.round(Math.sin(angle) * r);
      if (xx >= c.hx - 1 || zz >= c.hz - 1) continue;
      v.box(xx - 1, n, zz, xx + 1, n + 1, zz + 2, "steelDark");
      v.box(xx, 0, zz, xx + 1, n + 1, zz + 1, "iron");
      v.put(xx, n + 1, zz + 1, "steelLight");
    }
  }
  if (lv >= 4) {
    for (let n = 0; n < 6; n++) {
      const z = 5 + n;
      const a = x - 2 - Math.floor(n / 2);
      v.box(a, 0, z, a + 3, Math.max(1, 4 - n), z + 1, "limestone");
    }
    ladder(c, x + 1, 1, Math.floor(reach), Math.min(top - 2, 12), "steelDark");
  }
  if (lv === 5) {
    gallery(c, x, top - 4, 0, variant === 3 ? 3.9 : 4.7, "steelDark");
    v.box(x - 3, 0, -5, x + 2, 2, -3, "stone");
    v.box(x - 3, 2, -5, x - 2, 6, -4, "granite");
    v.box(x + 1, 2, -5, x + 2, 6, -4, "granite");
    v.box(x - 3, 5, -5, x + 2, 6, -4, "slate");
  }
  lantern(c, x, top, 0, [3.0, 2.75, 2.6, 2.1][variant], frame, "#fff2b5",
    (["cone", "gable", "dome", "flat"] as const)[variant], lv >= 3);
}

function reefTower(c: Ctx) {
  const { v, lv, variant } = c;
  const top = [11, 16, 12, 8][variant] + Number(lv >= 2) + Number(lv >= 4) * 3 + Number(lv === 5) * 2;
  const cap = ["#45756e", "steelDark", "#376a69", "tealDark"][variant];
  const paint = ["granite", "iron", "slateLight", "stone"][variant];
  for (let y = -3; y < top; y++) {
    const t = Math.max(0, y / top);
    const radius = [4.8 - 3 * t ** .36, y < 3 ? 4 : 1.5, 3.9 - t * 1.4, 4.1 - t * 2.0][variant];
    ring(c, 0, y, 0, radius, variant === 1 && y % 3 === 2 ? "steelLight" : paint);
    if (variant === 0 && y % 4 === 1) v.put(0, y, Math.floor(radius), "glass", .1);
    if (variant === 1 && y < 3 && y % 3 === 2) ring(c, 0, y, 0, 4.45, "steelDark");
    if (variant === 2 && y < top - 1) {
      const extent = Math.round(5 - t * 3.3);
      for (const side of [-1, 1]) {
        const width = y >= 5 ? 1 : 2;
        v.box(side > 0 ? 2 : -extent, y, -width + 1, side > 0 ? extent + 1 : -1, y + 1, width, "granite");
        v.box(-width + 1, y, side > 0 ? 2 : -extent, width, y + 1, side > 0 ? extent + 1 : -1, "granite");
      }
    }
  }
  if (lv >= 2) {
    const z = variant === 2 ? 5 : variant === 1 ? 4 : variant === 3 ? 3 : 4;
    v.box(-1, 0, z - 1, 2, 1, z + 2, "iron");
    ladder(c, 0, 1, z, Math.min(7, top - 2), "steelLight");
    brace(c, [0, Math.min(7, top - 2), z], [0, Math.min(7, top - 2), 1], "iron");
  }
  if (lv >= 3) gallery(c, 0, top - 1, 0, [3.1, 3.55, 3.65, 4.3][variant], cap);
  if (lv >= 4) {
    if (variant === 1) {
      v.box(0, top - 2, -1, 5, top - 1, 1, "iron");
      brace(c, [0, top - 4, 0], [4, top - 1, 0], "iron");
      v.box(4, top - 4, 0, 5, top - 1, 1, "steelLight");
    } else for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      brace(c, [x * 2, top - 7, z * 2], [x, top, z], "steelDark");
      brace(c, [x * 2, top - 7, z * 2], [Math.sign(x), top - 6, Math.sign(z)], "iron");
    }
  }
  if (lv === 5) {
    const sprayRing = [3.65, 2.85, 4.1, 4.6][variant];
    const y = variant === 1 ? 4 : 2;
    ring(c, 0, y, 0, sprayRing, "steelDark");
    for (const side of [-1, 1]) brace(c, [side * 3, y, -1], [0, y - 2, -1], "iron");
  }
  lantern(c, 0, top, 0, [2.15, 1.65, 2.65, 3.45][variant], cap, "#fff2b5",
    (["cone", "flat", "gable", "capsule"] as const)[variant], lv >= 3);
}

function twinRange(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const rear = -hz + 5, front = hz - 5;
  for (const [index, z] of [rear, front].entries()) {
    const forward = index === 1;
    const climb = Number(lv >= 2) + Number(lv >= 4) * (forward ? 1 : 3) + Number(lv === 5) * (forward ? 1 : 2);
    const top = (forward ? [5, 4, 7, 4] : [12, 12, 10, 8])[variant] + climb;
    const frame = ["iron", "granite", "oak", "steelDark"][variant];
    if (variant === 0) {
      for (const xx of [-3, 3]) for (const zz of [-2, 2]) {
        brace(c, [xx, 0, z + zz], [Math.sign(xx), top, z + Math.sign(zz)], frame);
        brace(c, [xx, 0, z + zz], [-Math.sign(xx), Math.floor(top * .68), z + zz], frame);
      }
      v.box(-2, top - 1, z - 1, 3, top, z + 2, "steelLight");
    } else if (variant === 1) {
      const r = forward ? 3 : 2;
      v.box(-r, 0, z - 2, r + 1, 3, z + 3, "granite");
      v.box(-r + 1, 3, z - 1, r, top, z + 2, "limestone");
      if (!forward) v.box(-1, 5, z + 1, 2, 7, z + 2, "charcoal");
    } else if (variant === 2) {
      for (const xx of [-3, 3]) brace(c, [xx, 0, z], [0, top, z], frame);
      brace(c, [0, 0, z - 3], [0, top, z], "woodDark");
      v.box(-3, 2, z, 4, 3, z + 1, "woodLight");
      v.box(-1, top - 2, z - 1, 2, top, z + 2, "oak");
      daymark(c, 0, top - 2, z + 1, forward ? 2 : 3, "triangle", "cream");
    } else {
      v.box(-1, 0, z, 1, top, z + 1, frame);
      if (!forward) brace(c, [-2, 0, z - 2], [0, top - 1, z], frame);
      v.box(-1, top - 2, z, 2, top, z + 2, frame);
      daymark(c, 0, top - 1, z + 2, forward ? 2 : 4, "diamond", "charcoal");
    }
    if (lv >= 2) {
      ring(c, 0, top - 1, z, 2.3, frame);
      if (variant === 0 || variant === 1) v.box(-1, top - 2, z + 1, 2, top - 1, z + 3, "cream");
    }
    if (lv >= 3) {
      const reach = variant === 2 ? -2 : 2;
      ladder(c, 0, 0, z + reach, top - 1, variant === 2 ? "woodLight" : "steelLight");
      if (variant === 0 || variant === 1) daymark(c, 0, top - 2, z + 2, forward ? 1 : 2, "arrow", "iron");
    }
    if (lv >= 4) {
      gallery(c, 0, top - 1, z, forward ? 2.85 : 3.5, frame);
      if (forward) v.box(-2, 0, z - 2, 3, 1, z + 3, "granite");
    }
    if (lv === 5) {
      const d = forward ? -1 : 1;
      v.box(-3, top - 2, z, 4, top - 1, z + 1, frame);
      brace(c, [d * 3, top - 2, z], [0, top - 5, z], frame);
      v.put(d * 3, top - 1, z, "warmGlow", .75);
    }
    lantern(c, 0, top, z, [1.55, 1.85, 1.4, 1.28][variant], frame, "warmGlow",
      (["flat", "dome", "gable", "cone"] as const)[variant]);
  }
}

export function harborLight(c: Ctx, form: string) {
  switch (form) {
    case "river": return riverBend(c);
    case "pier": return timberPier(c);
    case "flats": return tidalFlats(c);
    case "cliff": return graniteCliff(c);
    case "reef": return reefTower(c);
    case "range": return twinRange(c);
  }
}
