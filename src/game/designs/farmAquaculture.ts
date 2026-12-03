import { disc } from "./commerceKit";
import type { Ctx } from "./kit";
import { basket, beam, beamRun, canopy, floatDeck, hoop, path, rowLeaves, spanPoints, staves, tray, type Point } from "./farmParts";

const pipe = "#509b9c";
const algae = ["#204b46", "#376b52", "#4b8e58", "#6ca05d"] as const;
const skyGlass = "#86beb8";

function mushroom(c: Ctx, x: number, y: number, z: number, height: number, cap: string, radius: number) {
  c.v.box(x, y, z, x + 1, y + height, z + 1, "cream");
  disc(c.v, x + .5, z + .5, y + height, y + height + 1, radius, cap);
  if (radius > 1.5) c.v.put(x, y + height + 1, z, cap);
}

export function mushroomHouse(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + Math.floor(lv / 2)), d = Math.min(hz - 5, 4 + lv);
  const top = 4 + Number(lv >= 3);
  const front = Math.min(1, d - 2);
  const slate = "#373e46";
  if (variant === 0) {
    for (const [i, z] of spanPoints(-d + 1, front, lv >= 4 ? 4 : 2).entries()) {
      const y = 1 + Number(i % 2 === 1 && lv >= 2);
      for (const x of [-w + 1, w - 1]) v.box(x, 0, z - 1, x + 1, y, z + 2, "woodDark");
      v.box(-w, y, z, w + 1, y + 2, z + 1, "#57392c");
      v.box(-w + 1, y, z - 1, w, y + 1, z + 2, "#65463a");
      v.put(-w, y, z, "#af8257");
      v.put(w, y, z, "#af8257");
      for (let x = -w + 1; x < w; x += 3) {
        const tall = (x + i + w) % 2 === 0;
        mushroom(c, x, y + 2, z, tall ? 2 : 1, tall ? "#ad6043" : "#dbaf7a", tall ? 1.6 : 1.3);
      }
      if (lv >= 3) mushroom(c, w - 1, y + 1, z + 1, 1, "#ad6043", 1.4);
    }
    if (lv >= 2) canopy(c, -w, -d, 2 * w + 1, 4, top + 2, "slats", slate);
  } else if (variant === 1) {
    for (const z of spanPoints(-d, front, lv >= 3 ? 4 : 2)) hoop(c, 0, 0, z, w, top + 1, "steelDark");
    // Keep the front arch open and shade the north side where the culture shelves sit.
    for (let x = -w; x <= w; x++) {
      const y = Math.round((top + 1) * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)));
      for (let z = -d; z <= (lv >= 2 ? -1 : -d + 1); z++) {
        if (lv < 4 && (z - x + 40) % 4 === 1) continue;
        v.put(x, y, z, slate);
      }
    }
    for (const x of [-w + 1, w - 2]) {
      tray(c, x, -d + 1, 2, front + d, 1, "soilDark");
      for (let z = -d + 2; z <= front; z += 2) mushroom(c, x, 2, z, 1, "cream", 1.15);
    }
  } else if (variant === 2) {
    // The grow room is cut into the model's own retaining bank; the doorway is open.
    const depth = Math.min(d + 1, lv >= 4 ? 9 : 5);
    for (let z = -d; z < -d + depth; z++) for (let x = -w; x <= w; x++) {
      const rim = Math.max(1, Math.floor(top * (1 - (x / (w + 1)) ** 2)));
      const base = z === -d || Math.abs(x) >= w - 1 ? 0 : Math.max(2, rim - 1);
      v.box(x, base, z, x + 1, rim + 1, z + 1, x % 3 ? "stone" : "soil");
      v.put(x, rim + 1, z, "#687e50");
    }
    const entry = -d + depth - 1;
    for (const x of [-w + 1, w - 1]) v.box(x, 0, entry, x + 1, 4, entry + 1, "woodDark");
    v.box(-w + 1, 4, entry, w, 5, entry + 1, "woodDark");
    for (const x of [-2, 1]) for (const z of [entry - 1, entry + 1]) mushroom(c, x, 0, z, 1, "#c49465", 1.4);
    if (lv >= 2) {
      path(c, [[0, 0, entry], [0, 0, d + 1]]);
      canopy(c, -w + 1, entry, 4, 3, 3, "lean", slate);
      tray(c, -w + 1, entry + 1, 3, 2, 1, "soilDark");
      mushroom(c, -w + 2, 2, entry + 1, 1, "cream", 1.2);
    }
  } else {
    const depth = lv >= 4 ? d + 2 : d;
    const tiers = lv >= 3 ? 3 : lv >= 2 ? 2 : 1;
    for (const x of [-w, w - 2]) {
      for (let y = 1; y <= tiers * 2; y += 2) {
        tray(c, x, -d, 3, depth, y, "soilDark");
        for (let z = -d + 1; z < -d + depth; z += 2) mushroom(c, x + 1, y + 1, z, 1, z % 2 ? "cream" : "#a9a1b5", 1.25);
      }
    }
    canopy(c, -w, -d, 2 * w + 1, depth, tiers * 2 + 3, "slats", slate);
  }
  if (lv >= 3) basket(c, -4, 0, d, "cream", 3);
  if (lv >= 4) {
    tray(c, 1, d, 4, 2, 1, "soilDark");
    mushroom(c, 2, 2, d, 1, "#bfb5c2", 1.4);
  }
  if (lv === 5) {
    canopy(c, 0, d - 1, 5, 3, 4, "lean", "steelDark");
    v.box(0, 1, d - 1, 1, 4, d, "woodDark");
    v.put(1, 3, d, "warmGlow", .62);
    v.box(3, 2, d - 1, 4, 5, d, "steelDark");
  }
}

