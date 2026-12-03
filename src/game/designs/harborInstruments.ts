import type { Ctx } from "./kit";
import { cylinder, hoverPath, line, part } from "./packs/packKit";
import { bollard, fixtureLamp, pierRail, pile, raisedPier, steelRamp } from "./harborWorksKit";

export function tideGaugeStation(c: Ctx) {
  const { v, lv, variant } = c;
  const y = variant === 2 ? 2 : 1;
  const top = 6 + Math.floor(lv / 2);
  const x = variant === 0 ? 1 : variant === 3 ? -3 : 0;
  const z = variant === 0 ? -3 : variant === 3 ? -5 : -2;
  const left = variant === 3 ? -4 : -2;
  const right = variant === 2 ? 4 : 3;
  const rear = variant === 3 ? 1 : -1;
  raisedPier(v, left, rear, right, 6, y);
  switch (variant) {
    case 0:
      v.box(x - 1, -3, z, x + 1, top + 1, z + 1, "woodDark");
      for (let h = -2; h < top; h++) v.box(x, h, z + 1, x + 1, h + 1, z + 2, h % 2 ? "cream" : "brick");
      v.box(x - 1, y - 1, z + 1, x + 1, y, 0, "iron");
      if (lv >= 3) {
        raisedPier(v, -3, -2, 0, 3, y);
        v.box(-3, 2, -2, -1, 5, 1, "tealDark");
        v.box(-3, 4, 0, -1, 5, 1, "glass", .16);
      }
      break;
    case 1:
      cylinder(v, x, z, -3, top - 1, 2, "steelDark");
      cylinder(v, x, z, top - 1, top, 2.3, "steelLight");
      for (let h = 0; h < top - 1; h++) v.put(-1, h, z + 1, h % 2 ? "cream" : "glass", .08);
      if (lv >= 3) {
        v.box(-2, top, z - 2, 2, top + 2, z + 2, "tealDark");
        v.box(-1, top + 1, z + 1, 1, top + 2, z + 2, "glass", .09);
        pierRail(v, [2, y, -1], [2, y, 3], "iron");
      }
      break;
    case 2: {
      const deck = y + 2 + Number(lv >= 3);
      for (const a of [-2, 2]) for (const end of [-1, 1]) v.box(a, -3, end, a + 1, deck + 1, end + 1, "oak");
      v.hollowBox(-2, deck, -1, 3, deck + 3, 2, "woodLight");
      v.box(-1, deck + 1, 1, 2, deck + 2, 2, "glass", .15);
      v.box(-3, deck + 3, -2, 4, deck + 4, 3, "slate");
      steelRamp(v, -1, 2, 1, 6, deck, y, "woodLight");
      v.box(0, -2, -2, 1, deck + 1, -1, "steelDark");
      if (lv >= 3) v.box(-1, deck + 1, -3, 0, deck + 2, -1, "glass", .12);
      break;
    }
    case 3:
      pile(v, x, rear, top, -3, "steelDark");
      v.box(x, top, z, x + 1, top + 1, rear + 1, "steelLight");
      line(v, [x, top - 4, rear], [x, top - 1, z + 1], "iron");
      v.box(x, -2, z, x + 1, top, z + 1, "steelDark");
      for (let h = 2; h < top - 1; h += 2) v.put(x + 1, h, z, "cream");
      if (lv >= 3) {
        raisedPier(v, -2, -3, 1, 2, y);
        v.box(-2, y + 1, -3, 0, y + 4, 0, "tealDark");
        v.box(-2, y + 3, -1, 0, y + 4, 0, "glass", .16);
      }
      break;
  }

  if (lv >= 2) {
    v.box(right - 2, y + 1, 3, right - 1, y + 3, 5, "tealDark");
    v.put(right - 2, y + 2, 4, "glass", .2);
  }
  if (lv >= 4) {
    const at = variant === 3 ? left : right - 1;
    pierRail(v, [at, y, 2], [at, y, 5], "steelLight");
    v.box(at, y + 1, 5, at + 1, y + 5, 6, "iron");
    v.box(at, y + 4, 5, at + 1, y + 5, 7, "steelLight");
  }
  if (lv === 5) {
    const markerX = variant === 1 ? -1 : x + 1;
    const markerZ = variant === 2 ? z : z + (variant === 1 ? 2 : 1);
    if (variant === 1) v.box(-2, 2, z + 2, -1, 7, z + 3, "steelLight");
    part(c, [markerX, variant === 1 ? 3 : 1, markerZ], p => {
      p.box(0, 0, 0, 1, 1, 2, "amber");
      p.put(0, 0, 1, "warmGlow", .45);
    }, { path: hoverPath(8, 0, 2.2) });
    fixtureLamp(v, right - 1, y + 1, 5);
  }
}

