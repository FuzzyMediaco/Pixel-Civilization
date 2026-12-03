import { disc, spinner } from "./commerceKit";
import { basket, beam, beamRun, canopy, path, rowLeaves, spanPoints, staves, steps, tray, type Point } from "./farmParts";
import { fruitTree } from "./farmOrchards";
import type { Ctx } from "./kit";

function fence(c: Ctx, points: readonly Point[], height = 2, color = "oak") {
  const { v } = c;
  for (const [x, y, z] of points) v.box(x, y, z, x + 1, y + height + 1, z + 1, "woodDark");
  for (let h = 0; h < height; h += 2) beamRun(c, points.map(([x, y, z]) => [x, y + h + 1, z]), color);
}

function dryWall(c: Ctx, points: readonly Point[], height: number) {
  for (let y = 0; y < height; y++) {
    beamRun(c, points.map(([x, foot, z]) => [x, foot + y, z]), y % 2 ? "limestone" : "stone");
  }
  for (const [i, [x, foot, z]] of points.entries()) {
    c.v.put(x, foot + height, z, i % 2 ? "granite" : "stone");
  }
}

function grainTrough(c: Ctx, x: number, z: number, width: number, fill: string) {
  const { v } = c;
  v.box(x, 0, z, x + width, 1, z + 2, "woodDark");
  v.box(x, 1, z, x + width, 2, z + 1, "wood");
  for (let a = x; a < x + width; a++) v.put(a, 1, z + 1, a % 2 ? fill : "woodLight");
}

function hay(c: Ctx, x: number, z: number, y = 0) {
  const { v } = c;
  v.box(x, y, z, x + 3, y + 2, z + 2, "#bc9c55");
  v.box(x + 1, y, z, x + 2, y + 2, z + 2, "goldDark");
  v.box(x, y + 2, z, x + 3, y + 3, z + 1, "#dec275");
}

export function sheepFold(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const w = Math.min(hx - 3, 5 + Math.floor(lv / 2)), d = Math.min(hz - 4, 5 + lv);
  const depth = Math.min(4 + lv, d + 1);
  const hutZ = -d + 1, hue = "#876c59";
  if (variant === 0) {
    const wall = Array.from({ length: 10 }, (_, i): Point => [
      Math.round(w * Math.cos(.8 + i * .52)), 0, Math.round(d * Math.sin(.8 + i * .52)) - 1,
    ]);
    // Start at both ends of the wide front gap and travel around the rear.
    dryWall(c, wall.reverse(), lv >= 3 ? 2 : 1);
    if (lv >= 3) dryWall(c, [[-w + 2, 0, -2], [-w + 4, 0, -2], [-1, 0, 0]], 1);
  } else if (variant === 1) {
    dryWall(c, [[-w, 0, 2], [-w + 1, 0, -d], [0, 0, -d + 1], [w, 0, -d], [w - 1, 0, 1]], lv >= 3 ? 2 : 1);
    dryWall(c, [[w - 1, 0, 1], [w - 2, 0, 3], [2, 0, 2]], 1);
    if (lv >= 3) dryWall(c, [[-w + 2, 0, -1], [-1, 0, -2], [0, 0, 1]], 1);
  } else if (variant === 2) {
    fence(c, [[-w, 0, 3], [-w, 0, -d], [-2, 0, -d], [w - 1, 0, -d + 3], [w - 1, 0, 3]], 2);
    if (lv >= 3) fence(c, [[-w, 0, 0], [-3, 0, 0], [-2, 0, 3]], 1, "woodLight");
  } else {
    dryWall(c, [[-w, 0, 2], [-w, 0, -d], [2, 0, -d], [w, 0, -d + 3]], 1 + Number(lv >= 3));
    if (lv >= 2) fence(c, [[w, 0, -1], [w, 0, 2], [w - 2, 0, 4], [2, 0, 4]], 2, "woodLight");
    if (lv >= 3) fence(c, [[0, 0, -d], [0, 0, -2], [2, 0, -1]], 1);
  }
  c.critters({ kind: "sheep", count: Math.min(6, lv + 1), area: [-w + 1, -1, w, 3], y: 0 });
  if (lv >= 2) {
    const x = variant === 3 ? -w + 1 : variant === 2 ? -w + 1 : 1;
    const width = variant === 3 ? 5 : 4;
    if (variant === 2) v.box(x, 0, hutZ, x + width, 1, hutZ + 3, "wood");
    canopy(c, x, hutZ, width, 3, variant === 3 ? 4 : 3, variant === 0 ? "lean" : "gable", hue);
    v.box(x, 0, hutZ, x + width, 3, hutZ + 1, variant <= 1 ? "stone" : "woodDark");
    const gateX = variant === 0 ? -2 : -1;
    fence(c, [[gateX, 0, d], [gateX + 2, 0, d - 1]], 1);
  }
  if (lv >= 4) {
    hay(c, -4, d);
    tray(c, 2, d - 1, 3, 2, 1, "#ded4ba");
  }
  if (lv === 5) {
    path(c, [[-1, 0, d + 2], [-1, 0, 1]], "path2");
    basket(c, 2, 0, d + 1, "cream", 3);
    v.box(-4, 0, d - 2, -3, 3, d + 2, "woodDark");
  }
}

