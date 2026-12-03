import { bush, lamp, makeRng, person, tree, type Ctx, type PixelVox } from "./kit";
import { TempleVoxels } from "./templeVoxelKit";

type Point = readonly [x: number, z: number];
type XYZ = readonly [x: number, y: number, z: number];

const stone = "#b9a68a";
const sandstone = "#d1b78c";
const shadowStone = "#978977";
const lightStone = "#d9c6a3";
const path = "#b9a883";
const cedar = "#876444";
const weatheredAmber = "#bc9865";
const linen = "#ede4c8";
const darkLinen = "#ae9979";
const gold = "#c8a36a";

function trail(a: TempleVoxels, points: readonly Point[], color = path, width = 1) {
  const size = Math.max(1, Math.round(width));
  for (let i = 1; i < points.length; i++) {
    const [startX, startZ] = points[i - 1];
    const [endX, endZ] = points[i];
    const x0 = a.x(startX), z0 = a.z(startZ), x1 = a.x(endX), z1 = a.z(endZ);
    const distance = Math.max(1, Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let n = 0; n <= distance; n++) {
      const t = n / distance;
      const x = Math.round(x0 + (x1 - x0) * t), z = Math.round(z0 + (z1 - z0) * t);
      a.ctx.v.box(x, 0, z, x + size, 1, z + size, color);
    }
  }
}

function branch(v: PixelVox, from: XYZ, to: XYZ, color: string) {
  const distance = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]), Math.abs(to[2] - from[2]));
  let previous: XYZ = from;
  for (let n = 0; n <= distance; n++) {
    const t = n / distance;
    const x = Math.round(from[0] + (to[0] - from[0]) * t);
    const y = Math.round(from[1] + (to[1] - from[1]) * t);
    const z = Math.round(from[2] + (to[2] - from[2]) * t);
    v.put(previous[0], y, previous[2], color);
    v.put(x, y, previous[2], color);
    v.put(x, y, z, color);
    previous = [x, y, z];
  }
}

function cliffStone(a: TempleVoxels, x: number, z: number, radius: number, height: number, material: string) {
  const cx = a.x(x), cz = a.z(z);
  const r = Math.max(1, a.x(radius));
  for (let xx = -r; xx <= r; xx++) for (let zz = -r; zz <= r; zz++) {
    const profile = Math.max(Math.abs(xx + .3), Math.abs(zz - .23)) + .38 * Math.min(Math.abs(xx), Math.abs(zz));
    const top = Math.min(height, Math.round(height * (1.26 - profile / (r + .72))));
    if (top <= 0) continue;
    for (let y = 0; y < top; y++) a.ctx.v.put(cx + xx, y, cz + zz, y === 0 ? shadowStone : material);
  }
}

function meetingSeat(a: TempleVoxels, x: number, z: number) {
  a.box(x - 1.9, 0, z - .7, x + 1.9, 1, z + .7, shadowStone);
  a.box(x - 2.1, 1, z - .7, x + 2.1, 2, z + .7, cedar);
}

function summitTablets(c: Ctx, x: number, y: number, z: number, pair: boolean) {
  const count = pair ? [-1, 2] : [0, 2];
  for (const dx of count) {
    c.v.box(x + dx, y, z, x + dx + 2, y + 2, z + 1, "#d8c4a1");
    c.v.put(x + dx, y + 2, z, "#d8c4a1");
    c.v.put(x + dx, y + 1, z + 1, "#b6a587");
  }
}

