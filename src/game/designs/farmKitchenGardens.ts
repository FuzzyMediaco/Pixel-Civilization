import { disc } from "./commerceKit";
import {
  basket, beam, beamRun, canopy, cropBed, earth, green, hoop, path, rowLeaves, spanPoints, staves, steps, tray, type Point,
} from "./farmParts";
import type { Ctx } from "./kit";

function aromaticPlant(c: Ctx, x: number, z: number, h: number, tint: string, wide = false) {
  const { v } = c;
  v.put(x, 0, z, "soil");
  v.box(x, 1, z, x + 1, h + 1, z + 1, green[0]);
  for (let y = 1; y <= h; y += 2) {
    v.put(x + 1, y, z, tint);
    v.put(x - 1, y + 1, z, green[1]);
  }
  if (wide) rowLeaves(c, x, h, z, 1, tint);
  v.put(x, h + 1, z, tint);
}

export function spiceGarden(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 3 + lv), d = Math.min(hz - 5, 4 + lv);
  const colors = ["#e5ae51", "#b79bcb", "#e45942", "#80a947"];
  if (variant === 0) {
    for (const x of [-w, w]) {
      for (const z of spanPoints(-d + 1, 1, lv >= 4 ? 4 : 2)) {
        const y = lv + 3 + Number(x > 0);
        v.box(x, 0, z, x + 1, y + 1, z + 1, "oak");
        aromaticPlant(c, x - Math.sign(x), z, Math.max(2, y - 2), "#d5523c");
      }
    }
    if (lv >= 2) {
      path(c, [[-1, 0, -d], [-1, 0, d + 1]]);
      for (const x of [-w, w]) {
        beam(c, [x, lv + 1, -d + 1], [x, lv + 1, 1], "oak");
        aromaticPlant(c, x, d, 2, "#b790aa", true);
      }
    }
    if (lv >= 4) for (const x of [-w, w]) beam(c, [x, lv + 2, -d], [x, lv + 2, 1], "woodLight");
  } else if (variant === 1) {
    const n = lv >= 4 ? 3 : 2;
    for (const [i, x] of spanPoints(-w, w, n).entries()) {
      for (const [j, z] of spanPoints(-d, Math.max(0, d - 3), n).entries()) {
        const color = colors[(i + j * 2) % 4];
        const raise = lv >= 2 && (i + j) % 2 ? 1 : 0;
        disc(v, x + .5, z + .5, 0, 1 + raise, 1.6, "soilDark");
        rowLeaves(c, x, 1 + raise, z, 1, color);
        if (lv >= 3) v.put(x + 1, 2 + raise, z + 1, color);
      }
    }
    if (lv >= 2) path(c, [[-w, 0, 1], [-1, 0, 1], [-1, 0, d + 1]], "limestone");
  } else if (variant === 2) {
    for (const [i, x] of spanPoints(-w, w, lv >= 4 ? 4 : 2).entries()) {
      cropBed(c, x - 1, -d, 3, d + 1, Number(lv >= 2));
      for (let z = -d + 1; z <= 0; z += 3) aromaticPlant(c, x, z, 2 + i % 2 + Number(lv >= 2), "#e16c46");
      if (lv >= 4) v.box(x - 1, 0, -d, x, 3, 1, "woodDark");
    }
    if (lv >= 2) v.box(-1, 0, -d, 1, 1, 2, "path2");
  } else {
    for (const [i, x] of spanPoints(-w, w, lv >= 4 ? 4 : 3).entries()) {
      for (const z of lv >= 3 ? [-d, -1, 1] : [-d, 0]) {
        const y = 2 + Number(i % 2 === 1 && lv >= 2);
        aromaticPlant(c, x, z, y, "#a7b953", true);
        if (lv >= 2) v.put(x + 1, 1, z + 1, "#d9a541");
      }
    }
    if (lv >= 2) {
      v.box(-w, 0, -d - 1, w + 1, 1, -d, "soilDark");
      for (const x of [-w + 1, w - 1]) staves(c, x, d + 1, 0, 1.2, 2, "#c7944c", "terracotta");
    }
    if (lv >= 4) for (const x of [-w, w]) v.box(x, 0, -d, x + 1, 2, 1, "oak");
  }
  if (lv >= 3) {
    tray(c, -4, d + 1, 5, 2, 1, colors[variant]);
    staves(c, 3, d + 1, 0, 1.15, 2, "#e7b769", "terracotta");
  }
  if (lv >= 4) canopy(c, -5, d - 1, 8, 3, 4, variant === 1 ? "cloth" : "slats", "#9d593a");
  if (lv === 5) {
    for (const x of [-3, -1, 1]) {
      v.box(x, 1, d, x + 1, 4, d + 1, colors[(x + 5) % 4]);
      v.put(x, 4, d, "woodLight");
    }
    basket(c, 3, 0, d + 2, "#edb753");
  }
}

