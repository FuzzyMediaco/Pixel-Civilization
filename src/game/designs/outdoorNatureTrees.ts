import { PixelVox, type Ctx } from "./kit";
import { branch, GREEN, lobe, polar, stroke, swayingTip, TURN, type PlantInk, type Point } from "./outdoorNatureKit";

const bark = "woodDark";
const willowInk: PlantInk = ["#46693d", "#739849", "#a2ad57"];
const birchInk: PlantInk = ["#607b42", "#92ad5b", "#bac67a"];
const mapleInk: PlantInk = ["#3c6339", "#658e3c", "#9eb752"];
const fallMaple: PlantInk = ["#9c4e31", "#c97035", "#e8aa4a"];
const cherryInk: PlantInk = ["#ad657f", "#e092ac", "#facbd4"];
const aspenInk: PlantInk = ["#9c722e", "#cfa03c", "#f2c96a"];
const spruceInk: PlantInk = ["#365c58", "#537c74", "#80a899"];

function rootFlare(c: Ctx, at: Point, arms: number, reach: number, color = bark) {
  for (let n = 0; n < arms; n++) {
    const angle = .42 + n * TURN / arms;
    stroke(c.v, [at[0], 1, at[2]], polar(at[0], 0, at[2], angle, reach + (n % 3 - 1) * .5), color);
  }
}

function willowCurtain(c: Ctx, top: Point, angle: number, spread: number, drop: number, density: number) {
  const { v, lv } = c;
  const end = polar(top[0], top[1] - 1, top[2], angle, spread);
  stroke(v, top, end, bark);
  lobe(v, end, 1.6 + lv * .11, .78 + lv * .07, 1.7 + lv * .12, willowInk, density);
  for (let i = 0; i < density; i++) {
    const lean = angle + .8 * (i - (density - 1) / 2);
    const drape = polar(end[0], end[1], end[2], lean, .89);
    const tipY = Math.max(2, drape[1] - drop + (i % 3) * 1.24);
    const elbow = polar(drape[0], tipY + (drape[1] - tipY) * .57, drape[2], lean, .66);
    const tip = polar(drape[0], tipY, drape[2], lean + .8, .57);
    branch(v, [drape, elbow, tip], i % 2 ? willowInk[0] : willowInk[1]);
    if (lv === 5 && i === 0 && c.rotors.length < 2 && Math.abs(tip[0]) <= 6 && Math.abs(tip[2]) <= 6) {
      swayingTip(c, [Math.round(tip[0]), Math.round(tip[1]) - 1, Math.round(tip[2])], willowInk[1], angle / TURN);
    }
  }
}

export function weepingWillow(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 7 + lv * 2;
  const fronds = 4 + Math.floor(lv / 2);
  if (variant === 0) {
    const top: Point = [1.82 + lv * .30, h, -1];
    branch(v, [[-3, 0, 1], [-2, Math.floor(h * .45), 0], [0, h - 2, -1], top], bark, lv >= 3);
    for (let i = 0; i < fronds; i++) willowCurtain(c, top, i * TURN / fronds, 1.9 + (i > 1 ? 1.1 : .1), 2 + lv, 2 + Number(lv >= 3));
    if (lv >= 3) rootFlare(c, [-3, 0, 1], 4, 2.3);
    return;
  }
  if (variant === 1) {
    const tops: Point[] = [[-2.8, h, -1], [2.5, h - 2, 1.5]];
    for (const [idx, top] of tops.entries()) {
      branch(v, [[0, 0, 0], [0, h * .35, 0], [top[0] * .65, h - 5 - idx, top[2]], top], bark, lv >= 4);
      for (let n = 0; n < 3 + Number(lv >= 3); n++) {
        willowCurtain(c, top, idx * Math.PI + n * TURN / 4, 1.45 + n * .2, 2 + lv, 2);
      }
    }
    if (lv >= 3) rootFlare(c, [0, 0, 0], 5, 2.6);
    return;
  }
  if (variant === 2) {
    const top: Point = [0, h - 2, 0];
    branch(v, [[0, 0, 0], [-1, h * .52, 0], top], bark, true);
    for (let i = 0; i < fronds + 2; i++) willowCurtain(c, top, .3 + i * TURN / (fronds + 2), 2.65 + lv * .28, 2 + lv, 3);
    if (lv >= 3) rootFlare(c, [0, 0, 0], 5, 2.6);
    return;
  }
  for (let y = 0; y < 4 + lv; y++) {
    const r = y <= 2 ? 2 : 1.25;
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 1; z++) {
      if (x * x + z * z > r * r + .7 || (y > 0 && y <= 4 && x === 0 && z >= 0)) continue;
      v.put(x, y, z, x + z + y === 0 ? "oak" : bark);
    }
  }
  const crooked: Point[] = [[-2, h - 3, 2], [3, h, -2], [2, h - 4, 2]];
  for (let i = 0; i < (lv >= 3 ? 3 : 2); i++) {
    const top = crooked[i];
    branch(v, [[0, 3 + lv, -1], [i === 1 ? 1 : -1, top[1] - 3, 0], top], bark);
    for (let n = 0; n < 3; n++) willowCurtain(c, top, i * 1.2 + n * TURN / 3, 1.1 + lv * .13, 2 + lv, 2);
  }
  if (lv >= 3) rootFlare(c, [0, 0, -1], 5, 3);
}

