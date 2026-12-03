import type { Ctx } from "./kit";
import { line, part } from "./packs/packKit";
import { bollard, fixtureLamp, pierRail, pile, pontoon, raisedPier, steelRamp } from "./harborWorksKit";

type RoofForm = "wave" | "sawtooth" | "vault" | "glass";

function terminalRoof(c: Ctx, left: number, rear: number, right: number, front: number, y: number, form: RoofForm) {
  const { v } = c;
  const roofAt = (x: number, z: number) => {
    const u = (x - left) / Math.max(1, right - left - 1), t = z - rear;
    switch (form) {
      case "wave": return Math.round(2 + 1.8 * Math.cos(u * Math.PI * 2 + t * .25));
      case "sawtooth": return t % 5;
      case "vault": return Math.round(4 * Math.sin(Math.PI * u));
      case "glass": return Number(x > left + 1 && x < right - 2);
    }
  };
  for (let z = rear; z < front; z++) {
    for (let x = left; x < right; x++) {
      const rise = roofAt(x, z);
      const inside = x > left && x < right - 1;
      const crown = roofPanelIsGlass(rise, form, inside, x, z - rear);
      const material = crown ? "glass" : form === "wave" ? "tealDark" : "slate";
      const next = Math.min(roofAt(Math.max(left, x - 1), z), roofAt(Math.min(right - 1, x + 1), z));
      v.box(x, y + (form === "vault" ? Math.min(next + 1, rise) : rise), z, x + 1, y + rise + 1, z + 1, material, crown ? .12 : 0);
      if (form === "sawtooth" && rise === 4) v.box(x, y + 1, z, x + 1, y + rise, z + 1, "glass", .12);
    }
    if ((z - rear) % 4 === 0 || z === front - 1) for (const x of [left, right - 1]) {
      v.box(x, 2, z, x + 1, y + roofAt(x, z) + 1, z + 1, "steelDark");
    }
  }
}

function roofPanelIsGlass(rise: number, form: RoofForm, inside: boolean, x: number, slot: number) {
  return form === "glass" && inside && (x + slot) % 5 !== 0 || form === "sawtooth" && rise === 4 || form === "vault" && slot % 6 === 3;
}

