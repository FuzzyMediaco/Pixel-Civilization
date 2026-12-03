import { disc } from "./commerceKit";
import { PixelVox, type Ctx } from "./kit";
import { branch, GREEN, lobe, polar, stroke, TURN, type PlantInk, type Point } from "./outdoorNatureKit";

const cactusInk: PlantInk = ["#406648", "#659457", "#a1b474"];
const padInk: PlantInk = ["#465f3a", "#678743", "#95a957"];
const agaveInk: PlantInk = ["#3b6a67", "#6c9d88", "#b1c3a1"];
const fernInk: PlantInk = ["#385a38", "#5a8b41", "#9db85c"];
const reedInk: PlantInk = ["#4b603a", "#738747", "#a5a05b"];

function saguaroStem(v: PixelVox, x: number, z: number, h: number, wide: boolean) {
  const r = wide ? 1.55 : 1.07;
  for (let y = 0; y <= h; y++) {
    const radius = y === h ? Math.max(.75, r * .67) : r;
    disc(v, x + .5, z + .5, y, y + 1, radius, (_x, _y, _z, d, a) =>
      y === h || d > 1.1 ? cactusInk[2] : Math.cos(a * 4) > .55 && d > .4 ? cactusInk[0] : cactusInk[1]);
  }
}

function cactusArm(v: PixelVox, x: number, z: number, y: number, side: number, reach: number, height: number, around = 0) {
  const bend: Point = [x + side * (reach - .8), y - 1, z + around];
  const erect: Point = [x + side * reach, y + .7, z + around];
  const tip: Point = [erect[0], y + height, erect[2]];
  branch(v, [[x, y + .22, z], bend, erect, tip], cactusInk[1]);
  stroke(v, [erect[0] - side, erect[1] + .9, erect[2]], [tip[0] - side, tip[1] - 1, tip[2]], cactusInk[0]);
  v.put(tip[0], tip[1], tip[2], cactusInk[2]);
}

export function saguaroCactus(c: Ctx) {
  const { v, lv, variant } = c;
  if (variant === 0) {
    const h = 5 + lv * 2;
    saguaroStem(v, 0, 0, h, lv >= 3);
    cactusArm(v, 0, 0, h * .47, -1, lv >= 4 ? 3.3 : 2.3, 1.6 + lv * .35);
    if (lv >= 2) cactusArm(v, 0, 0, h * .55, 1, 2.7 + lv * .16, 1 + lv * .52, 1);
    if (lv >= 4) cactusArm(v, 0, 0, h * .28, 1, 2.2, 1.7 + lv * .31, -1);
  } else if (variant === 1) {
    const h = 8 + lv * 2;
    saguaroStem(v, -.5, 0, h, false);
    if (lv >= 2) cactusArm(v, -.5, 0, h * .32, 1, 2.5 + lv * .22, 2.25 + lv * .26);
    if (lv >= 4) cactusArm(v, -.5, 0, h * .68, -1, 2, 1.1 + lv * .15, -1);
    if (lv === 5) cactusArm(v, -.5, 0, h * .19, 1, 2.35, 1.65, 2);
  } else if (variant === 2) {
    const h = 6 + lv * 2;
    saguaroStem(v, 0, -1, h, true);
    cactusArm(v, 0, -1, h * .32, -1, 3.3 + lv * .14, 2.0 + lv * .46, 1);
    cactusArm(v, 0, -1, h * .57, 1, 2.45 + lv * .26, 2.5 + lv * .25, .6);
    if (lv >= 2) cactusArm(v, 0, -1, h * .65, -1, 2.15, 1.8 + lv * .22, -1);
    if (lv >= 3) cactusArm(v, 0, -1, h * .24, 1, 4.1 + lv * .18, 1.6 + lv * .52, 1);
    if (lv === 5) cactusArm(v, 0, -1, h * .75, 1, 1.75, 1.65, -1);
  } else {
    const h = 5 + lv * 2;
    saguaroStem(v, -1, -1, h, lv >= 4);
    saguaroStem(v, 3, -.7, 2 + lv, false);
    saguaroStem(v, 1.7, 3, 1 + lv, false);
    if (lv >= 2) cactusArm(v, -1, -1, h * .58, 1, 2.3, 1.5 + lv * .25, -1);
    if (lv >= 3) cactusArm(v, -1, -1, h * .33, -1, 2.9, 1.5 + lv * .31, .3);
    if (lv >= 4) cactusArm(v, 3, -.7, h * .28, 1, 1.6, 2, .25);
  }
}