function bamboo(c: Ctx, x: number, z: number, height: number, girth: number, color: string, branch = true) {
  const { v } = c;
  for (let y = 0; y < height; y++) {
    v.box(x, y, z, x + girth, y + 1, z + girth, y % 3 === 2 ? "olive" : color);
  }
  if (!branch) return;
  const reach = girth === 2 ? 3 : 2;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) {
    beam(c, [x, height - 2, z], [x + dx * reach, height - 1, z + dz * reach], green[0]);
    v.put(x + dx * reach, height, z + dz * reach, green[1]);
    v.put(x + dx * (reach - 1), height + 1, z + dz * (reach - 1), green[3]);
  }
}

export function bambooNursery(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 5, 4 + lv), d = Math.min(hz - 4, 4 + lv);
  const colors = ["#c2a855", "#8ea950", "#433942", "#697f3b"];
  if (variant === 0) {
    for (const [x, z] of lv >= 4 ? [[-w, -d], [w, -d], [w, 1]] : [[-w, -d], [w, 0]]) {
      disc(v, x + .5, z + .5, 0, 1, 2, earth[1]);
      for (const [dx, dz] of [[0, 0], [2, 1], [-1, 2]]) bamboo(c, x + dx, z + dz, 5 + lv + dz, 1, colors[0]);
    }
  } else if (variant === 1) {
    for (const z of spanPoints(-d, -1, lv >= 4 ? 3 : 2)) {
      cropBed(c, -w - 1, z, w * 2 + 3, 2, Number(lv >= 3));
      for (let x = -w; x <= w; x += 2) bamboo(c, x, z, 3 + Number(lv >= 2) + (x + 32) % 3, 1, colors[1]);
    }
  } else if (variant === 2) {
    for (const x of spanPoints(-w, w, lv >= 4 ? 4 : 3)) {
      bamboo(c, x, -d, 7 + lv + (x + 20) % 3, 1, colors[2]);
      bamboo(c, x + 1, Math.min(1, -d + 4), 5 + lv + (x + 21) % 3, 1, colors[2]);
    }
    if (lv >= 3) beam(c, [-w, 3, -d], [w, 3, -d], "woodLight");
  } else {
    for (const [x, z] of lv >= 4 ? [[-w + 1, -d], [w - 1, -d], [-1, 0]] : [[-w + 1, -d], [w - 1, -1]]) {
      bamboo(c, x, z, 7 + lv * 2, 2, colors[3]);
      if (lv >= 2) bamboo(c, x + 2, z + 1, 4 + lv, 1, colors[1]);
    }
    if (lv >= 4) for (const x of [-w, w]) v.box(x, 0, -d, x + 1, 3, -d + 5, "stone");
  }
  if (lv >= 2) for (const x of [-3, 0, 3]) {
    staves(c, x, d, 0, 1.2, 2, "soil", "terracotta");
    bamboo(c, x, d, 3 + Number(lv >= 4), 1, colors[1], false);
  }
  if (lv >= 3) {
    tray(c, -4, d + 1, 6, 2, 1, "woodLight");
    canopy(c, -4, d - 2, 6, 3, 4, "slats", colors[variant]);
  }
  if (lv === 5) {
    hoop(c, 3, 0, d + 2, 2, 6, colors[variant]);
    (c.eraFeatures ??= []).push({ kind: "gate", x: 3, y: 6, z: d + 2, span: 2 });
    v.box(-4, 1, d + 2, 1, 2, d + 3, "#b5a75e");
  }
}

function flowers(c: Ctx, x: number, z: number, height: number, head: string) {
  const { v } = c;
  v.box(x, 0, z, x + 1, height, z + 1, green[0]);
  v.put(x - 1, Math.max(0, height - 2), z, green[1]);
  v.put(x, height, z, head);
  v.put(x, height - 1, z + 1, head);
  v.put(x + 1, height - 1, z, head);
}