export function goatDairy(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + lv), d = Math.min(hz - 4, 5 + lv);
  if (variant === 0) {
    for (let n = 0; n < (lv >= 3 ? 4 : 2); n++) {
      const x = -w + 1 + (n % 2) * 2, z = -d + 2 * n;
      v.box(x, 0, z, x + 3, n + 2, z + 2, n % 2 ? "granite" : "stone");
    }
    dryWall(c, [[-w, 0, 2], [-w, 0, -d], [w - 1, 0, -d], [w, 0, 1]], 1);
  } else if (variant === 1) {
    const top = lv >= 3 ? 4 : 2;
    for (const x of [-w + 1, -1]) v.box(x, 0, -3, x + 1, top, -2, "oak");
    v.box(-w + 1, top, -3, 0, top + 1, -1, "woodLight");
    beam(c, [-w + 1, 0, 1], [-w + 1, top, -3], "woodDark");
    beam(c, [-w + 2, 0, 1], [-w + 2, top, -3], "wood");
    if (lv >= 3) beam(c, [-1, top, -2], [-1, 0, 2], "woodLight");
    fence(c, [[-w, 0, 3], [-w, 0, -d], [-1, 0, -d], [w - 1, 0, -d + 2], [w, 0, 2]]);
  } else if (variant === 2) {
    canopy(c, -w, -d, 2 * w + 1, 4, 4, "lean", "terracotta");
    for (const x of [-w, w]) v.box(x, 0, -d, x + 1, 4, -d + 4, "brick2");
    v.box(-w, 0, -d, w + 1, 3, -d + 1, "brick2");
    fence(c, [[-w, 0, -d + 3], [-w, 0, 3], [-2, 0, 3]], 1);
    if (lv >= 3) fence(c, [[w, 0, -d + 3], [w, 0, 3], [2, 0, 3]], 1);
  } else {
    const high = lv >= 3 ? 3 : 2;
    const x = w - 4;
    for (const z of [-d, -d + 2]) {
      v.box(x, 0, z, x + 1, high, z + 1, "stone");
      v.box(w, 0, z, w + 1, high, z + 1, "stone");
    }
    v.box(x, high, -d, w + 1, high + 1, -d + 4, "wood");
    canopy(c, x, -d, 5, 4, high + 4, "gable", "slate", "oak", high);
    steps(c, w - 2, -d + 4, 2, high);
    fence(c, [[-w, 0, 2], [-w + 1, 0, -d + 1], [-2, 0, -d], [0, 0, 0], [w, 0, 2]], 2);
  }
  c.critters({ kind: "goat", count: 2 + Math.min(3, Math.floor(lv / 2)), area: [-w + 1, 0, w, 3], y: 0 });
  if (lv >= 2) {
    grainTrough(c, -4, d, 4, "#c7ad6a");
    if (variant < 2) canopy(c, w - 4, -d, 4, 4, 4, variant === 0 ? "gable" : "slats", "woodDark");
    if (variant === 2) {
      canopy(c, w - 4, 1, 5, 4, 4, "lean", "slate");
      v.box(w, 0, 1, w + 1, 4, 5, "brick2");
      grainTrough(c, w - 3, 3, 3, "cream");
    }
    if (variant === 3) {
      canopy(c, w - 4, d - 1, 5, 3, 4, "slats", "woodDark");
      v.box(w - 4, 0, d - 1, w + 1, 1, d + 1, "woodLight");
    }
  }
  if (lv >= 3) for (const x of [1, 4]) {
    staves(c, x, d + 1, 0, 1.2, 3, "cream", "steelLight");
    v.put(x, 3, d + 1, "iron");
  }
  if (lv >= 3 && variant === 3) {
    for (let i = 0; i < 3; i++) {
      v.box(-w + 1, 0, i - 2, -w + 4, i + 1, i - 1, "stone");
      v.put(-w + 2, i + 1, i - 2, "granite");
    }
  }
  if (lv >= 4) {
    fence(c, [[0, 0, 2], [2, 0, 3], [w, 0, 3]], 1);
    tray(c, 1, d - 2, 4, 2, 1, "cream");
  }
  if (lv === 5) {
    canopy(c, 0, d - 1, 5, 4, 4, "lean", "terracotta");
    v.box(2, 1, d, 4, 3, d + 1, "steelDark");
    hay(c, -4, d + 1);
  }
}

