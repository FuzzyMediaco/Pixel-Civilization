import { disc } from "./commerceKit";
import { basket, beam, beamRun, canopy, cropBed, earth, green, path, rowLeaves, spanPoints, staves, steps, tray } from "./farmParts";
import type { Ctx } from "./kit";

/** Layer a visible trunk and branch shoulders under an asymmetric, fruit-bearing canopy. */
export function fruitTree(c: Ctx, x: number, y: number, z: number, h: number, r: number, fruit: string,
  shape: "citrus" | "fig" | "pomegranate" | "apple" | "shade") {
  const { v, lv } = c;
  const trunk = shape === "citrus" ? "woodDark" : "oak";
  const crown = shape === "fig" ? "#466f3d" : shape === "shade" ? "#376a43" : "#3f743d";
  v.box(x, y, z, x + 1, y + h + 1, z + 1, trunk);
  const branches = shape === "pomegranate" ? [[1, .65], [-1, .35], [0, 0]] :
    shape === "fig" || shape === "apple" || shape === "shade" ? [[1, 0], [-1, .4], [.25, -1]] : [[0, 0]];
  for (const [i, [dx, dz]] of branches.entries()) {
    const a = x + Math.round(dx * (r - 1)), b = z + Math.round(dz * (r - 1));
    const top = y + h + Number(i === 2 && shape === "shade");
    const rr = shape === "fig" || shape === "shade" ? r - .7 : shape === "pomegranate" ? r - .9 : r;
    beam(c, [x, y + Math.max(0, h - 2), z], [a, top, b], trunk);
    disc(v, a + .5, b + .5, top - 1, top + 1, rr, crown);
    disc(v, a + .5, b + .5, top + 1, top + 2, Math.max(1, rr - .45), green[1]);
    if (shape !== "shade") {
      const edge = Math.max(1, Math.floor(rr));
      v.put(a, top - 1, b + edge, fruit);
      if (lv >= 2) v.put(a + edge, top, b, fruit);
      if (lv >= 4) v.put(a, top + 1, b - Math.max(1, edge - 1), fruit);
    }
  }
}

function espalier(c: Ctx, x: number, z: number, width: number, h: number, fruit: string,
  support: "wood" | "stone" | "lemon" = "wood") {
  const { v } = c;
  const mid = x + Math.floor(width / 2);
  for (const p of [x, x + width - 1]) v.box(p, 0, z, p + 1, h + 1, z + 1, support === "stone" ? "limestone" : "oak");
  v.box(mid, 0, z + 1, mid + 1, h + 1, z + 2, "woodDark");
  for (let y = 2; y <= h; y += 2) {
    beam(c, [x, y, z], [x + width - 1, y, z], "woodLight");
    for (let a = x + 1; a < x + width - 1; a++) {
      v.put(a, y, z + 1, green[1]);
      if ((a + y) % 2 === 0) v.put(a, y - 1, z + 1, fruit);
      if (support === "lemon") {
        v.put(a, y, z - 1, green[0]);
        v.put(a, y, z, green[1]);
        if ((a - mid) % 3 !== 0) v.put(a, y + 1, z, green[2]);
        if ((a - mid + y) % 3 === 0) {
          v.put(a, y - 1, z - 1, fruit);
          v.put(a, y - 1, z + 2, fruit);
          v.put(a, y, z + 2, green[1]);
        }
      }
    }
  }
  (c.eraFeatures ??= []).push({ kind: "trellis", x: mid, y: h, z, span: Math.floor((width - 1) / 2) });
}

