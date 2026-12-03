import type { Ctx } from "./kit";
import { hoverPath, line, part } from "./packs/packKit";
import { bollard, fixtureLamp, pierRail, pile, plankedDeck, pontoon, raisedPier, steelRamp } from "./harborWorksKit";

export function floatingFingerDock(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const w = Math.min(hx - 2, 6 + lv);
  const rear = -Math.min(hz - 1, 7 + lv);
  const front = hz - 1, hinge = front - (lv >= 4 ? 3 : 1);
  const tip = (side: number) => side < 0 ? -w : w - 1;
  const finger = (side: number, z: number, depth: number) => {
    const left = side < 0 ? -w : 0, right = side < 0 ? 1 : w;
    plankedDeck(v, left, z, right, z + depth, 1);
    v.box(left, -1, z, right, 1, z + 1, "steelDark");
    if (depth > 1) v.box(left, 0, z + depth - 1, right, 1, z + depth, "iron");
    bollard(v, tip(side), 2, z);
    if (lv >= 2) v.box(tip(side), 0, z, tip(side) + 1, 2, z + depth, "rubber");
  };

  if (variant === 3) {
    const split = Math.min(3 + Number(lv >= 3), w - 2);
    const head = hinge - 2;
    for (const side of [-1, 1]) {
      const x = side < 0 ? -w : w - 2;
      const z = rear + Number(side > 0 && lv < 5) * 3;
      pontoon(v, x, z, x + 2, hinge);
      bollard(v, x, 2, z + 1);
      if (lv >= 2) finger(side, head, 2);
      if (lv >= 3) {
        const left = side < 0 ? -w : split, right = side < 0 ? -split + 1 : w;
        pontoon(v, left, rear + 4, right, rear + 6);
      }
      if (lv >= 4) pierRail(v, [tip(side), 1, rear + 1], [tip(side), 1, rear + 4], "woodDark");
    }
    pontoon(v, -w, head, w, hinge);
  } else {
    pontoon(v, -1, rear, 2, hinge);
    if (variant === 0) {
      for (let k = 0; k < 1 + Number(lv >= 2) + Number(lv >= 3) + Number(lv >= 5); k++) {
        const z = rear + 1 + k * 4;
        finger(k % 2 ? -1 : 1, z, 2);
        if (lv >= 3 && k < 2) finger(k % 2 ? 1 : -1, z, 2);
      }
    } else if (variant === 1) {
      finger(-1, rear, 3 + Number(lv >= 3));
      finger(1, rear, 3 + Number(lv >= 3));
      if (lv >= 2) pontoon(v, -2, rear + 3, 3, Math.min(hinge, rear + 6));
      if (lv >= 3) finger(-1, rear + 7, 2);
      if (lv >= 5) finger(1, rear + 7, 2);
      pierRail(v, [-w, 1, rear], [w - 1, 1, rear], "woodDark", 1 + Number(lv >= 4));
    } else {
      for (let k = 0; k < 1 + Number(lv >= 2) + Number(lv >= 3) + Number(lv >= 5); k++) {
        const z = Math.min(hinge - 4, rear + 1 + k * 4);
        const side = k % 2 && lv >= 2 ? -1 : 1;
        for (let x = 0; x <= w - 1; x++) {
          const zz = Math.min(hinge - 2, z + Math.floor(x / 2));
          plankedDeck(v, x * side, zz, x * side + 1, zz + 2, 1);
          v.box(x * side, -1, zz, x * side + 1, 1, zz + 1, "iron");
        }
        bollard(v, tip(side), 2, Math.min(hinge - 2, z + Math.floor((w - 1) / 2)));
      }
    }
    if (lv >= 2) bollard(v, 0, 2, rear);
  }

  if (lv >= 4) {
    const w = variant === 3 ? 2 : 1;
    steelRamp(v, -w, hinge - 1, w + 1, front, 1, 2, "woodLight");
    for (const x of [-w, w]) {
      pile(v, x, front - 1, 2);
      pierRail(v, [x, 1, hinge - 1], [x, 2, front - 1]);
    }
  } else pontoon(v, -1, hinge - 1, 2, front);
  if (lv === 5) fixtureLamp(v, -1, 3, front - 2);
}