function pigArk(c: Ctx, x: number, z: number, variant: number) {
  const { v } = c;
  if (variant === 0) {
    canopy(c, x - 2, z - 2, 4, 4, 3, "lean", "brickDark");
    v.box(x - 2, 0, z - 2, x + 2, 3, z - 1, "brick2");
  } else {
    for (const a of [-2, -1, 0, 1, 2]) {
      const y = 1 + (2 - Math.abs(a));
      v.box(x + a, y, z - 2, x + a + 1, y + 1, z + 2, "woodDark");
      v.box(x + a, 0, z - 2, x + a + 1, y + 1, z - 1, "wood");
      if (Math.abs(a) === 2) v.box(x + a, 0, z - 2, x + a + 1, y, z + 2, "wood");
    }
    (c.eraFeatures ??= []).push({ kind: "eave", x, y: 3, z: z + 1, span: 2 });
  }
}

export function orchardPigPaddock(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 5 + lv), d = Math.min(hz - 5, 7 + lv);
  const z = -d + 3;
  if (variant === 0) {
    fruitTree(c, -w + 1, 0, z, 4 + Number(lv >= 4), 2.4, "#cb5b40", "apple");
    if (lv >= 4) fruitTree(c, w - 1, 0, z + 3, 5, 2.45, "#d85e3a", "apple");
    fence(c, [[-w, 0, 2], [-w, 0, -d], [w - 1, 0, -d], [w, 0, 2], [2, 0, 3]], 1);
  } else if (variant === 1) {
    fruitTree(c, -1, 0, z + 2, 7 + Number(lv >= 4), 3.7, "", "shade");
    fruitTree(c, w - 2, 0, -1, 5 + Number(lv >= 4), 2.45, "", "shade");
    if (lv >= 4) fruitTree(c, -w + 1, 0, 2, 5, 2.5, "", "shade");
    fence(c, [[-w + 1, 0, 4], [-w, 0, -1], [-w + 3, 0, -d + 1],
      [2, 0, -d], [w, 0, -d + 3], [w + 1, 0, 0], [w - 2, 0, 4]], 1, "oak");
  } else if (variant === 2) {
    fruitTree(c, -w + 1, 0, z + 1, 5, 2.4, "#db744b", "apple");
    if (lv >= 4) fruitTree(c, w - 1, 0, -1, 5, 2.4, "#db744b", "apple");
    const corners: Point[] = [[-w, 0, 3], [-w + 1, 0, -d], [w, 0, -d + 2], [w, 0, 2]];
    fence(c, corners, 1);
    fence(c, [[-1, 0, -d + 1], [-2, 0, -1], [0, 0, 2]], 1);
  } else {
    fruitTree(c, 0, 0, z, 5, 2.55, "#cf673e", "apple");
    if (lv >= 4) fruitTree(c, w - 1, 0, z + 2, 5, 2.4, "#ca663f", "apple");
    pigArk(c, -w + 2, -1, 1);
    fence(c, [[-w, 0, 3], [-w - 1, 0, -3], [0, 0, -d], [w + 1, 0, -2], [w, 0, 3]], 1);
  }
  c.critters({ kind: "pig", count: lv >= 4 ? 5 : 2 + Number(lv >= 3), area: [-w + 1, 0, w, 4], y: 0 });
  if (lv >= 2) {
    disc(v, (variant === 0 ? -2 : 1) + .5, -1.5, 0, 1, lv >= 4 || variant === 3 ? 3.2 : 2.2, "#805d4a");
    disc(v, (variant === 0 ? -2 : 1) + .5, -1.5, 1, 2, 1.3, "#918283");
    if (variant === 1) {
      const shelterX = -w + 1, shelterZ = z - 1;
      const width = lv >= 4 ? 6 : 5, depth = lv >= 4 ? 6 : 4;
      canopy(c, shelterX, shelterZ, width, depth, 3, "gable", "#70834f", "oak");
      v.box(shelterX, 0, shelterZ, shelterX + width, 2, shelterZ + 1, "oak");
      v.box(shelterX, 0, shelterZ, shelterX + 1, 2, shelterZ + depth, "oak");
    } else pigArk(c, w - 2, variant === 3 ? 3 : z + 1, variant);
    if (variant === 3) {
      fence(c, [[1, 0, z], [2, 0, z + 3], [w, 0, z + 3]], 2);
      grainTrough(c, -w + 1, 2, 4, "#ae8e58");
      dryWall(c, [[-w + 1, 0, 1], [-2, 0, 3], [0, 0, 3]], 1);
      v.box(w - 4, 0, 4, w, 1, 6, "woodLight");
      beam(c, [w - 4, 0, 6], [w - 4, 2, 3], "woodDark");
    }
  }
  if (lv >= 3) {
    if (variant === 1) {
      grainTrough(c, -w + 1, 1, 4, "#aa844f");
      dryWall(c, [[0, 0, 2], [2, 0, 3], [w - 2, 0, 4]], 1);
    } else {
      grainTrough(c, -4, d - 2, 4, "#aa844f");
      fence(c, [[0, 0, 2], [0, 0, 5], [w, 0, 5]], 1, "woodLight");
    }
  }
  if (lv === 5) {
    if (variant === 1) grainTrough(c, -w + 1, 4, 5, "#815f38");
    else pigArk(c, -3, d - 2, 1);
    tray(c, 1, d, 5, 2, 1, "#c98148");
    basket(c, 3, 0, d + 2, "#cd6744");
  }
}