export function citrusGrove(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const d = Math.min(hz - 4, 4 + lv), w = Math.min(hx - 4, 4 + lv);
  const fruit = ["orange", "yellow", "#a9cb59", "#eb9b3d"][variant];
  if (variant === 0 || variant === 2) {
    const xs = variant === 0 && lv >= 4 ? [-w, 0, w] : [-w, w];
    const rows = lv >= 3 ? [-d, 1] : [-d + 1];
    for (const x of xs) for (const z of rows) {
      if (variant === 0) fruitTree(c, x, 0, z + Number(x > 0), 4 + Number(lv >= 2),
        2.7 + Number(lv >= 4) * .3, fruit, "citrus");
      else {
        const offset = x > 0 ? Math.min(3, d - 1) : 0;
        cropBed(c, x - 1, z + offset - 1, 3, 3, 0, "limestone");
        fruitTree(c, x, 1, z + offset, 2 + Number(lv >= 4), 1.9, fruit, "citrus");
      }
    }
    if (variant === 2) {
      for (const x of [-1, 1]) v.box(x, 0, -d, x + 1, 1, d, "limestone");
      v.box(0, 0, -d, 1, 1, d, "waterDeep");
      if (lv >= 2) staves(c, 0, -d + 1, 0, 2, 2, "water", "limestone");
      if (lv >= 4) v.box(-2, 1, 0, 3, 2, 2, "woodLight");
    } else if (lv >= 2) staves(c, 0, -1, 0, 1.7, 2, "water", "stone");
  } else if (variant === 1) {
    const width = 2 * w + 1;
    espalier(c, -w, -d, width, 4 + lv, fruit, "lemon");
    if (lv >= 2) {
      espalier(c, -w, -1, width, 4 + Number(lv >= 4) * 2, fruit, "lemon");
      staves(c, 0, d, 0, 1.3, 2, "water", "stone");
    }
    if (lv === 3) {
      beam(c, [-w, 4, -1], [-w, 4, -d], "woodDark");
      beam(c, [w, 4, -1], [w, 4, -d], "woodDark");
      tray(c, -w, 1, w + 1, 3, 2, fruit);
    }
    if (lv >= 4) espalier(c, -w, -d + 3, width, 6, fruit, "lemon");
  } else {
    for (const [i, z] of spanPoints(-d, 1, lv >= 4 ? 3 : 2).entries()) {
      const y = Math.max(0, 2 - i) * Number(lv >= 2);
      const shift = i % 2 ? 1 : -1;
      cropBed(c, -w, z - 1, 2 * w + 1, 3, y, "stone");
      for (const x of [-w + 2 + shift, w - 2 + shift]) fruitTree(c, x, y + 1, z, 3 + Number(lv >= 4), 2.15, fruit, "citrus");
    }
    if (lv >= 2) staves(c, w - 1, d, 0, 1.3, 2, "water", "limestone");
  }
  if (lv >= 3) basket(c, -4, 0, d + 1, fruit, 3);
  if (lv >= 4) {
    canopy(c, -5, d - 1, 6, 3, 4, variant === 1 ? "slats" : "cloth", "orange");
    tray(c, -4, d + 1, 4, 2, 1, fruit);
  }
  if (lv === 5) {
    tray(c, 2, d, 4, 3, 2, fruit);
    v.put(3, 3, d + 1, fruit);
  }
}

export function figPomegranateCourt(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 4 + lv), d = Math.min(hz - 4, 7 + lv);
  const red = "#b23d4a", fig = "#8c587e";
  const back = -d;
  for (const x of [-w - 1, w + 1]) {
    const depth = variant === 3 ? d + 3 : d - (x > 0 ? 1 : 3);
    v.box(x, 0, back, x + 1, 1 + Number(variant === 3 || lv >= 4), back + depth, "limestone");
  }
  v.box(-w - 1, 0, back, w + 2, variant === 3 ? 3 : 2, back + 1, "limestone");
  if (variant === 0) {
    fruitTree(c, -w + 1, 0, -d + 4, 5 + Number(lv >= 4), 2.55, fig, "fig");
    fruitTree(c, w - 1, 0, 1, 3, 1.95, red, "pomegranate");
    if (lv >= 4) fruitTree(c, w - 1, 0, -d + 4, 5, 2.55, fig, "fig");
  } else if (variant === 1) {
    for (const x of [-w, w - 1]) {
      fruitTree(c, x, 0, -d + 3, 3, 2.25, red, "pomegranate");
      if (lv >= 2) fruitTree(c, x, 0, 1, 3 + Number(lv >= 4), 2.25, red, "pomegranate");
    }
    if (lv >= 4) fruitTree(c, 0, 0, -d + 4, 4, 2.65, red, "pomegranate");
  } else if (variant === 2) {
    for (const [i, z] of spanPoints(-d + 3, 1, lv >= 4 ? 3 : 2).entries()) {
      for (const x of [-w + 1, w - 1]) {
        const wide = (x < 0) === (i % 2 === 0);
        fruitTree(c, x, 0, z, wide ? 5 : 3, wide ? 2.7 : 2.1, wide ? fig : red, wide ? "fig" : "pomegranate");
      }
    }
  } else {
    espalier(c, -w, back + 1, w * 2 + 1, 4 + lv, red, "stone");
    if (lv >= 2) espalier(c, -w, back + 5, w + 1, 4, fig, "stone");
    if (lv >= 4) espalier(c, 1, back + 7, w, 5, red, "stone");
  }
  if (lv >= 2) {
    path(c, [[-1, 0, back + 2], [-1, 0, d + 1]], "path2");
    staves(c, 0, -2, 0, 2, 2, "waterDeep", "limestone");
  }
  if (lv >= 3) {
    basket(c, -4, 0, d - 2, fig, 3);
    if (variant !== 3) espalier(c, 1, d - 5, Math.min(w, 5), 4, red);
  }
  if (lv >= 4) canopy(c, -w + 1, d - 3, Math.min(7, w + 2), 4, 5, "slats", "wood");
  if (lv === 5) {
    tray(c, 1, d - 1, Math.min(w, 5), 3, 1, red);
    basket(c, -3, 0, d + 2, fig);
    for (const x of [-w, w]) v.box(x, 0, d, x + 1, 3, d + 1, "limestone");
  }
}

