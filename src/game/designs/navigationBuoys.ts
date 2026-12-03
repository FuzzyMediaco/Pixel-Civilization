import { disc } from "./commerceKit";
import type { Ctx } from "./kit";

type Hull = "ball" | "drum" | "spar" | "cone" | "pill";
type Topmark = "sphere" | "can" | "cone" | "cross" | "cardinal" | "cage";
type Paint = string | ((x: number, y: number, z: number) => string);

function hull(c: Ctx, x: number, z: number, r: number, form: Hull, paint: Paint) {
  const { v } = c;
  if (form === "pill") {
    for (let offset = -3; offset <= 3; offset++) {
      const edge = Math.floor(Math.abs(offset) === 3 ? r - 1 : r);
      v.box(x - edge, -1, z + offset, x + edge + 1, 0, z + offset + 1, "rubber");
      for (let xx = x - edge; xx <= x + edge; xx++) {
        v.put(xx, 0, z + offset, typeof paint === "string" ? paint : paint(xx, 0, z + offset));
        if (xx > x - edge && xx < x + edge)
          v.put(xx, 1, z + offset, typeof paint === "string" ? paint : paint(xx, 1, z + offset));
      }
    }
    return 2;
  }
  const sections = form === "ball" ? [r - .7, r, r, r - .7] :
    form === "drum" ? [r, r, r - .15] : form === "cone" ? [r, r, r - .75, r - 1.5] : [r, r - .3];
  for (const [i, radius] of sections.entries())
    disc(v, x + .5, z + .5, i - 1, i, Math.max(.6, radius), i === 0 ? "rubber" : paint);
  return sections.length - 1;
}

function layer(c: Ctx, x: number, y: number, z: number, radius: number, paint: Paint, inner = -1) {
  disc(c.v, x + .5, z + .5, y, y + 1, radius, paint, inner);
}

function liftingEye(c: Ctx, x: number, y: number, z: number, acrossX: boolean, paint: string) {
  const { v } = c;
  for (const side of [-1, 1]) {
    const xx = x + (acrossX ? side : 0), zz = z + (acrossX ? 0 : side);
    v.box(xx, y, zz, xx + 1, y + 2, zz + 1, paint);
    v.put(xx, y + 2, zz, paint);
  }
  v.put(x, y + 2, z, paint);
}

export function mooringBuoy(c: Ctx) {
  const { variant, v, lv } = c;
  const cream = "#e2d8bf";
  const r = [2.3, 3.1, 2, 1.65][variant];
  const plan: Hull[] = ["ball", "drum", "pill", "ball"];
  const twin = variant === 3, long = variant === 2;
  c.bob();
  let y: number;
  if (twin) {
    y = hull(c, -2, 0, r, "ball", cream) - 1;
    hull(c, 2, 0, r, "ball", cream);
    v.box(-2, y, 0, 3, y + 1, 1, "oak");
  } else y = hull(c, 0, 0, r, plan[variant], cream);

  if (lv >= 2) {
    if (twin) {
      for (const z of [-1, 1]) v.box(-2, y, z, 3, y + 1, z + 1, "steelLight");
      v.box(-1, y + 1, 0, 2, y + 2, 1, "iron");
    } else if (long) v.box(0, y, -2, 1, y + 1, 3, "steelLight");
    else layer(c, 0, y, 0, variant === 1 ? 2.1 : 1.5, variant === 1 ? "iron" : "steelLight");
  }
  const eyeY = y + (lv >= 2 ? 1 : Number(twin));
  liftingEye(c, 0, eyeY, 0, !long, "steelDark");

  if (lv >= 3) {
    const ropeColor = "#b78745";
    const hookZ = long ? 2 : 1;
    for (const [x, dy, z] of [[-1, 0, 0], [-1, 1, 1], [0, 2, 1], [1, 1, 1], [1, 0, 0]]) {
      v.put(x, eyeY + dy, hookZ + z, ropeColor);
    }
    if (long) v.box(-1, y, hookZ, 2, y + 1, hookZ + 1, "oak");
    else if (twin) v.box(-2, y, hookZ, 3, y + 1, hookZ + 1, "oak");
    else layer(c, 0, y - 1, 0, r, "#ede3c9", 1.4);
  }
  if (lv >= 4) {
    if (twin || long) {
      for (const x of [-3, 3]) v.box(x, 0, -2, x + 1, 2, 3, "rubber");
    } else layer(c, 0, 1, 0, r + .65, "rubber", Math.max(1, r - .4));
  }
  if (lv === 5) {
    const z = long ? -3 : -2;
    const x = twin ? 2 : 0;
    v.box(x - 1, y - 1, z, x + 2, y, 0, "iron");
    liftingEye(c, x, y, z, long, "steelLight");
    v.put(x, y - 1, z, "amber");
    if (twin) v.box(-2, y + 1, -1, 3, y + 2, 0, "steelDark");
  }
}