function mountSinai(c: Ctx) {
  const { hx, hz, lv, variant, v } = c;
  const a = new TempleVoxels(c);
  const colors = [
    ["#7e817c", "#959583", "#b4afa0"],
    ["#9c7355", "#be9169", "#ddad78"],
    ["#777872", "#979685", "#c7b698"],
    ["#8a7a70", "#af8d76", "#d4ac8b"],
  ][variant];
  if (c.worldSculpted) {
    // Placed sites already have sculpted terrain. The renderer seats these summit props
    // against it rather than rendering a second mountain over a saved landform.
    const x = variant === 2 ? -3 : variant === 3 ? 1 : -1;
    for (const dx of [0, 3]) {
      v.box(x + dx, 0, 1, x + dx + 2, 3, 2, colors[2]);
      v.put(x + dx, 3, 1, "#aa9576");
      v.put(x + dx + 1, 2, 1, "#aa9576");
    }
    const direction = variant === 1 || variant === 3 ? 1 : -1;
    const trailColor = variant === 0 ? "#c1b6a1" : colors[2];
    if (lv >= 2) trail(a, [[0, 3.4], [direction * 3, 5.5], [direction * 5.3, 7.2], [0, 9]], trailColor, 2);
    if (lv >= 3) trail(a, [[3.9, 0], [6.4, -1.5], [7.3, -2.3]], colors[1], 2);
    if (lv >= 4) trail(a, [[0, 9], [-direction * 4, 10.5], [-direction * 1.5, 12.4], [-direction * 3, 14]], trailColor, 2);
    if (lv >= 5) trail(a, [[-8.5, 6.5], [-7.2, 8], [-8.3, 9.5]], colors[0], 2);
    return;
  }
  const rows = 2 * hz, wide = 2 * hx;
  const profile = new Uint8Array(wide * rows);
  const index = (x: number, z: number) => (z + hz) * wide + x + hx;
  const span = 9 + lv * 2;
  let crestX = 0, crestZ = 0, crest = 0;
  for (let z = -hz + 1; z < hz - 1; z++) for (let x = -hx + 1; x < hx - 1; x++) {
    const nx = x / (hx - 1), nz = z / (hz - 1);
    let mound: number;
    switch (variant) {
      case 0:
        mound = 1 - Math.abs(nx - .12 * Math.sin(nz * 7)) * 1.65 - Math.abs(nz + .19) * .75;
        mound += .11 * Math.sin(x * 1.31 + z * .62);
        break;
      case 1:
        mound = 1 - Math.max(Math.abs(nx + nz * .18) * 1.18, Math.abs(nz + .13) * 1.14);
        mound = Math.floor(mound * (3 + lv)) / (3 + lv);
        break;
      case 2:
        mound = Math.max(
          .91 - Math.abs(nx + .34) * 1.59 - Math.abs(nz + .11) * 1.27,
          1 - Math.abs(nx - .34) * 1.72 - Math.abs(nz + .26) * 1.24,
        );
        break;
      default:
        mound = 1 - Math.hypot((nx - .24) * 1.55, (nz + nx * .5 + .18) * 1.18);
        mound += .06 * Math.cos(x * 1.17 + z * .87);
        break;
    }
    const h = Math.min(span, Math.max(0, Math.floor(mound * span)));
    profile[index(x, z)] = h;
    if (h > crest) { crest = h; crestX = x; crestZ = z; }
  }
  for (let z = -hz + 1; z < hz - 1; z++) for (let x = -hx + 1; x < hx - 1; x++) {
    const top = profile[index(x, z)];
    if (!top) continue;
    const adjacent = Math.min(top, profile[index(x - 1, z)], profile[index(x + 1, z)], profile[index(x, z - 1)], profile[index(x, z + 1)]);
    const floor = Math.max(0, adjacent - 1);
    const along = Math.abs(x - (crestX + Math.round(Math.sin((z - crestZ) * .39) * (lv >= 4 ? 5 : 1)))) <= (lv >= 3 ? 1 : 0);
    for (let y = floor; y < top; y++) {
      const tread = lv >= 2 && z > crestZ && along && y === top - 1;
      v.put(x, y, z, tread ? colors[2] : colors[variant === 1 ? Math.floor(y / 3) % 3 : Math.min(2, Math.floor(y * 3 / span))]);
    }
  }
  // A narrow cairn shelf reaches the neighboring rock columns at the summit.
  v.box(crestX - 2, crest - 2, crestZ - 1, crestX + 4, crest, crestZ + 2, colors[1]);
  summitTablets(c, crestX, crest, crestZ, variant === 2);
  if (lv >= 5) {
    v.box(crestX - 3, crest - 2, crestZ + 1, crestX - 2, crest + 1, crestZ + 3, colors[2]);
    v.box(crestX + 3, crest - 2, crestZ + 1, crestX + 4, crest + 1, crestZ + 3, colors[2]);
  }
}

function clothScreen(a: TempleVoxels, x: number, z: number, X: number, Z: number, height: number, color: string) {
  a.box(x, 1, z, X, height, Z, color);
  a.box(x, 0, z, x + .8, height + 1, z + .8, cedar);
  a.box(X - .8, 0, Z - .8, X, height + 1, Z, cedar);
}

function tabernacle(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const style = ctx.variant;
  const eave = 3 + a.rise;
  const from = style === 3 ? -12 : -9, to = style === 2 ? -1 : 4;
  const changedCloth = style === 1 ? "#866947" : linen;
  switch (style) {
    case 0:
      a.shell(-5.7, 0, from, 5.7, eave, to, linen);
      a.gable(-6.5, eave, from - .8, 6.5, to + .9, 3 + Number(lv >= 3), "#ceba97", linen);
      a.frontWindow(0, 0, to, 3.5, eave, false, "#8d6953");
      break;
    case 1:
      for (const x of [-6.7, 0, 6.7]) a.box(x - .3, 0, from, x + .3, eave + 1, from + 1.3, cedar);
      for (const x of [-7.3, 7.3]) clothScreen(a, x - .55, from, x + .55, to + 1.2, eave, "#866d50");
      a.hip(-9, eave, from - 1, 9, to + 1, 3 + Number(lv >= 3), "#6d5340", 3.4);
      a.box(-7.2, 0, from, 7.2, eave, from + .7, changedCloth);
      break;
    case 2:
      a.box(-5.7, 0, from, -4.8, eave, to + 4.2, linen);
      a.box(4.8, 0, from, 5.7, eave, to + 4.2, linen);
      clothScreen(a, -5.4, from, 5.5, from + 1.2, eave, changedCloth);
      a.gable(-6.7, eave, from - .7, 6.7, to - 1, 3 + Number(lv >= 3), "#c7b38e", linen);
      a.box(-3.5, eave, to - 2, 3.5, eave + 1, to + 3, cedar);
      break;
    default:
      a.shell(-6.8, 0, from, 6.8, eave, -2.5, "#c9ad81");
      a.hip(-7.6, eave, from - .7, 7.6, -1.7, 3 + Number(lv >= 3), "#ab8862", 2.55);
      a.frontWindow(0, 0, -2.5, 3.6, 4, false, "#937458");
      for (const x of [-8.3, 8.3]) clothScreen(a, x - .55, -11.8, x + .55, 9, 3, linen);
      break;
  }
  if (lv >= 2) {
    const edge = style === 3 ? 12.4 : 11;
    for (const x of [-edge, edge]) clothScreen(a, x - .6, from + 1, x + .6, 11, 2, changedCloth);
    for (const side of [-1, 1]) {
      const left = side < 0 ? -edge : 3.5, right = side < 0 ? -3.5 : edge;
      clothScreen(a, left, 10.6, right, 11.6, 2, changedCloth);
    }
  }
  if (lv >= 3) {
    if (style !== 2) {
      clothScreen(a, -3.5, to - .35, -1.2, to + .8, eave - 1, darkLinen);
      clothScreen(a, 1.2, to - .35, 3.5, to + .8, eave - 1, darkLinen);
    } else a.box(-2.7, 0, -5.6, 2.7, 1, -2.7, weatheredAmber);
    a.box(-4, 3, 10.2, 4, 4, 11.7, style === 1 ? "#70513e" : "#b39471");
  }
  if (lv >= 4) {
    trail(a, [[0, to], [0, 15]], "#c6b793", 2);
    a.box(4.5, 0, 6, 7.2, 1, 8.8, "#ac8e6d");
    a.box(-7.9, 0, 5.6, -5.7, 1, 7.2, "#c4ae87");
  }
  if (lv >= 5) {
    for (const x of [-10.75, 10.75]) {
      a.box(x - .6, 0, 11, x + .6, 4, 12.25, cedar);
      a.box(x - 1.05, 3, 11, x + 1.05, 4, 12.6, "#dbb67b");
    }
    clothScreen(a, -11.2, from - 2, 11.2, from - .8, 2, changedCloth);
  }
}

