import type { Ctx } from "./kit";
import {
  arcade, centeredRect, courtyardTree, deck, fillRect, homeShell, lightModern, noteHousingEave, plasterHome, plantedBox,
  railLine, roofOver, stairRun, timberHome, trellis, type HouseMaterials, type HouseRoof, type LotRect,
} from "./expansionHousingKit";

const courtyardTimber: HouseMaterials = { wall: "plaster", frame: "redDark", glass: "tealDark", roof: "slate", sill: "limestone" };

function hallWithEaves(c: Ctx, rect: LotRect, height: number, material: HouseMaterials, open = false, across: "x" | "z" = "z") {
  const [x, z, X, Z] = rect;
  if (open) {
    arcade(c, x, Z - 1, X - x, 0, height, material.frame, "x", 4);
    arcade(c, x, z, Z - z, 0, height, material.frame, "z", 5);
    for (const b of [z, Z - 1]) fillRect(c, [X - 1, b, X, b + 1], 0, height, material.frame);
    fillRect(c, [x, Z - 2, X, Z], 0, 1, material.sill);
  } else homeShell(c, rect, 0, height, material, { frame: true, glazing: "lattice" });
  roofOver(c, rect, height, 3, "eaves", material, across);
  const center = Math.floor((x + X) / 2);
  if (open) (c.eraFeatures ??= []).push({ kind: "gate", x: center, y: height, z: Z, span: Math.min(4, Math.floor((X - x) / 2)) });
}

/** A sequence of low halls with genuine sky visible in the spaces between. */
export function siheyuanCompound(c: Ctx) {
  const { hx, hz, lv, variant } = c;
  const width = Math.min(hx - 3, 10 + lv);
  const back = -Math.min(hz - 4, 9 + lv * 2);
  const front = Math.min(hz - 4, 8 + lv * 2);
  const offset = variant === 1 ? 4 : variant === 3 ? -4 : 0;
  const p = variant === 3 ? { ...courtyardTimber, wall: "#a98f76", roof: "#455551" } : courtyardTimber;
  const main: LotRect = [
    -width + Number(variant === 2) * 3 + Number(variant === 1), back,
    width - Number(variant === 3) * 3, back + (variant === 2 ? 4 : 6),
  ];
  const mainHeight = variant === 3 ? 7 : 5;
  hallWithEaves(c, main, mainHeight, p);
  const gate: LotRect = variant === 1 ? [offset - 2, front - 5, offset + 3, front + 1] :
    variant === 2 ? [-5, front - 2, 6, front + 1] : [offset - 3, front - 3, offset + 4, front + 1];
  hallWithEaves(c, gate, 4 + Number(variant === 3) * 3, p, true, variant === 1 ? "x" : "z");
  if (variant === 3) {
    const [x, z, X, Z] = gate;
    const raisedGate: LotRect = [x + 1, z, X - 1, Z - 1];
    fillRect(c, raisedGate, 8, 11, p.frame);
    for (const a of [x + 2, x + 4]) fillRect(c, [a, Z - 2, a + 1, Z - 1], 9, 11, "cream");
    roofOver(c, raisedGate, 11, 3, "eaves", { ...p, sill: "slateLight" }, "z");
    for (const a of [x + 1, X - 2]) {
      fillRect(c, [a, Z - 1, a + 1, Z], 0, 4, "brickDark");
      c.v.put(a, 4, Z - 1, "warmGlow", .55);
    }
  }
  fillRect(c, [offset - 1, back + 6, offset + 1, front - 2], 0, 1, "path2");

  if (variant === 0) {
    fillRect(c, [-width, front - 1, -3, front], 0, 2, "limestone");
    fillRect(c, [4, front - 1, width, front], 0, 2, "limestone");
  } else if (variant === 1) {
    const basin: LotRect = [-5, 0, 4, 5];
    fillRect(c, basin, 0, 1, "waterDeep");
    fillRect(c, [-6, 0, -5, 5], 0, 1, "limestone");
    fillRect(c, [4, 0, 5, 5], 0, 1, "limestone");
    hallWithEaves(c, [width - 5, -2, width, 5], 4, p, true, "x");
  } else if (variant === 2) {
    hallWithEaves(c, [-6, -2, 5, 2], 4, p, true);
    fillRect(c, [-width + 1, -2, -6, -1], 0, 3, p.sill);
  } else {
    hallWithEaves(c, [width - 4, -5, width, front - 1], 6, p, false, "x");
    fillRect(c, [-width, -3, -width + 1, front], 0, 3, "brick2");
  }
  if (lv >= 2) hallWithEaves(c, [-width - 1, back + 6, -width + 4, variant === 1 ? 2 : front - 3], 4, p, false, "x");
  if (lv >= 3) hallWithEaves(c, [width - 4, back + 7, width + 1, variant === 2 ? front - 2 : 3], 4 + Number(variant === 3), p, variant === 1, "x");
  if (lv >= 4) {
    fillRect(c, [offset - 4, front - 7, offset + 2, front - 6], 0, 4, "plaster");
    roofOver(c, [offset - 4, front - 7, offset + 2, front - 6], 4, 1, "eaves", p, "z");
    hallWithEaves(c, [offset + 4, front - 5, width, front], 4, p, true);
    courtyardTree(c, variant === 1 ? 4 : -4, -4, 0, 4);
  }
  if (lv === 5) {
    hallWithEaves(c, [-width, front - 3, offset - 4, front + 1], 4, p, variant !== 3);
    for (const x of [offset - 2, offset + 2]) fillRect(c, [x, front, x + 1, front + 1], 2, 3, "warmGlow", .9);
    plantedBox(c, [-5, -5, -2, -3], 0, "pink");
    plantedBox(c, [3, -5, 6, -3], 0, "pink");
    courtyardTree(c, 4, 5);
  }
}