export function coveredHarborTerminal(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 3, 8 + Math.floor(lv / 2));
  const shore = Math.min(hz - 2, 9 + lv), head = -Math.min(hz - 4, 6 + Math.floor(lv / 2));
  const left = -width, right = width + 1;
  const hallL = variant === 0 ? left + 1 : variant === 1 ? left : variant === 2 ? -5 : left + 3;
  const hallR = variant === 0 ? 4 : variant === 1 ? right - 1 : variant === 2 ? 6 : right;
  const hallRear = head + 3 + Number(variant === 3), hallFront = variant === 0 ? 5 : Math.min(shore - 2, 6 + Number(lv >= 3));
  const from = variant === 1 ? -3 : variant === 3 ? 2 : 0;
  const form = (["wave", "sawtooth", "vault", "glass"] as const)[variant];
  raisedPier(v, hallL - 1, head, Math.min(right, hallR + 1), hallFront + 1);
  raisedPier(v, from - 2, hallFront, from + 3, shore);
  terminalRoof(c, hallL, hallRear, hallR, hallFront, variant === 2 ? 6 : 5, form);
  const slipWidth = variant === 3 ? 3 : 2;
  pontoon(v, from - slipWidth, head - 3, from + slipWidth + 1, head + 1);
  bollard(v, from - slipWidth, 2, head - 2);
  if (variant === 0) {
    raisedPier(v, 3, head, right, head + 3);
    pierRail(v, [right - 1, 1, head], [right - 1, 1, head + 2]);
  } else if (variant === 1) {
    raisedPier(v, hallL, hallFront - 1, hallL + 4, shore - 1, 1, "woodLight");
    v.box(hallL, 2, shore - 3, hallL + 1, 5, shore - 2, "tealDark");
  } else if (variant === 2) {
    for (const x of [hallL - 1, hallR]) pierRail(v, [x, 1, head + 1], [x, 1, hallFront - 1]);
  } else {
    for (const z of [hallRear, hallFront - 1]) {
      v.box(hallL, 2, z, hallL + 2, 5, z + 1, "glass", .1);
      v.box(hallR - 2, 2, z, hallR, 5, z + 1, "glass", .1);
    }
  }
  if (lv >= 2) {
    const step = variant === 3 ? hallR - 2 : hallL + 2;
    pierRail(v, [step, 1, hallRear + 1], [step, 1, hallFront - 1], "tealDark");
    v.box(from - 2, 2, hallFront, from - 1, 5, hallFront + 1, "steelDark");
    v.box(from - 2, 4, hallFront, from + 2, 5, hallFront + 1, "cream");
  }
  if (lv >= 3) {
    const wall = variant === 1 ? "woodLight" : "glassDark";
    for (const x of [hallL, hallR - 1]) {
      v.box(x, 2, hallRear, x + 1, 5, hallFront, wall, .1);
      if (variant === 1) {
        for (let z = hallRear + 1; z < hallFront - 1; z += 3) v.box(x, 3, z, x + 1, 4, z + 2, "glass", .1);
      }
    }
    const entry = Math.max(hallL + 2, Math.min(hallR - 3, from));
    v.box(hallL, 2, hallRear, entry - 1, 5, hallRear + 1, wall, .09);
    v.box(entry + 2, 2, hallRear, hallR, 5, hallRear + 1, wall, .09);
    v.box(entry - 1, 4, hallRear, entry + 2, 5, hallRear + 1, "steelLight");
    v.box(hallL, 2, hallFront - 1, entry - 1, 5, hallFront, wall, .09);
    v.box(entry + 2, 2, hallFront - 1, hallR, 5, hallFront, wall, .09);
  }
  if (lv >= 4) {
    const a = variant === 0 ? 6 : variant === 2 ? hallL - 2 : variant === 3 ? -5 : 4;
    raisedPier(v, Math.min(hallL, a - 1), head - 1, Math.max(hallR, a + 2), head + 1);
    raisedPier(v, a - 1, head, a + 2, shore - 1, 1, "woodLight");
    pontoon(v, a - 1, head - 4, a + 2, head);
    pierRail(v, [a + 1, 1, head - 4], [a + 1, 1, head - 1]);
    bollard(v, a - 1, 2, head - 3);
    fixtureLamp(v, a + 1, 2, head + 1);
    if (lv === 5) {
      terminalRoof(c, a - 1, head - 1, a + 2, head + 3, 4, form === "sawtooth" ? "glass" : form);
      v.box(hallL, 5, hallRear, hallL + 2, 6, hallRear + 1, "cream");
    }
  }
  (c.eraFeatures ??= []).push({ kind: "pavilion", x: Math.floor((hallL + hallR) / 2), y: 6, z: hallFront - 2, span: 4 });
}