type Pad = readonly [x: number, y: number, z: number, angle: number, size: number];
function ovalPad(v: PixelVox, [x, y, z, angle, size]: Pad, fruit: boolean, ripe: string, rounded = false) {
  const low = Math.max(0, Math.ceil(y - size * 1.23));
  const high = Math.floor(y + size * 1.23);
  const reach = Math.ceil(size + 1);
  const sin = Math.sin(angle), cos = Math.cos(angle);
  for (let yy = low; yy <= high; yy++) for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
    const u = dx * cos + dz * sin, w = -dx * sin + dz * cos;
    const edge = (u / size) ** 2 + (w / (rounded ? size * .66 : .92)) ** 2 + ((yy - y) / (size * 1.27)) ** 2;
    if (edge > 1.12) continue;
    const light = edge > .65 ? padInk[2] : padInk[1];
    v.put(x + dx, yy, z + dz, (dx * dx + yy + dz * dz) % 7 === 1 ? "#c0bc83" : w < -.4 ? padInk[0] : light);
  }
  if (fruit) {
    v.put(x, high + 1, z, ripe);
    if (size >= 1.45) stroke(v, [x, high, z], [x + cos * .84, high, z + sin * .84], ripe);
  }
}

export function pricklyPear(c: Ctx) {
  const { v, lv, variant } = c;
  const plans: readonly (readonly Pad[])[] = [
    [[0, 1, 0, .1, 1.8], [-1.8, 1.8, .6, -.35, 1.45], [1.7, 1.8, -.5, .5, 1.5], [3.5, 2, 1, .15, 1.3], [-3.5, 1.4, -1.1, -.55, 1.52], [0, 1.9, 2.35, 1.4, 1.65], [4.65, 1.2, -1.3, .8, 1.14]],
    [[0, 1, 0, -.25, 1.62], [-1.4, 3.6, 0, -.75, 1.48], [1.1, 3.8, 0, .48, 1.4], [1.2, 6, .35, .68, 1.36], [-1.6, 6.2, -.7, -.1, 1.41], [-2.3, 1.7, .6, 1, 1.45], [3.2, 4.25, .65, -.53, 1.38]],
    [[0, 1, 0, 0, 1.57], [-1.35, 2.0, 1, .76, 1.43], [1.23, 2.1, -.9, -.39, 1.4], [-2.35, 3.2, .3, .8, 1.22], [2.6, 3.5, -.55, 1.9, 1.23], [-.45, 3.7, -.25, -1.1, 1.27], [.8, 3, 2.5, .3, 1.26], [-2.4, 1.2, -2.2, -1.7, 1.41]],
    [[0, 1, 0, .2, 2.22], [-1.7, 3.14, 0, .53, 1.75], [1.7, 3.3, .4, -.28, 1.83], [-3.5, 3.7, .55, .12, 1.55], [3, 4.2, -.8, 1.52, 1.6], [1.1, 2.2, 1.7, .67, 1.6], [-4.65, 2, -.6, .7, 1.45]],
  ];
  const count = Math.min(plans[variant].length, 2 + lv + Number(variant === 2 && lv === 5));
  const parents = [[0, 0, 0, 2, 1, 0, 3], [0, 0, 0, 2, 1, 0, 2], [0, 0, 0, 1, 2, 0, 2, 1], [0, 0, 0, 1, 2, 2, 3]][variant];
  for (let i = 0; i < count; i++) {
    const p = plans[variant][i];
    const growth = i > 0 && variant === 1 ? Math.floor(lv / 2) * .43 : 0;
    if (i > 0) {
      const from = plans[variant][parents[i]];
      stroke(v, [from[0], from[1] + (parents[i] > 0 ? growth : 0), from[2]], [p[0], p[1] + growth, p[2]], padInk[0]);
    }
    ovalPad(v, [p[0], p[1] + growth, p[2], p[3], p[4] + lv * .065],
      i > 0 && (variant === 3 || lv >= 3 && (i + lv) % (lv === 5 ? 2 : 3) !== 0),
      i % 3 === 0 ? "#eaab48" : "#bc5655", variant === 2);
  }
}