const machiyaTimber: HouseMaterials = { wall: "woodLight", frame: "woodDark", glass: "glassDark", roof: "slate", sill: "limestone" };

function machiyaFront(c: Ctx, rect: LotRect, height: number, p: HouseMaterials, tall = false) {
  const [x, z, X, Z] = rect;
  homeShell(c, rect, 0, height, p, { frame: true, glazing: "lattice" });
  const door = Math.floor((x + X) / 2);
  fillRect(c, [x + 1, Z, X - 1, Z + 1], 1, Math.min(height, 5), p.glass, .15);
  for (let a = x + 1; a < X - 1; a += 2) fillRect(c, [a, Z, a + 1, Z + 1], 1, Math.min(height, 5), p.frame);
  fillRect(c, [door - 1, Z, door + 1, Z + 1], 1, 4, p.frame);
  if (tall) {
    fillRect(c, [x + 1, Z - 1, X - 1, Z], 6, height - 1, "glassDark", .14);
    for (let a = x; a < X; a += 2) fillRect(c, [a, Z, a + 1, Z + 1], 6, height, p.frame);
    roofOver(c, [x, Z, X, Z + 1], 5, 1, "lean", p, "z");
  }
  const across = c.variant >= 2 ? "x" : "z";
  const rise = c.variant === 0 ? 4 : c.variant === 2 ? 5 : 3;
  roofOver(c, rect, height, rise, c.variant === 1 ? "eaves" : "ridge", p, across);
  (c.eraFeatures ??= []).push({ kind: "eave", x: door, y: height, z: Z + 1, span: Math.max(1, Math.min(4, Math.floor((X - x) / 2) - 1)) });
  fillRect(c, [door, Z + 1, door + 2, Z + 2], 0, 1, p.sill);
}