function cropRaft(c: Ctx, x: number, z: number, w: number, d: number, light: boolean) {
  const { v, lv } = c;
  // Two under-floats and a planted frame leave open water around every tray.
  floatDeck(c, x, z, x + w, z + d);
  for (let a = x + 1; a < x + w - 1; a++) for (let b = z + 1; b < z + d - 1; b++) {
    if ((a + b) % (lv >= 2 ? 2 : 3) !== 0) continue;
    v.put(a, 1, b, light ? "#8eae64" : "#538e51");
    if (lv >= 3) v.put(a, 2, b, light ? "#a7bf77" : "#71a75e");
    v.put(a, -1, b, "#b49d77");
  }
  for (const a of [x, x + w - 1]) v.box(a, 0, z, a + 1, 2, z + d, "woodLight");
}

export function hydroponicRaftFarm(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const w = Math.min(hx - 3, 4 + lv), d = Math.min(hz - 5, 7 + lv);
  const front = d - 2;
  if (variant === 0) {
    for (const [i, x] of (lv >= 4 ? [-w, w - 3, 0] : [-w, w - 3]).entries()) {
      cropRaft(c, x, -d, 4, d + front - 3, i % 2 === 1);
    }
  } else if (variant === 1) {
    cropRaft(c, -2, -d, 5, Math.max(4, d - 1), true);
    for (const side of [-1, 1]) {
      const x = side < 0 ? -w : 2;
      cropRaft(c, x, -2, side < 0 ? w - 2 : w - 1, 4, side > 0);
    }
    if (lv >= 4) cropRaft(c, -2, 3, 5, 4, false);
    floatDeck(c, -2, -2, 3, 2);
  } else if (variant === 2) {
    for (const [i, x] of spanPoints(-w, w - 3, lv >= 4 ? 3 : 2).entries()) {
      const n = lv >= 4 ? 3 : 2;
      for (const [j, z] of spanPoints(-d, front - 5, n).entries()) {
        const gap = (i + j) % 2;
        cropRaft(c, x, z + gap * 2, 4, 4 + Number(lv >= 2), gap === 1);
      }
    }
  } else {
    const x = -w + 1;
    cropRaft(c, x, -d, 5, front, false);
    cropRaft(c, w - 3, -d + 3, 4, front + 1, true);
    if (lv >= 3) floatDeck(c, x, -2, w + 1, 0);
    if (lv >= 4) cropRaft(c, -1, 1, 5, 4, false);
  }
  if (lv >= 2) {
    floatDeck(c, -2, front - 2, 3, d + 2);
    v.box(-1, 1, front - 1, 2, 2, front + 1, "steelDark");
    beamRun(c, [[0, 2, front - 1], [0, 2, 0], [1, 2, -1]], pipe);
  }
  if (lv >= 3) {
    floatDeck(c, -w + 1, front - 1, w, front + 1);
    if (variant === 0) for (const a of [-w + 1, w - 2]) floatDeck(c, a, front - 4, a + 1, front);
    if (variant === 3) floatDeck(c, w - 2, 2, w - 1, front);
  }
  if (lv >= 4) canopy(c, -3, front, 6, 3, 4, variant === 1 ? "slats" : "cloth", "teal", "woodDark", 1);
  if (lv === 5) {
    floatDeck(c, -4, front + 2, 5, d + 3);
    basket(c, -3, 1, d, "#72a653", 3);
    v.box(2, 1, d - 1, 4, 3, d + 1, "steel");
    v.put(3, 3, d, "glassDark");
    (c.eraFeatures ??= []).push({ kind: "landing", x: 0, y: 1, z: d + 2, span: 3 });
  }
  c.bob();
}