function agaveBlade(v: PixelVox, x: number, z: number, reach: number, angle: number, arch: number, curl: boolean, broad: boolean) {
  const steps = Math.ceil(reach);
  let p: Point = [x, 0, z];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const rise = curl ? Math.sin(t * Math.PI * .85) * arch + Math.max(0, t - .7) * 6 : (1 - (1 - t) ** 2) * arch;
    const at = polar(x, rise, z, angle, reach * t);
    stroke(v, p, at, i % 3 === 0 ? agaveInk[0] : agaveInk[1]);
    const width = (broad ? 1.43 : 1.02) * Math.sin(t * Math.PI);
    if (width >= .48) {
      const left = polar(at[0], at[1] - .25, at[2], angle + Math.PI / 2, width);
      const right = polar(at[0], at[1] - .25, at[2], angle - Math.PI / 2, width);
      stroke(v, left, right, agaveInk[1]);
      if (broad && i % 2 === 0) v.put(left[0], left[1] + .3, left[2], agaveInk[2]);
    }
    p = at;
  }
  v.put(p[0], p[1], p[2], agaveInk[2]);
}

export function agaveRosette(c: Ctx) {
  const { v, lv, variant } = c;
  const num = 6 + Math.floor(lv * .8);
  const width = [3.42, 2.37, 3.75, 2.8][variant] + lv * .38;
  for (let i = 0; i < num; i++) {
    agaveBlade(v, 0, 0, width - (i % 3) * (variant === 2 ? .62 : .34), i * TURN / num,
      variant === 1 ? 2.55 + lv * .37 : variant === 2 ? 1.15 + (i % 2) * 1.46 : 1.4 + lv * .23,
      variant === 2, variant === 1);
  }
  if (lv >= 3) for (let i = 0; i < 4; i++) {
    agaveBlade(v, 0, 0, width * .48, .4 + i * TURN / 4, 2.9 + lv * .2, false, false);
  }
  if (variant === 3) {
    const h = 4 + lv * 2;
    branch(v, [[0, 1, 0], [0, h - 3, 0], [.3, h, -.25]], "#778650");
    for (let i = 0; i <= Math.min(lv, 4); i++) {
      const a = i * 2.4, y = h - .2 - 1.35 * i;
      const tip = polar(0, y + .8, 0, a, 1.05 + (i % 3) * .35);
      stroke(v, [0, y - .75, 0], tip, agaveInk[0]);
      v.put(tip[0], tip[1], tip[2], "#d5c579").put(tip[0], tip[1] + 1, tip[2], "cream");
    }
  } else if (lv >= 4) {
    for (let i = 0; i < 5; i++) agaveBlade(v, variant === 2 ? -3 : 3, -2, 1.44 + (lv - 4) * .55, i * TURN / 5, 1.15, variant === 2, false);
  }
}

function fernFrond(v: PixelVox, [x, y0, z]: Point, angle: number, reach: number, h: number, leaflets: number, drape: boolean) {
  const point = (t: number, side = 0): Point => polar(x, y0 + h * Math.sin(t * Math.PI * (drape ? .90 : .66)), z, angle + side, t * reach);
  let p = point(0);
  for (let n = 1; n <= leaflets + 1; n++) {
    const t = n / (leaflets + 1);
    const at = point(t);
    stroke(v, p, at, fernInk[0]);
    const wide = (0.48 + h * .20) * Math.sin(t * Math.PI) + .33;
    for (const side of [-1, 1]) {
      stroke(v, at, polar(at[0], at[1] - .38, at[2], angle + side * 1.16, wide), side === 1 ? fernInk[2] : fernInk[1]);
    }
    p = at;
  }
}