function covenantArk(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const style = ctx.variant;
  const z = style === 1 ? -3 : -1;
  const chestTop = 3 + Number(lv >= 4);
  const base = style === 3 ? 1 : 0;
  const lid = base + chestTop;
  const tone = style === 1 ? "#c4aa8c" : gold;
  if (style === 3) {
    const frame = 6 + Number(lv >= 2) + Number(lv >= 4);
    a.box(-6.8, 0, z - 4.1, 6.8, 1, z + 4.1, shadowStone);
    for (const x of [-8, 8]) {
      for (const p of [-7.2, 6.6]) a.box(x - .85, 0, p - .65, x + .85, frame, p + .65, stone);
      a.box(x - .85, frame - 1, -7.6, x + .85, frame, 7, cedar);
    }
    a.box(-8.85, frame - 1, -7.6, 8.85, frame, -6.55, cedar);
    a.box(-8.85, frame - 1, 5.95, 8.85, frame, 7, cedar);
    if (lv >= 4) a.gable(-9.6, frame, -8.5, 9.6, -3.7, 3, "#a08765", sandstone);
  }
  if (style === 2) {
    // An empty outline and raised lid indicate the teaching section. Its interior is unrepresented.
    a.box(-5.2, base, z - 3.6, 5.2, base + 1, z + 3.6, "#ac8357");
    a.box(-5.6, base, z - 3.6, -4.6, lid, z + 3.6, tone);
    a.box(4.6, base, z - 3.6, 5.6, lid, z + 3.6, tone);
    a.box(-5.2, base, z - 3.5, 5.2, lid + 1, z - 2.35, tone);
    a.box(-5.75, lid, z - 4.2, 5.75, lid + 1, z - 2, "#e2cb94");
  } else {
    a.shell(-5.4, base, z - 3.4, 5.4, lid, z + 3.4, tone);
    a.box(-5.9, lid, z - 3.9, 5.9, lid + 1, z + 3.9, style === 1 ? "#8c6f56" : "#dfc18a");
  }
  for (const x of [-5.5, 5.5]) a.box(x - .5, base + 1, z - 8.3, x + .5, base + 2, z + 8.3, cedar);
  if (style === 1) {
    const rug = ["#bca38d", "#897766", "#d6b394"];
    for (let n = -4; n <= 4; n++) {
      const left = n * 1.45 - .65;
      const lift = lv >= 3 ? Math.floor((4 - Math.abs(n)) * .55) : 0;
      a.box(left, lid + lift, z - 3.9, left + 1.6, lid + lift + 1, z + 4.5, rug[(n + 4) % 3]);
      a.box(left, Math.max(base, 1 - (n + 4) % 2), z + 3.3, left + 1.6, lid + lift + 1, z + 4.5, rug[(n + 4) % 3]);
    }
  }
  if (lv >= 2) {
    for (const x of [-5.15, 5.15]) for (const offset of [-2.6, 2.6]) {
      a.box(x - 1.1, base + 1, z + offset - .44, x + 1.1, base + 3, z + offset + .44, "#b9925d");
    }
  }
  if (lv >= 3 && style !== 1) {
    for (const side of [-1, 1]) {
      const x = side * 3;
      const back = style === 2 ? z - 3.2 : z;
      a.box(x - .7, lid + 1, back - .9, x + .7, lid + 3, back + .9, gold);
      for (let wing = 0; wing < 3; wing++) {
        const u = x - side * (wing + .8);
        a.box(u - .63, lid + 1 + wing, back - 1.2, u + .63, lid + 3 + wing, back + 1.2, "#d8bc86");
      }
    }
  }
  if (lv >= 4) {
    if (style === 1) {
      for (const x of [-7.2, 7.2]) a.box(x - .64, 0, -5, x + .64, 1, 4.4, lightStone);
    } else if (style !== 3) {
      a.box(-8, 0, z - 5, 8, 1, z - 4, lightStone);
    }
  }
  if (lv >= 5) {
    const fin = style === 1 ? darkLinen : "#d4b171";
    for (const x of (style === 2 ? [-5.1, 5.1] : [-3.8, 3.8])) {
      a.box(x - .55, base + 2, z + 3, x + .55, lid, z + 3.8, fin);
    }
    if (style === 3) a.walk(0, 5, 15.6, 5.7, sandstone);
    else if (style === 2) a.box(-7.8, 0, 5.2, -3, 1, 7, shadowStone);
    else if (style === 1) a.box(-2.9, 0, 4.5, 2.9, 1, 7.4, "#c2ae88");
    else a.box(-2.8, 0, -8, 2.8, 1, -5, "#b79b71");
  }
}