export function deepWaterFreightPier(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 2, 9 + lv), front = Math.min(hz - 3, 10 + lv);
  const edge = -Math.min(hz - 4, 9 + lv);
  const capY = 6 + lv;
  const left = -width, right = width + 1;
  // Main freight lane leaves an open-water cut between the loading nose and the later service berth.
  raisedPier(v, left, edge + (variant === 1 ? 4 : 2), right, front, 1, "concreteDark");
  const passage = variant === 2 ? -1 : variant === 1 ? -4 : 0;
  for (const x of [left + 1, right - 2]) bollard(v, x, 2, edge + 4);
  for (let z = edge + 5; z < front - 1; z += 4) v.put(passage, 1, z, "cream");

  switch (variant) {
    case 0: {
      const spread = lv >= 3 ? 6 : 4;
      const z = edge + 4;
      raisedPier(v, -spread - 1, edge - 1, spread + 2, z + 1, 1, "concreteDark");
      for (const x of [-spread, spread]) {
        for (const end of [z, z + 4]) v.box(x, 2, end, x + 1, capY + 1, end + 1, "steelDark");
        v.box(x, capY - 1, z, x + 1, capY, z + 5, "steelLight");
        if (lv >= 2) v.box(x, 2, edge, x + 1, 3, front - 1, "iron");
      }
      for (const end of [z, z + 4]) v.box(-spread, capY, end, spread + 1, capY + 1, end + 1, "amber");
      v.box(-1, capY - 1, edge - 1, 1, capY + 1, z + 5, "steelDark");
      v.box(0, capY - 4, edge, 1, capY - 1, edge + 1, "iron");
      if (lv >= 3) v.box(-2, 2, z + 1, 3, 3, z + 4, "steelLight");
      break;
    }
    case 1: {
      const x = left + 4, start = Math.min(front - 8, 5);
      for (let z = edge; z < start; z++) {
        const h = 3 + Math.round((capY - 3) * (start - 1 - z) / (start - 1 - edge));
        v.box(x - 1, h, z, x + 2, h + 1, z + 1, "iron");
        v.put(x - 1, h + 1, z, "steelLight");
        v.put(x + 1, h + 1, z, "steelLight");
        if (z >= edge + 4 && (z - edge) % 4 === 0) for (const a of [x - 1, x + 1]) v.box(a, 2, z, a + 1, h, z + 1, "steelDark");
      }
      v.box(x - 2, 2, start - 1, x + 3, 5 + Number(lv >= 3), start + 3, "tealDark");
      v.box(x, capY - 4, edge, x + 1, capY + 1, edge + 1, "steelLight");
      if (lv >= 3) {
        raisedPier(v, x - 2, edge + 2, x + 3, edge + 5, 1, "concreteDark");
        v.box(x - 2, 2, edge + 2, x - 1, capY - 1, edge + 3, "steelDark");
      }
      break;
    }
    case 2: {
      const x = left + 3, z = edge + 6;
      v.box(x, 2, z, x + 2, capY + 1, z + 2, "steelDark");
      line(v, [x, capY, z], [x + 3, capY, edge], "amber");
      line(v, [x + 1, capY - 2, z], [x + 3, capY, edge], "steelLight");
      v.box(x + 3, capY - 3, edge, x + 4, capY, edge + 1, "iron");
      raisedPier(v, left, edge, x + 4, edge + 3, 1, "concreteDark");
      if (lv >= 3) v.box(x + 3, 2, edge, x + 4, 3, z, "amber");
      terminalRoof(c, 3, edge + 4, right - 1, edge + 9, 4, "sawtooth");
      break;
    }
    case 3: {
      const x = Math.min(5 + Number(lv >= 3), width - 2);
      steelRamp(v, -x, edge - 2, x + 1, edge + 5, 0, 1, "steelLight");
      for (const a of [-x, x]) {
        pile(v, a, edge + 1, 0);
        v.box(a, 2, edge + 3, a + 1, 5 + Number(lv >= 3), edge + 4, "steelDark");
        if (lv >= 3) pierRail(v, [a, 0, edge - 1], [a, 1, edge + 2], "amber");
      }
      v.box(-x, 4 + Number(lv >= 3), edge + 3, x + 1, 5 + Number(lv >= 3), edge + 4, "amber");
      if (lv >= 2) v.box(right - 4, 2, edge + 4, right - 1, 5, edge + 7, "tealDark");
      break;
    }
  }
  if (lv >= 2) {
    const x = variant === 1 ? right - 5 : left + 2;
    v.box(x, 2, 2, x + 4, 3, 5, "woodDark");
    v.box(x, 3, 3, x + 3, 4, 5, "crate");
  }
  if (lv >= 4) {
    const x = variant === 1 ? right - 7 : right - 8;
    const z = variant === 2 ? 1 : 3;
    v.hollowBox(x, 2, z, right, 6, Math.min(front, z + 6), "steelLight");
    v.clear(x + 1, 2, z, right - 2, 5, z + 1);
    terminalRoof(c, x, z, right, Math.min(front, z + 6), 6, variant === 3 ? "glass" : "sawtooth");
    (c.eraFeatures ??= []).push({ kind: "eave", x: x + 3, y: 8, z: z + 3, span: 3 });
  }
  if (lv === 5) {
    raisedPier(v, right - 4, edge - 1, right, edge + 4, 1, "concreteDark");
    for (const x of [right - 4, right - 1]) bollard(v, x, 2, edge);
    fixtureLamp(v, right - 1, 2, edge + 2);
    v.box(left + 2, 2, front - 6, left + 7, 5, front - 2, "brick");
  }
}