function smallFish(c: Ctx, x: number, y: number, z: number, long: boolean) {
  const color = "#8dbaba";
  c.v.put(x, y, z, color);
  if (long) c.v.put(x, y, z + 1, color);
  c.v.put(x, y, z - 1, "#ede0b4");
  c.v.put(x + 1, y, z - 1, "#c57c64");
}

function tank(c: Ctx, x: number, z: number, radius: number, y = 0, depth = 2) {
  staves(c, x, z, y, radius, depth, "waterDeep", "steelLight");
  smallFish(c, x, y + depth - 1, z, radius >= 3);
  if (radius >= 3 && c.lv >= 3) smallFish(c, x - 1, y + depth - 1, z + 1, false);
}

function glazedHouse(c: Ctx, x: number, z: number, radius: number, depth: number, height: number, shape: "dome" | "saw" | "tunnel") {
  const { v } = c;
  const roofY = (a: number, n: number) => {
    if (shape === "saw") return height - 1 + Math.round((a + radius) / (radius * 2) * 3);
    const dome = shape === "dome" ? .8 + .2 * Math.sin(n * Math.PI / Math.max(1, depth - 1)) : 1;
    return Math.round(height * Math.sqrt(Math.max(0, 1 - (a / radius) ** 2)) * dome);
  };
  for (let n = 0; n < depth; n++) {
    const k = z + n;
    const frame = n % 3 === 0 || n === depth - 1;
    if (frame) {
      for (const a of [-radius, radius]) beam(c, [x + a, 0, k], [x + a, roofY(a, n), k], "steelLight");
      for (let a = -radius; a < radius; a++) {
        beam(c, [x + a, roofY(a, n), k], [x + a + 1, roofY(a + 1, n), k], "steelLight");
      }
    }
    for (let a = -radius; a <= radius; a++) {
      if (Math.abs(a) === radius || frame || (n < depth / 2 && a >= 0 && (a - n) % 3 !== 1)) {
        v.put(x + a, roofY(a, n), k, Math.abs(a) === radius || n === depth - 1 ? "steelLight" : skyGlass);
      }
    }
  }
  (c.eraFeatures ??= []).push({ kind: "eave", x, y: roofY(0, depth - 1), z: z + depth - 1, span: radius });
}