function solomon(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const style = ctx.variant;
  const h = 7 + a.rise, hallZ = style === 3 ? 1 : 5;
  const hallX = style === 2 ? 6.1 : 7.2;
  const wall = style === 1 ? "#c4ae8e" : sandstone;
  const bronze = "#9d744d";
  const crown = style === 1 ? "#655643" : "#b59162";
  // A roof cut and missing side wall expose the porch, nave, and inner room in the teaching slot.
  if (style === 2) {
    a.box(-hallX, 0, -12.1, -hallX + 1.2, h, hallZ, wall);
    a.box(-hallX, 0, -12.1, hallX, h, -11, lightStone);
    a.box(-hallX + 1.1, 0, -6.2, hallX, h - 2, -4.9, wall);
    a.box(-hallX, h, -12.1, hallX - 2, h + 1, -5.6, crown);
    a.box(-4, 0, -5.6, 4, 1, hallZ, "#c9a77c");
  } else {
    a.shell(-hallX, 0, -12.1, hallX, h, hallZ, wall);
    if (style === 1) a.gable(-8, h, -12.6, 8, hallZ + .65, 4 + a.rise, crown, cedar);
    else if (style === 3) a.hip(-7.9, h, -12.8, 7.9, hallZ + .64, 3, crown, 2.5);
    else a.box(-7.6, h, -12.6, 7.6, h + 1, hallZ + .75, lightStone);
    a.frontWindow(0, 0, hallZ, 4.6, 6, false, "#8b684b");
  }
  // The two porch columns are retained in every interpretation.
  for (const x of [-4.6, 4.6]) {
    a.shaft(x, hallZ + 2.6, 0, h + 1, style === 3 ? 1.7 : 1.15, bronze);
    a.cornice(x, hallZ + 2.6, h, 1.7, "#b4925f");
    if (lv >= 2) a.dome(x, hallZ + 2.6, h + 1, 2 + Number(lv >= 4), 1.55, gold);
  }
  if (lv >= 2) {
    a.stairs(0, hallZ + 3.4, 8.8, 2, lightStone);
    if (style !== 2) a.box(-4.1, h - 1, hallZ - .7, 4.1, h, hallZ + .8, cedar);
  }
  if (lv >= 3) {
    if (style === 2) {
      a.box(-1.7, 0, -10.7, 1.7, 2, -8.3, "#a9916d");
      a.box(-4.7, 0, -2.7, -3, 2, .1, cedar);
    } else for (const x of [-9.8, 9.8]) {
      a.shell(x - 2.1, 0, -9.4, x + 2.1, h - 2, hallZ - .4, wall);
      a.box(x - 2.3, h - 2, -9.8, x + 2.3, h - 1, hallZ, crown);
    }
  }
  if (lv >= 4 || style === 3) {
    for (const x of [-13.5, 13.5]) a.box(x - .6, 0, -8, x + .6, style === 3 ? 4 : 2, 12.3, stone);
    a.walk(0, hallZ + 4, 16, 5.3, "#bda77f");
  }
  if (lv >= 5) {
    for (const x of [-11.5, 11.5]) a.box(x - 2, 0, 11.5, x + 2, 3, 13, wall);
    if (style === 0) a.box(-4.2, h + 1, -11.3, 4.2, h + 3, -1.1, lightStone);
    else if (style !== 2) a.box(-4.2, h + 2, -11.3, 4.2, h + 3, -1.1, lightStone);
    else a.box(-7.3, h - 1, -11, -6.2, h + 1, 4.7, lightStone);
  }
}

function olive(a: TempleVoxels, x: number, z: number, height: number, size: number, seed: number) {
  const v = a.ctx.v, X = a.x(x), Z = a.z(z);
  const side = seed % 2 ? 1 : -1;
  const random = makeRng(seed);
  const bark = "#6b5b45", grain = "#9a8a67", leaf = "#657545", tip = "#86925d";
  const fork: XYZ = [X + side, height - 2, Z + 1];
  branch(v, [X, 0, Z], [X - side, 2, Z], grain);
  branch(v, [X - side, 1, Z], fork, bark);
  v.put(X + 1, 0, Z, bark);
  v.put(X, 0, Z - 1, bark);
  for (const [dx, dz, dy] of [[-1, 0, 1], [1, 1, 0], [0, -1, 2]]) {
    const end: XYZ = [X + dx * size, height + dy, Z + dz * size];
    branch(v, fork, end, bark);
    const [ex, ey, ez] = end;
    for (let u = -size; u <= size; u++) for (let w = -size; w <= size; w++) {
      if (Math.hypot(u, w) > size + .3) continue;
      v.put(ex + u, ey, ez + w, random() < .16 ? tip : leaf);
      if (Math.abs(u) + Math.abs(w) < size && random() > .19) v.put(ex + u, ey + 1, ez + w, tip);
    }
  }
}