export function bargeLoadingRamp(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const w = Math.min(hx - 2, variant === 0 ? 5 + Number(lv >= 4) : 5),
    shore = Math.min(hz - 2, 7 + lv), bow = -Math.min(hz - 2, 7 + lv);
  const edge = variant === 1 ? 1 : 2;
  const left = -w, right = w + 1;
  const rampLeft = variant === 1 ? -2 : variant === 3 ? -3 : left + 1;
  const rampRight = variant === 1 ? 1 : variant === 3 ? 4 : right - 1;
  const rampColor = variant === 2 ? "woodLight" : variant === 1 ? "charcoal" : "steelLight";
  raisedPier(v, left, edge, right, shore, 1, "wood");
  steelRamp(v, rampLeft, bow, rampRight, edge + 1, 0, 1, rampColor);
  for (const x of [rampLeft, rampRight - 1]) {
    for (let z = bow + 1; z < edge; z += 4) pile(v, x, z, 0);
    if (lv >= 2) pierRail(v, [x, 0, bow + 1], [x, 1, edge - 1], variant === 2 ? "oak" : "steelLight");
  }
  bollard(v, left, 2, edge);
  bollard(v, right - 1, 2, edge);
  switch (variant) {
    case 0:
      for (let z = edge + 1; z < shore; z += 2) v.put(0, 1, z, "cream");
      if (lv >= 3) v.box(rampLeft, 0, edge - 1, rampRight, 1, edge, "iron");
      break;
    case 1:
      for (let z = bow; z < edge; z++) {
        const h = 2 + Math.floor((z - bow) / 5);
        v.box(-2, h, z, 1, h + 1, z + 1, z % 2 ? "steelDark" : "iron");
        if ((z - bow) % 3 === 0) for (const x of [-2, 0]) v.box(x, 0, z, x + 1, h + 1, z + 1, "steelLight");
      }
      v.box(-3, 2, edge, 2, 4 + Number(lv >= 3), edge + 3, "tealDark");
      v.box(-2, 2, edge - 1, 1, 4, edge, "steelDark");
      break;
    case 2:
      for (const x of [left, right - 1]) {
        v.box(x, 1, edge, x + 1, 5, edge + 1, "oak");
        line(v, [x, 2, edge + 2], [x, 4, edge], "woodDark");
      }
      v.box(left, 4, edge, right, 5, edge + 1, "woodDark");
      if (lv >= 3) v.box(left, 2, edge + 1, left + 2, 4, edge + 3, "iron");
      break;
    case 3:
      for (const x of [left + 1, right - 2]) {
        pile(v, x, edge - 2, 7 + Number(lv >= 3), -3, "steelDark");
        v.box(x, 2, edge - 3, x + 1, 7 + Number(lv >= 3), edge - 2, "steelLight");
      }
      v.box(left + 1, 7 + Number(lv >= 3), edge - 2, right - 1, 8 + Number(lv >= 3), edge - 1, "amber");
      if (lv >= 3) for (const x of [rampLeft, rampRight - 1]) line(v, [x, 3, edge - 3], [x, 7, edge - 2], "iron");
      break;
  }
  if (lv >= 3 && variant === 0) v.box(left, 2, edge + 1, left + 2, 4, edge + 4, "steelDark");
  if (lv >= 4) {
    // Staging sits beside the through lane. The ramp’s connection stays open.
    const x = Math.min(hx - 2, w + 3);
    raisedPier(v, right - 2, edge + 2, x + 1, shore, 1, "woodLight");
    terminalRoof(c, right - 2, edge + 2, x + 1, shore, 5, variant === 1 ? "sawtooth" : "glass");
    v.box(x - 1, 2, edge + 3, x + 1, 4, edge + 5, "crate");
    (c.eraFeatures ??= []).push({ kind: "eave", x: x - 1, y: 6, z: shore - 2, span: 2 });
  }
  if (lv === 5) {
    for (const x of [left, right - 1]) fixtureLamp(v, x, 2, shore - 2);
    if (variant === 1) part(c, [-1, 3, bow + 1], p => p.put(0, 0, 0, "crate"), {
      path: { period: 5, linear: true, keys: [[0, 0, 0, 0, 1], [.32, 0, 1, 4, 1], [.65, 0, 1, 7, 1], [.7, 0, 1, 8, 0]] },
    });
    else {
      steelRamp(v, rampLeft, bow - 1, rampRight, bow + 2, 0, 0, "steelLight");
      v.box(rampRight - 1, 0, bow - 1, rampRight, 1, bow + 1, "rubber");
    }
  }
}