function cacao(c: Ctx, x: number, z: number, h: number, y = 0) {
  const { v, lv } = c;
  v.box(x, y, z, x + 1, y + h + 1, z + 1, "woodDark");
  disc(v, x + .5, z + .5, y + h - 1, y + h + 1, 2.5, "#40743f");
  disc(v, x + .5, z + .5, y + h + 1, y + h + 2, 1.4, "#5a9351");
  v.box(x + 1, y + 1, z, x + 2, y + Math.min(3, h), z + 1, "#cf883e");
  if (lv >= 2) v.box(x, y + 2, z + 1, x + 1, y + h, z + 2, "#a45039");
}

function banana(c: Ctx, x: number, z: number, h: number) {
  c.v.box(x, 0, z, x + 1, h + 1, z + 1, "#74924c");
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    beamRun(c, [[x, h, z], [x + 2 * dx, h + 1, z + 2 * dz], [x + 4 * dx, h - 1, z + 4 * dz]], "#397c4b");
    for (let n = 1; n < 4; n++) {
      const height = h + Number(n < 3);
      c.v.put(x + n * dx + dz, height, z + n * dz - dx, "#599f54");
      if (n < 3) c.v.put(x + n * dx - dz, height, z + n * dz + dx, "#5f9c4e");
    }
  }
}

export function cacaoAgroforest(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const w = Math.min(hx - 5, 4 + lv), d = Math.min(hz - 6, 6 + lv);
  const treeCap = 8 + lv;
  const shades = variant === 0 ? (lv >= 2 ? [[-w, -d + 1], [w, -2]] : [[-w, -d + 2]]) :
    variant === 1 ? [[-w, -d + 2], [w, 1]] : variant === 2 ? [[-w, -d + 1], [0, -d + 1], [w, -d + 1]] : [[0, -d + 1]];
  if (variant === 2) {
    cropBed(c, -w - 2, -d, 2 * w + 5, 4, 1, "stone");
    if (lv >= 2) cropBed(c, -w - 1, -1, 2 * w + 3, 4, 0, "limestone");
  }
  for (const [i, [x, z]] of shades.entries()) {
    if (variant === 1) banana(c, x, z, treeCap - i);
    else if (variant === 2) fruitTree(c, x, 2, z, i === 1 ? 3 : 6 + Number(lv >= 3) - i,
      i === 1 ? 1.8 : 2.2, "", "shade");
    else fruitTree(c, x, 0, z, treeCap - i * 2, variant === 0 ? 2.6 : 2.3, "", "shade");
  }
  if (variant === 0 && lv >= 4) fruitTree(c, 0, 0, -2, treeCap + 2, 2.6, "", "shade");
  if (variant === 1 && lv >= 4) banana(c, 0, -3, treeCap + 1);
  if (variant === 2 && lv >= 4) fruitTree(c, -w, 1, 2, treeCap - 1, 2.4, "", "shade");
  for (const [i, x] of spanPoints(-w, w, lv >= 3 ? 3 : 2).entries()) {
    const right = variant === 1 && i % 2 === 0;
    const ring = variant === 3 ? Math.round((x / w) ** 2 * 6) : (right ? 3 : i % 2);
    cacao(c, x, variant === 2 ? -d + 3 : -d + 5 + ring, 3 + Number(lv >= 3), variant === 2 ? 2 : 0);
    if (lv >= 2) cacao(c, x, 2 + Number(variant === 3) * (i % 2), 3 + Number(lv >= 4), Number(variant === 2));
  }
  if (lv >= 3) {
    path(c, [[-1, 0, d], [-1, 0, d - 3], [1, 0, -2]], "soil");
    basket(c, 2, 0, d - 2, "#c9803d", 3);
  }
  if (lv >= 4) {
    tray(c, -5, d - 1, 5, 3, 1, "#9a522f");
    basket(c, -w, 0, d + 1, "#ad673b");
  }
  if (lv === 5) {
    canopy(c, -4, d - 3, 6, 5, 4, "slats", "woodDark");
    v.box(2, 0, d + 1, 6, 2, d + 3, "wood");
    for (const x of [2, 4]) v.put(x, 2, d + 1, "#d9924c");
  }
}