export function swordFern(c: Ctx) {
  const { v, lv, variant } = c;
  const crowns: readonly Point[][] = [[[0, 0, 0]], [[-.75, 0, .3]], [[-2.55, 0, -1.05], [2.5, 0, 1.3]], [[0, 0, 0]]];
  for (const [i, center] of crowns[variant].entries()) {
    const fronds = (variant === 0 ? 3 : 4) + Math.ceil(lv * .8);
    const reach = [2.3, 3.12, 1.75, 3.65][variant] + lv * (variant === 2 ? .25 : .40);
    const h = [3.4, 3.1, 2.2, 1.25][variant] + .39 * lv;
    for (let n = 0; n < fronds; n++) {
      const angle = i * .64 + (variant === 0 ? -.55 + n * 3.62 / (fronds - 1) : n * TURN / fronds);
      fernFrond(v, center, angle, reach - (n % 3) * .38, h - (n % 2) * .48, 2 + lv, variant === 1 || variant === 3);
    }
    if (lv >= 4) fernFrond(v, center, .62 + i * 2.4, reach * .56, h + 1.01, 3 + lv, false);
  }
}

function reedHead(c: Ctx, at: Point, height: number, index: number, move: boolean) {
  const { v } = c;
  const draw = (vox: PixelVox, x: number, y: number, z: number) => {
    for (let i = 0; i < height; i++) vox.put(x, y + i, z, i === height - 1 ? "#886545" : "#684734");
    if (height >= 3) vox.put(x, y + 1, z + 1, "#8a5d3c");
    vox.put(x, y + height, z, reedInk[2]);
  };
  if (move) {
    const vox = new PixelVox(v.seed);
    draw(vox, 0, 0, 0);
    c.addRotor({ vox, pivot: [...at], axis: "z", speed: 0, path: {
      period: 3.3, offset: index * .2,
      keys: [[0, 0, 0, 0, 1], [.25, .30, 0, .3, 1], [.5, 0, 0, 0, 1], [.75, -.34, 0, -.24, 1]],
    } });
  } else draw(v, Math.round(at[0]), Math.round(at[1]), Math.round(at[2]));
}

export function cattailReeds(c: Ctx) {
  const { v, lv, variant } = c;
  const sites = [
    [[-1, -1], [1, -1], [0, 1], [-2, 1], [2, 0], [1, 2], [-1, -3], [3, -1]],
    [[-4, 1], [0, 0], [3, 1], [-2, 1], [2, 0], [5, -1], [-5, 0], [0, 2]],
    [[-4, -2], [-3, 0], [3, 1], [4, 1], [3, 3], [-2, -3], [-4, 1], [5, 2]],
    [[-2, -1], [0, 0], [-1, 2], [-3, 1], [2, 1], [0, -2], [2, -2], [-3, -1]],
  ][variant];
  for (let i = 0; i < Math.min(sites.length, 2 + lv + (lv === 5 ? 1 : 0)); i++) {
    const [x, z] = sites[i];
    const h = [4, 2, 3, 3][variant] + lv + (i * 7 % 4);
    const lean = variant === 3 ? 2 + Number(i === 0) : (i % 3 - 1) * .65;
    const tip: Point = [x + lean, h, z + (variant === 3 ? -1 : 0)];
    branch(v, [[x, 0, z], [x + lean * .35, h * .55, z], tip], reedInk[1]);
    if (i < 3 || lv >= 3) reedHead(c, tip, 2 + Number(lv >= 2 && variant !== 1), i, lv === 5 && i % 3 === 0);
    const a = .36 + i * 2.4;
    const end = polar(x, Math.max(1, h * .62), z, a, variant === 1 ? 1.2 : 1.65);
    branch(v, [[x, 0, z], [x, h * .36, z], end], reedInk[0]);
    if (lv >= 3) stroke(v, [x, 1, z], polar(x, h * .48, z, a + 1.55, 1.40), reedInk[2]);
  }
}

const lavenderInk: PlantInk = ["#68775e", "#939b77", "#b2b789"];
const lavenderFlowers: PlantInk = ["#725a96", "#9979b0", "#c4a2cc"];

function lavenderStem(v: PixelVox, x: number, base: number, z: number, height: number, head: number, angle: number, broad: boolean) {
  const lean = height >= 5 ? .7 : .34;
  const to = polar(x, base + height, z, angle, lean);
  stroke(v, [x, base, z], to, lavenderInk[0]);
  for (let i = 0; i < head; i++) {
    const spread: Point = [Math.round(to[0]), to[1] + i, Math.round(to[2])];
    v.put(spread[0], spread[1], spread[2], i === head - 1 ? lavenderFlowers[2] : lavenderFlowers[1]);
    if (i > 0 && (broad || i % 2 === 1)) {
      const side = (i % 2 ? 1 : -1);
      v.put(spread[0] + side, spread[1], spread[2], lavenderFlowers[i % 3]);
    }
  }
}