interface Mark {
  x: number;
  z: number;
  hull: Hull;
  radius: number;
  pillarRadius?: number;
  head: Topmark;
  cageTop?: Exclude<Topmark, "cage">;
  paint: Paint;
  top: string;
  accent: string;
  light: string;
  height: number;
}

function protectedLight(c: Ctx, x: number, y: number, z: number, paint: string, lens: string, reach = 1) {
  const { v } = c;
  layer(c, x, y, z, Math.max(1.5, reach + .45), paint);
  for (const dx of [-reach, reach]) for (const dz of [-reach, reach])
    v.box(x + dx, y + 1, z + dz, x + dx + 1, y + 3, z + dz + 1, paint);
  v.put(x, y + 1, z, lens, .88);
  c.blink(x, y + 1, z, lens);
  layer(c, x, y + 3, z, Math.max(1.5, reach + .45), paint);
}

function topmark(c: Ctx, x: number, y: number, z: number, style: Topmark, paint: string) {
  const { v } = c;
  if (style === "cross") {
    for (const offset of [-1, 0, 1]) {
      v.put(x + offset, y + offset + 1, z, paint);
      v.put(x + offset, y - offset + 1, z, paint);
    }
    v.put(x, y, z, paint);
  } else if (style === "can") {
    layer(c, x, y, z, 1.62, paint);
    layer(c, x, y + 1, z, 1.62, paint);
  } else if (style === "sphere") {
    for (const [layerIndex, r] of [.75, 1.5, .75].entries()) layer(c, x, y + layerIndex, z, r, paint);
  } else {
    const count = style === "cardinal" ? 2 : 1;
    for (let n = 0; n < count; n++) {
      layer(c, x, y + n * 2, z, 1.48, paint);
      v.put(x, y + n * 2 + 1, z, paint);
    }
  }
}