/** Latticed merchant frontage, separate rear rooms and glimpses into the narrow lot. */
export function machiyaTownhouse(c: Ctx) {
  const { variant, lv, hx, hz } = c;
  const tall = lv >= 2;
  const front = 6;
  const first = variant === 1 ? -1 : variant === 3 ? 1 : -4;
  const p = variant === 2 ? { ...machiyaTimber, frame: "brickDark" } : machiyaTimber;
  if (variant === 2) {
    machiyaFront(c, [-7, -4, -1, front], tall ? 8 : 6, p, tall);
    machiyaFront(c, [0, -7, 6, front - 2], tall ? 7 : 5, { ...p, wall: "#d4ba9b" }, tall);
    fillRect(c, [-1, -2, 1, 4], 0, 1, "path");
    for (const [x, z] of [[-6, front], [5, front - 2]]) {
      fillRect(c, [x, z - 1, x + 1, z + 2], 4, 5, p.frame);
      fillRect(c, [x, z + 1, x + 1, z + 2], 2, 4, "red");
    }
  } else {
    const width = variant === 3 ? 9 : variant === 1 ? 10 : 11;
    machiyaFront(c, [-Math.floor(width / 2), first, Math.ceil(width / 2), front], tall ? 8 : 6, p, tall);
  }
  if (variant === 1 || variant === 3 || lv >= 3) {
    const back = -Math.min(hz - 3, 9 + lv * 2);
    const store: LotRect = variant === 1 ? [-4, back, 4, first - 3] :
      variant === 2 ? [-7, back, -1, first - 3] : [-4, back, 4, first - 4];
    const paint = variant === 1 ? { ...p, wall: "plaster", sill: "granite", frame: "slate" } : p;
    homeShell(c, store, 0, 5 + Number(lv >= 4), paint, { bays: 5, frame: true });
    roofOver(c, store, 5 + Number(lv >= 4), variant === 1 ? 4 : 2, "ridge", paint, variant === 0 || variant === 3 ? "z" : "x");
    if (variant === 3 || lv >= 3) {
      plantedBox(c, [-2, first - 3, 2, first - 2], 0);
      fillRect(c, [-4, first - 3, -3, first + 1], 0, 1, "path2");
    }
    if (variant === 2 && lv >= 3) {
      const serviceWalk: LotRect = [-7, first - 3, -4, -3];
      trellis(c, serviceWalk, 0, 4, p);
      roofOver(c, serviceWalk, 4, 1, "lean", p, "x");
      fillRect(c, [1, back + 3, 3, -7], 0, 1, "path2");
    }
  }
  if (lv >= 4) {
    const annex: LotRect = variant === 2 ? [0, -16, 6, -10] : [5, -9, Math.min(hx - 2, 11), 4];
    machiyaFront(c, annex, 6, { ...p, wall: variant === 1 ? "plaster" : "woodLight" });
    trellis(c, variant === 2 ? [0, -12, 3, -6] : [3, -8, 6, -2], 0, 4, p);
  }
  if (lv === 5) {
    const streetShop: LotRect = variant === 2 ? [6, -4, 12, front + 1] : [-12, -5, -6, front - 1];
    machiyaFront(c, streetShop, variant === 2 ? 10 : 7, p, true);
    if (variant === 2) {
      roofOver(c, [streetShop[0], front + 1, streetShop[2], front + 3], 5, 1, "lean", { ...p, roof: "redDark" }, "z");
      fillRect(c, [streetShop[0], front + 1, streetShop[2], front + 2], 4, 5, "redDark");
    }
    plantedBox(c, [1, -3, 5, -2], 0, "pink");
    for (const x of [-3, 3, 8]) {
      fillRect(c, [x, front + 1, x + 1, front + 2], 0, 3, p.frame);
      fillRect(c, [x, front + 1, x + 1, front + 2], 3, 4, "warmGlow", .85);
    }
    courtyardTree(c, 4, -6);
  }
}

const riadPlaster: HouseMaterials = { wall: "#b08265", frame: "limestone", glass: "tealDark", roof: "plaster", sill: "terracotta" };