function whiteTrunk(c: Ctx, at: Point, tip: Point, birch: boolean) {
  const trunk = birch ? "#e8e5d6" : "#ebdec5";
  const mark = birch ? "#484b43" : "#796e51";
  const elbow: Point = [at[0] * .6 + tip[0] * .4, tip[1] * .57, at[2] * .65 + tip[2] * .35];
  branch(c.v, [at, elbow, tip], trunk, c.lv >= 4 && at[0] === 0);
  for (let y = 1; y < tip[1]; y++) {
    const first = y < elbow[1], a = first ? at : elbow, b = first ? elbow : tip;
    const t = (y - a[1]) / (b[1] - a[1]);
    if ((y + Math.round(at[0])) % (birch ? 3 : 5) === 1) {
      const x = Math.round(a[0] + (b[0] - a[0]) * t);
      const z = Math.round(a[2] + (b[2] - a[2]) * t);
      c.v.put(x, y, z, mark);
      if (birch && c.lv >= 3 && y % 2 && x + 1 <= 6) c.v.put(x + 1, y, z, "#beb8a4");
    }
  }
  return elbow;
}

export function silverBirch(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 8 + 2 * lv;
  const stems: readonly (readonly [Point, Point])[][] = [
    [[[0, 0, 0], [0, h + 1, 0]]],
    [[[-1, 0, 1], [-3, h, 2]], [[1, 0, -1], [2, h - 2, -1]]],
    [[[-2, 0, 1], [-3, h - 2, 2]], [[0, 0, -2], [0, h, -3]], [[2, 0, 1], [3, h - 3, 1]]],
    [[[-3, 0, 1], [3.4, h - 1, 0]]],
  ];
  for (const [i, [at, tip]] of stems[variant].entries()) {
    const elbow = whiteTrunk(c, at, tip, true);
    const sprigs = 3 + Number(lv >= 2) + Number(lv >= 4);
    for (let s = 0; s < sprigs; s++) {
      const angle = i * 1.8 + s * 2.4;
      const reach = variant === 3 ? 2.2 : 1.3 + lv * .16;
      const y = tip[1] - 1.2 - (s % 3) * 1.55;
      const branchTip = polar(tip[0] - (variant === 3 ? 1 : 0), y, tip[2], angle, reach);
      stroke(v, s % 3 === 0 ? elbow : [tip[0] * .9 + at[0] * .10, y - 2, tip[2]], branchTip, "#a5a294");
      lobe(v, branchTip, 1.35 + lv * .13, 1.55 + lv * .08, 1.3 + lv * .14, birchInk, s + i);
    }
    lobe(v, tip, 1.7, 1.75 + lv * .12, 1.55, birchInk, i);
  }
}

function mapleScaffold(c: Ctx, at: Point, head: Point, arms: readonly (readonly [number, number, number])[], ink: PlantInk, radius: number, flat = false) {
  const { v, lv } = c;
  const split: Point = [at[0] * .4 + head[0] * .6, Math.max(2, head[1] * .55), at[2] * .4 + head[2] * .6];
  branch(v, [at, split, head], bark, lv >= 3 || !flat);
  lobe(v, head, radius * 1.07, flat ? .79 : 1.62 + lv * .10, radius * .9, ink, 3);
  for (const [i, [dx, dy, dz]] of arms.entries()) {
    const end: Point = [head[0] + dx, head[1] + dy, head[2] + dz];
    const elbow: Point = [end[0] * .72 + at[0] * .28, Math.max(1, end[1] - 2.1), end[2] * .72 + at[2] * .28];
    branch(v, [split, elbow, end], bark);
    lobe(v, end, radius, flat ? 1.05 : 1.35 + lv * .15, radius * .9, ink, i);
  }
}