export function lavender(c: Ctx) {
  const { v, lv, variant } = c;
  const sites: readonly (readonly [number, number, number, number])[][] = [
    [[0, 0, 2.2 + lv * .32, 1.11 + lv * .12], [4.05, 1.85, 1.4, 1.02]],
    [[-1.75, 0, 2.0 + lv * .21, 1.02], [2.45, -1.4, 1.55 + lv * .14, 1.07]],
    [[-3.8, -1.35, .82, .72], [-.7, -.2, .98, .87], [2.45, .92, .85, .71], [4.3, 2, .78, .69]],
    [[-2.05, .55, 2.22 + lv * .14, 1.05], [1.85, -.9, 2 + lv * .21, 1.28], [4, 1.8, 1.75, 1.01]],
  ];
  const glands = [lv >= 4 ? 2 : 1, 2, lv >= 4 ? 4 : 3, lv >= 4 ? 3 : 2][variant];
  for (const [g, [x, z, w, h]] of sites[variant].slice(0, glands).entries()) {
    const count = variant === 2 ? 1 + Number(lv >= 2) : 3 + Math.floor(lv * .72);
    lobe(v, [x, .7, z], w, h + .34, w * (variant === 3 ? .69 : .93), lavenderInk, g);
    for (let n = 0; n < count; n++) {
      const a = g * .63 + TURN * n / count;
      const [x0, , z0] = polar(x, 1, z, a, n === 0 ? 0 : w * .64);
      const height = variant === 1 ? 3 + Math.floor(lv * .65) + (n % 3) : 2 + Math.floor(lv * .41) + (n % 2);
      lavenderStem(v, x0, 0, z0, height + 1, variant === 1 ? 3 : 1 + Math.ceil(lv / 2), a, variant === 1 && n % 2 === 0);
    }
  }
}

function sunflower(c: Ctx, x: number, z: number, h: number, reach: number, turn: number, tilt: number) {
  const { v, lv } = c;
  const sin = Math.sin(turn), cos = Math.cos(turn);
  const head: Point = [Math.round(x + tilt * cos), Math.round(h), Math.round(z - tilt * sin)];
  const elbow: Point = [x + tilt * .27 * cos, h * .54, z - tilt * .27 * sin];
  branch(v, [[x, 0, z], elbow, head], GREEN[0]);
  for (let i = 0; i < 2 + Math.floor(lv / 2); i++) {
    const y = 1.1 + i * (h - 2) / 5, a = turn + i * Math.PI + .28;
    const t = y < elbow[1] ? y / elbow[1] : (y - elbow[1]) / (head[1] - elbow[1]);
    const from: Point = y < elbow[1] ? [x, 0, z] : elbow;
    const to = y < elbow[1] ? elbow : head;
    const bx = from[0] + t * (to[0] - from[0]), bz = from[2] + t * (to[2] - from[2]);
    const mid = polar(bx, y - .17, bz, a, 1.15);
    const tip = polar(bx, y + .45, bz, a, reach > 1.6 ? 2.16 : 1.52);
    branch(v, [[bx, y, bz], mid, tip], GREEN[1]);
    if (lv >= 2) v.put(mid[0], mid[1] + 1, mid[2], GREEN[2]);
  }
  for (let py = -Math.ceil(reach); py <= Math.ceil(reach); py++) {
    let last: Point | undefined;
    for (let px = -Math.ceil(reach); px <= Math.ceil(reach); px++) {
      const d = Math.hypot(px, py);
      if (d > reach + .12) continue;
      const edge = d >= reach - .58;
      const shade = Math.abs(px + py * 2) % 3;
      const color = edge ? (shade ? "#f5bd46" : "#cf8930") : shade ? "#70472d" : "#9a683c";
      const face: Point = [head[0] + px * cos, head[1] + py, head[2] - px * sin];
      if (last) stroke(v, last, face, color);
      if (!edge && reach > 1.45) stroke(v, face, [face[0] - sin, face[1], face[2] - cos], GREEN[0]);
      v.put(face[0], face[1], face[2], color);
      last = face;
    }
  }
}

