import { COURTYARD_VILLA_ID, VILLA_FOOTPRINTS, VILLA_LEVELS } from "../courtyardVilla";
import { fountain, hip, tree, type Ctx, type TreeKind } from "./kit";
import { defineDesigns } from "./registry";

type Plot = [left: number, back: number, right: number, front: number];
type Point = [x: number, z: number];
type Estate = ReturnType<typeof estate>;
const gravel = "#b8a786";
const limestone = "#c9b992";
const deepGreen = "#334b30";

/** The ground belongs to the estate parcel, so upgrades, rotation and demolition are reversible. */
function estate(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const rise = lv * 2 + 1 + (variant % 4);
  const yard = (a: number, b: number, d: number, e: number): Plot => [
    Math.round(a * (hx - 1)), Math.round(b * (hz - 1)),
    Math.round(d * (hx - 1)), Math.round(e * (hz - 1)),
  ];
  const ground = (x: number, z: number) => {
    const u = x / hx, w = z / hz;
    const axes = [-w, -u, -w + .32 * u, 1 - Math.abs(u + .28), -w - .4 * u,
      1 - Math.abs(w + .18), -w + .32 * Math.abs(u), 1 - Math.hypot(u + .18, w + .23)] as const;
    const along = Math.max(0, Math.min(1, (axes[variant] + .3) * .72));
    const edge = Math.min(hx - Math.abs(x), hz - Math.abs(z));
    return 1 + Math.max(0, Math.min(rise, edge * 2, Math.round(Math.floor(along * 6) * rise / 6)));
  };
  for (let x = -hx + 1; x < hx - 1; x++) {
    for (let z = -hz + 1; z < hz - 1; z++) {
      const y = ground(x, z);
      const lowest = Math.min(ground(x - 1, z), ground(x + 1, z), ground(x, z - 1), ground(x, z + 1));
      const grain = ((Math.imul(x, 83) ^ Math.imul(z, 197)) >>> 0) % 23;
      if (lowest < y) v.box(x, lowest, z, x + 1, y, z + 1, grain < 4 ? "#94846e" : limestone);
      v.put(x, y, z, grain === 0 ? "#8e9b52" : grain < 4 ? "#78944c" : "#6d8845");
    }
  }
  function terrace(plot: Plot, material = gravel, level?: number) {
    const [x0, z0, x1, z1] = plot;
    const y = level ?? Math.max(ground(x0, z0), ground(x0, z1 - 1), ground(x1 - 1, z0), ground(x1 - 1, z1 - 1), ground(Math.floor((x0 + x1) / 2), Math.floor((z0 + z1) / 2))) + 1;
    // Keep the top and retaining walls. The inaccessible interior needs no voxel fill.
    v.box(x0, y, z0, x1, y + 1, z1, material);
    for (let x = x0; x < x1; x++) for (const z of [z0, z1 - 1]) {
      if (ground(x, z) < y) v.box(x, ground(x, z), z, x + 1, y, z + 1, limestone);
    }
    for (let z = z0 + 1; z < z1 - 1; z++) for (const x of [x0, x1 - 1]) {
      if (ground(x, z) < y) v.box(x, ground(x, z), z, x + 1, y, z + 1, limestone);
    }
    return y;
  }
  function route(a: Point, b: Point, width = 3, material = gravel) {
    const length = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= length; i++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * i / length);
      const z = Math.round(a[1] + (b[1] - a[1]) * i / length);
      for (let side = -Math.floor(width / 2); side <= Math.floor(width / 2); side++) {
        const xx = x + side;
        v.put(xx, ground(xx, z), z, material);
      }
    }
  }
  function planting(point: Point, species: TreeKind, scale = 1, y?: number) {
    const [x, z] = point;
    tree(v, x, (y ?? ground(x, z)) + 1, z, species, scale, 17 + x * 3 + z * 11);
  }
  function hedge(a: Point, b: Point, h = 3, level?: number) {
    const length = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= length; i++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * i / length);
      const z = Math.round(a[1] + (b[1] - a[1]) * i / length);
      const y = level ?? ground(x, z);
      v.box(x - 1, y + 1, z, x + 2, y + h + 1, z + 1, i % 7 < 2 ? "#4e6b37" : deepGreen);
      v.put(x, y + h + 1, z, "#6f8c42");
    }
  }
  function crops(plot: Plot, crop: string, spacing = 3) {
    const [x0, z0, x1, z1] = plot;
    for (let x = x0; x < x1; x += spacing) for (let z = z0; z < z1; z++) {
      const y = ground(x, z);
      v.put(x, y, z, "#766049");
      if ((x + z) % 3 !== 0) v.put(x, y + 1, z, (z + x) % 7 === 0 ? "#afbb61" : crop);
    }
  }
  function basin(plot: Plot, y: number, color = "#4eaea4", chamfer = 0) {
    const [x0, z0, x1, z1] = plot;
    v.box(x0, y, z0, x1, y + 1, z1, limestone);
    if (x1 - x0 < 3 || z1 - z0 < 3) return;
    v.box(x0 + 1, y, z0 + 1, x1 - 1, y + 1, z1 - 1, color, .06);
    for (let z = z0 + 3; z < z1 - 2; z += 6) {
      const x = Math.min(x1 - 2, x0 + 2 + ((z * z) % (x1 - x0 - 2)));
      v.box(x, y, z, Math.min(x + 3, x1 - 1), y + 1, z + 1, "#9edbd0", .05);
    }
    for (const z of [z0, z1 - 1]) v.box(x0, y + 1, z, x1, y + 2, z + 1, "#e5d4ae");
    for (const x of [x0, x1 - 1]) v.box(x, y + 1, z0 + 1, x + 1, y + 2, z1 - 1, "#e5d4ae");
    for (let i = 0; i < chamfer; i++) for (let j = 0; j < chamfer - i; j++) {
      for (const x of [x0 + i, x1 - 1 - i]) for (const z of [z0 + j, z1 - 1 - j]) {
        v.put(x, y, z, i + j === chamfer - 1 ? "#e5d4ae" : "#94a661");
        v.put(x, y + 1, z, null);
      }
    }
  }
  function stairs(x: number, z: number, width: number, low: number, high: number, direction = 1) {
    for (let n = 0; n <= high - low; n++) {
      const front = z - n * direction;
      v.box(x, low + n, front, x + width, low + n + 1, front + 1, n % 3 === 0 ? "#d8cca9" : limestone);
      for (const side of [x - 1, x + width]) v.put(side, low + n + 1, front, "#e7dbb7");
    }
  }
  return { c, v, lv, yard, ground, terrace, route, planting, hedge, crops, basin, stairs };
}