export function sugarMaple(c: Ctx) {
  const { lv, variant } = c;
  const height = 7 + lv * 2;
  const spread = 1.4 + lv * .48;
  const r = 1.55 + lv * .15;
  if (variant === 0) {
    const number = 3 + (lv >= 2 ? 2 : 0) + Number(lv >= 3);
    const radial = Array.from({ length: number }, (_, i) => {
      const a = i * TURN / number;
      return [Math.cos(a) * spread, -1.8 + (i % 2) * .7, Math.sin(a) * spread] as const;
    });
    mapleScaffold(c, [0, 0, 0], [0, height, 0], radial, mapleInk, r + .35);
  } else if (variant === 1) {
    const arms = [[-1.3, -1.2, 1.8], [.5, -2, -2.2], [-1, .6, -1.1], [0, -3, 2.2]] as const;
    mapleScaffold(c, [0, 0, 0], [-2.2, height, 0], arms.slice(0, lv >= 4 ? 4 : lv >= 2 ? 3 : 2), mapleInk, r);
    const right = [[1.6, -.5, -1.1], [1.1, -1, 1.8], [.4, 1.5, 1.1]] as const;
    mapleScaffold(c, [0, 0, 0], [2.65, height - 2, -.8], right.slice(0, lv >= 3 ? 3 : 2), mapleInk, r);
  } else if (variant === 2) {
    const limbs = [[-3.6, -2, -1], [-.5, 0, -2], [2, -1, 2.3], [3.6, -3, .6], [-3, -4, 2.1], [0, -4, 3.5]] as const;
    mapleScaffold(c, [-2, 0, 1], [.3, height - 1, -.6], limbs.slice(0, Math.min(limbs.length, 2 + lv)), fallMaple, r + .4);
  } else {
    const limbs = [[2.35, -2, 1.5], [-1.8, -2, -1.1], [-1.4, -2, 2.1], [1.25, -.5, -2.4], [1.2, -.7, 2.2]] as const;
    mapleScaffold(c, [0, 0, 1], [0, height + 4, 0], limbs.slice(0, Math.min(limbs.length, lv + 1)), mapleInk, r + .52);
  }
  if (lv >= 4) rootFlare(c, [variant === 2 ? -2 : 0, 0, variant >= 2 ? 1 : 0], 5, variant === 3 ? 3.4 : 2.7);
}

export function japaneseMaple(c: Ctx) {
  const { v, lv, variant } = c;
  const red: PlantInk = ["#6c382f", "#ad4941", "#db7652"];
  const coral: PlantInk = ["#864626", "#c26844", "#e99b6c"];
  const h = 4 + Math.floor(lv * 1.25);
  if (variant === 0) {
    const ends = [[-2.6, -1, .3], [2.5, -1, 1], [1.5, -1.7, -2.2], [-1.5, -2.3, 2.05], [2.8, -2.6, 1.8], [0, -2.5, -3.25]] as const;
    mapleScaffold(c, [0, 0, 1], [0, h, 0], ends.slice(0, lv + 1), coral, 1.45 + lv * .20, true);
    if (lv >= 4) stroke(v, [2, h - 1, 1], [4, h - 3, 2], coral[1]);
  } else if (variant === 1) {
    const ends = [[-1.3, -3, 0], [1.6, -1.5, .8], [0, -.3, -1.65], [.6, -4.3, 2], [-1.8, -1.1, .65]] as const;
    mapleScaffold(c, [0, 0, 0], [.3, h + 4, 0], ends.slice(0, Math.min(ends.length, lv + 1)), red, 1.32 + lv * .09, true);
  } else if (variant === 2) {
    for (let i = 0; i < 3; i++) {
      const x = i * 2.6 - 2.8;
      const arms = [[x * .33, -1.5, -.65], [1.35, 0, -1.27]] as const;
      mapleScaffold(c, [x * .33, 0, 1], [x, h - i * .65, i % 2 ? -1 : 1], arms.slice(0, lv >= 2 ? 2 : 1), i % 2 ? red : coral, 1.3 + lv * .12, true);
    }
  } else {
    const top: Point = [1.8, h + 1, 0];
    branch(v, [[-2, 0, 1], [0, 2.8, .5], [-1, 4, 0], top], bark, lv >= 4);
    lobe(v, top, 2.1 + .18 * lv, 1.04, 1.8 + .1 * lv, red, 3);
    stroke(v, [-1, 4, 0], [-3.8, h - 1, 1], bark);
    lobe(v, [-3.8, h - 1, 1], 1.45 + lv * .12, .88, 1.8, coral, 2);
    if (lv >= 2) {
      stroke(v, [0, h, 0], [4.2, h - .3, 1.5], bark);
      lobe(v, [4.2, h - .3, 1.5], 1.55, .98, 1.25 + lv * .12, red, 5);
    }
    if (lv >= 4) {
      stroke(v, [1.8, h, 0], [2.8, h + 2, -2], bark);
      lobe(v, [2.8, h + 2, -2], 1.42, 1.02, 1.7, red, 7);
    }
  }
  if (lv === 5 && variant !== 2) rootFlare(c, [variant === 3 ? -2 : 0, 0, variant % 2 === 1 ? 0 : 1], 3, 1.9);
}