export function tidalPontoonLanding(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const rear = -hz + 2, front = hz - 1;
  const join = -1 + Number(variant === 0) - Number(variant === 2);
  const floatL = variant === 0 ? -2 : variant === 2 ? -Math.min(hx - 2, 6) : -Math.min(hx - 2, 5 + Number(variant === 3));
  const floatR = variant === 0 ? 3 : variant === 2 ? 2 : -floatL + 1;
  const moving = lv >= 4;
  const landing = (deck: typeof v) => {
    pontoon(deck, floatL, rear, floatR, join + 1);
    for (const x of [floatL, floatR - 1]) {
      bollard(deck, x, 2, rear);
      if (lv >= 2) pierRail(deck, [x, 1, rear + 1], [x, 1, join], "woodDark");
    }
    if (variant === 2 || lv >= 3) {
      const a = floatL, X = variant === 3 ? -1 : floatR;
      const z = rear + 1, Z = variant === 0 ? Math.min(join, rear + 6) : join - Number(variant === 2);
      const roof = variant === 2 ? 6 : 5;
      for (const x of [a, X - 1]) for (const end of [z, Z - 1]) deck.box(x, 2, end, x + 1, roof + 1, end + 1, "woodDark");
      deck.box(a, roof, z, X, roof + 1, Z, variant === 3 ? "glass" : "tealDark", .1);
      if (variant === 2) deck.box(a + 1, roof + 1, z + 1, X - 1, roof + 2, Z - 1, "teal");
      if (lv >= 3) deck.box(a + 1, 2, rear + 1, X - 1, 3, rear + 2, "woodLight");
    }
  };
  if (moving) part(c, [0, 0, 0], landing, { path: hoverPath(6, 0, .55) });
  else {
    landing(v);
    if (variant === 2) (c.eraFeatures ??= []).push({ kind: "eave", x: floatL + 2, y: 6, z: join - 3, span: 2 });
  }

  if (variant === 1) {
    steelRamp(v, 1, join, 4, Math.min(5, front), 1, 2, "woodLight");
    raisedPier(v, -4, Math.min(4, front - 2), 4, Math.min(6, front), 2, "woodLight");
    steelRamp(v, -4, Math.min(5, front - 1), -1, front, 2, 3, "steelLight");
    if (lv >= 2) {
      pierRail(v, [3, 1, join], [3, 2, Math.min(5, front - 1)]);
      pierRail(v, [-4, 2, Math.min(4, front - 2)], [3, 2, Math.min(4, front - 2)]);
    }
  } else {
    const x = variant === 3 ? -Math.min(5, hx - 2) : -1;
    const X = -x + 1;
    const endY = variant === 3 ? 2 : 3;
    steelRamp(v, x, join, X, front, 1, endY, "woodLight");
    for (const n of [x, X - 1]) {
      pile(v, n, join + 1, 1);
      pile(v, n, front - 1, endY);
      if (lv >= 2) pierRail(v, [n, 1, join + 1], [n, endY, front - 1]);
    }
    if (variant === 0) {
      for (const e of [-2, 2]) pile(v, e, join, 3);
    } else if (variant === 2) {
      steelRamp(v, -2, join - 1, 2, join + 2, 1, 1, "iron");
    } else {
      for (const e of [x + 1, X - 2]) v.box(e, 3, front - 3, e + 1, 4, front - 1, "cream");
    }
  }
  if (lv >= 4) {
    const x = variant === 1 ? -5 : variant === 2 ? 3 : Math.min(hx - 4, floatR + 1);
    const y = variant === 3 ? 3 : 4;
    const left = Math.min(x, -1), right = Math.max(x + 3, 0);
    raisedPier(v, left, front - 3, right, front, y, "woodLight");
    steelRamp(v, x, front - 7, x + 2, front - 2, 1, y, "steelLight");
    pile(v, x, front - 7, 1);
    pierRail(v, [left, y, front - 1], [right - 1, y, front - 1]);
    if (lv === 5) fixtureLamp(v, x + 1, y + 1, front - 2);
  }
  if (lv === 5) for (const x of [floatL - 1, floatR]) pile(v, x, rear + 3, 4);
}