function gethsemane(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const style = ctx.variant;
  const grown = lv >= 5 ? 2 : 1;
  const trees: readonly (readonly [number, number, number])[][] = [
    [[-7, -6, 5], [7, -2, 5], [-7, 6, 4], [7.5, 6, 4]],
    [[-8, -7, 5], [6, -5, 5], [-9, 3, 3], [7, 6, 4]],
    [[-8, -8, 6], [8, 3, 5], [6, -8, 4], [-6, 7, 4]],
    [[-6, -5, 5], [4, -7, 5], [8, 4, 4], [-8, 4, 4]],
  ];
  for (const [index, [x, z, h]] of trees[style].entries()) {
    if (index >= 2 && lv < index + 1) continue;
    olive(a, x, z, h + Number(lv >= 2) + a.rise, grown, 13 + style * 31 + index);
  }
  if (style === 0) {
    a.box(-11, 0, -11, 8, 2, -10, shadowStone);
    a.box(-11.4, 0, -9, -10.2, 2 + Number(lv >= 4), 2, stone);
    if (lv >= 2) trail(a, [[0, 14.2], [3.5, 8], [-1, 4], [-3, -2], [0, -8]]);
  } else if (style === 1) {
    for (const row of [-10.6, -1.5, 7.5]) {
      a.box(-13, 0, row, -3.1, row === -10.6 ? 3 : 2, row + 1, stone);
      a.box(3.1, 0, row, 12.5, 2, row + 1, shadowStone);
    }
    if (lv >= 2) trail(a, [[-.5, 14.4], [2.5, 8.9], [-1.2, 4.1], [2.4, -1.1], [0, -8.8]], lightStone);
    if (lv >= 4) a.stairs(0, 7.5, 4, 2, stone);
  } else if (style === 2) {
    trail(a, [[2.4, 14], [-1.8, 7.2], [-4, 2.8], [.4, -2.5], [0, -10]], "#a68e70");
    if (lv >= 3) for (const [x, z] of [[-11, 2.5], [5.7, 8.3]]) cliffStone(a, x, z, 2.1, 2, stone);
  } else {
    a.box(-6.8, 0, -1.5, 5.7, 1, .8, shadowStone);
    if (lv >= 2) trail(a, [[0, 14.1], [-2.6, 7.1], [.2, 1.1]]);
    for (const x of [-4.5, 5]) lamp(ctx.v, a.x(x), 0, a.z(6.9), lv >= 3 ? 3 : 2, "woodDark", "warmGlow");
  }
  if (lv >= 4) meetingSeat(a, style === 1 ? 6.9 : -7.2, style === 0 ? 3.5 : 9.3);
  if (lv >= 5) {
    a.bed(-12.6, -1, -10.2, 2.9, "#8c9160");
    a.bed(9.7, 1.3, 12.4, 4.8, "#8c9160");
  }
}

function rockCutTomb(a: TempleVoxels) {
  const { level: lv, ctx: c } = a;
  const style = c.variant;
  const x0 = a.x(style === 3 ? -11 : -12.5), x1 = a.x(style === 2 ? 11.5 : 12.5);
  const z0 = a.z(-12.8), z1 = a.z(style === 1 ? 3.1 : 0);
  const doorX = a.x(style === 3 ? 2 : style === 2 ? -3 : 0);
  const width = Math.max(2, a.x(style === 1 ? 3.9 : 3.3));
  const cutBack = a.z(style === 3 ? -7.5 : style === 1 ? -6.1 : -4.4);
  const openingHeight = style === 1 ? 5 : 4;
  const high = 6 + a.rise + Number(style === 1);
  for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
    const u = (x + .5 - x0) / (x1 - x0), w = (z + .5 - z0) / (z1 - z0);
    const cutoff = high - Math.abs(u - (style === 2 ? .31 : .49)) * (style === 1 ? 6 : 8)
      - (1 - w) * 1.6 + (x + 2 * z + 30) % 3 * .27;
    for (let y = 0; y < cutoff; y++) {
      const opening = width - Number(style === 1 && y >= 3);
      const door = Math.abs(x - doorX) <= opening && y < openingHeight && z >= cutBack;
      const cutaway = style === 3 && x > doorX - 2 && z >= cutBack + 1;
      const terraced = style === 2 && x > a.x(3) && z > a.z(-6) && (y >= 3 || z > a.z(-3) && y >= 2);
      if (!door && !cutaway && !terraced) {
        const material = z === cutBack - 1 && Math.abs(x - doorX) <= width ? "#675549" : (y + Math.floor(x / 5)) % 4 < 2 ? sandstone : shadowStone;
        c.v.put(x, y, z, material);
      }
    }
  }
  if (style === 0) {
    for (const x of [-4.7, 4.7]) a.box(x - .85, 0, -1.5, x + .85, 5, .85, lightStone);
    a.box(-5.5, 4, -1.5, 5.5, 5, .85, lightStone);
  } else if (style === 3) {
    a.box(1.4, 0, -7.6, 11.3, 1, -3.8, "#bba181");
    a.box(2.2, 0, -3.8, 6.4, 1, .6, "#bba181");
    a.box(8.4, 0, -9.3, 10.6, 3, -6, "#b59a7b");
  } else if (style === 2) {
    a.box(1.5, 0, -3, 11.6, 2 + a.rise, 1.6, sandstone);
    a.box(4.3, 0, 1.6, 12.3, 1 + a.rise, 4.6, lightStone);
    a.stairs(-4.25, -.75, 5, 3 + Number(lv >= 3), lightStone);
  }
  if (lv >= 2) {
    const x = a.x(style === 1 ? -7 : 7.3), z = a.z(style === 2 ? 5.5 : 2.5);
    const radius = 1.5 + Number(lv >= 4) * .4;
    for (let dx = -2; dx <= 2; dx++) for (let y = 0; y <= 4; y++) {
      if (Math.hypot(dx, y - radius) <= radius + .3) c.v.put(x + dx, y, z, y < 2 ? "#b8a589" : "#d4c19a");
    }
  }
  if (lv >= 3) {
    trail(a, [[2.5, 14], [-1.3, 8], [0, 5], [0, 1.5]], "#c3a883");
    a.bed(-12.2, 6, -8.3, 9.4, "#798852");
  }
  if (lv >= 4) {
    cliffStone(a, -10.5, style === 1 ? -.2 : 1.7, 2.8, 4, stone);
    cliffStone(a, 10.2, 4.5, 2, 2, sandstone);
  }
  if (lv >= 5) {
    a.bed(8.2, 9.2, 12, 12.7, "#ab836b");
    if (style !== 3) olive(a, -8.5, 9, 4, 1, 19);
    else a.box(4.5, 0, -4.5, 8, 1, .2, "#9b886e");
  }
}