function palmFrond(c: Ctx, origin: Point, angle: number, extent: number, rise: number, drop: number, index: number) {
  const { v, lv } = c;
  const mid = polar(origin[0], origin[1] + rise, origin[2], angle, extent * .43);
  const bend = polar(origin[0], origin[1] + rise * .55, origin[2], angle, extent * .72);
  const end = polar(origin[0], origin[1] - drop, origin[2], angle, extent);
  branch(v, [origin, mid, bend, end], "#639b51");
  for (let i = 1; i <= 3 + Number(lv >= 4); i++) {
    const t = i / 5;
    const y = origin[1] + Math.sin(t * Math.PI) * rise - drop * t * t;
    const at = polar(origin[0], y, origin[2], angle, extent * t);
    const width = (i === 2 ? 1.55 : 1.05) + lv * .10;
    for (const side of [-1, 1]) {
      stroke(v, at, polar(at[0], y - 1.2, at[2], angle + side * .62, width), side === 1 ? "#88ac58" : "leafDark");
    }
  }
  if (lv === 5 && index % 3 === 1 && c.rotors.length < 2 && Math.abs(end[0]) <= 6 && Math.abs(end[2]) <= 6) {
    swayingTip(c, end, "#7aa257", index * .16);
  }
}

export function coastalPalm(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 7 + lv * 2;
  const forms: readonly (readonly [Point, Point, Point])[][] = [
    [[[-3, 0, 0], [-2, h * .52, .2], [1.1, h, 0]]],
    [[[-3.5, 0, 1], [-3, h * .47, 1], [-2.2, h, 1]], [[2.5, 0, -2], [2, h * .44, -2], [2.1, h - 4, -1.5]]],
    [[[0, 0, 0], [0, h * .60, .3], [0, h + 4, 0]]],
    [[[-3.6, 0, 0], [-2, h * .52, -1], [.2, h - 1, -1]]],
  ];
  const crownSize = variant === 1 ? 2.45 + lv * .20 : 2.9 + lv * .36;
  for (const [p, [a, b, top]] of forms[variant].entries()) {
    branch(v, [a, b, top], "#877453", lv >= 4);
    for (let y = 2; y < top[1]; y += 3) {
      const from = y < b[1] ? a : b, to = y < b[1] ? b : top;
      const t = (y - from[1]) / (to[1] - from[1]);
      v.put(from[0] + (to[0] - from[0]) * t, y, from[2] + (to[2] - from[2]) * t, "#5c523d");
    }
    const count = 5 + Math.floor(lv / 2);
    for (let i = 0; i < count; i++) {
      const a = variant === 3 ? -.85 + i * 1.72 / (count - 1) : .5 * p + i * TURN / count;
      const extent = crownSize + (i % 3) * .19 - p * .36;
      palmFrond(c, top, a, extent, variant === 3 ? 1.4 : 2.15, 1 + (i % 3) * .72, i);
    }
    if (lv >= 3) for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0]]) {
      v.put(Math.round(top[0]) + dx, Math.round(top[1]) - 1, Math.round(top[2]) + dz, "#b0804d");
    }
  }
}