/** A usable recess in a retained, stone-clad garden wall. */
function arch(v: Ctx["v"], x: number, y: number, z: number, radius: number, height: number, material: string, solid = false) {
  for (let dx = -radius - 1; dx <= radius + 1; dx++) {
    const crown = Math.floor(Math.sqrt(Math.max(0, (radius + 1) ** 2 - dx * dx)));
    for (let rise = 0; rise <= crown + 1; rise++) {
      if (solid || rise >= crown - 1 || Math.abs(dx) >= radius) v.put(x + dx, y + height + rise, z, material);
    }
    if (Math.abs(dx) >= radius) v.box(x + dx, y, z, x + dx + 1, y + height, z + 1, material);
  }
}

function facade(g: Estate, plot: Plot, y: number, height: number, wall: string, roof: string, trim: string, shape: "hip" | "tile" | "flat" | "glass", arcade = false) {
  const { v } = g;
  const [x0, z0, x1, z1] = plot;
  if (x1 - x0 < 3 || z1 - z0 < 3) return;
  const eave = y + height, center = Math.floor((x0 + x1) / 2);
  for (const z of [z0, z1 - 1]) v.box(x0, y, z, x1, eave, z + 1, wall);
  for (const x of [x0, x1 - 1]) v.box(x, y, z0 + 1, x + 1, eave, z1 - 1, wall);
  for (let floor = y + 2; floor < eave - 3; floor += 5) {
    for (let x = x0 + 2; x < x1 - 2; x += 4) {
      v.box(x - 1, floor - 1, z1 - 1, x + 2, floor + 3, z1, trim);
      v.box(x, floor, z1 - 1, x + 1, floor + 2, z1, "#54736f", .24);
      if (g.lv >= 4) v.put(x + 1, floor, z1 - 1, "#476349");
      v.box(x, floor, z0, x + 1, floor + 2, z0 + 1, "#54736f", .19);
    }
    for (let z = z0 + 2; z < z1 - 2; z += 4) for (const x of [x0, x1 - 1]) {
      v.box(x, floor, z, x + 1, floor + 2, z + 1, "#648585", .18);
    }
  }
  v.box(center - 1, y, z1 - 1, center + 2, y + 3, z1, "#51483b");
  if (shape === "hip" || shape === "tile") {
    const roofHeight = Math.max(2, Math.min(shape === "tile" ? 13 : 8, Math.floor((z1 - z0) / 2)));
    for (let row = 0; row < roofHeight; row++) {
      const left = x0 - 1 + row, right = x1 + 1 - row;
      const back = z0 - 1 + row, front = z1 + 1 - row;
      const y = eave + row;
      const tile = row === 0 ? trim : roof;
      if (row === 0 || row === roofHeight - 1) v.box(left, y, back, right, y + 1, front, tile);
      else {
        for (const z of [back, front - 1]) v.box(left, y, z, right, y + 1, z + 1, tile);
        for (const x of [left, right - 1]) v.box(x, y, back + 1, x + 1, y + 1, front - 1, tile);
      }
    }
    for (let row = 1; row < roofHeight; row++) for (let x = x0 + row; x < x1 - row; x += 3) {
      v.put(x, eave + row, z1 - row, shape === "tile" ? "#b26546" : roof);
    }
    if (g.lv >= 5) v.box(x1 - 5, eave + 2, z0 + 2, x1 - 3, eave + roofHeight + 2, z0 + 4, wall);
  } else {
    v.box(x0 - 1, eave, z0 - 1, x1 + 1, eave + 1, z1 + 1, trim);
    for (let x = x0 + 1; x < x1 - 1; x += 3) {
      v.box(x, y + 1, z1 - 1, x + 2, eave - 1, z1, shape === "glass" ? "#78b6a7" : "#6a9192", .27);
      if (g.lv >= 6) v.put(x, eave + 1, z1 - 1, trim);
    }
  }
  if (arcade && x1 - x0 > 12) {
    v.box(x0, y - 1, z1, x1, y, z1 + 3, limestone);
    v.box(x0, y + 4, z1 - 1, x1, y + 5, z1 + 3, trim);
    for (let x = x0 + 2; x < x1; x += 5) {
      v.box(x - 1, y, z1 + 1, x + 1, y + 4, z1 + 2, trim);
      if (g.lv >= 4) v.put(x, y + 3, z1 + 2, "#ffde9a", .52);
    }
  }
}