export function harborSalvageCrane(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const w = Math.min(hx - 2, 5 + Number(lv >= 4));
  const shore = Math.min(hz - 2, 7 + lv), base = Math.min(3, shore - 4);
  const head = -Math.min(hz - 3, 4 + Math.floor(lv / 2));
  const top = 6 + lv, steel = "steelDark", warn = "amber";
  const deck = 1;
  raisedPier(v, -w, base - 2, w + 1, shore, deck);
  const footing = -w + 1;
  const clear = w - 1;
  raisedPier(v, -w, head + 2, -w + 3, base, deck);
  bollard(v, -w, deck + 1, head + 2);
  let hookX = 0, hookZ = head, hookTop = top;

  switch (variant) {
    case 0:
      hookZ = base - Math.min(5, 2 + lv);
      for (const side of [-1, 1]) {
        const x = side * clear;
        line(v, [x, deck, base], [side, top, hookZ], steel);
        line(v, [x, deck, base + 3], [side, top, hookZ], "steelLight");
        if (lv >= 2) line(v, [x, deck + 2, base], [side, top - 3, base], warn);
      }
      v.box(-2, top, hookZ, 3, top + 1, hookZ + 1, warn);
      break;
    case 1: {
      const x = footing + 1, z = base + 1;
      const boomY = top + 1;
      hookX = lv >= 4 ? 2 : 1;
      hookTop = boomY;
      cylinder(v, x, z, deck + 1, deck + 2 + Number(lv >= 2), 2.2, "iron");
      v.box(x - 1, deck + 1, z - 1, x + 2, 6, z + 2, steel);
      line(v, [x, 5, z], [hookX, boomY, head], warn);
      line(v, [x + 1, 5, z], [hookX + 1, boomY - 1, head], "steelLight");
      line(v, [x, 5, z + 1], [hookX, boomY, head], steel);
      break;
    }
    case 2:
      raisedPier(v, w - 2, head + 1, w + 1, base, deck);
      hookZ = head + 2;
      for (const x of [footing, clear]) {
        for (const z of [hookZ, base + 2]) v.box(x, deck, z, x + 1, top + 1, z + 1, steel);
        v.box(x, top - 1, hookZ, x + 1, top, base + 3, "steelLight");
        if (lv >= 2) line(v, [x, top - 3, hookZ], [x, top - 1, hookZ + 3], warn);
      }
      v.box(footing, top, hookZ, clear + 1, top + 1, hookZ + 2, warn);
      v.box(footing, top, base + 2, clear + 1, top + 1, base + 3, "steelLight");
      break;
    case 3:
      hookTop = top + 1;
      for (const side of [-1, 1]) {
        const x = side * clear;
        line(v, [x, deck, base], [side, top, head], warn);
        line(v, [x, deck, base + 1], [side, top - 1, head], steel);
        line(v, [x, deck, base + 4], [side, top - 1, head], "steelLight");
        if (lv >= 2) line(v, [x, deck + 3, base - 1], [side, top - 1, head], "iron");
      }
      v.box(-1, top, head, 2, hookTop + 1, head + 2, warn);
      break;
  }
  const hookY = 3;
  const drawHook = (p: typeof v) => {
    p.box(0, -2, 0, 1, 2, 1, "iron");
    p.box(0, -2, 0, 2, -1, 1, warn);
    p.put(1, -1, 0, warn);
  };
  v.box(hookX, hookY + 1, hookZ, hookX + 1, hookTop + 1, hookZ + 1, "steelDark");
  if (lv >= 3) {
    part(c, [hookX, hookY + 2, hookZ], drawHook, { path: hoverPath(7, 0, Math.min(2, hookTop - hookY - 4)) });
    v.box(-2, deck + 1, base + 1, 1, deck + 2, base + 4, steel);
    v.box(-2, deck + 2, base + 2, 1, deck + 4, base + 3, "iron");
    for (const x of [-2, 0]) v.box(x, deck + 2, base + 1, x + 1, deck + 4, base + 4, warn);
  } else {
    v.box(hookX, hookY, hookZ, hookX + 1, hookY + 2, hookZ + 1, warn);
    v.put(hookX + 1, hookY, hookZ, warn);
  }
  if (lv >= 4) {
    v.box(-w, 2, base + 3, -w + 2, 4, base + 5, "crate");
    v.box(w - 2, 2, base + 3, w + 1, 3, base + 5, "steelLight");
  }
  if (lv === 5) {
    for (const x of [w - 3, w]) for (const z of [base + 3, shore - 1]) v.box(x, 2, z, x + 1, 6, z + 1, steel);
    v.box(w - 3, 5, base + 3, w + 1, 6, shore, "slate");
    fixtureLamp(v, w, 2, head + 2);
    if (variant !== 2) {
      raisedPier(v, w - 2, head + 2, w + 1, base, deck);
      pile(v, w, head + 2, deck);
    }
  }
}