function marker(c: Ctx, spec: Mark) {
  const { x, z, radius, head, paint, top, accent, light, height } = spec;
  const { v, lv } = c;
  const base = hull(c, x, z, radius, spec.hull, paint);
  const mast = base + height + Number(lv >= 2) + Number(lv >= 4) * 2;
  const bodyRadius = spec.pillarRadius ?? (head === "can" ? 1.45 : head === "cage" ? .8 : .65);
  for (let y = base; y <= mast; y++) {
    layer(c, x, y, z, bodyRadius, lv >= 3 && y === base + 1 ? accent : paint);
  }
  if (head === "cage") {
    const r = spec.hull === "cone" ? 2 : 1;
    const platform = base - 1;
    const span = Math.max(3, height + 3 + Number(lv >= 2) + Number(lv >= 4));
    for (const offset of [-r, r]) for (const side of [-1, 1]) {
      v.box(x + offset, platform, z + side, x + offset + 1, platform + span, z + side + 1, "steelDark");
      v.put(x + offset, platform + span, z + side, accent);
    }
    v.box(x - r, platform + span, z - 1, x + r + 1, platform + span + 1, z + 2, accent);
    const lensY = platform + span - 1;
    layer(c, x, lensY - 1, z, 1.45, "iron");
    v.put(x, lensY, z, light, .82);
    c.blink(x, lensY, z, light);
    if (lv >= 4) protectedLight(c, x, platform + span + 1, z, "iron", light);
    topmark(c, x, platform + span + (lv >= 4 ? 5 : 1), z, spec.cageTop ?? "sphere", top);
    if (lv === 5) {
      layer(c, x, base, z, Math.max(1.5, radius - .4), accent);
      const outboard = Math.sign(x || 1) * (r + 1);
      v.box(Math.min(x, x + outboard), base + 1, z, Math.max(x, x + outboard) + 1, base + 2, z + 2, accent);
      v.box(x + outboard, base + 2, z + 1, x + outboard + 1, platform + span, z + 2, "iron");
      v.put(x + outboard, platform + span - 1, z, light, .8);
    }
  } else {
    const topY = mast + 1;
    if (lv >= 4) protectedLight(c, x, topY - 2, z, "steelDark", light);
    topmark(c, x, topY + Number(lv >= 4) * 2, z, head, top);
    if (lv === 5) {
      layer(c, x, base, z, Math.max(1.46, radius - .45), accent);
      v.box(x, base, z + 1, x + 1, topY - 1, z + 2, "steelLight");
      for (let y = base + 1; y < topY - 1; y += 2) v.put(x, y, z + 2, "iron");
    }
  }
  if (lv >= 2) {
    const reach = spec.hull === "spar" ? 1 : Math.floor(radius - .3);
    v.box(x - reach, base - 1, z + 1, x + reach + 1, base, z + 2, "iron");
    liftingEye(c, x, base, z + 1, true, "steelLight");
  }
  if (lv >= 3) {
    const guardRadius = spec.hull === "spar" ? 1.75 : radius + .56;
    layer(c, x, 1, z, guardRadius, accent, Math.max(.6, guardRadius - 1));
  }
}

export function safeWaterBuoy(c: Ctx) {
  const { variant } = c;
  const red = "#c74940";
  const stripe: Paint = (x, _y, z) => (Math.abs(x) === 1) !== (Math.abs(z) === 1) ? "white" : red;
  c.bob();
  // Fairway marks have red and white vertical stripes and a red spherical topmark.
  marker(c, { x: 0, z: 0, hull: (["ball", "drum", "spar", "cone"] as const)[variant],
    radius: [2.85, 2.15, 1.55, 3.35][variant], head: variant === 3 ? "cage" : "sphere",
    pillarRadius: variant === 1 ? 1.45 : undefined,
    paint: stripe, top: red, accent: red, light: "white", height: [0, 5, 7, 1][variant] });
}

export function shoalMarkerBuoy(c: Ctx) {
  const { variant } = c;
  const yellow = "#dbb74a";
  const cardinal: Paint = (_x, y) => y >= 2 ? "charcoal" : yellow;
  c.bob();
  // The north-cardinal variation displays two up-pointing black cones and black over yellow.
  marker(c, { x: 0, z: 0, hull: (["cone", "spar", "drum", "drum"] as const)[variant],
    radius: [3.05, 1.45, 2.55, 3.35][variant], head: (["cone", "cross", "cardinal", "cage"] as const)[variant],
    cageTop: "cross",
    paint: variant === 2 ? cardinal : yellow, top: variant === 2 ? "charcoal" : yellow,
    accent: variant === 2 ? "charcoal" : "orange", light: variant === 2 ? "white" : "amber", height: [1, 6, 3, 2][variant] });
}

export function channelMarkerBuoyPair(c: Ctx) {
  const { variant } = c;
  const profiles = [["drum", "cone"], ["spar", "spar"], ["drum", "cone"], ["ball", "drum"]] as const;
  const radius = [2.48, 1.55, 2.6, 2.4][variant];
  const height = [1, 6, 2, 3][variant];
  c.bob();
  // Region B lateral marks. Green can to port and red cone to starboard on entry.
  for (const side of [-1, 1]) {
    const starboard = side > 0;
    const paint = starboard ? "#c74842" : "#448b5d";
    const top = starboard ? "cone" : "can";
    marker(c, { x: side * 4, z: side, hull: profiles[variant][Number(starboard)], radius,
      head: variant === 2 ? "cage" : top, cageTop: top, paint, top: paint, accent: starboard ? "#e89076" : "#84bd91",
      light: starboard ? "#ff8a79" : "#a7f0bb", height: height + Number(starboard) });
  }
}