function pond(c: Ctx, x: number, z: number, w: number, d: number, wobble: number, island: boolean) {
  const { v, lv } = c;
  for (let a = -w; a <= w; a++) for (let b = -d; b <= d; b++) {
    const edge = (a / (w + .45)) ** 2 + (b / (d + .45)) ** 2;
    const margin = .91 + Math.sin(a * 1.8 + b) * wobble;
    if (edge > margin + .12) continue;
    if (island && Math.hypot(a, b) < 2.1) {
      if (edge < .17) v.put(x + a, 0, z + b, "soil");
      continue;
    }
    v.put(x + a, 0, z + b, edge > margin ? "soil" : edge > .68 ? "#64a89a" : "#357d91");
    if (edge > .62 && edge < .86 && (a + b + 64) % (lv >= 5 ? 3 : 7) === 0) {
      v.put(x + a, 1, z + b, "#577d48");
      v.put(x + a, 2, z + b, "#728e52");
      if ((a - b) % 3 === 0) v.put(x + a, 3, z + b, "#93714f");
    }
  }
}

function goose(c: Ctx, x: number, y: number, z: number) {
  const { v } = c;
  v.box(x, y, z - 1, x + 2, y + 1, z + 2, "white");
  v.put(x + 1, y, z - 2, "cream");
  v.box(x, y + 1, z + 1, x + 1, y + 3, z + 2, "cream");
  v.put(x, y + 2, z + 2, "#e28a45");
  v.put(x + 1, y + 1, z, "#c9c8c1");
}

