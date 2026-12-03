import type { Ctx } from "./kit";
import { packVoxKey } from "../voxelCore";
import {
  arcade, centeredRect, chimney, courtyardTree, deck, fillRect, homeShell, lightModern, noteHousingEave, plasterHome,
  plantedBox, railLine, roofOver, stairRun, timberHome, trellis, type HouseMaterials, type HouseRoof, type LotRect,
} from "./expansionHousingKit";

function adobeUnit(c: Ctx, rect: LotRect, height: number, p: HouseMaterials, arched: boolean, base = 0) {
  const [x, z, X, Z] = rect;
  const middle = Math.floor((x + X) / 2);
  homeShell(c, rect, base, base + height, p, { glazing: "none" });
  fillRect(c, rect, base + height, base + height + 1, p.sill);
  for (const a of [x, X - 1]) fillRect(c, [a, z, a + 1, Z], base + height + 1, base + height + 2, p.wall);
  fillRect(c, [x, z, X, z + 1], base + height + 1, base + height + 2, p.wall);
  if (arched) arcade(c, middle - 2, Z, 5, base, Math.min(5, height + 1), p.frame);
  else {
    fillRect(c, [middle - 1, Z, middle + 3, Z + 1], base + 3, base + 4, p.frame);
    for (const dz of [z + 1, Z - 2]) fillRect(c, [X - 1, dz, X + 1, dz + 1], base + height - 1, base + height, "woodDark");
  }
  fillRect(c, [x + 1, Z - 1, Math.min(x + 2, X - 2), Z], base + 2, base + 3, p.glass, .14);
  noteHousingEave(c, rect, base + height);
}

/** Thick, terraced adobe rooms trace a lane instead of forming one apartment block. */
export function adobeCasitaRow(c: Ctx) {
  const { lv, variant, hz, hx } = c;
  const palette = [
    { ...plasterHome, wall: "terracotta", sill: "sandDark", frame: "brickDark" },
    { ...plasterHome, wall: "#c9946a", sill: "limestone", frame: "woodDark" },
    { ...plasterHome, wall: "#d48f79", sill: "sand", frame: "tealDark" },
    { ...plasterHome, wall: "cream", sill: "white", frame: "blueDark", roof: "plaster" },
  ][variant];
  const extra = Math.max(0, Math.min(4, hx - 8));
  const rear = Math.min(hz - 2, 5 + lv);
  let left: LotRect, right: LotRect;
  if (variant === 0) {
    left = [-6 - extra, -4, -1, 4];
    right = [1, -rear, 6 + extra, 1];
  } else if (variant === 1) {
    left = [-6 - extra, -5, -1, 1];
    right = [1, -5, 6 + extra, 1];
  } else if (variant === 2) {
    left = [-6 - extra, -rear, -2, 1];
    right = [2, -1, 7 + extra, 5];
  } else {
    left = [-6 - extra, -3, -1, 4];
    right = [1, -rear, 6 + extra, 4];
  }
  adobeUnit(c, left, variant === 0 ? 4 : 5, palette, variant > 0 && lv >= 2);
  adobeUnit(c, right, variant === 0 ? 6 : 4, palette, variant === 1 || lv >= 2);
  if (variant === 3) {
    roofOver(c, [left[0] + 1, -3, left[2] - 1, 3], 6, 2, "vault", palette);
    roofOver(c, [2, -rear + 1, right[2] - 1, 3], 5, 2, "vault", palette, "z");
  }
  if (lv >= 2) {
    if (variant === 1) {
      arcade(c, left[0], 3, right[2] - left[0], 0, 4, palette.sill);
      fillRect(c, [left[0], 1, right[2], 4], 4, 5, palette.roof);
    } else {
      const shade: LotRect = [left[0], left[3], left[2], left[3] + (variant === 2 ? 4 : 3)];
      trellis(c, shade, 0, 5, palette);
      fillRect(c, shade, 4, 5, palette.roof);
      if (variant === 0) {
        const stair = right[0] + 1;
        stairRun(c, stair, right[3] + 5, 0, 5, 2, palette.sill, "z", -1, true);
      } else if (variant === 3) arcade(c, shade[0], shade[3] - 1, shade[2] - shade[0], 0, 5, palette.sill);
      fillRect(c, [right[0], right[3], right[2], right[3] + 2], 0, 1, "path");
    }
  }
  if (lv >= 3) {
    const depth = Math.min(hz - 3, 10 + lv);
    const rearRoom: LotRect = variant === 0 ? [-6, -depth, 2, -rear] : variant === 2 ? [0, -depth, 5, -rear + 1] : [-4, -depth, 4, -rear];
    adobeUnit(c, rearRoom, 5 + Number(variant === 2) * 2 + Number(variant === 0), { ...palette, wall: variant === 2 ? "#ceab73" : palette.wall }, lv >= 4);
    plantedBox(c, [-2, -rear + 1, 1, -rear + 3], 0);
  }
  if (lv >= 4) {
    const top = variant === 0 ? 6 : 5;
    adobeUnit(c, [right[0] + 1, right[1] + 1, right[2], right[3] - 1], 3, palette, false, top);
    stairRun(c, right[0], right[3] + top - 1, 0, top, 2, palette.sill, "z", -1, true);
    railLine(c, right[0], top + 1, right[3] - 1, right[2] - right[0], palette.frame);
  }
  if (lv === 5) {
    const lane = variant === 2 ? -3 : -2;
    trellis(c, [lane - 1, 0, lane + 5, 6], 0, 5, { ...palette, roof: "woodLight" });
    fillRect(c, [lane, 3, lane + 3, 7], 0, 1, "path");
    plantedBox(c, [left[0] + 1, left[3] + 1, left[0] + 4, left[3] + 3], 0, "pink");
    courtyardTree(c, Math.min(hx - 4, 8), 6);
    c.v.put(lane, 3, 5, "warmGlow", .85);
  }
}