function shoreBoat(a: TempleVoxels, x: number, z: number, width: number, length: number, sail: boolean) {
  const { v } = a.ctx, cx = a.x(x), cz = a.z(z);
  const w = Math.max(1, a.x(width)), d = Math.max(2, a.z(length));
  for (let p = -d; p <= d; p++) {
    const rim = Math.max(1, Math.round(w * (1 - .65 * Math.abs(p / d) ** 2)));
    v.box(cx - rim, 0, cz + p, cx + rim + 1, 1, cz + p + 1, "#896543");
    v.put(cx - rim, 1, cz + p, "#6d523a");
    v.put(cx + rim, 1, cz + p, "#6d523a");
  }
  v.box(cx - w, 1, cz, cx + w + 1, 2, cz + 1, "#ab8960");
  if (sail) {
    v.box(cx, 1, cz, cx + 1, 6, cz + 1, "#74573e");
    for (let y = 2; y < 6; y++) v.box(cx, y, cz - Math.max(1, y - 2), cx + 1, y + 1, cz + 1, linen);
  }
}

function galilee(a: TempleVoxels) {
  const { level: lv, ctx: c } = a;
  const style = c.variant;
  const land = "#b2a18b";
  if (style === 0) {
    const x0 = a.x(-12), x1 = a.x(12);
    for (let x = x0; x <= x1; x++) {
      const z = a.z(3 - 4.9 * Math.cos((x - x0) / Math.max(1, x1 - x0) * Math.PI));
      c.v.put(x, 0, z, (x + 16) % 3 ? land : stone);
      if (lv >= 3 && x % 2 === 0) c.v.put(x, 0, z + 1, shadowStone);
    }
    cliffStone(a, -8, -4, 2.8, 2 + a.rise, stone);
  } else if (style === 1) {
    for (const [x, z] of [[-10, 1], [-6, 4], [-11, 6], [8, 0], [11, 5]]) {
      a.box(x - .5, 0, z - .4, x + .5, 2 + Number(lv >= 3), z + .4, "#738752");
      a.box(x - .65, 2, z - .4, x + .65, 3, z + .4, "#9b8055");
    }
    trail(a, [[-1, -13], [-3, -7], [0, -3], [1.5, 3]], "#9f8d70");
  } else if (style === 2) {
    trail(a, [[-12.5, -4.8], [-6.8, -3.8], [-3.2, -.2], [3.7, .5], [6, 2]], land, 2);
    cliffStone(a, -11.3, -.5, 2.1, 2, stone);
    cliffStone(a, -3.5, 2.9, 1.8, 2, land);
    a.box(.7, 0, -.3, 4.2, 1, 6.2, cedar);
    a.box(.7, 0, 4.6, 6.2, 1, 6.2, "#a47f57");
    for (const x of [1.2, 4.7]) a.box(x - .5, 0, 5.5, x + .5, 2, 6.5, cedar);
    shoreBoat(a, 8.7, 6.2, 2.5, 6, lv >= 3);
  } else {
    for (let n = 0; n < 3 + Number(lv >= 4); n++) {
      const front = -7 + n * 2.55;
      a.box(-10.1 + n, 0, front - 1, 9.4 - n / 2, 4 - n, front + .7, n % 2 ? stone : shadowStone);
    }
    a.stairs(-1.7, 2.2, 6, 2, lightStone);
  }
  if (lv >= 2) {
    person(c.v, a.x(style === 2 ? -5.5 : -3), 0, a.z(-2.5), "#ad8d68", "#76745a");
    person(c.v, a.x(style === 2 ? -2 : 2.5), 0, a.z(-3.5), "#c0ac8b", "#8d7358");
    if (style !== 1) trail(a, [[-1, -13.2], [2.6, -8.5], [0, -4.9]], path);
  }
  if (lv >= 3 && style !== 2) {
    if (style === 1) shoreBoat(a, -8.7, 8.9, 2, 4.4, false);
    else {
      for (const x of [-7.3, 7.6]) a.box(x - .55, 0, 7.8, x + .55, 3, 9.2, cedar);
      for (let x = -6.5; x < 7; x += 2.3) a.box(x, 1, 8.2, x + 1, 2, 9.1, "#c6af8b");
      a.box(-7.3, 2, 8.2, 7.6, 3, 9.1, "#b09372");
    }
  }
  if (lv >= 4) olive(a, style === 2 ? -8.8 : 8.6, -7, 5, 1, 23 + style);
  if (lv >= 5) {
    a.bed(-11.7, -7.2, -8.1, -4, "#78814b");
    cliffStone(a, style === 2 ? -5 : 10, style === 2 ? 8 : 3, 2.1, 2, land);
    meetingSeat(a, style === 2 ? -5 : 4, -6);
  }
}