export function aquaponicsGreenhouse(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const width = Math.min(hx - 3, 5 + lv), d = Math.min(hz - 5, 7 + lv);
  const greens = "#75a54c";
  if (variant === 0) {
    glazedHouse(c, 0, -d, width, d + 2, 5 + lv, "dome");
    tank(c, 0, -2, Math.min(3.8, width - 1));
    for (const side of [-1, 1]) tray(c, side < 0 ? -width : width - 2, -d + 1, 3, d - 2, 1, greens);
    if (lv >= 4) {
      glazedHouse(c, 0, 3, width - 1, 5, 5, "tunnel");
      tray(c, -width + 1, 4, 4, 3, 1, greens);
    }
  } else if (variant === 1) {
    glazedHouse(c, 0, -d, width, d + 4, 4 + Math.floor(lv / 2), "saw");
    for (const x of [-width + 1, 1]) {
      tray(c, x, -d + 2, Math.max(3, Math.floor(width / 2)), d, 1 + Number(lv >= 3), greens);
    }
    tank(c, width - 2, 1, 2.45);
    if (lv >= 4) glazedHouse(c, -2, 4, width - 2, 5, 4, "saw");
  } else if (variant === 2) {
    const radius = Math.max(2, Math.floor(width / 2));
    const x = radius + 1;
    glazedHouse(c, -x, -d, radius, d + 2, 6, "tunnel");
    glazedHouse(c, x, -d + 3, radius, d - 1, 3 + Math.floor(lv / 2), "saw");
    tank(c, x, -2, radius - .05);
    tray(c, -x - radius + 1, -d + 2, radius * 2 - 1, d - 1, 2, greens);
    if (lv >= 2) beam(c, [-x, 2, -4], [x, 2, -4], pipe);
    if (lv >= 3) path(c, [[-x, 0, 3], [x, 0, 3]], "limestone");
    if (lv >= 4) canopy(c, -1, 0, 3, 5, 4, "lean", skyGlass, "steelLight");
  } else {
    const x = -width + 1, tiers = (lv >= 4 ? 3 : lv >= 2 ? 2 : 1);
    for (let i = 0; i < tiers; i++) tray(c, x, -d + 2, width, d + 1, 2 + i * 2, greens);
    for (const z of [-d, 1]) {
      beamRun(c, [[x - 1, 0, z], [x - 1, tiers * 2 + 3, z], [1, tiers * 2 + 4, z], [1, 0, z]], "steelLight");
    }
    for (let z = -d; z <= 1; z++) v.box(x - 1, tiers * 2 + 3, z, 2, tiers * 2 + 4, z + 1, z % 2 ? skyGlass : "steelLight");
    tank(c, width - 2, -1, 2.65);
    if (lv >= 4) tank(c, width - 2, 5, 2.05);
  }
  if (lv >= 2) {
    beamRun(c, [[-2, 1, 3], [-2, 2, 3], [2, 2, 3], [2, 1, 1]], pipe);
    v.box(-2, 0, 3, 0, 2, 5, "steelDark");
  }
  if (lv >= 3) {
    path(c, [[-1, 0, 4], [-1, 0, d + 1]], "limestone");
    basket(c, 0, 0, d, greens, 3);
  }
  if (lv === 5) {
    const x = -width + 2;
    staves(c, x, d - 2, 0, 2.2, variant === 0 ? 4 : 6, "water", "steelDark");
    const top = variant === 0 ? 3 : 5;
    beamRun(c, [[x, top, d - 2], [x, top, 3], [-2, top, 3], [-2, 2, 3]], pipe);
    if (variant === 0) canopy(c, -3, d - 2, 7, 4, 4, "slats", "steelDark");
    if (variant === 1) glazedHouse(c, Math.floor(width / 2), d - 3, 3, 5, 7, "saw");
    if (variant === 3) for (const z of [-2, 2]) {
      beamRun(c, [[2, 0, z], [2, 6, z], [width - 2, 6, z]], "steelLight");
      v.put(width - 2, 6, z, "warmGlow", .33);
    }
    v.put(-2, 2, 2, "amber", .35);
  }
}

function buoy(c: Ctx, x: number, z: number, color: string, wide = false) {
  const { v } = c;
  if (wide) v.box(x - 1, -1, z, x + 2, 1, z + 1, color);
  else v.put(x, 0, z, color);
  v.put(x, 1, z, "cream");
}

function kelpLine(c: Ctx, points: readonly Point[], color: string) {
  const { v, lv } = c;
  beamRun(c, points, "oak");
  for (const [i, [x, , z]] of points.entries()) {
    if (i % 2 === 0) buoy(c, x, z, color, lv >= 3);
    if (lv >= 2 && i % 3 === 0) {
      v.box(x, 0, z, x + 1, 3, z + 1, color);
      v.put(x, 2, z + 1, "cream");
    }
    const depth = 3 + lv + i % 2;
    for (let y = 0; y > -depth; y--) {
      const a = x + ((y + i + 30) % 3 === 0 ? 1 : 0);
      v.put(a, y, z, algae[(i - y) % 4]);
      if (lv >= 2) v.put(x, y, z + 1 + Number(y % 3 === 0), algae[(i + 1 - y) % 4]);
    }
  }
}

