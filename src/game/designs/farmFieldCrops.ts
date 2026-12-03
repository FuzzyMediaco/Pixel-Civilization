import { disc } from "./commerceKit";
import { basket, beam, beamRun, canopy, cropBed, earth, green, hoop, path, rowLeaves, spanPoints, tray, type Point } from "./farmParts";
import type { Ctx } from "./kit";

function tuberRidge(c: Ctx, x: number, z: number, row: number, y: number) {
  const { v, lv } = c;
  v.box(x - 1, 0, z, x + 2, y + 1, z + 1, earth[(row + 3) % 2]);
  v.put(x, y + 1, z, earth[2]);
  if ((x + z + row + 90) % 3 === 0) {
    rowLeaves(c, x, y + 2, z, lv >= 2 ? 1 : 0, green[(row + 5) % 4]);
    if (lv >= 2 && (z + row + 90) % 2 === 0) v.put(x + 1, y + 1, z, "#d0a468");
  }
}

export function potatoRidgeFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const width = Math.min(hx - 3, 4 + lv), back = -Math.min(hz - 3, 4 + lv);
  const workZ = Math.min(hz - 4, 3 + Math.floor(lv / 2));
  const end = lv < 3 ? workZ + 1 : workZ - 3;
  if (variant === 0) {
    const rows = spanPoints(back + 1, end - 1, lv <= 2 ? 2 : lv >= 4 ? 4 : 3);
    for (const [i, z0] of rows.entries()) {
      for (let x = -width + 1; x < width; x++) {
        const shift = Math.round(Math.sin((x + i * 2) / 2.9) * 2);
        tuberRidge(c, x, z0 + shift, i, i < rows.length - 1 && lv >= 4 ? 1 : 0);
      }
    }
  } else if (variant === 1) {
    for (const [i, x] of spanPoints(-width, width, lv >= 4 ? 5 : 3).entries()) {
      for (let z = back; z <= end; z++) tuberRidge(c, x, z, i, 0);
    }
    if (lv >= 2) v.box(-1, 0, back, 0, 1, end + 1, "waterDeep");
  } else if (variant === 2) {
    for (const [i, x] of spanPoints(-width + 1, width - 1, lv >= 4 ? 4 : 3).entries()) {
      for (const [j, z] of spanPoints(back + 1, end, lv >= 3 ? 3 : 2).entries()) {
        disc(v, x + .5, z + .5, 0, 1, 1.65, earth[0]);
        v.put(x, 1, z, earth[2]);
        if (lv >= 2 || (i + j) % 2 === 0) rowLeaves(c, x, 2, z, 1);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const x = side * (width - 2);
      cropBed(c, x - 1, back, 3, end - back + 1, lv >= 4 ? 1 : 0);
      for (let z = back + 1; z <= end; z += 3) rowLeaves(c, x, lv >= 4 ? 2 : 1, z);
      if (lv >= 4) {
        const wing = side * (width + 1);
        cropBed(c, wing, back + 2, 1, end - back - 1);
        for (let z = back + 3; z < end; z += 3) rowLeaves(c, wing, 1, z, 0);
      }
    }
    path(c, [[-1, 0, back - 1], [-1, 0, workZ + 2]], lv >= 2 ? "path2" : "soil");
  }
  if (lv >= 3) {
    if (variant !== 3) path(c, [[-4, 0, workZ], [3, 0, workZ], [3, 0, workZ + 2]]);
    basket(c, -4, 0, workZ, "#d3a56c", 3);
  }
  if (lv >= 4) tray(c, 1, workZ + 1, 4, 2, 1, "#b6804f");
  if (lv === 5) {
    const front = workZ - (variant === 3 ? 1 : 0);
    if (variant === 0) canopy(c, -5, front - 3, 5, 4, 4, "lean", "terracotta");
    if (variant === 1) {
      canopy(c, 1, front - 3, 4, 6, 5, "lean", "slate");
      v.box(-1, 0, front - 3, 0, 2, front - 1, "stone");
    }
    if (variant === 2) {
      canopy(c, -3, front - 2, 5, 3, 4, "gable", "terracotta");
      basket(c, -5, 0, front - 2, "#c28a58", 3);
    }
    if (variant === 3) canopy(c, -4, front - 2, 8, 4, 4, "slats", "woodDark");
    v.box(-3, 0, front + 1, -1, 2, front + 2, "cream");
    v.put(-2, 2, front + 1, "#d3a56c");
    basket(c, 3, 0, front, "#d3a56c");
  }
}