function gamberaia(g: Estate) {
  const { c, v, lv, yard, terrace, route, planting, hedge, basin, stairs } = g;
  const house = yard(-.52, -.77, .52, -.20);
  const h = terrace(house, limestone);
  const houseHeight = 5 + lv;
  facade(g, house, h + 1, houseHeight, "#e5ca91", "#a96548", "#e9d5a7", "tile");
  if (lv >= 8) {
    const [x0, z0, x1, z1] = house;
    const top = h + houseHeight + 1;
    const courtX = x0 + Math.round((x1 - x0) * .55), courtZ = z0 + Math.round((z1 - z0) * .43);
    v.clear(courtX - 5, top + 2, courtZ - 4, courtX + 7, top + 14, courtZ + 5);
    v.box(courtX - 5, top + 1, courtZ - 4, courtX + 7, top + 2, courtZ + 5, "#735944");
    for (const x of [x0 + 1, x1 - 2]) for (let y = h + 2; y < top; y += 3) {
      v.box(x - 1, y, z1 - 1, x + 2, y + 1, z1, "#b99e71");
    }
    const steps = 4;
    stairs(-4, z1 + steps + 1, 8, h - steps + 1, h + 1);
    arch(v, 0, h + 1, z1, 2, 3, "#cfb082");
  }
  const loggia = yard(-.51, -.77, -.24, -.23);
  if (lv >= 3) {
    const [x0, , x1, z1] = loggia;
    v.box(x0 + 1, h + lv, z1 - 1, x1, h + lv + 4, z1, "#5b4c3c");
    for (let x = x0 + 1; x < x1; x += 3) v.box(x, h + lv - 1, z1 - 1, x + 1, h + lv + 4, z1, "#e4d0a3");
  }
  const court = yard(-.64, -.15, .64, .84);
  const waterY = terrace(court, "#8ba358") + 1;
  const center: Plot = yard(-.055, -.15, .055, .86);
  v.box(center[0], waterY, center[1], Math.max(center[0] + 1, center[2]), waterY + 1, center[3], gravel);
  const sides: [number, number][] = [[-.53, -.12], [.12, .53]];
  if (lv < 3) fountain(v, 0, waterY, Math.max(1, Math.round(c.hz * .43)), lv + 1, limestone);
  else for (const [left, right] of sides) {
    const grassBreak = lv >= 6;
    basin(yard(left, grassBreak ? .26 : .17, right, .76), waterY, "#469f90", lv >= 8 ? 4 : 0);
    if (grassBreak) {
      const side = left < 0 ? -.27 : .27;
      basin(yard(side - .18, -.08, side + .18, .14), waterY, "#64b7a0", lv >= 8 ? 3 : 0);
    }
  }
  if (lv >= 4) {
    fountain(v, 0, waterY, Math.round(c.hz * .28), Math.min(5, 1 + Math.floor(lv / 2)), limestone);
    for (const x of [-.58, .58]) {
      hedge([Math.round(x * c.hx), 0], [Math.round(x * c.hx), Math.round(c.hz * .77)], 3, waterY);
      for (let n = 0; n < lv - 3; n++) {
        const z = Math.round((.12 + .64 * n / (lv - 3)) * c.hz);
        planting([Math.round(x * c.hx), z], "cypress", .57 + lv * .054, waterY);
        if (lv >= 7 && n % 2 === 0) {
          const foot = Math.round(Math.sign(x) * .086 * c.hx);
          v.cylinderY(foot, z, waterY + 1, waterY + 3, 1.2, "#af6a4a");
          v.cylinderY(foot, z, waterY + 3, waterY + 7, 1.6, "#53703b");
        }
      }
    }
    stairs(-3, court[3] + 3, 6, Math.max(1, waterY - 4), waterY);
  }
  for (const x of [-.8, .81]) route([Math.round(x * c.hx), c.hz - 3], [Math.round(x * c.hx), -c.hz + 4], lv >= 7 ? 4 : 2);
  if (lv >= 5) {
    const count = lv - 3;
    for (let n = 0; n < count; n++) {
      planting([Math.round(-.88 * c.hx), Math.round((-.75 + n * 1.48 / count) * c.hz)], "cypress", .75 + lv * .04);
      planting([Math.round(-.78 * c.hx), Math.round((-.72 + n * 1.46 / count) * c.hz)], "fruit", .65 + lv * .028);
    }
  }
  if (lv >= 7) {
    // The sunken nymphaeum, its rusticated wall, twin stairs and stone balustrade.
    const [x0, z0, x1, z1] = yard(.59, -.83, .94, -.24);
    const y = terrace([x0, z0 + 4, x1, z1], "#a5a37a");
    const mid = Math.floor((x0 + x1) / 2);
    const height = lv + 2;
    for (let x = x0; x < x1; x++) {
      const gap = Math.abs(x - mid) <= 4;
      v.box(x, y + (gap ? 7 : 1), z0 + 4, x + 1, y + height, z0 + 6, x % 3 === 0 ? "#8b7f69" : "#a89677");
      if (x % 3 === 0) v.box(x, y + height, z0 + 4, x + 1, y + height + 3, z0 + 5, limestone);
    }
    arch(v, mid, y + 1, z0 + 6, 4, 4, "#d5c6a2");
    for (const x of [x0 + 2, mid, x1 - 3]) {
      v.box(x - 1, y + height + 4, z0 + 4, x + 2, y + height + 5, z0 + 7, limestone);
      v.cylinderY(x, z0 + 5, y + height + 5, y + height + 8, 1.35, "#dacba4");
    }
    v.box(x0, y + height + 3, z0 + 4, x1, y + height + 4, z0 + 6, "#dacba3");
    fountain(v, mid, y + 1, z0 + 12, 3, limestone);
    stairs(x0 + 1, z1 - 1, 2, y + 1, y + height);
    stairs(x1 - 3, z1 - 1, 2, y + 1, y + height);
  }
  if (lv >= 9) {
    for (const side of [-1, 1]) {
      const x = Math.round(side * c.hx * .68);
      for (let z = -c.hz + 6; z < c.hz - 5; z += 6) {
        const y = g.ground(x, z);
        v.box(x, y + 1, z, x + 2, y + 3, z + 2, limestone);
        v.put(x, y + 3, z, "#ba7353");
        v.put(x, y + 4, z, "#638940");
      }
    }
    const z = Math.round(c.hz * .9), limit = Math.round(c.hx * .6);
    hedge([-limit, z], [-5, z], 2);
    hedge([5, z], [limit, z], 2);
    for (const x of [-5, 5]) v.box(x - 1, waterY, z - 2, x + 1, waterY + 4, z, limestone);
    const lawn = yard(.60, .24, .91, .77);
    terrace(lawn, "#9aad5c");
    for (const x of [lawn[0] + 2, lawn[2] - 3])
      for (let at = lawn[1] + 2; at < lawn[3] - 1; at += 7) planting([x, at], "round", .63);

  }
}

