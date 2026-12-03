import { disc } from "./commerceKit";
import type { Ctx } from "./kit";

type Float = "ball" | "drum" | "spar" | "cone" | "pill";

function float(c: Ctx, x: number, z: number, r: number, form: Float, paint: string, rim: string) {
  const { v } = c;
  if (form === "pill") {
    for (let zz = -3; zz <= 3; zz++) {
      const edge = Math.abs(zz) === 3 ? r - 1 : r;
      v.box(x - edge, 0, z + zz, x + edge + 1, 1, z + zz + 1, paint);
      v.box(x - edge + 1, 1, z + zz, x + edge, 2, z + zz + 1, rim);
    }
    return 2;
  }
  const cuts = form === "ball" ? [r - 1, r, r, r - 1] :
    form === "drum" ? [r, r, r] : form === "cone" ? [r, r, r - 1, r - 2] : [r, r - 1];
  for (let y = -1; y < cuts.length - 1; y++) {
    disc(v, x + .5, z + .5, y, y + 1, Math.max(.65, cuts[y + 1]), y === -1 ? rim : paint);
  }
  return cuts.length - 1;
}

function cage(c: Ctx, x: number, y: number, z: number, h: number, paint: string) {
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    c.v.box(x + dx, y, z + dz, x + dx + 1, y + h, z + dz + 1, "steelDark");
  }
  disc(c.v, x + .5, z + .5, y + h, y + h + 1, 1.7, paint);
}

function eye(c: Ctx, x: number, y: number, z: number, paint: string) {
  for (const side of [-1, 1]) c.v.box(x + side, y, z, x + side + 1, y + 2, z + 1, paint);
  c.v.box(x - 1, y + 2, z, x + 2, y + 3, z + 1, paint);
}

export function mooringBuoy(c: Ctx) {
  const { variant, v, lv } = c;
  const paint = "#e1d5bc", trim = "rubber";
  c.bob();
  if (variant === 3) {
    float(c, -2, 0, 1.75, "ball", paint, trim);
    float(c, 2, 0, 1.75, "ball", paint, trim);
    v.box(-2, 2, 0, 3, 3, 1, "wood");
    eye(c, 0, 3, 0, "steelDark");
    if (lv >= 2) v.box(-2, 2, 1, 3, 3, 2, "steelDark");
    if (lv >= 4) for (const x of [-2, 2]) v.box(x, 2, -1, x + 1, 4, 0, "iron");
  } else {
    const form: Float = variant === 0 ? "ball" : variant === 1 ? "drum" : "pill";
    const y = float(c, 0, 0, variant === 1 ? 3 : 2, form, paint, trim);
    if (lv >= 2) {
      if (variant === 2) v.box(0, y, -2, 1, y + 1, 3, "wood");
      else disc(v, .5, .5, y, y + 1, 1.6, "steelLight");
    }
    eye(c, 0, y + Number(lv >= 2), 0, "steelDark");
    if (lv >= 4) {
      v.put(-1, y, 1, "iron");
      v.put(1, y, 1, "iron");
    }
  }
  if (lv >= 3) {
    const reflectorX = variant === 3 ? 2 : 0;
    const reflectorZ = variant === 0 || variant === 3 ? 1 : 2;
    v.put(reflectorX, 1, reflectorZ, "amber");
    if (lv === 5) v.put(reflectorX, 1, -reflectorZ, "amber");
  }
}

function marker(c: Ctx, x: number, z: number, form: Float, superstructure: "ball" | "column" | "cage" | "cone",
  paint: string, stripe: string, height = 0) {
  const { v, lv } = c;
  const radius = form === "spar" ? 1.65 : form === "cone" ? 2.65 : 2.6;
  const deck = float(c, x, z, radius, form, paint, "rubber");
  const mastTop = deck + 2 + height + Number(lv >= 3) + Number(lv >= 5);
  if (superstructure === "cage") {
    cage(c, x, deck, z, mastTop - deck, paint);
  } else {
    const r = superstructure === "column" ? 1.45 : .6;
    for (let y = deck; y <= mastTop; y++) {
      disc(v, x + .5, z + .5, y, y + 1, r, y === deck + 1 ? stripe : paint);
    }
    if (superstructure === "ball") {
      disc(v, x + .5, z + .5, mastTop, mastTop + 1, 1.5, paint);
      v.put(x, mastTop + 1, z, paint);
    } else if (superstructure === "cone") {
      disc(v, x + .5, z + .5, mastTop - 1, mastTop, 1.5, paint);
      v.put(x, mastTop, z, paint);
    }
  }
  if (lv >= 2) {
    for (const side of [-1, 1]) v.put(x + side, deck, z + 1, "steelLight");
    v.box(x, deck, z + 1, x + 1, deck + 2, z + 2, "steelLight");
  }
  if (lv >= 4 || superstructure === "cage") {
    const y = superstructure === "cage" ? mastTop - 1 : mastTop + 2;
    const lightZ = lv >= 4 && superstructure === "cage" ? z + 1 : z;
    if (lv >= 4) v.box(x - 1, y - 1, lightZ, x + 2, y, lightZ + 1, "steelDark");
    v.put(x, y, lightZ, stripe, .75);
    c.blink(x, y, lightZ, stripe);
  }
}

export function safeWaterBuoy(c: Ctx) {
  c.bob();
  const profile = (["ball", "drum", "spar", "drum"] as const)[c.variant];
  const head = (["ball", "column", "ball", "cage"] as const)[c.variant];
  // Safe-water marks carry red and white. The head helps recognition without color.
  marker(c, 0, 0, profile, head, "#c74940", "white", c.variant === 2 ? 2 : 0);
  for (const x of [-1, 1]) c.v.put(x, 1, 1, "white");
}

export function shoalMarkerBuoy(c: Ctx) {
  c.bob();
  const profile = (["cone", "spar", "drum", "drum"] as const)[c.variant];
  const head = (["cone", "column", "cone", "cage"] as const)[c.variant];
  marker(c, 0, 0, profile, head, "#dbb74a", "amber", c.variant === 1 ? 2 : 1);
  if (c.variant === 0) disc(c.v, .5, .5, 0, 1, 3.5, "#dbb74a");
  if (c.variant === 1) c.v.box(-1, 3, 0, 2, 4, 1, "#dbb74a");
  if (c.variant === 2) {
    // Two tips point up in the north-cardinal interpretation.
    const top = (c.lv >= 3 ? 1 : 0) + (c.lv >= 5 ? 1 : 0) + 5;
    const raised = top + Number(c.lv >= 4);
    disc(c.v, .5, .5, raised + 1, raised + 2, 1.5, "charcoal");
    c.v.put(0, raised + 2, 0, "charcoal");
  }
}

export function channelMarkerBuoyPair(c: Ctx) {
  c.bob();
  const sides = [
    ["drum", "cone", "column", "cone"],
    ["spar", "spar", "column", "cone"],
    ["drum", "cone", "cage", "cage"],
    ["ball", "drum", "column", "column"],
  ] as const;
  const [can, cone, left, right] = sides[c.variant];
  marker(c, -4, -1, can, left, "#448b5d", "#a7f0bb", c.variant === 1 ? 2 : 0);
  marker(c, 4, 1, cone, right, "#c74842", "#ff9b7a", c.variant <= 1 ? 2 : 1);
}