function petalDrift(c: Ctx, at: Point, count: number) {
  for (let n = 0; n < count; n++) {
    const vox = new PixelVox(c.v.seed);
    vox.put(0, 0, 0, n ? "#facad6" : "#f1abc0");
    c.addRotor({
      vox, pivot: [...at], axis: "y", speed: .22,
      path: {
        period: 5.2, offset: n * .42, hideAtRest: true, linear: true,
        keys: [[0, 0, 0, 0, 0], [.17, 0, -1, 0, 1], [.44, 1.3, -3.5, -.75, 1], [.72, -.4, -6.7, .9, 1], [.9, .7, -8, 1, 0]],
      },
    });
  }
}

export function cherryBlossom(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 6 + lv * 1.18;
  if (variant === 0) {
    branch(v, [[0, 0, 0], [0, h / 2, 0], [-.5, h, -.3]], bark, lv >= 3);
    const count = lv >= 3 ? 6 : lv + 2;
    for (let i = 0; i < count; i++) {
      const angle = i * TURN / count;
      const end = polar(0, h + (i % 2) * 1.25, 0, angle, 1.65 + lv * .43);
      branch(v, [[0, h * .51, 0], polar(0, h - 1, 0, angle, .95), end], bark);
      lobe(v, end, 1.55 + lv * .10, 1.1 + lv * .16, 1.65 + lv * .11, cherryInk, i);
    }
  } else if (variant === 1) {
    branch(v, [[0, 0, 0], [-1, h * .60, 0], [0, h + 2, 0]], bark, lv >= 4);
    for (let i = 0; i < 5 + Number(lv >= 3); i++) {
      const angle = i * TURN / (5 + Number(lv >= 3));
      const at = polar(0, h + 1, 0, angle, 1.8 + lv * .38);
      const droop = polar(0, h - 1.2 - lv * .36, 0, angle, 3 + lv * .29);
      branch(v, [[0, h + 1.7, 0], at, droop], bark);
      lobe(v, at, 1.65, 1.05, 1.56, cherryInk, i);
      lobe(v, droop, 1.1, 1.03 + lv * .16, 1.0, cherryInk, i + 2);
    }
  } else if (variant === 2) {
    for (let i = 0; i < 2; i++) {
      const x = i ? 2.85 : -2.75, z = i ? -1 : 1;
      const arms = [[-.8, .2, -1.5], [1.05, -.6, 1.5], [0, -1.5, 1.9]] as const;
      mapleScaffold(c, [x * .42, 0, z * .5], [x, h - i * 1.5, z], arms.slice(0, lv >= 3 ? 3 : 2), cherryInk, 1.3 + lv * .17);
    }
  } else {
    const limbs = [[-3.9, -1.2, .6], [1.8, .5, -2.3], [3.8, -1.6, 1.45], [-.8, -.2, 2.8], [-3.4, -3.1, -.8], [1.7, 1.6, .1]] as const;
    mapleScaffold(c, [-2, 0, 1], [0, h - .5, -1], limbs.slice(0, 2 + Math.min(4, lv)), cherryInk, 1.5 + lv * .19);
    if (lv >= 3) rootFlare(c, [-2, 0, 1], 4, 2.2);
  }
  if (lv >= 4) petalDrift(c, [0, h - 1, 1], lv === 5 ? 2 : 1);
}