export function pollinatorSeedMeadow(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 4 + lv), d = Math.min(hz - 4, 4 + lv);
  const hues = ["#dcbc53", "#a382c3", "#dd9ec1", "#eee5c9"];
  const color = (i: number) => hues[(i + 96) % 4];
  if (variant === 0) {
    for (let z = -d; z < d - 1; z += 2) {
      const x = Math.round(Math.sin(z * .52) * (w - 1));
      flowers(c, x, z, 1 + (z + 16) % 3 + Number(lv >= 4), color(z));
      if (lv >= 2) flowers(c, x - 2, z, 2, color(z + 1));
      if (lv >= 4) flowers(c, x + 2, z + 1, 3, color(z + 2));
    }
  } else if (variant === 1) {
    const n = 5 + lv;
    for (let i = 0; i < n; i++) {
      const a = i * 2.399;
      const r = (1.7 + i / n * (w - 1));
      const x = Math.round(r * Math.cos(a)), z = Math.round(r * Math.sin(a)) - 1;
      flowers(c, x, z, lv >= 4 ? 3 : 2, color(i));
      if (lv >= 2) flowers(c, x - 1, z + 1, 1 + (i % 3), color(i + 1));
    }
  } else if (variant === 2) {
    for (const [i, x] of spanPoints(-w + 1, w - 1, lv >= 4 ? 5 : 3).entries()) {
      for (let z = -d + i % 2; z <= d - 2; z += lv >= 2 ? 2 : 3) {
        const y = 3 + (z + 22) % 3 + Number(lv >= 4);
        flowers(c, x, z, y, (i + z + 20) % 4 === 0 ? "#ad804e" : "#ddbf71");
      }
    }
  } else {
    const patches = lv >= 4 ? [[-w + 1, -d], [w - 1, -d], [-w + 1, 1], [w - 1, 1], [0, -1]] : [[-w + 1, -d], [w - 1, 0]];
    for (const [i, [x, z]] of patches.entries()) {
      for (const [dx, dz] of [[0, 0], [-2, 1], [0, 2], [1, -1]]) {
        flowers(c, x + dx, z + dz, 1 + i % 3, color(i));
        if (lv >= 2) flowers(c, x + dx + 1, z + dz, 2, color(i + 2));
      }
    }
  }
  if (lv >= 2) c.critters({ kind: "bee", count: Math.min(lv + 1, 5), area: [-w, -d, w + 1, d + 1], y: 2 });
  if (lv >= 3) {
    path(c, [[0, 0, d + 2], [0, 0, d - 1], [-1, 0, 0]], "soil");
    v.box(2, 0, d, 4, 1, d + 2, "woodDark");
    for (let y = 1; y <= 3; y++) v.box(1, y, d, 5, y + 1, d + 2, y % 2 ? "goldDark" : "woodLight");
  }
  if (lv >= 4) basket(c, -4, 0, d + 1, "#cead63");
  if (lv === 5) {
    canopy(c, -5, d - 1, 5, 4, 4, "lean", "woodDark");
    tray(c, -4, d, 3, 2, 1, color(variant));
  }
}

export function floodRecessionFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + lv), d = Math.min(hz - 4, 7 + lv);
  const n = 2 + (lv >= 4 ? 2 : 0);
  const reed = (x: number, y: number, z: number) => {
    v.put(x, y, z, green[1]);
    v.put(x, y + 1, z, green[2]);
    if (lv >= 2) v.put(x, y + 2, z, "#c5ad5b");
  };
  if (variant === 0) {
    for (const [i, z] of spanPoints(-d + 2, 2, n).entries()) {
      cropBed(c, -w, z, 2 * w + 1, 2, lv >= 2 && i % 2 ? 1 : 0);
      for (let x = -w + 1; x < w; x += 2) reed(x, 1 + Number(lv >= 2 && i % 2 === 1), z);
      if (lv >= 3) v.box(-w, 0, z + 2, w + 1, 1, z + 3, "waterDeep");
    }
  } else if (variant === 1) {
    const xPositions = lv >= 4 ? spanPoints(-w + 1, w - 1, 4) : [-w + 1, w - 1];
    for (const [i, x] of xPositions.entries()) {
      const z = -d + 2 + (i % 2) * 3;
      for (let k = 0; k < (lv >= 2 ? 2 : 1); k++) {
        disc(v, x + .5, z + 6 * k + .5, 0, 1 + Number(lv >= 2), 2.05, "soil");
        reed(x, 1 + Number(lv >= 2), z + 6 * k);
        if (lv >= 3) reed(x - 1, 2, z + 6 * k + 1);
      }
    }
    if (lv >= 3) path(c, [[-1, 0, -d], [-1, 0, 3]], "water");
  } else if (variant === 2) {
    for (let i = 0; i < n; i++) {
      const z = 1 - i * 3, y = lv >= 2 ? i + Number(lv >= 4) : 0;
      cropBed(c, -w + i, z, 2 * w + 1 - i, 2, y, "stone");
      v.box(-w + i, y, z, w + 1, y + 1, z + 1, "soil");
      for (let x = -w + i + 1; x < w; x += 2) reed(x, y + 1, z);
      if (lv >= 3) v.box(-w + i, y + 1, z + 1, w + 1, y + 2, z + 2, "water");
    }
    if (lv >= 4) steps(c, w - 1, 2, 2, 3);
  } else {
    for (let i = 0; i < n; i++) {
      for (let x = -w; x <= w; x++) {
        const z = -d + 1 + 3 * i + Math.round(4 * (x / w) ** 2);
        const y = lv >= 2 && i % 2 === 0 ? 1 : 0;
        v.box(x, 0, z, x + 1, y + 1, z + 2, "soil");
        if ((x + i) % 2 === 0) reed(x, y + 1, z);
        if (lv >= 3) v.put(x, 0, z - 1, "waterDeep");
      }
    }
  }
  if (lv >= 3) basket(c, -4, 0, d - 1, "#ba9a53");
  if (lv >= 4) canopy(c, -5, d - 3, 5, 4, 4, variant === 2 ? "lean" : "slats", "woodDark");
  if (lv === 5) {
    tray(c, 1, d - 1, 4, 2, 1, "#d4b65c");
    path(c, [[0, 0, d - 3], [0, 0, d + 2]], "limestone");
    v.box(-w, 0, -d + 1, -w + 1, 3, -d + 3, "stone");
  }
}