/** Front doors, long uninterrupted room axes, and useful street galleries. */
export function shotgunHouse(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const paints = [
    { ...timberHome, wall: "#b4c8a4", frame: "plaster", roof: "slate", sill: "woodDark" },
    { ...plasterHome, wall: "#d49b79", frame: "tealDark", roof: "brickDark" },
    { ...timberHome, wall: "#b8c6c3", frame: "brickDark", roof: "steelDark" },
    { ...timberHome, wall: "#e6bc78", frame: "plaster", roof: "blueDark" },
  ];
  const p = paints[variant];
  const raised = lv >= 2 ? 2 : 1;
  const back = -Math.min(hz - 2, lv < 3 ? 6 : 5 + lv * 2);
  const front = Math.min(2, hz - 5);
  const end = 5;
  const support = (r: LotRect) => {
    const [x, z, X, Z] = r;
    for (const a of [x, X - 1]) for (const b of [z, Z - 1]) fillRect(c, [a, b, a + 1, b + 1], 0, raised, p.sill);
  };
  const home = (r: LotRect, top: number, double = false) => {
    support(r);
    homeShell(c, r, raised, top, p, { bays: 4, frame: true });
    roofOver(c, r, top, variant === 1 ? 2 : 4, variant === 1 ? "hip" : "ridge", p);
    const porch: LotRect = [r[0], r[3], r[2], (double ? end - 1 : end) + Number(lv >= 2)];
    if (variant === 2) {
      deck(c, [r[2], r[1] + 2, r[2] + 3, r[3] + 1], raised, "wood", p.sill, { rail: lv >= 2 });
      trellis(c, [r[2], r[1] + 2, r[2] + 3, r[3] + 1], raised + 1, top, p);
    } else {
      deck(c, porch, raised, "woodLight", p.sill, { rail: false });
      if (lv >= 2 || variant === 0) {
        trellis(c, porch, raised + 1, top, p);
        arcade(c, porch[0], porch[3] - 1, porch[2] - porch[0], raised + 1, top - raised - 1, p.frame, "x", 3);
        if (lv >= 2) roofOver(c, porch, top, 1, variant === 1 ? "hip" : "lean", p, "z");
      }
    }
    const door = Math.floor((r[0] + r[2]) / 2);
    stairRun(c, door, porch[3] + raised - 1, 0, raised, 2, p.sill, "z", -1, true);
  };
  if (variant === 3) {
    home([-6, back, -1, front], 6, true);
    home([0, back + 1, 5, front - 1], 6, true);
  } else {
    const center = variant === 2 ? -3 : lv >= 4 ? -Math.min(hx - 5, 5) : -1;
    home([center - 3, back, center + 4, front], 6 + Number(lv >= 4));
  }
  if (lv >= 3) {
    const ridgeX = variant === 3 ? -4 : variant === 2 ? -3 : lv >= 4 ? -Math.min(hx - 5, 5) : -1;
    chimney(c, ridgeX - 1, back + 2, 6, 12 + Number(variant !== 1), "brickDark", lv === 5);
    fillRect(c, [ridgeX - 1, back + 1, ridgeX + 3, back + 4], raised, raised + 4, p.wall);
  }
  if (lv >= 4) {
    const x = variant === 2 ? -1 : 2;
    home([x, back + 3, x + 6, front + 1], 7);
    fillRect(c, [-5, end, 6, end + 1], 0, 1, "path");
  }
  if (lv === 5) {
    home([5, back + 7, 12, front - 2], 6, true);
    deck(c, [-7, end - 1, 12, end + 1], raised, "wood", p.sill, { rail: false });
    plantedBox(c, [8, end + 2, 12, end + 4], 0, "pink");
  }
}