function coffee(c: Ctx, x: number, z: number, y: number) {
  c.v.put(x, y, z, "woodDark");
  disc(c.v, x + .5, z + .5, y + 1, y + 3, 1.4, "#3d734e");
  c.v.put(x, y + 3, z, "#629458");
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0]]) {
    c.v.put(x + dx, y + 1, z + dz, "#bf4850");
    if (c.lv >= 2) c.v.put(x + dx, y + 2, z + dz, "#a83442");
  }
}

export function coffeeShadeFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 4 + lv), d = Math.min(hz - 4, 4 + lv);
  if (variant === 0 || variant === 2) {
    for (const [i, z] of spanPoints(-d, lv >= 4 ? d - 2 : 1, lv >= 4 ? 4 : 2).entries()) {
      const y = variant === 2 ? Math.max(0, 2 - i) + Number(lv >= 4) : Math.max(0, 1 - i);
      for (let x = -w; x <= w; x++) {
        const p = z + (variant === 0 ? Math.round(2 * Math.sin(x * .75 + i)) : 0);
        v.box(x, 0, p, x + 1, y + 1, p + 2, variant === 2 ? "stone" : earth[1]);
        if ((x + w) % (lv >= 4 ? 2 : 3) === 0) coffee(c, x, p, y + 1);
      }
    }
    if (variant === 2 && lv >= 4) steps(c, w + 1, -1, 1, 3);
  } else if (variant === 1) {
    for (const [i, x] of [-w, 0, w].entries()) {
      for (const z of lv >= 4 ? [-d, 0, d - 2] : [-d, 1]) coffee(c, x, z + i % 2, 0);
    }
  } else {
    const n = lv >= 4 ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const a = i * 2.2, r = 1.5 + i / n * (w - .5);
      coffee(c, Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a)) - 1, 0);
    }
  }
  if (lv >= 2) {
    fruitTree(c, variant === 3 ? 0 : -w + 1, 0, -d + 2, variant === 1 ? 8 + lv : 6 + lv, 2.4, "", "shade");
    if (variant === 1 && lv >= 4) fruitTree(c, w - 1, 0, -1, 9, 2.35, "", "shade");
    path(c, [[0, 0, d], [0, 0, d - 2], [2, 0, 1]], "soil");
  }
  if (lv >= 3) {
    basket(c, -4, 0, d + 1, "#a94443", 3);
    v.box(1, 0, d - 2, 4, 1, d + 2, "woodDark");
    v.box(2, 1, d - 2, 3, 2, d + 2, "water");
  }
  if (lv >= 4) tray(c, 1, d + 1, 5, 2, 1, "#ac7850");
  if (lv === 5) {
    canopy(c, -5, d - 2, 6, 4, 4, variant === 2 ? "slats" : "lean", "terracotta");
    staves(c, 4, d, 0, 1.45, 3, "#9b5e46", "woodDark");
    v.put(5, 2, d, "steel");
  }
}