export function sunflowers(c: Ctx) {
  const { lv, variant } = c;
  const tall = 5 + lv;
  if (variant === 0) {
    sunflower(c, 0, 0, tall + 2, 1.55 + lv * .24, lv >= 2 ? .42 : 0, .5 + lv * .14);
    sunflower(c, -2.6, 1.4, 2 + lv * .56, 1.05, .12, -.40);
    sunflower(c, 2.34, 1.2, 2 + lv * .67, 1.17, .42, .35);
    if (lv >= 4) sunflower(c, -3, -2, 2 + lv * .7, 1.2, -.56, -.4);
  } else if (variant === 1) {
    sunflower(c, -2.25, -.6, tall, 1.45 + lv * .18, -.38, -.4);
    sunflower(c, 1.6, .4, tall - 2, 1.35 + lv * .16, .72, .7);
    if (lv >= 2) sunflower(c, .7, 2.65, 2 + lv * .48, 1.1, 0, .22);
    if (lv >= 4) sunflower(c, -2.65, 2.4, 2 + lv * .5, 1.15, .5, .5);
  } else if (variant === 2) {
    const sites = [[-3, 0], [0, -1], [3, .7], [-1, 2.5], [1.75, 2.85], [-3.5, -2.65], [2.75, -2.85]];
    for (let i = 0; i < lv + 2; i++) {
      const [x, z] = sites[i];
      sunflower(c, x, z, tall - 3 + (i * 7 % 4), 1.30 + lv * .08, .36 + (i % 4 - 1.5) * .65, .48);
    }
  } else {
    const sites = [[-.35, 0, .65], [-2.35, -.5, -.62], [2.45, .5, 1.03], [-1.2, 2.5, -1], [1.65, -2.35, .44]];
    for (let i = 0; i < 3 + Number(lv >= 3) + Number(lv >= 5); i++) {
      const [x, z, slope] = sites[i];
      sunflower(c, x, z, tall - i % 3 * 1.3, 1.43 + lv * .16, slope, slope * (1 + lv * .11));
    }
  }
}

const lupineTones: readonly PlantInk[] = [
  ["#653f85", "#935eb2", "#c099da"], ["#475995", "#758bc8", "#b4bfe4"],
  ["#954a7c", "#cb79a4", "#edb8ca"], ["#7d709c", "#aaa1c2", "#e0dae3"],
];

function lupine(v: PixelVox, x: number, z: number, h: number, tone: PlantInk, wide: boolean, lv: number, turn: number) {
  const spike = Math.max(2, Math.ceil(h * .55));
  stroke(v, [x, 0, z], [x, h, z], GREEN[0]);
  for (let f = 0; f < 5; f++) {
    const a = turn + f * TURN / 5;
    const reach = f % 2 ? 1.55 : 1.2 + lv * .13;
    const p = polar(x, 1.1, z, a, reach);
    stroke(v, [x, 0, z], p, GREEN[1]);
    v.put(p[0], p[1], p[2], GREEN[2]);
  }
  for (let y = h - spike; y <= h; y++) {
    const fullness = 1 - (y - (h - spike)) / spike;
    v.put(x, y, z, fullness < .42 ? tone[2] : tone[1]);
    for (let n = 0; n < (fullness > .44 ? (wide ? 4 : 2) : fullness > .12 ? 1 : 0); n++) {
      const a = turn + n * TURN / 4 + y * 1.34;
      const p = polar(x, y, z, a, wide && fullness > .62 ? 1.32 : .89);
      stroke(v, [x, y, z], p, tone[(y + n) % 3]);
    }
  }
}