export function kelpFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 8 + lv), d = Math.min(hz - 6, 8 + lv);
  const front = 3;
  if (variant === 0) {
    const lanes = lv >= 4 ? [-w, -4, 4, w] : [-w, w];
    for (const x of lanes) {
      kelpLine(c, spanPoints(-d, front, lv >= 3 ? 6 : 4).map(z => [x, 0, z]), x < 0 ? "orange" : "yellow");
    }
  } else if (variant === 1) {
    const radii = lv >= 4 ? [4, w] : [w - 1];
    for (const radius of radii) {
      const n = 12 + Number(lv >= 3) * 4;
      const ring = Array.from({ length: n + 1 }, (_, i): Point =>
        [Math.round(radius * Math.cos(i * 2 * Math.PI / n)), 0, -3 + Math.round(radius * .65 * Math.sin(i * 2 * Math.PI / n))]);
      kelpLine(c, ring, "orange");
    }
  } else if (variant === 2) {
    for (const x of lv >= 4 ? [-w, 2, w - 5] : [-w, 2]) {
      const edge = Math.min(7, w - x);
      kelpLine(c, [[x, 0, -d], [x + edge, 0, -d], [x + edge, 0, -d + 7], [x, 0, -d + 7], [x, 0, -d]], "amber");
      if (lv >= 3) kelpLine(c, [[x, 0, -1], [x + edge, 0, -1], [x + edge, 0, 4], [x, 0, 4], [x, 0, -1]], "cream");
    }
  } else {
    for (let row = 0; row < (lv >= 4 ? 4 : 2); row++) {
      const line = spanPoints(-w, w, 7).map((x): Point => [x, 0, -d + 1 + row * 4 + Math.round(4 * (x / w) ** 2)]);
      kelpLine(c, line, row % 2 ? "cream" : "orange");
    }
  }
  if (lv >= 3) floatDeck(c, -2, d - 2, 3, d + 3);
  if (lv >= 4) {
    v.box(-2, 1, d - 2, -1, 5, d - 1, "woodDark");
    beam(c, [-2, 4, d - 2], [1, 4, d - 2], "steelLight");
  }
  if (lv === 5) {
    v.box(1, 1, d - 2, 2, 5, d - 1, "woodDark");
    beam(c, [0, 1, d - 4], [0, 4, d - 2], "iron");
    basket(c, -2, 1, d + 1, algae[1], 3);
    (c.eraFeatures ??= []).push({ kind: "landing", x: 0, y: 1, z: d + 2, span: 2 });
  }
}

function oysterCage(c: Ctx, x: number, z: number, y: number, w: number, height: number, floating: boolean) {
  const { v } = c;
  v.box(x, y, z, x + w, y + 1, z + 3, "steelDark");
  for (const a of [x, x + w - 1]) {
    v.box(a, floating ? -1 : -2, z, a + 1, y + height, z + 1, floating ? "wood" : "oak");
    v.box(a, y + 1, z + 2, a + 1, y + height, z + 3, "iron");
    if (floating) buoy(c, a, z + 1, "amber");
  }
  for (let i = x + 1; i < x + w - 1; i++) {
    v.put(i, y + 1, z + 1, i % 2 ? "#c6b19f" : "cream");
    if (height > 2) v.put(i, y + 2, z + 2, "steel");
  }
}

export function oysterLease(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const w = Math.min(hx - 3, 5 + lv), d = Math.min(hz - 5, 7 + lv);
  if (variant === 0) {
    for (const z of spanPoints(-d, 0, lv >= 4 ? 4 : 2)) {
      oysterCage(c, -w, z, 0, w + 1, lv >= 2 ? 3 : 2, false);
      if (lv >= 3) oysterCage(c, 2, z + 1, 0, w - 1, 2, false);
    }
  } else if (variant === 1 || variant === 2) {
    const floating = variant === 1;
    const lanes = lv >= 4 ? [-w, 0, w - 2] : [-w, w - 2];
    for (const x of lanes) {
      for (const z of spanPoints(-d, 0, lv >= 4 ? 3 : 2)) oysterCage(c, x, z, floating ? 0 : 1 + Number(lv >= 2), 3, 2 + Number(lv >= 2), floating);
      if (floating) beam(c, [x, 0, -d], [x, 0, 2], "woodDark");
      else if (lv >= 3) beam(c, [x, 2, -d], [x, 2, 2], "oak");
    }
  } else {
    for (const x of lv >= 4 ? [-w, -1, w - 1] : [-w, w - 1]) {
      beam(c, [x, 0, -d], [x, 0, 3], "oak");
      for (const z of spanPoints(-d + 1, 2, lv >= 3 ? 4 : 2)) {
        buoy(c, x, z, "#d29251", lv >= 2);
        v.box(x - 1, -2, z, x + 2, 0, z + 2, "steelDark");
        v.put(x, 0, z + 1, "cream");
        if (lv >= 2) v.put(x - 1, 0, z + 1, "#b4a18b");
        if (lv >= 2) {
          v.box(x, 1, z, x + 1, 3, z + 1, "woodDark");
          v.put(x - 1, 2, z, "amber");
        }
      }
    }
  }
  if (lv >= 3) {
    floatDeck(c, -3, d - 3, 4, d + 2);
    tray(c, -2, d - 1, 5, 2, 1, "#d9cabe");
  }
  if (lv >= 4) {
    floatDeck(c, -1, 2, 2, d - 2);
    basket(c, -3, 1, d, "cream", 3);
  }
  if (lv === 5) {
    canopy(c, -3, d - 3, 5, 4, variant === 0 ? 6 : 4, variant === 0 ? "gable" : variant === 3 ? "slats" : "cloth",
      "blueDark", "woodDark", 1);
    v.box(1, 1, d + 1, 4, 2, d + 2, "steel");
    (c.eraFeatures ??= []).push({ kind: "landing", x: 0, y: 1, z: d + 1, span: 3 });
  }
  if (variant === 1 || variant === 3) c.bob();
}