function sacredGrove(a: TempleVoxels) {
  const { level: lv, ctx: c } = a;
  const style = c.variant;
  const tracks: readonly Point[][] = [
    [[0, 14], [-2.6, 9], [2, 1.5], [-.9, -4], [2.8, -10.7]],
    [[-5.4, 14], [-4, 5], [.5, 3], [4, -3], [4.3, -10.7]],
    [[3.6, 14], [4.7, 8], [-2.1, 3.4], [-2.8, -2.5], [-.9, -10]],
    [[0, 14], [1.4, 7.7], [0, 3], [-1.4, -3], [0, -10]],
  ];
  const layouts: readonly Point[][] = [
    [[-8, -3], [7.3, -8], [-8.1, 6.8], [7.8, 4.4], [1.6, -9.6]],
    [[-7.5, -6], [8.2, -3], [-8.5, 5], [7.5, 5.9], [-2.1, -9.8]],
    [[-8.8, -7.5], [6.5, 2], [-6, 8.3], [8.1, -6.7], [-8.9, -1.8]],
    [[-8.7, -2], [8.7, -2], [-7.8, -10], [7.8, -10], [-8.5, 7.8]],
  ];
  for (const [index, [x, z]] of layouts[style].entries()) {
    if (index >= 2 && lv < index) continue;
    const kind = style === 0 ? "birch" : style === 1 ? "autumn" : style === 2 && (index === 0 || index === 4) ? "pine" : "oak";
    const size = (index < 2 ? 1.1 : .8) + lv * .1;
    tree(c.v, a.x(x), 0, a.z(z), kind, size, 324 + index + style * 5);
  }
  if (lv >= 2) a.bed(-10.5, -9.7, -7.7, -7.3, "#6f8150");
  if (lv >= 3) trail(a, tracks[style], "#a69672");
  if (lv >= 4) {
    for (const [x, z] of [[-5.2, 10.8], [5.2, 10.8], [3.9, -9.7]]) {
      bush(c.v, a.x(x), 0, a.z(z), 1.2, style === 1 ? "goldDark" : "leafDark");
    }
  }
  if (lv >= 5) {
    if (style === 3) {
      // Clear center and low perimeter roots preserve a view straight through the opening.
      a.bed(-7.5, 2.3, -5.4, 4.8, "#829161");
      a.bed(5.4, 2.3, 7.5, 4.8, "#829161");
    } else {
      a.box(-4.7, 0, -6.1, 3.4, 1, -4.8, "#76634d");
      cliffStone(a, 7.4, 7.8, 2, 2, "#a1997f");
    }
  }
}

function nephiteBountiful(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const variant = ctx.variant;
  const h = 4 + a.rise;
  const wall = "#c7b395", roof = "#9d8b74", trim = "#decaab";
  const front = [-.7, .5, 1.6, 4.8][variant];
  if (variant === 3) {
    a.shell(-7.7, 0, -11.8, 7.7, 3, -6.4, wall);
    a.box(-7.7, 0, -6.4, -5.8, h + 2, front, wall);
    a.box(5.8, 0, -6.4, 7.7, h + 2, -.9, wall);
    a.box(-7.7, h + 1, -11.9, 7.7, h + 2, -6.4, roof);
    a.walk(0, -6.4, front, 7.2, "#c4ad8d");
  } else {
    a.shell(-8.1, 0, -10.6, 8.1, h + 2, front, wall);
    a.hip(-8.5, h + 2, -11.1, 8.5, front + .45, variant === 2 ? 4 : 2, roof, 2.3);
    a.frontWindow(0, .5, front, 4.4, 4, true, "#89745c");
  }
  if (variant === 0) {
    a.box(-10.8, 0, -3.2, 10.8, 3, 3.3, "#b19b7d");
    a.box(-9.9, 2, -.8, 9.9, 3, 3.4, trim);
    a.stairs(0, 3.9, 19.4, 3 + Number(lv >= 2) + Number(lv >= 4), trim);
  } else if (variant === 1 || variant === 3) {
    for (const x of [-10.6, 10.6]) {
      a.box(x - 1.85, 0, -7.8, x + 1.85, variant === 1 ? 4 + a.rise : 2, 10.5, wall);
      a.box(x - 2.05, variant === 1 ? 3 + a.rise : 1, -7.9, x + 2.05, variant === 1 ? 4 + a.rise : 2, 10.85, trim);
      if (variant === 1) a.box(x < 0 ? x - 1.7 : x - 4, 0, 8.2, x < 0 ? x + 4 : x + 1.7, 3, 10.5, wall);
    }
  }
  if (variant === 2) {
    cliffStone(a, -10.7, -2.9, 4.1, h + 2, shadowStone);
    cliffStone(a, 9.8, -4.5, 4.3, h + 2, stone);
    for (let n = 0; n < 3; n++) {
      a.box(-12.35 + n * 1.25, 0, 4.5 - n * 2.8, -.5 - n * 1.4, n + 2, 7.3 - n * 2.8, n % 2 ? sandstone : shadowStone);
    }
  }
  if (variant !== 0) a.stairs(0, front + 1, variant === 2 ? 4.7 : 8.5, 2 + Number(lv >= 2) + Number(lv >= 4), trim);
  if (lv >= 2) for (const x of [-8.3, 8.3]) a.box(x - .8, 0, front + .8, x + .8, 3, 11.8, trim);
  if (lv >= 3) {
    a.walk(0, front + 4.2, 16, variant === 0 ? 8 : 5.2, "#bdae90");
    if (variant !== 3) a.roofPiers([-6.1, -3.8, 3.8, 6.1], front, front + 1.4, h + 2, trim);
    else a.box(-4.3, 0, -9, 4.3, h, -7.3, trim);
  }
  if (lv >= 4) for (const x of [-10.7, 10.7]) a.box(x - 1.6, 0, 8.6, x + 1.6, 2, 11.5, trim);
  if (lv >= 5) {
    for (const x of [-11.3, 11.3]) a.cypress(x, 12.4, 4, "#718252");
    if (variant === 3) a.box(-6.4, h + 1, -5.4, -5.1, h + 2, 3.2, lightStone);
    else {
      const crown = h + (variant === 2 ? 6 : 4);
      a.box(-3.8, crown, -8.3, 3.8, crown + 2, -2.9, trim);
    }
  }
}