function beans(c: Ctx, x: number, y: number, z: number, side: number) {
  const { v, lv } = c;
  v.put(x, y, z, green[0]);
  v.put(x + side, y, z, green[2]);
  v.put(x, y + 1, z, green[1]);
  if (lv >= 3) v.box(x + side, y - 2, z, x + side + 1, y, z + 1, "#b7cb68");
}

export function beanTrellisFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const h = lv < 3 ? 4 : lv < 5 ? 6 : 8;
  const width = Math.min(hx - 3, 4 + Math.floor(lv / 2));
  const d = Math.min(hz - 3, 4 + lv);
  const stem = variant === 0 ? "woodLight" : variant === 2 ? "oak" : "woodDark";
  if (variant === 0) {
    const zones = lv >= 4 ? [-d + 1, 1] : [-2];
    for (const z of zones) for (const x of [-width + 2, width - 2]) {
      disc(v, x + .5, z + .5, 0, 1, 2.3, "soil");
      for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        beam(c, [x + dx, 1, z + dz], [x, h, z], stem);
        v.put(x + dx, 1, z + dz, green[1]);
        v.put(x + dx, 0, z + dz, "soil");
        if (lv >= 2) beans(c, x + Math.sign(dx), h - 2, z + Math.sign(dz), Math.sign(dx) || 1);
        if (lv >= 3) beans(c, x, h - 1, z + Math.sign(dz), Math.sign(dx) || -1);
      }
      if (lv >= 3 && x < 0) beam(c, [x, h - 1, z], [-x, h - 1, z], stem);
    }
  } else if (variant === 1) {
    const positions = spanPoints(-d + 1, lv >= 4 ? d - 3 : 2, lv >= 3 ? 4 : 2);
    for (const z of positions) {
      hoop(c, 0, 0, z, width - 2, h, stem);
      for (const side of [-1, 1]) v.put(side * (width - 2), 1, z, green[1]);
      if (lv >= 2) for (const side of [-1, 1]) {
        beans(c, side * (width - 2), 2, z, side);
        beans(c, side * (width - 3), h - 2, z, side);
      }
    }
    if (lv >= 2) for (const x of [-1, 1]) beam(c, [x, h - 1, positions[0]], [x, h - 1, positions.at(-1)!], stem);
    if (lv >= 5) for (let z = -d + 2; z < d - 3; z += 2) beans(c, 0, h, z, 1);
  } else if (variant === 2) {
    for (const [i, x] of (lv >= 4 ? [-width, 0, width] : [-width + 1, width - 1]).entries()) {
      const back = -d + (i % 2) * 2, front = Math.min(d - 1, 2 + lv);
      cropBed(c, x - 1, back, 3, front - back + 1);
      for (const z of [back, front]) v.box(x, 0, z, x + 1, h + 1, z + 1, stem);
      beam(c, [x, h, back], [x, h, front], stem);
      for (let z = back + 1; z < front; z += 2) {
        beam(c, [x, 1, z], [x, h - 1, z], "woodLight");
        if (lv >= 2) beans(c, x, 2 + (z + d) % Math.max(2, h - 2), z, i % 2 ? -1 : 1);
        if (lv >= 3) beans(c, x, h - 2, z, i % 2 ? 1 : -1);
      }
    }
  } else {
    const front = Math.min(d - 1, lv + 1);
    canopy(c, -width, -d + 1, 2 * width + 1, front + d - 1, h, "slats", stem);
    for (const x of [-width, width]) {
      cropBed(c, x - 1, -d + 1, 3, front + d - 1);
      for (let z = -d + 2; z < front; z += lv >= 4 ? 2 : 3) {
        beam(c, [x, 1, z], [x, h, z], green[0]);
        if (lv >= 2) beans(c, x, h - 2, z, -Math.sign(x));
        if (lv >= 3) for (let a = 1; a <= Math.ceil(lv / 2); a++) {
          beans(c, x - Math.sign(x) * a, h, z, -Math.sign(x));
        }
      }
    }
  }
  if (lv >= 3) {
    const edge = Math.min(hz - 3, d);
    path(c, [[-1, 0, -d + 1], [-1, 0, edge + 1]]);
    basket(c, -width, 0, edge, "#8ab64a");
  }
  if (lv >= 5) {
    basket(c, width - 2, 0, d + 1, "#a2bf65", 3);
    hoop(c, 0, 0, d + 1, 3, 5, green[0]);
    beans(c, 2, 4, d + 1, 1);
  }
}