function raceway(c: Ctx, x: number, z: number, w: number, d: number, y: number, wall: string) {
  const { v } = c;
  // Walls rise from the bank or bed with a screened inlet and a sunken channel.
  for (const a of [x, x + w - 1]) v.box(a, -1, z, a + 1, y + 2, z + d, wall);
  v.box(x + 1, y, z, x + w - 1, y + 1, z + d, "waterDeep");
  v.box(x, -1, z, x + w, y + 1, z + 1, wall);
  v.box(x, -1, z + d - 1, x + w, y + 1, z + d, wall);
  if (c.lv >= 2) for (let a = x + 1; a < x + w - 1; a += 2) v.put(a, y + 1, z + 1, "iron");
  if (c.lv >= 3) for (const p of spanPoints(z + 3, z + d - 3, c.lv >= 4 ? 3 : 2)) {
    smallFish(c, x + Math.floor(w / 2) - 1, y, p, true);
  }
  v.put(x + 1, y, z + 1, "foam");
}

export function troutHatchery(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 2, 5 + lv), d = Math.min(hz - 5, 7 + lv);
  if (variant === 0) {
    raceway(c, -w, -d, 5, d + 3, 0, "concreteDark");
    if (lv >= 2) raceway(c, w - 4, -d + 2, 5, d + 2, 0, "concreteDark");
    if (lv >= 4) raceway(c, -2, -d, 4, d + 3, 1, "concrete");
  } else if (variant === 1) {
    tank(c, -w + 2, -d + 3, 2.7, -1, 3);
    if (lv >= 2) tank(c, w - 2, -2, 2.7, -1, 3);
    if (lv >= 4) {
      tank(c, 0, 4, 3.5, 0, 3);
      beamRun(c, [[-w + 2, 0, -d + 3], [-w + 2, 0, 2], [-2, 0, 3]], "steelDark");
      beamRun(c, [[w - 2, 1, -2], [w - 2, 1, 4], [2, 1, 4]], pipe);
    }
  } else if (variant === 2) {
    for (let i = 0; i < (lv >= 4 ? 4 : lv >= 2 ? 3 : 2); i++) {
      const x = -w + i;
      raceway(c, x, -d + i * 4, 2 * w - i, 4, 3 - i, "granite");
      v.box(x + 1, 2 - i, -d + i * 4 + 3, x + 3, 3 - i, -d + i * 4 + 5, "foam");
    }
  } else {
    glazedHouse(c, 0, -d - 1, w - 1, d + 3, 5 + Math.floor(lv / 2), "tunnel");
    raceway(c, -w + 1, -d, 4, d + 1, 0, "stone");
    if (lv >= 2) raceway(c, w - 3, -d + 1, 4, d, 0, "stone");
    if (lv >= 4) raceway(c, -2, 0, 4, 7, 1, "stone");
  }
  if (lv >= 3) {
    canopy(c, -4, d - 3, 6, 4, 4, variant === 2 ? "gable" : "lean", "slate");
    v.box(-3, 0, d - 3, -2, 3, d, "woodDark");
    basket(c, -2, 0, d - 1, "#c1beb2", 3);
  }
  if (lv >= 4) {
    beamRun(c, [[w - 1, 1, 1], [w - 1, 1, d - 2], [3, 1, d - 2]], pipe);
    staves(c, 3, d - 1, -1, 1.6, 3, "water", "steelDark");
  }
  if (lv === 5) {
    floatDeck(c, -2, d, 3, d + 3);
    v.box(-3, 0, d + 1, -2, 3, d + 2, "oak");
    v.put(-3, 3, d + 1, "warmGlow", .6);
    (c.eraFeatures ??= []).push({ kind: "landing", x: 0, y: 1, z: d + 2, span: 2 });
  }
}