function diagonalBrace(c: Ctx, x: number, z: number, toX: number, toZ: number, bottom: number, top: number, material: string) {
  let lastX = x, lastZ = z;
  for (let y = bottom; y <= top; y++) {
    const t = (y - bottom) / Math.max(1, top - bottom);
    const a = Math.round(x + (toX - x) * t);
    const b = Math.round(z + (toZ - z) * t);
    fillRect(c, [Math.min(a, lastX), Math.min(b, lastZ), Math.max(a, lastX) + 1, Math.max(b, lastZ) + 1], y, y + 1, material);
    lastX = a;
    lastZ = b;
  }
}

/** Wide undercroft, braced piles, an inhabited porch, and a dry way down. */
export function riverStiltHouse(c: Ctx) {
  const { variant, lv, hx, hz } = c;
  const p = [
    { ...timberHome, wall: "#bfab7c", roof: "slate" },
    { ...timberHome, wall: "#996245", roof: "brickDark", sill: "wood" },
    { ...timberHome, wall: "#d3b47d", roof: "sandDark" },
    { ...lightModern, wall: "glassDark", roof: "steelDark", sill: "steel" },
  ][variant];
  const forms: HouseRoof[] = ["hip", "ridge", "lean", "lean"];
  const h = [5, 7, 4, 6][variant] + Number(lv >= 4);
  const modern = variant === 3;
  const dx = modern ? 1 : -Number(lv >= 4) * 3;
  const depth = [7, 8, 7, 11][variant];
  const room = centeredRect(dx, -2, modern ? 6 : 7, depth);
  const eaveSpread = lv >= 2 ? 2 : 1;
  const landing: LotRect = modern ? [room[0] - 2, room[1], room[2] + 1, room[3] + 2] :
    [room[0] - eaveSpread, room[1] + 1, room[2] + eaveSpread, lv >= 2 ? 5 : room[3] + 1];
  deck(c, landing, h, "wood", p.frame, { foot: -2, gap: 2, rail: lv >= 2 });
  homeShell(c, room, h + 1, h + 6, p, { bays: 4, glazing: variant === 3 ? "ribbon" : "lattice", frame: true });
  roofOver(c, room, h + 6, [2, 5, 3, 4][variant], forms[variant], p, variant === 3 ? "z" : "x");
  if (variant === 2) {
    const annex: LotRect = [room[2] - 1, room[1] + 2, room[2] + 3, room[3]];
    homeShell(c, annex, h + 1, h + 5, { ...p, wall: "woodLight" }, { glazing: "lattice" });
    roofOver(c, annex, h + 5, 2, "lean", p, "z");
    fillRect(c, [annex[2] - 2, annex[1], annex[2] - 1, annex[1] + 1], -2, h + 1, p.frame);
  } else if (modern) {
    const bay: LotRect = [room[0] - 4, room[1] + 2, room[0] + 1, room[1] + 6];
    const frame = { ...p, roof: "steel", wall: "glass", sill: "white" };
    homeShell(c, bay, h + 2, h + 6, frame, { glazing: "ribbon", bays: 3, frame: true, doors: [] });
    roofOver(c, bay, h + 6, 1, "lean", frame, "x");
    diagonalBrace(c, landing[0], landing[1], bay[0], bay[1], 0, h + 2, p.frame);
    fillRect(c, [room[0] - 1, bay[1], room[0] + 1, bay[3]], h + 1, h + 2, p.sill);
  }
  if (lv >= 2) {
    const shade: LotRect = modern ? [room[2], room[1] + 4, 7, room[3]] :
      [landing[0] + 1, room[3] - 1, landing[2] - 1, landing[3]];
    trellis(c, shade, h + 1, h + 5, p, !modern);
    roofOver(c, shade, h + 5, variant === 1 ? 2 : 1, variant === 0 ? "hip" : "lean", p, modern ? "x" : "z");
    if (modern) {
      deck(c, shade, h, "steel", p.frame, { foot: -1, rail: false });
      for (let i = 0; i <= h; i++) {
        const z = room[3] + 2 - Math.floor(i / 2);
        fillRect(c, [5, z, 7, z + 1], 0, i + 1, p.sill);
      }
    } else for (let i = 0; i < h; i++) {
      const z = Math.min(hz - 2, landing[3] + Math.floor((h - i) / 2));
      fillRect(c, [-1, z, 2, z + 1], 0, i + 1, p.sill);
    }
  } else {
    const z = modern ? landing[1] + 2 : landing[3];
    const x = modern ? landing[2] - 1 : dx - 1;
    for (let i = 0; i < h + 1; i++) fillRect(c, [x, z, x + 3, z + 1], i, i + 1, i % 2 ? p.sill : p.frame);
  }
  if (lv >= 3) {
    diagonalBrace(c, landing[0], landing[1], landing[2] - 1, landing[1], -1, h - 2, p.frame);
    diagonalBrace(c, landing[2] - 1, landing[3] - 1, landing[2] - 1, landing[1], 0, h - 2, p.frame);
    const loft = centeredRect(room[0] + 2, room[1] + (modern ? 5 : 3), 4, 4);
    homeShell(c, loft, h + 6, h + 9, p, { glazing: "ribbon", doors: [] });
    roofOver(c, loft, h + 9, variant === 1 ? 3 : 1, variant === 0 ? "hip" : "lean", p);
  }
  if (lv >= 4) {
    const pavilion: LotRect = modern ? [-11, -8, -5, 1] : [2, -5, Math.min(hx - 2, 9), 2];
    const shoreDeck: LotRect = [pavilion[0] - 1, pavilion[1], pavilion[2] + 1, modern ? 2 : 5];
    deck(c, shoreDeck, h, modern ? "steel" : "woodLight", p.frame, { foot: -2, gap: 2 });
    if (modern) homeShell(c, pavilion, h + 1, h + 5, p, { glazing: "ribbon" });
    else trellis(c, pavilion, h + 1, h + 5, p);
    roofOver(c, pavilion, h + 5, [2, 4, 2, 2][variant], forms[variant], p, modern ? "z" : "x");
    const gangway: LotRect = modern ? [pavilion[2], -3, room[0], 0] : [room[2], -2, pavilion[0] + 1, 1];
    deck(c, gangway, h, modern ? "steel" : "wood", p.frame, { rail: false, foot: -2 });
  }
  if (lv === 5) {
    const x = modern ? 0 : -6;
    deck(c, [x, 2, x + 5, 8], h + 4, modern ? "steel" : "wood", p.frame, { foot: h, gap: 1 });
    stairRun(c, x + 1, 8, h, 4, 2, p.sill, "z", -1);
    plantedBox(c, [x + 1, 5, x + 4, 6], h + 5, "pink");
    trellis(c, [x, 5, x + 5, 8], h + 5, h + 9, p);
    roofOver(c, [x, 6, x + 5, 8], h + 9, 1, forms[variant], p, "z");
    c.v.put(x, h + 7, 7, "warmGlow", .7);
  }
}