function aegean(g: Estate) {
  const { c, v, lv, yard, terrace, basin, planting, hedge } = g;
  const plot = yard(-.77, -.78, .77, .62);
  const y = terrace(plot, "#d6d9ca") + 1;
  const wings: Plot[] = [yard(-.69, -.72, .69, -.30), yard(-.70, -.30, -.39, .50), yard(.39, -.30, .70, .50)];
  for (const [i, wing] of wings.entries()) {
    facade(g, wing, y, 5 + Math.floor(lv * (i ? .65 : 1)), "#f4ebd9", "#3768a2", "#f2f4d9", i === 0 ? "hip" : "flat", lv >= 3);
  }
  const pool = yard(-.32, -.16, .32, .44);
  basin(pool, y, "#4aa8d6");
  if (lv >= 3) planting([0, Math.round(c.hz * .55)], "blossom", .56 + .05 * lv, y);
  if (lv >= 5) {
    for (const side of [-1, 1]) {
      const x = Math.round(side * c.hx * .62);
      for (let z = 0; z < c.hz * .57; z += Math.max(4, 9 - Math.floor(lv / 2))) {
        v.box(x - 2, y + lv + 1, z, x + 3, y + lv + 2, z + 2, "#5a8ab6");
        v.put(x, y + lv + 2, z, "#e7eac9");
      }
    }
    hedge([-Math.round(c.hx * .7), pool[3] + 3], [Math.round(c.hx * .7), pool[3] + 3], 2, y);
  }
  if (lv >= 7) for (const side of [-1, 1]) {
    const x = Math.round(side * c.hx * .83);
    v.cylinderY(x, -Math.round(c.hz * .65), y, y + 5 + lv, Math.min(5, lv - 3), "#eee6d4");
    for (let r = 5; r >= 1; r--) v.cylinderY(x, -Math.round(c.hz * .65), y + 5 + lv + (5 - r), y + 6 + lv + (5 - r), r, "#3971af");
  }
  if (lv >= 9) {
    const lower = yard(-.50, .69, .50, .91);
    basin(lower, terrace(lower, limestone) + 1, "#56b0cb");
    for (const side of [-1, 1]) {
      const x = Math.round(side * c.hx * .65), z = Math.round(c.hz * .75);
      const floor = g.ground(x, z) + 1;
      v.cylinderY(x, z, floor, floor + 2, 8, "#f0e7d2");
      for (let i = 0; i < 8; i++) {
        const px = Math.round(x + 6 * Math.cos(i * Math.PI / 4)), pz = Math.round(z + 6 * Math.sin(i * Math.PI / 4));
        v.box(px, floor + 2, pz, px + 1, floor + 8, pz + 1, "#f1e9d0");
      }
      for (let tier = 0; tier <= 5; tier++) {
        v.cylinderY(x, z, floor + 8 + tier, floor + 9 + tier, Math.sqrt(40 - tier * tier), tier % 2 ? "#457bb3" : "#32649b");
      }
    }
  }
}