export function lupines(c: Ctx) {
  const { v, lv, variant } = c;
  const layouts = [
    [[0, 0, 2], [-2, -1, 1], [2, 1, -1], [0, 3, -2], [3, -2, 0], [-3, 2, -1]],
    [[-1, 1, 1], [1.55, -1.34, 3], [-3, -1, -1], [3, 1, 0], [0, 3.4, -1], [2, 2.9, -2]],
    [[-2, -.6, 0], [1.5, -.6, -1], [-.7, 2, -2], [2.6, 2, -.4], [-3.2, 1.5, -1], [3.6, -2, .2], [0, -3.0, -.6]],
    [[-1.5, 0, 4], [1.5, -.3, 2], [-.4, 2.9, -1], [-3.3, 1, -.5], [2.6, 2.5, -.6], [0, -2.7, -2]],
  ][variant];
  const num = Math.min(layouts.length, (variant === 0 ? 1 : variant === 1 ? 2 : 3) + lv);
  for (let i = 0; i < num; i++) {
    const [x, z, dy] = layouts[i];
    const h = Math.max(2, Math.round((variant === 2 ? 2 : 3) + lv + dy));
    const tone = lupineTones[variant === 1 ? (i % 2 ? 1 : 2) : variant === 2 ? (1 + i % 3) : 0];
    lupine(v, x, z, h, tone, variant === 1 || variant === 2, lv, i * 2.4);
  }
}

export function starFlower(v: PixelVox, x: number, z: number, y: number, paint: string, form: number) {
  const rise = Math.max(0, Math.round(y));
  stroke(v, [x, 0, z], [x, rise, z], GREEN[0]);
  if (form === 0 || form === 2) {
    for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) v.put(x + dx, rise, z + dz, paint);
  } else {
    v.put(x + 1, rise, z, paint).put(x - 1, rise, z, paint).put(x, rise + 1, z, paint);
  }
  v.put(x, rise, z, form === 1 ? "#bd8d43" : "#e9bd5c");
  if (form === 2) v.put(x, rise + 1, z + 1, paint);
}

export function alpineWildflowers(c: Ctx) {
  const { v, lv, variant } = c;
  const inks = ["#7499c2", "#f2e4cc", "#d9b457", "#b68fa7"];
  if (variant === 0) {
    lobe(v, [-1.7, .65, 0], 2.28 + lv * .12, 1.3, 2.7, ["slate", "granite", "stone"]);
    lobe(v, [2.85, .8, -.9], 1.7 + lv * .19, .8, 1.72, ["slate", "granite", "stone"], 2);
    for (let i = 0; i < 1 + lv; i++) {
      const x = i % 2 === 0 ? .9 : 1.4, z = .6 + (i % 3 - 1) * (1 + lv * .19);
      starFlower(v, x, z, i % 2 + 1.05, inks[(i + lv) % 4], i % 3);
    }
    if (lv >= 3) starFlower(v, -1.8, 3.38, lv === 5 ? 2.5 : 1.5, inks[3], 2);
    if (lv === 5) starFlower(v, 3.95, 1.86, 1, inks[1], 0);
  } else if (variant === 1) {
    const cushions: readonly Point[] = [[0, .4, 0], [2.6, .4, 1.9], [-2.8, .3, -1.2], [-1.4, .4, 3.6]];
    for (const [i, center] of cushions.slice(0, 1 + Math.floor(lv * .61)).entries()) {
      lobe(v, center, 1.29 + lv * .16, .85 + lv * .12, 1.8 + lv * .06, ["#537948", "#6c925b", "#9ca567"], i);
      for (let n = 0; n < 3 + lv; n++) {
        const a = TURN * n / (3 + lv) + i * .97;
        const [x, y, z] = polar(center[0], 1 + Number(n % 3 === 0), center[2], a, .95 + lv * .092);
        stroke(v, [x, y - 1, z], [x, y, z], inks[(i + n % 2) % 4]);
      }
    }
  } else {
    const sites = variant === 2 ? [[-.85, -.3], [-2.7, 1], [2.2, -1.1], [.5, 2.4], [-2.94, -2.3], [2.8, 2.5], [4.3, -.8], [-4.3, 2.6], [0, -3.4]] :
      [[-4, .4], [-2.8, -.6], [0, .9], [2.1, -.3], [3.25, 1.2], [4.75, 0], [-3.95, 3.1], [1.1, 2.7], [4.85, 3.15]];
    for (let i = 0; i < Math.min(sites.length, 2 + lv + (variant === 2 ? 1 : 0)); i++) {
      const [x, z] = sites[i];
      starFlower(v, x, z, variant === 2 ? 1.8 + i % 3 + lv * .19 : .9 + i % 2, inks[(i * 3 + variant) % 4], i % 3);
      if (variant === 3 || i < lv - 1) {
        v.put(Math.round(x) + 1, 0, Math.round(z) + 1, i % 2 === 0 ? "granite" : "stone");
      }
    }
  }
}