function dryWall(c: Ctx, x: number, z: number, length: number, top: number, along: "x" | "z") {
  for (let n = 0; n < length; n++) {
    const a = along === "x" ? x + n : x;
    const b = along === "z" ? z + n : z;
    fillRect(c, [a, b, a + 1, b + 1], 0, top - Number(n % 4 === 0), n % 3 === 0 ? "granite" : "stone");
  }
}

/** Rough masonry, hand-built chimney, byres and wind shelter. */
export function stoneCroftCluster(c: Ctx) {
  const { variant, lv, hz } = c;
  const style = [
    { ...plasterHome, wall: "stone", frame: "woodDark", roof: "sandDark", sill: "granite" },
    { ...plasterHome, wall: "granite", frame: "slate", roof: "slate", sill: "limestone" },
    { ...timberHome, wall: "limestone", frame: "woodDark", roof: "terracotta", sill: "stone" },
    { ...plasterHome, wall: "#aaa496", frame: "tealDark", roof: "slateLight", sill: "stone" },
  ][variant];
  const roofForm: HouseRoof[] = ["vault", "ridge", "ridge", "hip"];
  const croftPlans = [
    [-6, -5, 5, 0], [-4, -6, 3, 3], [-5, -5, 4, 2], [-6, -5, 3, 1],
  ] as const satisfies readonly LotRect[];
  const main = croftPlans[variant];
  const home = (r: LotRect, height: number, house = true) => {
    const [x, z, X, Z] = r;
    homeShell(c, r, 0, height, style, { bays: 5, doors: house ? undefined : [] });
    for (let a = x + 1; a < X - 1; a += 2) fillRect(c, [a, Z - 1, a + 1, Z], 1, 2, "granite");
    roofOver(c, r, height, variant === 2 ? 4 : 2, roofForm[variant], style, variant === 1 || variant === 3 ? "x" : "z");
  };
  home(main, variant === 0 ? 4 : 5);
  chimney(c, main[2] - 2, main[1] + 1, 4, variant === 2 ? 10 : 8, "granite", lv >= 4);
  if (variant === 2) {
    deck(c, [main[0], main[3], main[2], main[3] + 2], 1, "wood", "stone", { rail: true, gap: 2 });
    trellis(c, [main[0], main[3], main[2], main[3] + 2], 2, 5, style);
  }
  if (variant === 3) dryWall(c, 4, -4, 9, 2, "z");
  if (lv >= 2) {
    const byre: LotRect = variant === 1 ? [3, 1, 7, 5] : [1, 2, 6, 6];
    home(byre, 3, false);
    dryWall(c, -6, 4, 5, 2, "x");
    for (const x of [-1, 1]) fillRect(c, [x, 4, x + 1, 5], 0, 3, "woodDark");
    fillRect(c, [-1, 4, 2, 5], 2, 3, "wood");
  }
  if (lv >= 3) {
    const back = -Math.min(hz - 2, 13);
    home([-5, back, 2, back + 6], 4);
    dryWall(c, -6, back + 1, Math.min(10, -1 - back), 2, "z");
  }
  if (lv >= 4) {
    home([4, -9, 10, -3], variant === 2 ? 6 : 4, false);
    dryWall(c, 8, -3, 9, 3, "z");
    plantedBox(c, [3, 7, 8, 9], 0);
  }
  if (lv === 5) {
    home([-10, 3, -4, 10], 4);
    dryWall(c, -9, 10, 17, 2, "x");
    dryWall(c, -10, 2, 8, 2, "z");
    fillRect(c, [-2, 2, 1, 11], 0, 1, "path2");
    courtyardTree(c, -7, 1);
  }
}