function sunflower(c: Ctx, x: number, z: number, y: number, r: number, side: boolean) {
  const { v } = c;
  const shift = side ? 1 : 0;
  v.put(x, 0, z, "soil");
  v.box(x, 1, z, x + 1, y + 1, z + 1, green[0]);
  v.box(x - 1, y - 1, z, x + 1, y, z + 1, green[2]);
  v.box(x, y - 3, z, x + 1, y - 2, z + 2, green[1]);
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    const dist = Math.hypot(a, b);
    if (dist > r + .25) continue;
    const color = dist < r - .4 ? earth[0] : (a + b) % 2 === 0 ? "yellow" : "gold";
    v.put(x + a * (1 - shift), y + b, z + a * shift, color);
  }
  v.put(x + shift, y, z + 1 - shift, "soilDark");
}

export function sunflowerSeedFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 4, 3 + lv), d = Math.min(hz - 4, 3 + lv);
  const front = lv >= 3 ? d - 3 : d;
  const positions: [number, number][] = [];
  if (variant === 0) {
    const radius = Math.min(w, d);
    const count = lv >= 4 ? 9 : lv >= 2 ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count;
      const angleRadius = radius * (.55 + .45 * i / count);
      positions.push([Math.round(Math.cos(a) * angleRadius), Math.round(Math.sin(a) * angleRadius) - 1]);
    }
    if (lv >= 4) positions.push([0, -1]);
    else if (lv === 2) positions.push([0, -3]);
  } else if (variant === 1) {
    for (const z of spanPoints(-d, Math.min(1, front), lv >= 4 ? 3 : 2)) {
      for (const x of spanPoints(-w, w, lv >= 4 ? 5 : 3)) positions.push([x, z]);
    }
  } else if (variant === 2) {
    for (const [i, x] of spanPoints(-w, w, lv >= 4 ? 4 : 3).entries()) {
      for (const [j, z] of spanPoints(-d, front, lv >= 4 ? 3 : 2).entries()) {
        if ((i + j) % 2 === 0 || lv >= 4) {
          disc(v, x + .5, z + .5, 0, 1, 1.3, "soilDark");
          positions.push([x, z]);
        }
      }
    }
  } else {
    for (const x of [-w, w]) for (const z of spanPoints(-d, front, lv >= 4 ? 4 : 3)) positions.push([x, z]);
    if (lv >= 2) for (const x of [-2, 2]) positions.push([x, -d]);
    if (lv >= 4) {
      for (const p of [[-2, -2], [2, 0]] as const) positions.push([...p]);
      path(c, [[-1, 0, front + 1], [-1, 0, -1], [1, 0, -2], [0, 0, -d + 1]]);
    }
  }
  for (const [index, [x, z]] of positions.entries()) {
    const mature = variant !== 2 || index % 2 === 0;
    const tall = (lv >= 4 ? 6 : lv >= 2 ? 5 : 4) + (mature ? 1 : 0) + (variant === 1 ? 2 : 0);
    sunflower(c, x, z, tall - index % 2, mature && (lv >= 2 || variant === 0) ? 2 : 1, variant === 1 ? false : index % 3 === 0);
  }
  if (lv >= 3) tray(c, -4, d + 1, 5, 2, 1, "goldDark");
  if (lv >= 4) basket(c, 2, 0, d + 1, "soilDark", 3);
  if (lv === 5) {
    canopy(c, -4, d - 1, 6, variant === 1 ? 5 : 3, variant === 1 ? 6 : 4,
      variant === 1 ? "gable" : "slats", variant === 1 ? "terracotta" : "wood");
    v.box(2, 0, d - 1, 4, 2, d + 1, "oak");
    disc(v, 3, d, 2, 3, 1.5, "steelDark");
  }
}

function berryBush(c: Ctx, x: number, z: number, y: number, r: number, color: string) {
  const { v } = c;
  v.box(x, y, z, x + 1, y + 2, z + 1, "oak");
  disc(v, x + .5, z + .5, y + 1, y + 3, r, green[1]);
  disc(v, x + .5, z + .5, y + 3, y + 4, Math.max(1, r - .55), green[2]);
  for (const [a, b] of [[-1, 1], [1, 1], [0, -1]]) {
    v.put(x + a, y + 2, z + b, color);
    if (c.lv >= 2) v.put(x + a, y + 3, z + b, color);
  }
}