function riadWing(c: Ctx, rect: LotRect, height: number, p: HouseMaterials, arcadeSide: "left" | "right" | "front") {
  const [x, z, X, Z] = rect;
  homeShell(c, rect, 0, height, p, { glazing: "none" });
  fillRect(c, rect, height, height + 1, p.roof);
  if (height >= 7)
    for (const a of [x, X - 1]) railLine(c, a, height + 1, z, Z - z, p.sill, "z");
  const a = arcadeSide === "left" ? x - 2 : X + 1;
  for (let y = 0; y + 3 < height; y += 4) {
    if (arcadeSide === "front") {
      arcade(c, x, Z + 1, X - x, y, 4, p.frame);
      fillRect(c, [x, Z, X, Z + 2], y + 3, y + 4, p.wall);
      fillRect(c, [x + 1, Z - 1, X - 1, Z], y + 1, y + 2, p.glass, .08);
    } else {
      const inner = arcadeSide === "left" ? x : X - 1;
      arcade(c, a, z, Z - z, y, 4, p.frame, "z");
      fillRect(c, [Math.min(a, inner), z, Math.max(a, inner) + 1, Z], y + 3, y + 4, p.wall);
      fillRect(c, [inner, z + 1, inner + 1, Z - 1], y + 1, y + 2, p.glass, .08);
    }
  }
  noteHousingEave(c, rect, height);
}

function riadFountain(c: Ctx, x: number, z: number, radius: number, mature: boolean) {
  c.v.cylinderY(x, z, 0, 1, radius, "limestone");
  c.v.cylinderY(x, z, 1, 2, radius - .6, "teal");
  c.v.cylinderY(x, z, 2, 3, .8, "marble");
  if (mature) c.v.cylinderY(x, z, 3, 4, 1.1, "water", .08);
}

/** Quiet clay exteriors surround visible courtyards, stair terraces, and arcades. */
export function riadHomes(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const p = [
    riadPlaster,
    { ...riadPlaster, wall: "terracotta", frame: "plaster" },
    { ...riadPlaster, wall: "plaster", frame: "terracotta", sill: "tealDark" },
    { ...riadPlaster, wall: "#cd9c78", frame: "cream", sill: "brickDark" },
  ][variant];
  const width = Math.min(hx - 2, variant === 2 ? 5 : 6 + Number(lv >= 4) * 4);
  const back = -Math.min(hz - 3, variant === 2 ? 11 + lv : 8 + lv);
  const front = variant === 2 ? 8 : 6;
  const h = lv < 3 ? 5 : variant === 1 ? 13 : 9;
  riadWing(c, [-width, back, width + 1, back + 4], h, p, "front");
  if (variant === 0) {
    riadWing(c, [-width, back + 4, -width + 3, front - 1], h, p, "right");
    if (lv >= 2) riadWing(c, [width - 2, back + 4, width + 1, front - 1], h, p, "left");
  } else if (variant === 1) {
    riadWing(c, [-width, back + 3, -width + 4, 3], h + 2, p, "right");
    const tower: LotRect = [-width, 2, -width + 4, front + 2];
    homeShell(c, tower, 0, h + 4, p, { bays: 3 });
    roofOver(c, tower, h + 4, 0, "lean", p);
    stairRun(c, -width + 2, front + 3, 0, 5, 2, p.frame, "z", -1, true);
  } else if (variant === 2) {
    riadWing(c, [width - 2, back + 4, width + 1, front], h, p, "left");
    trellis(c, [-width, -4, -2, front - 2], 0, 4, { ...p, roof: "woodDark" });
    courtyardTree(c, -2, 0, 0, 6, 2);
  } else {
    riadWing(c, [-width, back + 4, -width + 3, 0], h, p, "right");
    riadWing(c, [width - 2, -2, width + 1, front + 2], h + 1, p, "left");
    fillRect(c, [-3, -1, 0, 0], 0, 2, p.frame);
    if (lv >= 2) riadFountain(c, 1, -4, 1.6, lv >= 4);
  }
  // The street wall leaves a crooked doorway, with a second opening at the second patio.
  const entry = variant === 1 ? 2 : variant === 3 ? -3 : -1;
  fillRect(c, [-width, front, entry, front + 1], 0, 3, p.wall);
  fillRect(c, [entry + 2, front, width + 1, front + 1], 0, 3, p.wall);
  arcade(c, entry - 1, front, 4, 0, 4, p.frame, "x", 3);
  if (lv >= 2) {
    riadFountain(c, variant === 2 ? 1 : 0, variant === 3 ? 3 : 1, variant === 2 ? 2.5 : 2, lv >= 4);
    plantedBox(c, [1, 4, Math.min(width - 1, 5), 5], 0, "pink");
    const gallery: LotRect = [Math.max(-width, entry - 3), front - 3, Math.min(width + 1, entry + 5), front];
    trellis(c, gallery, 0, 5, { ...p, frame: "limestone", roof: "terracotta" });
    arcade(c, gallery[0], front - 2, gallery[2] - gallery[0], 0, 5, p.frame, "x", 4);
    if (variant === 2 || variant === 3) fillRect(c, gallery, 5, 6, p.roof);
  }
  if (lv >= 4) {
    const cover: LotRect = variant === 1 ? [-width + 1, -6, -width + 5, 1] : [-width + 1, back + 1, 0, back + 4];
    trellis(c, cover, h + 1, h + 5, { ...p, roof: "oak" });
    stairRun(c, width - 3, front - 2, 0, Math.min(h, front - 1 - back), 2, p.frame, "z", -1, true);
    plantedBox(c, [-4, back + 1, 2, back + 3], h + 1);
  }
  if (lv === 5) {
    riadWing(c, [-width, front + 1, -width + 4, front + 7], 5, p, "right");
    arcade(c, 2, front + 2, width - 1, 0, 4, p.frame, "x", 4);
    const loggia: LotRect = [1, front + 2, width + 1, Math.min(hz - 2, front + 6)];
    trellis(c, loggia, 0, 4, { ...p, roof: "woodDark" });
    roofOver(c, loggia, 4, variant === 2 ? 2 : 1, "hip", p);
    courtyardTree(c, -2, 5, 0, 5);
    for (let a = entry - 1; a < entry + 3; a++) c.v.put(a, 3, front - 1, a % 2 ? "blue" : "warmGlow", .45);
  }
}