function starwater(g: Estate) {
  const { c, v, lv, yard, ground, terrace, route, planting, basin } = g;
  const square = yard(-.8, -.83, .8, .77);
  const y = terrace(square, "#be9b63") + 1;
  const north = yard(-.70, -.75, .70, -.35);
  const east = yard(.44, -.35, .72, .53);
  const west = yard(-.72, -.35, -.44, .53);
  for (const wing of [north, east, west]) facade(g, wing, y, 5 + lv, "#d4a979", "#538579", "#f0d6a1", "flat", lv >= 4);
  const pool = yard(-.31, -.15, .31, .48);
  basin(pool, y, "#46a395");
  const r = Math.min(Math.floor(c.hx * .27), Math.floor(c.hz * .33));
  const cz = Math.round(c.hz * .15);
  if (lv >= 2) {
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const diamond = Math.abs(x) + Math.abs(z);
      if ((diamond === r || diamond === r + 1) && (x * z) % 2 === 0) v.put(x, y + 1, z + cz, "#dfcaa2");
    }
    fountain(v, 0, y + 1, cz, Math.max(2, Math.floor(r / 2)), "#efcc85");
  }
  for (const side of [-1, 1]) {
    const x = Math.round(side * c.hx * .63), z = Math.round(c.hz * .49);
    if (lv >= 4) {
      v.box(x - 3, y, z - 3, x + 4, y + lv + 4, z + 4, "#bc8d61");
      hip(v, x - 4, y + lv + 4, z - 4, x + 5, z + 5, "#6ba393", "#e9c98d");
    }
    if (lv >= 6) planting([Math.round(side * c.hx * .84), 0], "palm", 1);
  }
  if (lv >= 7) {
    for (let x = square[0] + 5; x < square[2] - 5; x += 7) {
      const z = square[3] - 3;
      arch(v, x, y, z, 2, 4, "#edce99");
      v.put(x, y + 6, z, "#92c3a9");
    }
    route([0, square[3]], [0, c.hz - 2], 4, "#ebc998");
  }
  if (lv >= 9) {
    for (const x of [-c.hx + 7, c.hx - 8]) {
      const at = ground(x, -c.hz + 7);
      v.cylinderY(x, -c.hz + 7, at, at + 16 + lv, 3, "#b68a63");
      v.cylinderY(x, -c.hz + 7, at + 16 + lv, at + 18 + lv, 4, "#468776");
    }
    const z = square[3] - 1;
    arch(v, 0, y, z, 7, 7, "#b88c60");
    arch(v, 0, y, z + 1, 5, 7, "#e4c799");
    for (const x of [-10, 10]) {
      v.box(x - 2, y, z - 2, x + 3, y + 14, z + 2, "#c39767");
      v.box(x - 3, y + 14, z - 3, x + 4, y + 16, z + 3, "#e5c88f");
      hip(v, x - 4, y + 16, z - 4, x + 5, z + 4, "#629782", "#aab897", 5);
    }
    for (let x = north[0]; x < north[2]; x += 4) v.put(x, y + 6 + lv, north[1] + 1, "#ddc093");
  }
}