export function berryPatchFarm(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const w = Math.min(hx - 3, 4 + Math.floor(lv / 2)), d = Math.min(hz - 4, 4 + lv);
  const fruit = ["#dc3d50", "#bd4d65", "#635da5", "#4a3659"][variant];
  const n = lv >= 4 ? 4 : 2;
  const front = lv >= 3 ? d - 2 : d;
  if (variant === 0) {
    for (const z of spanPoints(-d + 1, front - 1, n)) {
      cropBed(c, -w, z - 1, w * 2 + 1, 3, Number(lv >= 2), "woodDark");
      for (let x = -w + 1; x < w; x += 3) {
        const y = lv >= 2 ? 2 : 1;
        rowLeaves(c, x, y, z, 1);
        v.put(x - 1, y + 1, z + 1, fruit);
        if (lv >= 2) v.put(x + 1, y + 1, z, fruit);
      }
    }
    if (lv >= 3) for (const x of [-w, w]) v.box(x, 0, front, x + 1, 4, front + 1, "oak");
    if (lv >= 4) hoop(c, 0, 0, front, w, 4, "steelLight");
  } else if (variant === 1) {
    for (const x of spanPoints(-w + 1, w - 1, lv >= 4 ? 3 : 2)) {
      const h = lv >= 3 ? 5 : 4;
      cropBed(c, x - 1, -d, 3, front + d + 1, Number(lv >= 2));
      for (const z of [-d, front]) v.box(x, 0, z, x + 1, h + 1, z + 1, "oak");
      for (const y of [2, h]) beam(c, [x, y, -d], [x, y, front], "iron");
      for (let z = -d + 1; z < front; z += 2) {
        beam(c, [x, 1, z], [x, h, z], green[0]);
        v.put(x + 1, h - 1, z, fruit);
        if (lv >= 2) v.put(x - 1, 3, z, fruit);
      }
      if (lv >= 4) beam(c, [x - 1, h, -d], [x - 1, h + 1, front], "steelLight");
    }
  } else if (variant === 2) {
    for (const [index, x] of spanPoints(-w + 1, w - 1, lv >= 4 ? 3 : 2).entries()) {
      for (const z of spanPoints(-d + 1 + (index % 2) * 2, front - 1 - Number(index % 2 === 0), lv >= 4 ? 3 : 2)) {
        disc(v, x + .5, z + .5, 0, 1 + Number(lv >= 2), 2, "soilDark");
        berryBush(c, x, z, 1 + Number(lv >= 2), lv >= 3 ? 2.1 : 1.55, fruit);
      }
    }
    if (lv >= 4) {
      // Low, individual bird net cages cap the bush clusters instead of turning into wire rows.
      for (const [i, x] of [-w + 1, w - 1].entries()) {
        const z = i === 0 ? -d + 2 : front - 1;
        hoop(c, x, 0, z, 2, 5, "steelLight");
        hoop(c, x, 0, z + 2, 2, 5, "steelLight");
        beam(c, [x, 5, z], [x, 5, z + 2], "steelLight");
      }
    }
  } else {
    const h = 3 + Math.floor(lv / 2);
    for (const [i, z] of spanPoints(-d, front, n).entries()) {
      hoop(c, 0, 0, z, w - (i % 2), h, "woodDark");
      for (const x of [-w + 1, w - 1]) {
        cropBed(c, x - 1, z, 3, 2, Number(lv >= 2));
        berryBush(c, x, z, 1 + Number(lv >= 2), 1.4, fruit);
      }
      for (let x = -2; lv >= 2 && x <= 2; x++) {
        v.put(x, h, z, green[0]);
        if ((x + i) % 2 === 0) v.put(x, h - 1, z, fruit);
      }
    }
    if (lv >= 4) beam(c, [0, h, -d], [0, h, front], green[0]);
  }
  if (lv >= 3) basket(c, -3, 0, d + 1, fruit, 3);
  if (lv === 5) {
    tray(c, 1, d + 1, 4, 2, 1, fruit);
    if (variant === 0) canopy(c, -4, d + 1, 8, 3, 3, "cloth", "tealDark");
    if (variant === 1) {
      tray(c, -4, d, 4, 2, 3, fruit);
      canopy(c, -5, d, 5, 3, 5, "slats", "woodDark");
    }
    if (variant === 2) canopy(c, -3, d - 1, 6, 4, 4, "lean", "slate");
    if (variant === 3) {
      hoop(c, 0, 0, d + 1, w - 1, 6, "woodDark");
      beam(c, [0, 6, front], [0, 6, d + 1], green[1]);
    }
  }
}