function floatBody(c: Ctx, rect: LotRect, kind: "boat" | "villa" | "pontoon" | "pod", p: HouseMaterials) {
  const [x, z, X, Z] = rect;
  for (let b = z; b < Z; b++) {
    const end = Math.min(b - z, Z - 1 - b);
    const taper = kind === "boat" ? Math.max(0, 2 - end) : Number(end === 0);
    const left = x + taper, right = X - taper;
    fillRect(c, [left + 1, b, right - 1, b + 1], -2, 0, "steelDark");
    fillRect(c, [left, b, right, b + 1], 0, 1, p.sill);
    fillRect(c, [left, b, left + 1, b + 1], 0, 1, p.frame);
    fillRect(c, [right - 1, b, right, b + 1], 0, 1, p.frame);
  }
}

/** The individual hulls remain visible between working gangways and open water. */
export function floatingHomeCluster(c: Ctx) {
  const { variant, lv, hz, hx } = c;
  c.bob();
  const kinds = ["boat", "villa", "pontoon", "pod"] as const;
  const p = [
    { ...timberHome, wall: "#7da4a1", frame: "steelDark", roof: "brickDark", sill: "woodLight" },
    { ...lightModern, wall: "plaster", roof: "slate", sill: "woodLight" },
    { ...timberHome, wall: "woodLight", roof: "sandDark", frame: "woodDark", sill: "wood" },
    { ...lightModern, wall: "woodLight", roof: "tealDark", sill: "steel" },
  ][variant];
  const width = [7, 9, 10, 8][variant];
  const length = [15, 11, 10, 8][variant];
  const home = (x: number, z: number, scale = 0) => {
    const rect = centeredRect(x, z, width + scale, length + scale);
    const [a, b, A, B] = rect;
    const cabin: LotRect = [a + 1, b + 2, A - 1, B - (variant === 2 ? 3 : 2)];
    floatBody(c, rect, kinds[variant], p);
    if (variant === 2) trellis(c, cabin, 1, 5, p, true);
    else homeShell(c, cabin, 1, variant === 1 ? 6 : 5, p, { glazing: "ribbon", frame: true });
    roofOver(c, cabin, variant === 1 ? 6 : 5, [1, 4, 3, 2][variant], (["vault", "ridge", "hip", "lean"] as const)[variant], p,
      variant === 3 ? "z" : "x");
    if (variant === 3) {
      const bay: LotRect = [cabin[2] - 1, cabin[1] + 1, cabin[2] + 1, cabin[1] + 4];
      fillRect(c, bay, 2, 5, "glass", .16);
      fillRect(c, bay, 1, 2, "steelDark");
    }
    if (lv >= 2) railLine(c, a + 1, 1, B - 2, A - a - 2, p.frame);
    return rect;
  };

  const front = lv >= 3 ? -Math.min(8, hz - length) : -2 + Number(variant === 3) * 2;
  const firstX = lv >= 4 ? -Math.min(hx - 6, 7) : -1;
  const first = home(firstX, front);
  if (lv >= 2) {
    const rearDeck: LotRect = [first[0] + 1, first[3] - 1, first[2] - 1, first[3] + 4];
    floatBody(c, rearDeck, "pontoon", p);
    railLine(c, first[0] + 1, 1, first[3], 3, p.frame, "z");
    railLine(c, first[2] - 2, 1, first[3], 3, p.frame, "z");
    if (variant === 1 || variant === 2) trellis(c, rearDeck, 1, 4, p);
    fillRect(c, [first[2] - 2, first[3] - 2, first[2], first[3]], 1, 2, "wood");
    fillRect(c, [first[2] - 2, first[3] - 2, first[2] - 1, first[3] - 1], -1, 3, p.frame);
    plantedBox(c, [first[0] + 2, first[3] - 2, first[0] + 4, first[3] - 1], 1);
  }
  let second: LotRect | undefined;
  if (lv >= 3) {
    const x = lv >= 4 ? Math.min(hx - 6, 7) : variant === 3 ? -2 : 1;
    second = home(x, Math.min(hz - 7, variant === 0 ? 10 : 8), -1);
    const linkAt = Math.floor((first[2] + second[0]) / 2);
    const start = lv >= 4 ? first[3] - 2 : first[3] - 1;
    fillRect(c, [Math.min(linkAt, first[2] - 2), start, Math.max(linkAt + 3, first[2]), start + 2], 0, 1, "wood");
    fillRect(c, [linkAt, start, linkAt + 2, second[1] + 2], 0, 1, "woodLight");
    fillRect(c, [Math.min(linkAt, second[0]), second[1] + 1, Math.max(linkAt + 2, second[0] + 1), second[1] + 3], 0, 1, "wood");
  }
  if (lv >= 4) {
    const frontDock = Math.min(hz - 3, 15);
    fillRect(c, [-2, -2, 1, frontDock], 0, 1, "wood");
    railLine(c, -2, 1, 0, frontDock - 1, p.frame, "z");
    for (const z of [0, frontDock - 2]) fillRect(c, [-2, z, -1, z + 1], -3, 4, "woodDark");
    if (second) fillRect(c, [0, second[3] - 3, second[0] + 2, second[3] - 1], 0, 1, "wood");
  }
  if (lv === 5) {
    const third = home(7, -10, -2);
    fillRect(c, [0, third[3] - 2, third[0] + 2, third[3]], 0, 1, "wood");
    fillRect(c, [-1, third[3] - 2, 1, 1], 0, 1, "wood");
    fillRect(c, [-4, 12, 3, 15], 0, 1, "woodLight");
    trellis(c, [-4, 12, 3, 15], 1, 4, p);
    fillRect(c, [2, 14, 3, 15], 2, 3, "warmGlow", .8);
  }
}