export function duckGoosePondFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + Math.floor(lv / 2)), d = Math.min(hz - 4, 4 + lv);
  if (variant === 0) {
    pond(c, 0, -1, w, Math.min(d, w), .13, false);
    c.critters({ kind: "duck", count: 2 + Number(lv >= 3), area: [-2, -2, 3, 1], y: 0 });
  } else if (variant === 1) {
    pond(c, -1, -1, Math.min(4, w), d + 1, .14, false);
    c.critters({ kind: "duck", count: 2 + Number(lv >= 3), area: [-3, -d + 1, 1, 3], y: 0 });
    if (lv >= 4) path(c, [[2, 0, -d + 1], [3, 0, -2], [2, 0, d]], "woodDark");
  } else if (variant === 2) {
    pond(c, 0, -1, w + Number(lv >= 4), Math.max(3, d - 2), .15, true);
    rowLeaves(c, 0, 0, -1, 1, "#749951");
    c.critters({ kind: "duck", count: 2, area: [-2, 1, 2, 3], y: 0 });
    disc(v, .5, -.5, 0, 1, 1.9, "soil");
    v.box(-1, 0, -1, 0, 3, 0, "#54784b");
    v.put(-1, 3, -1, "#956c43");
    if (lv >= 4) {
      path(c, [[0, 0, -1], [0, 0, 1], [-2, 0, 2], [-2, 0, d + 1]], "stone");
      for (const z of [-2, 0]) {
        v.box(-1, 0, z, 2, 1, z + 1, "soil");
        v.put(1, 1, z, "stone");
      }
      canopy(c, -2, -3, 5, 3, 4, "slats", "woodDark");
    }
  } else {
    pond(c, -2, -d + 2, Math.min(3, w), 3, .22, false);
    pond(c, 2, 1, 3, Math.min(4, d), .22, false);
    if (lv >= 3) path(c, [[0, 0, -d + 1], [0, 0, 1], [2, 0, 1]], "#64a89a");
    c.critters({ kind: "duck", count: 2, area: [1, -1, 4, 3], y: 0 });
  }
  if (lv >= 2) {
    const x = variant === 1 ? 3 : variant === 2 ? -1 : -w;
    const bank = variant === 2 ? -2 : d - 1;
    const roof = variant === 2 ? "cloth" : variant === 0 ? "gable" : "lean";
    canopy(c, x, bank, 4, 3, variant === 2 ? 4 : 3, roof, "woodDark");
    v.box(x, 0, bank, x + 4, 1, bank + 3, "wood");
    v.box(x, 1, bank, x + 4, 3, bank + 1, "woodLight");
  }
  if (lv >= 3) {
    goose(c, -2, 1, variant === 2 ? 2 : -1);
    grainTrough(c, 2, d, 3, "#c7ac68");
  }
  if (lv >= 4) {
    const x = variant === 1 ? w - 2 : w - 3;
    v.box(x, 0, -d + 1, x + 3, 3, -d + 4, "wood");
    v.box(x - 1, 3, -d + 1, x + 4, 4, -d + 4, "slate");
    v.box(x + 1, 1, -d + 3, x + 2, 3, -d + 4, "woodDark");
  }
  if (lv === 5) {
    goose(c, 2, 1, 0);
    path(c, [[-2, 0, d + 2], [0, 0, d], [1, 0, 3]], "limestone");
    basket(c, 3, 0, d + 1, "cream");
  }
}