/** Long axial timber roofs, standing entry posts and a working hearth. */
export function timberLonghouse(c: Ctx) {
  const { variant, lv, hz, hx } = c;
  const p = [
    { ...timberHome, wall: "woodDark", frame: "woodLight", roof: "slate", sill: "stone" },
    { ...timberHome, wall: "oak", frame: "brickDark", roof: "woodDark", sill: "woodLight" },
    { ...timberHome, wall: "woodLight", frame: "woodDark", roof: "sandDark", sill: "wood" },
    { ...lightModern, wall: "woodLight", frame: "oak", roof: "slateLight", sill: "wood" },
  ][variant];
  const forms: HouseRoof[] = ["hung", "lean", "hip", "vault"];
  const rise = [6, 3, 5, 5][variant];
  const base = variant === 2 ? 3 : 0;
  const x = Math.min(hx - 3, lv >= 4 ? 7 : variant === 1 ? 5 : 4);
  const z = -Math.min(hz - 3, 9 + lv * 2);
  const front = 6 + (lv >= 4 ? 2 : 0);
  const hall: LotRect = [-x, z, x + 1, front];
  const eave = base + (variant === 1 ? 5 : 6);
  if (base) deck(c, [-x - 1, z - 1, x + 2, front + 2], base - 1, "wood", p.frame, { rail: false });
  homeShell(c, hall, base, eave, p, { bays: variant === 1 ? 6 : 5, frame: true });
  roofOver(c, hall, eave, rise, forms[variant], p, variant === 1 ? "z" : "x");
  if (variant === 3) {
    fillRect(c, [-1, z + 1, 2, front - 1], eave + rise - 1, eave + rise + 1, "glass", .13);
    for (let at = z + 2; at < front - 1; at += 4)
      fillRect(c, [-x - 1, at, x + 2, at + 1], eave + 1, eave + 2, p.frame);
  } else {
    for (const side of [-1, 1]) fillRect(c, [side * 3, front, side * 3 + 1, front + 1], base, eave + 1, p.frame);
    fillRect(c, [-4, front, 5, front + 1], eave, eave + 1, p.frame);
  }
  if (lv >= 2) {
    const vent = eave + rise;
    fillRect(c, [-1, -5, 2, -2], eave, vent + 2, p.frame);
    fillRect(c, [-2, -6, 3, -1], vent + 2, vent + 3, p.roof);
    c.smoke(0, vent + 3, -4);
  }
  if (lv >= 3) {
    deck(c, [-x, front, x + 1, front + 4], base, p.sill, p.frame, { rail: false });
    trellis(c, [-x, front, x + 1, front + 4], base + 1, eave - 1, p);
    if (base) stairRun(c, -1, front + 6, 0, base, 3, p.sill, "z", -1, true);
  }
  if (lv >= 4) {
    const annex: LotRect = [x, -6, Math.min(x + 5, hx - 2), 3];
    if (base) deck(c, annex, base - 1, "wood", p.frame, { rail: false });
    homeShell(c, annex, base, eave - 1, p, { bays: 4 });
    roofOver(c, annex, eave - 1, variant === 3 ? 2 : 3, variant === 3 ? "lean" : "ridge", p, "z");
    trellis(c, [-x - 4, -6, -x + 1, 2], 0, eave - 1, p);
    fillRect(c, [-x - 4, -3, -x, -1], 1, 2, p.sill);
  }
  if (lv === 5) {
    for (let i = z + 2; i < front - 1; i += 3) {
      let y = eave + rise + 3;
      while (y > eave && !c.v.v.has(packVoxKey(0, y, i))) y--;
      c.v.put(0, y + 1, i, i % 2 ? p.frame : p.sill);
    }
    arcade(c, -x, front + 3, x * 2 + 1, base, eave - base, p.frame, "x", 5);
    const foyer: LotRect = variant === 1 ? [-x, front + 1, x + 1, front + 5] : [-3, front + 1, 4, front + 6];
    trellis(c, foyer, base, eave, p);
    roofOver(c, foyer, eave, [3, 2, 4, 3][variant], forms[variant], p, "x");
    for (const a of [-x + 1, x - 1]) c.v.put(a, eave - 2, front + 3, "warmGlow", .85);
    plantedBox(c, [x + 1, front + 3, x + 5, front + 5], 0);
  }
}