function cedar(g: Estate) {
  const { c, v, lv, yard, ground, terrace, route, planting, basin } = g;
  const back = yard(-.74, -.77, .67, -.29);
  const y = terrace(back, "#936e52") + 1;
  facade(g, back, y, 5 + lv, "#ad7a51", "#4f4536", "#e1bd88", "hip", lv >= 2);
  const wing = yard(-.72, -.27, -.29, .65);
  facade(g, wing, terrace(wing, "#8a6047") + 1, 5 + Math.floor(lv * .72), "#966b4c", "#644554", "#e3b27c", "hip");
  const courtyard = yard(-.16, -.16, .69, .65);
  const pond = terrace(courtyard, "#959969") + 1;
  basin(yard(.00, -.09, .61, .58), pond, "#4d9d84");
  planting([Math.round(c.hx * .35), Math.round(c.hz * .31)], "willow", .5 + lv * .052, pond);
  if (lv >= 3) {
    const z = Math.round(c.hz * .12);
    route([-Math.round(c.hx * .5), z], [Math.round(c.hx * .66), z], 3, "#b58c62");
    for (let x = courtyard[0]; x < courtyard[2]; x++) {
      v.box(x, pond + 2, z, x + 1, pond + 3, z + 3, "#b58455");
      if (lv >= 5 && x % 3 === 0) v.put(x, pond + 4, z + 2, "#ebc089", .32);
    }
  }
  if (lv >= 6) {
    const gallery = yard(.49, -.53, .87, .76);
    const stairY = terrace(gallery, "#977449") + 1;
    facade(g, gallery, stairY, 4 + Math.floor(lv / 2), "#a87950", "#664a3a", "#e9bd72", "hip", true);
  }
  if (lv >= 7) {
    for (let i = 0; i < lv - 5; i++) {
      const x = Math.round(c.hx * (-.76 + i * .32)), z = Math.round(c.hz * .83);
      planting([x, z], i % 2 ? "fruit" : "palm", .8 + lv * .04);
      v.put(x, ground(x, z) + 1, z - 3, "#fea76a", .28);
    }
  }
  if (lv >= 9) {
    const bend = yard(-.72, .67, -.16, .92);
    g.crops(bend, "#b5a65d");
    for (const z of [c.hz - 8, c.hz - 5]) route([bend[0], z], [bend[2], z], 1, "#d1b987");
    const overhang = yard(-.48, -.23, .15, .04);
    const [x0, z0, x1, z1] = overhang;
    for (const x of [x0, x1 - 1]) for (const z of [z0, z1 - 1]) {
      v.box(x, ground(x, z), z, x + 2, pond + 11, z + 2, "#624b39");
    }
    hip(v, x0 - 3, pond + 10, z0 - 3, x1 + 3, z1 + 3, "#754b43", "#d5a775", 9);
    for (let x = x0; x < x1; x += 4) v.put(x, pond + 9, z1, "#ffbd73", .55);
  }
}

function cascade(g: Estate) {
  const { c, v, lv, yard, terrace, basin, planting, stairs } = g;
  const upper = yard(-.80, -.77, .59, -.26);
  const high = terrace(upper, "#e5ddcb") + 1;
  facade(g, upper, high, 4 + Math.floor(lv * .85), "#e7ebdc", "#faf7df", "#fcf5e2", "glass");
  const deck = yard(-.87, -.25, .80, .69);
  const low = terrace(deck, "#d0c7b2") + 1;
  const pool = yard(-.73, -.09, -.12, .60);
  basin(pool, low, "#40aecd");
  if (lv >= 3) {
    const pavilion = yard(.05, -.15, .77, .53);
    facade(g, pavilion, low, 4 + Math.floor(lv * .48), "#f4f0df", "#faf7df", "#eef5e3", "flat");
  }
  if (lv >= 4) {
    const penthouse = yard(-.51, -.72, .42, -.33);
    facade(g, penthouse, high + 4 + Math.floor(lv * .85) + 1, 4 + Math.floor(lv / 2), "#f2e9d8", "#f8f0dc", "#edf2e1", "glass");
  }
  if (lv >= 5) for (let x = deck[0]; x < deck[2]; x += 3) {
    v.put(x, low + 2, deck[3] - 1, "#a8d9c8");
    if (lv >= 7) v.put(x, low + 1, deck[3] - 3, "#ffdf9b", .66);
  }
  if (lv >= 6) {
    const awning = yard(.0, -.22, .76, .34);
    for (let x = awning[0]; x < awning[2]; x += 3) {
      v.box(x, low + 9, awning[1], x + 1, low + 10, awning[3], "#f4ebd7");
      if (x % 2 === 0) v.box(x, low + 1, awning[3] - 1, x + 1, low + 9, awning[3], "#ece7d7");
    }
  }
  if (lv >= 7) {
    const out = yard(-.70, .70, .69, .93);
    const y = terrace(out, "#aea998") + 1;
    basin(yard(-.63, .74, -.12, .91), y, "#529cc3");
    const z = pool[3] - 1;
    for (let x = pool[0] + 2; x < pool[2] - 1; x++) v.box(x, y + 1, z, x + 1, Math.max(low, y + 2), z + 1, "#91dbda", .15);
    stairs(1, out[3] - 1, 5, y, Math.max(y, low));
    for (let i = 0; i < lv - 4; i++) planting([Math.round(c.hx * (-.84 + i * .26)), Math.round(c.hz * .76)], "palm", .75 + lv * .04);
  }
}