function nephiteNephi(a: TempleVoxels) {
  const { level: lv, ctx } = a;
  const variant = ctx.variant;
  const base = 5 + a.rise * 2 + Number(lv >= 4);
  const wall = "#aa936f", trim = "#cbbb9a", roof = "#83755d";
  const front = variant === 1 ? 3.4 : variant === 2 ? 2.4 : 5.2;
  for (let n = 0; n < base; n++) {
    const inset = Math.floor(n / 2);
    const half = (variant === 1 ? 10.4 : 11.7) - inset;
    a.box(-half, n, -11.8 + inset, half, n + 1, front - inset, n % 2 ? stone : wall);
  }
  a.shell(-4.7, base, -8.7, 4.7, base + 5 + a.rise, .2, wall);
  a.gable(-5.25, base + 5 + a.rise, -9.3, 5.25, .7, 3 + Number(lv >= 3), roof, trim);
  a.frontWindow(0, base, .2, 2.9, 4.2, false, "#6e5039");
  if (variant === 2) {
    for (const x of [-6.7, 6.7]) {
      a.box(x - 2.45, base - 2, -4.8, x + 2.45, base - 1, front + 1.1, wall);
      a.box(x - 2.45, 0, -.2, x + 2.45, base - 1, front + 1.1, wall);
      a.stairs(x, front + 1.4, 4.85, base - 1, "#d2b98c");
    }
    a.box(-2.2, 0, front - 1.1, 2.2, base - 1, front + 1.4, "#77614b");
  } else {
    a.stairs(0, front - Math.floor((base - 1) / 2), variant === 0 ? 5.6 : 4.7, base, trim);
  }
  if (variant === 1) {
    cliffStone(a, -9.9, -3.9, 4, base, shadowStone);
    cliffStone(a, 9.4, -5, 3.8, base + 1, shadowStone);
  }
  if (variant === 3) {
    for (const x of [-10.9, 10.9]) {
      a.box(x - 1.15, 0, 2.5, x + 1.15, 4, 13.6, wall);
      a.box(x - 1.4, 3, 2.5, x + 1.4, 4, 13.7, trim);
      a.box(x - 1.45, 0, 11.7, x + 1.45, 5, 13.85, wall);
    }
    for (const x of [-7.3, 7.3]) {
      a.box(x - 3.9, 0, 12.35, x + 3.9, 3, 13.7, wall);
      a.box(x - 4, 2, 12.15, x + 4, 3, 13.85, trim);
    }
  }
  if (lv >= 2) {
    for (const x of [-5.6, 5.6]) a.box(x - .65, base - 1, -1, x + .65, base + 2, .7, trim);
    a.walk(0, front + 3.4, 16, variant === 2 ? 7.8 : 5, "#b9a481");
  }
  if (lv >= 3) {
    for (const x of [-3.4, 3.4]) a.frontWindow(x, base + 1, .2, 1.1, 2, false, "#86694b");
    a.box(-4.9, base + 3, -.1, 4.9, base + 4, .7, trim);
  }
  if (lv >= 4) for (const x of [-8.1, 8.1]) a.box(x - 1.2, 0, 6.8, x + 1.2, 2, 9.4, stone);
  if (lv >= 5) {
    for (const x of [-10.1, 10.1]) a.cypress(x, 13, 4, "#737e51");
    a.box(-2.4, base + 7 + a.rise, -6.7, 2.4, base + 9 + a.rise, -2.1, "#ad9671");
  }
}

export function sacredSite(c: Ctx, form: string) {
  if (form === "summit") {
    mountSinai(c);
    return;
  }
  const a = new TempleVoxels(c);
  switch (form) {
    case "pavilion": return tabernacle(a);
    case "exhibit": return covenantArk(a);
    case "pillars": return solomon(a);
    case "olives": return gethsemane(a);
    case "grove": return sacredGrove(a);
    case "tombGarden": return rockCutTomb(a);
    case "shore": return galilee(a);
    case "broadSteps": return nephiteBountiful(a);
    case "steepSteps": return nephiteNephi(a);
  }
}