export function blueSpruce(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 9 + lv * 2 + (variant === 0 ? 2 : 0);
  const lean = variant === 3 ? 2.1 + lv * .32 : 0;
  const top: Point = [lean, h, variant === 3 ? -1 : 0];
  branch(v, [[variant === 3 ? -2 : 0, 0, 0], [lean * .13, h * .63, 0], top], bark, lv >= 4);
  const tiers = 3 + Math.floor(lv * .82);
  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1);
    const y = h - 1 - i * 2;
    const x = lean * (1 - t) + (variant === 3 ? -.9 * t : 0);
    const arms = 4 + Number(variant !== 0 && t > .45);
    const reach = .75 + t * (variant === 1 ? 4.25 + lv * .29 : 2.75 + lv * .34);
    for (let k = 0; k < arms; k++) {
      const a = k * TURN / arms + (i % 2) * .59;
      const length = reach * (variant === 3 ? (k % 3 === 0 ? .63 : 1.14) : 1);
      const end = polar(x, y - Math.floor(t * 1.9), 0, a, length);
      const elbow = polar(x, y - .25, 0, a, length * .58);
      branch(v, [[x, y, 0], elbow, end], spruceInk[1]);
      const full = .82 + t * .68;
      lobe(v, elbow, full, .62 + t * .37, full, spruceInk, i + k * 3);
      if (lv >= 3 && i >= 2) {
        stroke(v, elbow, polar(elbow[0], elbow[1] - .68, elbow[2], a + (k % 2 ? .95 : -.95), 1.17), spruceInk[2]);
      }
    }
  }
  lobe(v, top, .96, 1.54, .96, spruceInk, 0);
  if (variant === 2) {
    const fork: Point = [3.05, h - 1, -.36];
    branch(v, [[0, h - 8, 0], [2.1, h - 5, -.65], fork], bark);
    for (let j = 0; j < 3 + Number(lv >= 4); j++) {
      lobe(v, [fork[0], fork[1] - j, fork[2]], 1.0 + .31 * j, 1.05, 1.1 + .20 * j, spruceInk, j);
    }
  }
}

export function goldenAspen(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 8 + lv * 2;
  const groups: readonly (readonly [Point, Point])[][] = [
    [[[-2, 0, 1], [-2.2, h - 2, 1]], [[0, 0, -2], [.1, h, -2.3]], [[2, 0, 1], [2.4, h - 4, 1.5]]],
    [[[0, 0, 0], [.2, h + 3, -.2]]],
    [[[-3, 0, 1], [-4.2, h - 3, 0]], [[-1, 0, -1], [-.3, h, -3.4]], [[1, 0, 2], [3.7, h - 1, 1]], [[-1, 0, 3], [-2.7, h - 5, 4.1]]],
    [[[-.6, 0, 0], [-3.8, h - 4, 1.1]], [[.6, 0, 0], [3.75, h - 3, -.9]], [[0, 0, 1], [.9, h - 1, 1.3]]],
  ];
  const stems = groups[variant].slice(0, variant === 2 && lv <= 3 ? 3 : undefined);
  for (const [n, [a, head]] of stems.entries()) {
    const elbow = whiteTrunk(c, a, head, false);
    const r = variant === 1 ? 1.72 + lv * .10 : 1.15 + lv * .13;
    lobe(v, head, r, 2.0 + lv * .27, r, aspenInk, n);
    for (let j = 0; j < 2 + Number(lv >= 3) + Number(lv >= 5); j++) {
      const angle = n * 2.4 + j * 2.2;
      const tip = polar(head[0], head[1] - 1.0 - j % 3 * 1.5, head[2], angle, 1.03 + (variant === 1 ? .42 : .06));
      stroke(v, elbow, tip, "#bbae92");
      lobe(v, tip, r * .75, 1.1 + lv * .12, r * .79, aspenInk, n + j);
      if (lv >= 4 && n === 0 && j === 1) swayingTip(c, [tip[0], tip[1] - 1, tip[2]], aspenInk[2]);
    }
  }
}

function yuccaHead(v: PixelVox, at: Point, reach: number, rays: number, seed: number) {
  v.put(at[0], at[1], at[2], "leafDark");
  for (let n = 0; n < rays; n++) {
    const angle = n * TURN / rays + seed;
    const middle = polar(at[0], at[1] + .9, at[2], angle, reach * .52);
    const tip = polar(at[0], at[1] + (n % 3 === 0 ? 1.64 : .22), at[2], angle, reach);
    branch(v, [at, middle, tip], n % 3 === 0 ? "#98a255" : "#718445");
  }
  stroke(v, at, [at[0], at[1] + 2, at[2]], "#8f9a52");
}