function conservatory(g: Estate) {
  const { c, v, lv, yard, terrace, crops, planting, hedge, basin } = g;
  const rear = yard(-.67, -.80, .67, -.32);
  const y = terrace(rear, "#c6a887") + 1;
  facade(g, rear, y, 5 + lv, "#e0be92", "#785a51", "#f4dbaa", "tile", lv >= 3);
  const center = yard(-.23, -.23, .23, .67);
  const greenhouse = terrace(center, "#a6a97d") + 1;
  facade(g, center, greenhouse, 4 + Math.floor(lv * .64), "#80ba9d", "#569688", "#417364", "glass");
  for (let z = center[1] + 1; z < center[3]; z += 4) {
    const tall = greenhouse + 4 + Math.floor(lv * .64) + 1;
    const half = center[2] - center[0];
    for (let x = center[0]; x < center[2]; x++) {
      const step = Math.floor(Math.min(x - center[0], center[2] - 1 - x) / 2);
      v.put(x, tall + Math.min(step, Math.ceil(half / 4)), z, "#86c1a1", .16);
      if (z + 1 < center[3]) v.put(x, tall + step, z + 1, "#527969");
    }
  }
  if (lv >= 2) {
    crops(yard(-.87, -.25, -.29, .68), "#537e48");
    crops(yard(.30, -.25, .88, .68), "#779443");
  }
  if (lv >= 4) {
    for (const x of [-.76, -.42, .43, .77]) for (let row = 0; row < lv - 2; row++) {
      const z = Math.round(c.hz * (-.25 + row * .85 / (lv - 2)));
      if (row % 2 === 0 || lv >= 8) planting([Math.round(c.hx * x), z], "fruit", .62 + lv * .037);
    }
  }
  if (lv >= 7) {
    const orchard = yard(-.61, .68, .61, .91);
    const water = terrace(orchard, "#d4c6a1") + 1;
    basin(yard(-.48, .71, .48, .86), water, "#75b6ab");
    for (const x of [orchard[0], orchard[2]]) hedge([x, orchard[1]], [x, orchard[3]], 2, water);
  }
  if (lv >= 9) for (const [a, b] of [[-.89, -.48], [.48, .88]]) {
    const hall = yard(a, -.89, b, -.72);
    facade(g, hall, terrace(hall, "#b79c6e") + 1, 7, "#c69a70", "#8b5a4e", "#eed3a4", "tile");
  }
}

function lotus(g: Estate) {
  const { c, v, lv, yard, terrace, basin, planting, route } = g;
  const pad = yard(-.59, -.75, .59, -.27);
  const y = terrace(pad, "#b39370") + 1;
  facade(g, pad, y, 5 + Math.floor(lv * .7), "#a55c46", "#477870", "#e2c499", "flat", lv >= 3);
  const layers = 1 + Math.floor(lv / 3);
  for (let tier = 0; tier < layers; tier++) {
    const inset = tier * (lv >= 7 ? 5 : 3);
    const level = y + 5 + Math.floor(lv * .7) + tier * 5;
    if (pad[2] - pad[0] - 2 * inset < 5 || pad[3] - pad[1] - 2 * inset < 2) break;
    v.box(pad[0] + inset, level - 3, pad[1] + inset, pad[2] - inset, level, pad[3] - inset, "#ab6a50");
    hip(v, pad[0] - 2 + inset, level, pad[1] - 2 + inset, pad[2] + 2 - inset, pad[3] + 2 - inset, "#467163", "#759983", 3);
    for (const x of [pad[0] - 2 + inset, pad[2] + 1 - inset]) for (const z of [pad[1] - 2 + inset, pad[3] + 1 - inset]) {
      v.put(x, level + 1, z, "#a9ba8f");
      v.put(x + (x > 0 ? 1 : -1), level + 2, z, "#b2b38b");
    }
  }
  const pond = yard(-.71, -.16, .68, .74);
  const w = terrace(pond, "#9caa76") + 1;
  basin(pond, w, "#5a9894");
  if (lv >= 3) {
    for (let i = 0; i <= lv; i++) {
      const x = Math.round((.53 * Math.cos(i * 2.2)) * c.hx);
      const z = Math.round((.23 + .28 * Math.sin(i * 2.1)) * c.hz);
      v.box(x, w + 1, z, x + 3, w + 2, z + 2, "#7ca155");
      if (i % 2 === 0) v.put(x + 1, w + 2, z, "#edb1b0", .12);
    }
    for (let z = pond[1] - 1; z <= pond[3]; z++) {
      const a = w + 2 + Math.round(3 * Math.sin(Math.PI * (z - pond[1] + 1) / (pond[3] - pond[1] + 1)));
      v.box(-2, a, z, 3, a + 1, z + 1, "#b36952");
      for (const x of [-2, 2]) v.put(x, a + 1, z, "#eac395");
    }
  }
  if (lv >= 7) {
    const tower = yard(.54, -.81, .84, -.44), platform = terrace(tower, "#8e846f") + 1;
    const [left, back, right, front] = tower;
    for (let tier = 0; tier < (lv >= 9 ? 4 : 3); tier++) {
      const base = platform + tier * 7;
      v.box(left + tier, base, back + tier, right - tier, base + 6, front - tier, "#963e37");
      hip(v, left - 2 + tier, base + 6, back - 2 + tier, right + 2 - tier, front + 2 - tier, "#386764", "#6f9a86", 3);
      v.put(Math.floor((left + right) / 2), base + 4, front - 1 - tier, "#eac17c", .68);
    }
  }
  if (lv >= 6) for (const x of [-.85, .83]) {
    route([Math.round(x * c.hx), -c.hz + 4], [Math.round(x * c.hx), c.hz - 3], 2);
    for (let n = 0; n < lv - 3; n++) planting([Math.round(x * c.hx), Math.round((-0.65 + n * 1.38 / (lv - 3)) * c.hz)], n % 3 === 0 ? "blossom" : "birch", .68 + lv * .031);
  }
}