function lilyPad(v: PixelVox, x: number, z: number, r: number, notch: number, seed: number, upturned: boolean) {
  disc(v, x + .5, z + .5, 0, 1, r, (_x, _y, _z, d, angle) => {
    const front = Math.cos(angle - notch);
    if (front > .86 && d > .45) return null;
    if (d > r - .46) return seed % 2 === 0 ? "leafDark" : "#797e44";
    return Math.abs(Math.cos(3 * angle + notch)) < .22 ? "#a8a35e" : seed % 2 === 0 ? "#7e9e4c" : "#5f853f";
  });
  if (upturned) disc(v, x + .5, z + .5, 1, 2, r, (_x, _y, _z, d, a) =>
    Math.cos(a - notch) <= .86 && d > r - .64 ? "#8a7950" : null);
}

function lilyFlower(v: PixelVox, x: number, z: number, radius: number, lv: number) {
  const y = 1, outer = "#db91ab", inner = "#f5b6d2";
  v.put(x, y, z, "gold");
  for (let n = 0; n < 5; n++) {
    const angle = n * TURN / 5 + .45;
    const petal = polar(x, y, z, angle, radius);
    stroke(v, [x, y, z], petal, outer);
    v.put(petal[0], y + Number(lv >= 3), petal[2], inner);
    if (lv >= 3 && n % 2 === 0) v.put(x + Math.cos(angle) * .7, y + 1, z + Math.sin(angle) * .7, inner);
  }
  v.put(x, y + 1, z, "#ebbb57");
}

function whiteStarLily(v: PixelVox, x: number, z: number, open: boolean, layered: boolean) {
  v.put(x, 1, z, "#f2e9d3").put(x, 2, z, "#ebbb57");
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const px = x + dx, pz = z + dz;
    v.put(px, 1, pz, "cream");
    if (open) v.put(px + dx, 1, pz + dz, "#fff8e9");
    if (layered) v.put(px, 2, pz, "#fff8e9");
  }
}

export function waterLilies(c: Ctx) {
  const { v, lv, variant } = c;
  const pads = [
    [[-2.45, -.5, 2], [2.6, .35, 1.85], [0, 3.9, 1.61], [1.45, -3.4, 1.3], [-3.65, 3.4, 1.12]],
    [[-1.55, -1.6, 1.62], [2.45, 1.5, 1.82], [-1.65, 2.98, 1.45], [2.85, -3.22, 1.3], [-3.94, .4, 1.25]],
    [[0, -.3, 1.22], [-2.85, -1.9, 1.38], [2.65, -1.2, 1.29], [-1.95, 2.45, 1.30], [2.5, 2.25, 1.4], [4.7, -.2, 1.29], [-4.75, .2, 1.22], [1.62, -4.0, 1.23]],
    [[-.85, -.75, 2.7], [3.55, 2.55, 1.88], [-4.12, 3.4, 1.36], [3.64, -3.52, 1.58]],
  ][variant];
  const count = Math.min(pads.length, 1 + lv + (variant === 2 ? 2 : 0));
  for (let i = 0; i < count; i++) {
    const [x, z, r] = pads[i];
    const reach = r + lv * (variant === 2 ? .03 : .08) + (variant === 1 && i === 0 ? .44 : 0);
    lilyPad(v, Math.round(x), Math.round(z), reach, i * .88 + variant * .42, i, variant === 3 && i === 0);
    if (i === 0 || (lv >= 4 && i % 2 === 0) || (lv >= 2 && variant === 1 && i === 1) || (lv === 5 && i === 3)) {
      if (variant === 1) {
        whiteStarLily(v, Math.round(x), Math.round(z), i === 0 || i === 1 && lv >= 4, lv >= 3 && i === 0);
      } else {
        const radius = (variant === 3 && i === 0 ? 1.37 : .81) + lv * .12;
        lilyFlower(v, Math.round(x), Math.round(z), radius, lv);
      }
    } else if (lv >= 2 && i === 2) {
      // A closed bud shows the second growth beat even in side view.
      v.put(Math.round(x), 1, Math.round(z), GREEN[0]);
      v.put(Math.round(x), 2, Math.round(z), variant === 1 ? "cream" : "#d79bb5");
    }
  }
}