function alpaca(c: Ctx, x: number, y: number, z: number, coat: string, tall: boolean) {
  const { v } = c;
  for (const a of [x, x + 1]) for (const b of [z - 1, z + 1]) v.box(a, y, b, a + 1, y + 2, b + 1, "#846e58");
  v.box(x - 1, y + 2, z - 1, x + 2, y + 4, z + 2, coat);
  v.put(x, y + 3, z - 2, coat);
  const head = y + (tall ? 6 : 5);
  v.box(x, y + 3, z + 1, x + 1, head + 1, z + 2, coat);
  v.put(x, head, z + 2, "cream");
  v.put(x + 1, head, z + 1, "soilDark");
  v.put(x, head + 1, z + 1, coat);
}

export function alpacaFiberRanch(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 8 + lv), d = Math.min(hz - 5, 8 + lv);
  const pen = [[-w, 0, 3], [-w + 1, 0, -d], [w, 0, -d + 2], [w, 0, 3]] as const;
  if (variant === 0) {
    dryWall(c, [[-w, 0, 4], [-w, 0, -d + 4], [-w + 3, 0, -d], [4, 0, -d], [w, 0, -d + 2], [w, 0, 3]], 2);
    if (lv >= 2) {
      canopy(c, -w + 2, -d + 1, 6, 5, 5, "gable", "slate");
      v.box(-w + 2, 0, -d + 1, -w + 8, 4, -d + 2, "stone");
    }
  } else if (variant === 1) {
    dryWall(c, [[-w, 0, -d], [0, 0, -d + 2], [w, 0, -d]], 2);
    for (let step = 0; step < (lv >= 4 ? 3 : 2); step++) {
      const z = -d + 4 + step * 3, x = -w + step * 2;
      v.box(x, 0, z, 3, 3 - step, z + 2, "stone");
      v.box(x, 3 - step, z, 3, 4 - step, z + 1, "#a2ae75");
    }
    if (lv >= 2) canopy(c, 3, -d + 3, 6, 4, 4, "lean", "woodLight");
  } else if (variant === 2) {
    fence(c, pen, lv >= 4 ? 3 : 2);
    canopy(c, -w + 1, -d + 1, w + 1, 5 + Number(lv >= 2) * 2, 5 + lv, "gable", "terracotta");
    if (lv >= 3) fence(c, [[0, 0, -d + 5], [0, 0, 1], [3, 0, 2]], 1);
  } else {
    fence(c, pen, 2);
    canopy(c, -w + 1, -d, w - 1, 5, 5, "slats", "woodDark");
    canopy(c, 2, -d + 2, w - 2, 6, 5, "lean", "#caad72");
    if (lv >= 3) tray(c, 1, -2, 6, 2, 2, "#d9c9a9");
  }
  const herd = lv >= 4 ? [[-w + 3, 1], [-1, -2], [w - 2, -1], [2, 3], [w - 5, 4]] :
    [[-w + 3, 1], [-1, -2], [w - 2, -1]];
  for (const [i, [x, z]] of herd.entries()) alpaca(c, x, 0, z, ["#f0e4c8", "#b38a5d", "#c8b499", "cream"][i % 4], i % 3 !== 1);
  if (lv >= 2) hay(c, -w + 2, d - 2);
  if (lv >= 3) {
    tray(c, -2, d - 1, 5, 2, 1, "#d8c8a8");
    basket(c, 3, 0, d - 1, "cream", 3);
  }
  if (lv >= 4) {
    fence(c, [[-w + 2, 0, 4], [-2, 0, 4], [-1, 0, d + 1]], 1);
    fence(c, [[w - 1, 0, 4], [3, 0, 4], [2, 0, d + 1]], 1);
  }
  if (lv === 5) {
    canopy(c, 2, d - 3, 5, 4, 4, "lean", "slate");
    const wheelX = 4, wheelZ = d - 2;
    v.box(wheelX, 0, wheelZ, wheelX + 1, 4, wheelZ + 1, "oak");
    const wheel = spinner(c, wheelX, 3, wheelZ + 1, "z", .9);
    wheel.box(-1, 0, 0, 2, 1, 1, "woodLight");
    wheel.box(0, -1, 0, 1, 2, 1, "woodLight");
  }
}