function basalt(g: Estate) {
  const { c, v, lv, yard, terrace, basin, hedge, planting } = g;
  const plinth = yard(-.84, -.72, .82, .63);
  const y = terrace(plinth, "#6a6d70") + 1;
  const left = yard(-.75, -.62, -.39, .51), right = yard(.38, -.62, .74, .51);
  const height = 5 + Math.floor(lv * 1.3);
  facade(g, left, y, height, "#524e57", "#5f686b", "#89b794", "glass");
  facade(g, right, y, height - 1, "#555362", "#5f686b", "#89b794", "glass");
  const basinPlot = yard(-.29, -.55, .29, .48);
  basin(basinPlot, y, "#448f9b");
  const rim = yard(-.75, -.36, .74, .13);
  if (lv >= 4) {
    const bridge = y + height + 1;
    v.box(rim[0], bridge, rim[1], rim[2], bridge + 2, rim[3], "#97a39b");
    for (let x = rim[0]; x < rim[2]; x += 3) {
      v.box(x, bridge + 2, rim[1], x + 1, bridge + 4, rim[1] + 1, "#7bd3bb", .18);
      v.box(x, bridge + 2, rim[3] - 1, x + 1, bridge + 4, rim[3], "#7bd3bb", .18);
    }
    hedge([rim[0] + 3, rim[1] + 2], [rim[2] - 3, rim[1] + 2], 2, bridge + 1);
  }
  if (lv >= 5) for (const [x0, z0, x1, z1] of [left, right]) {
    const top = y + height + 3;
    for (let x = x0 + 2; x < x1 - 2; x += 4) {
      v.box(x, top, z0 + 2, x + 2, top + 1, z1 - 1, "#718753");
      if (lv >= 8) for (let z = z0 + 3; z < z1 - 2; z += 5) v.put(x, top + 1, z, "#9cd9aa", .32);
    }
  }
  if (lv >= 7) {
    for (const x of [-.83, .82]) {
      const xx = Math.round(x * c.hx);
      for (let z = -c.hz + 5; z < c.hz * .66; z += 8) {
        const h = g.ground(xx, z);
        v.box(xx, h, z, xx + 2, h + 7, z + 2, "#566063");
        v.put(xx, h + 7, z, "#b0ffca", .72);
      }
    }
    const front = yard(-.64, .65, .68, .91);
    const flat = terrace(front, "#6b776a") + 1;
    basin(yard(-.57, .69, .59, .87), flat, "#478991");
  }
  if (lv >= 9) {
    for (const side of [-1, 1]) {
      planting([Math.round(side * c.hx * .48), Math.round(c.hz * .77)], "blossom", 1.15);
      v.box(Math.round(side * c.hx * .60) - 2, y + height + 1, -Math.round(c.hz * .47), Math.round(side * c.hx * .60) + 2, y + height + 10, -Math.round(c.hz * .47) + 4, "#74877d");
    }
  }
}

const villas = [gamberaia, aegean, starwater, cedar, cascade, conservatory, lotus, basalt];
defineDesigns({
  [COURTYARD_VILLA_ID]: {
    footprints: VILLA_FOOTPRINTS,
    levels: VILLA_LEVELS,
    growth: "Each upgrade raises and extends the gardens, with stepped paths and retaining walls. The final 8×8 estate spans a full neighborhood.",
    build: c => villas[c.variant](estate(c)),
  },
});