export function drylandBasinGarden(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 4 + lv), d = Math.min(hz - 4, 4 + lv);
  const bund = "#c59e6c";
  const plant = (x: number, z: number, y = 0) => rowLeaves(c, x, y + 1, z, lv >= 3 ? 1 : 0, "#9baf59");
  if (variant === 0) {
    const last = lv >= 4 ? 3 : 2;
    for (const x of spanPoints(-w, w, last)) for (const z of spanPoints(-d, 1, lv >= 2 ? 2 : 1)) {
      v.box(x - 2, 0, z - 2, x + 3, 1, z + 3, "soilDark");
      for (const edge of [-2, 2]) {
        v.box(x - 2, 1, z + edge, x + 3, 2, z + edge + 1, bund);
        v.box(x + edge, 1, z - 1, x + edge + 1, 2, z + 2, bund);
      }
      plant(x, z);
    }
  } else if (variant === 1) {
    for (const [i, z] of spanPoints(-d, 1, lv >= 4 ? 3 : 2).entries()) {
      for (const x of spanPoints(-w + (i % 2), w - (i % 2), lv >= 2 ? 3 : 2)) {
        disc(v, x + .5, z + .5, 0, 1, 1.6, "soilDark");
        if (lv >= 2) disc(v, x + .5, z + .5, 0, 1, 2.0, "stone", 1.35);
        plant(x, z);
      }
    }
  } else if (variant === 2) {
    for (const x of spanPoints(-w, w, lv >= 4 ? 3 : 2)) {
      for (const z of lv >= 2 ? [-d, 1] : [-d]) {
        for (let dx = -2; dx <= 2; dx++) {
          const off = Math.round((1 - (dx / 2) ** 2) * 2);
          v.box(x + dx, 0, z + off, x + dx + 1, 2, z + off + 1, bund);
          v.put(x + dx, 0, z + off - 1, "soilDark");
        }
        plant(x, z);
      }
    }
  } else {
    const r = Math.min(w + 1, 4 + lv);
    disc(v, .5, -.5, 0, 1, r, bund, r - 1);
    disc(v, .5, -.5, 0, 1, 1.9, "soilDark");
    if (lv >= 2) disc(v, .5, -.5, 1, 2, 1.4, "water");
    for (let step = 0; step < (lv >= 4 ? 7 : 4); step++) {
      const a = step * (lv >= 4 ? .898 : Math.PI / 2), rr = r - 1;
      const x = Math.round(Math.sin(a) * rr), z = Math.round(Math.cos(a) * rr) - 1;
      v.put(x, 0, z, "soilDark");
      plant(x, z);
      if (lv >= 3) beam(c, [0, 0, -1], [x, 0, z], "soilDark");
    }
  }
  if (lv >= 3 && variant !== 3) path(c, [[-1, 0, -d + 1], [-1, 0, d + 2]], "soilDark");
  if (lv >= 4) for (let z = -d; z <= d; z += 3) {
    v.put(w + 1, 0, z, "stone");
    rowLeaves(c, w + 1, 1, z, 1, green[1]);
  }
  if (lv === 5) {
    staves(c, -3, d + 2, 0, 1.35, 2, "water", "stone");
    beamRun(c, [[-3, 0, d + 2], [-3, 0, d], [0, 0, d]], "waterDeep");
    basket(c, 1, 0, d + 1, "#d2af66");
  }
}