export function joshuaTree(c: Ctx) {
  const { v, lv, variant } = c;
  const h = 4 + lv * 1.35;
  const trunkInk = "#716450";
  const branchPlans: readonly (readonly (readonly Point[])[])[] = [
    [[[-1, 0, 0], [-1, h * .47, 0], [-2.65, h, .6]], [[-1, h * .47, 0], [1, h * .73, -.5], [2.5, h + 1, -.6]], [[1, h * .73, -.5], [2, h * .56, 1.6], [3.2, h - 1, 2.4]]],
    [[[0, 0, 0], [0, h * .44, 0], [0, h + 2, -1]], [[0, h * .44, 0], [-3, h * .53, 1], [-3, h - .3, 1]], [[0, h * .44, 0], [3, h * .62, 1], [3.5, h + .7, 1]]],
    [[[-3, 0, 1], [-2, h * .50, 1], [1, h * .67, .7], [4.1, h * .72, -.75]], [[-2, h * .5, 1], [-2, h * .83, -.9], [-.5, h + .3, -1.7]], [[1, h * .67, .7], [2.2, h + .4, 1.4]]],
    [[[-3, 0, -1], [-3, h * .39, -1], [-2.6, h - 1.4, -1.8]], [[1, 0, 0], [1.3, h * .60, .5], [3.2, h, 0]], [[1.3, h * .6, .5], [1.8, h * .52, 2.2], [1.7, h - 2, 3]], [[-3, h * .39, -1], [-1.8, h - 1, -.15]]],
  ];
  const count = variant === 3 ? (lv >= 4 ? 4 : 3) : lv >= 3 || variant === 1 ? 3 : 2;
  for (const [i, path] of branchPlans[variant].slice(0, count).entries()) {
    branch(v, path, i % 2 ? "#837561" : trunkInk, lv >= 3 && i === 0);
    yuccaHead(v, path.at(-1)!, 1.25 + lv * .20, 5 + Math.floor(lv * .65), i * .7);
  }
  if (lv >= 4) rootFlare(c, branchPlans[variant][0][0], 3, 2, trunkInk);
}

export function bambooGrove(c: Ctx) {
  const { v, lv, variant } = c;
  const positions = [
    [[-3, -1], [2, 0], [-1, 3], [1, -3], [-3, 2], [3, 3], [3, -3], [-4, -3]],
    [[-2, 0], [-1, -1], [1, 1], [2, 0], [0, 2], [0, -2], [2, -1], [-2, 2], [2, 2]],
    [[-2, -3], [0, 0], [1, 3], [-3, 2], [2, -1], [3, 2], [-1, 1], [1, -2]],
    [[-2, -.5], [2, 0], [0, -3], [0, 3], [-3.55, -2], [3.15, 2]],
  ][variant];
  const caneInk = ["#d5ad5e", "#7e9e4c", "#454139", "#829b5b"][variant];
  const nodeInk = ["#a48048", "#537744", "#71634d", "#536f3a"][variant];
  const mainCount = Math.min(positions.length, [2, 4, 5, 3][variant] + lv - 1);
  const modeHeight = [11, 5, 10, 13][variant];
  for (let i = 0; i < mainCount; i++) {
    const [x, z] = positions[i];
    const h = modeHeight + lv - (i > mainCount * .7 ? 3 + i % 3 : i % 3);
    const lean = variant === 1 ? Math.sign(x || 1) * (1.05 + lv * .2) : lv >= 4 ? Math.sign(x || 1) * .75 : 0;
    let previous: Point = [x, 0, z];
    for (let y = 0; y <= h; y++) {
      const now: Point = [x + lean * (y / h) ** 2, y, z + (variant === 1 ? .3 * (i % 2) * y / h : 0)];
      const node = y % (variant === 3 ? 4 : 3) === 2;
      stroke(v, previous, now, node ? nodeInk : caneInk, variant === 3 && i < 3 && y < h - 2);
      previous = now;
    }
    for (let n = 0; n < Math.min(5, lv + 1); n++) {
      const y = h - n * (variant === 1 ? 1 : 2);
      if (y < h * .42) break;
      const x0 = x + lean * (y / h) ** 2;
      const angle = i * 1.32 + n * 2.4;
      const reach = (variant === 3 ? 2.5 : 1.6) + lv * .13;
      const first = polar(x0, y + .6, z, angle, reach * .56);
      const end = polar(x0, y + .9, z, angle, reach);
      branch(v, [[x0, y, z], first, end], GREEN[1]);
      if (lv >= 2) for (const side of [-1, 1]) {
        stroke(v, first, polar(first[0], first[1] + .65 * side, first[2], angle + side * .85, 1.22), side > 0 ? GREEN[2] : GREEN[0]);
      }
    }
  }
}