export function windbreakMarketGarden(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + lv), d = Math.min(hz - 5, 4 + lv);
  const top = 2 + 2 * Number(lv >= 2) + Number(lv >= 4);
  if (variant === 0) {
    for (const z of [-d, lv >= 4 ? 1 : -d + 2]) {
      const left = z === -d ? -w : -w + 2;
      for (let x = left; x <= w - Number(z !== -d) * 2; x++) {
        if (z !== -d && Math.abs(x) <= 1) continue;
        v.box(x, 0, z, x + 1, top, z + 1, x % 2 ? green[0] : green[1]);
        v.put(x, top, z, green[2]);
      }
    }
    if (lv >= 2) for (let z = -d + 1; z <= 0; z++) {
      v.box(-w, 0, z, -w + 1, 3, z + 1, green[0]);
      v.put(-w, 3, z, green[1]);
    }
  } else if (variant === 1) {
    const panels: Point[][] = [[[-w, 0, -d], [-1, 0, -d]], [[1, 0, -d + 2], [w, 0, -d + 2]]];
    if (lv >= 4) panels.push([[-w, 0, 1], [-3, 0, 1]], [[w - 2, 0, 1], [w, 0, 1]]);
    for (const [start, end] of panels) {
      for (let y = 0; y < top; y++) beam(c, [start[0], y, start[2]], [end[0], y, end[2]], y % 2 ? "woodLight" : "oak");
      for (const [x, , z] of [start, end]) v.box(x, 0, z, x + 1, top + 1, z + 1, "woodDark");
    }
    if (lv >= 2) for (const x of [-w, w - 1]) {
      for (let y = 1; y <= top; y++) beam(c, [x, y, -1], [x, Math.max(1, y - 1), d - 1], "woodLight");
      v.box(x, 0, d - 1, x + 1, top, d, "woodDark");
    }
  } else if (variant === 2) {
    for (const x of spanPoints(-w, w, lv >= 4 ? 5 : 3)) {
      const base = -d + (x + w) % 2;
      const t = top + 3;
      v.box(x, 0, base, x + 1, t + 1, base + 1, "woodDark");
      for (let y = 2; y < t; y++) {
        disc(v, x + .5, base + .5, y, y + 1, y === 2 ? 1 : 1.55, y % 2 ? green[1] : green[0]);
      }
      v.put(x, t, base, green[2]);
    }
    if (lv >= 2) for (const x of [-w, w]) {
      v.box(x, 0, 1, x + 1, 5, 2, "woodDark");
      disc(v, x + .5, 1.5, 2, 5, 1.5, green[0]);
      v.put(x, 5, 1, green[2]);
    }
  } else {
    for (let x = -w; x <= w; x++) {
      const z = -d + Math.round((x / w) ** 2 * (lv >= 4 ? 6 : 3));
      v.box(x, 0, z, x + 1, top, z + 2, green[0]);
      v.put(x, top, z, green[2]);
      if (lv >= 2) v.put(x, top - 1, z + 2, green[1]);
    }
  }
  const rows = lv >= 4 ? [-w + 1, -2, 1, w - 1] : [-w + 1, w - 1];
  for (const [i, x] of rows.entries()) {
    const z = variant === 3 ? -d + 6 : -d + 3;
    const front = Math.max(z + 1, d - (lv >= 3 ? 2 : 0));
    cropBed(c, x - 1, z, 3, front - z, 0);
    for (let p = z; p < front; p += 2) {
      rowLeaves(c, x - i % 2, 1, p, 1, i % 2 ? "#af7455" : green[2]);
    }
  }
  if (lv >= 2) path(c, [[-1, 0, -d + 3], [-1, 0, d + 2]]);
  if (lv >= 3) {
    cropBed(c, -4, d, 4, 3, 0, "woodDark");
    v.box(-4, 2, d, 0, 3, d + 2, "glassDark");
    v.box(-4, 1, d + 2, 0, 2, d + 3, "glass");
    v.box(-4, 1, d, -3, 3, d + 3, "oak");
  }
  if (lv >= 4) basket(c, 2, 0, d + 1, "#bd754c", 3);
  if (lv === 5) {
    canopy(c, 1, d - 1, 5, 4, 4, "cloth", "teal");
    tray(c, 1, d + 1, 4, 2, 1, green[3]);
  }
}
