import { disc } from "./commerceKit";
import { PixelVox, type Ctx } from "./kit";
import { packVoxKey } from "../voxelCore";
import type { PathKey } from "../partMotion";
import { branch, GREEN, lobe, polar, stroke, TURN, type PlantInk, type Point } from "./outdoorNatureKit";
import { starFlower } from "./outdoorNaturePlants";

const grayRock: PlantInk = ["#66675d", "#929084", "#ada692"];
const granite: PlantInk = ["#716861", "#95867d", "#b0a399"];
const basalt: PlantInk = ["#454746", "#646968", "#858a81"];
const seaStone: PlantInk = ["#676661", "#918477", "#b0a390"];
const moss: PlantInk = ["#58673e", "#73874b", "#91a05a"];

function stone(v: PixelVox, [cx, y0, cz]: Point, rx: number, h: number, rz: number, ink: PlantInk, seed: number, sharp = false, mossCap = 0) {
  for (let z = Math.ceil(cz - rz); z <= Math.floor(cz + rz); z++) {
    for (let x = Math.ceil(cx - rx); x <= Math.floor(cx + rx); x++) {
      const dx = Math.abs((x - cx) / rx), dz = Math.abs((z - cz) / rz);
      const metric = sharp ? Math.max(dx, dz) * .72 + (dx + dz) * .34 : Math.hypot(dx, dz);
      const noise = Math.abs(x * 37 + z * 31 + seed * 13) % 11 / 11;
      if (metric > .96 + noise * .15) continue;
      const crown = Math.sqrt(Math.max(.035, 1.02 - Math.min(1.02, metric * metric)));
      const top = y0 + Math.max(0, Math.floor(h * crown + noise * .82));
      for (let y = y0; y <= top; y++) {
        const stratum = (Math.abs(x * 5 + z * 3 + seed) % 7) / 7;
        const paint = y === top && mossCap > 0 && noise + .37 * crown > 1.2 - mossCap
          ? moss[(x + z + 25) % 3] : y === top && noise > .29 ? ink[2] : (stratum > .38 && y % 3 === 1) || y === y0 ? ink[0] : ink[1];
        v.put(x, y, z, paint);
      }
    }
  }
}

export function mossyBoulder(c: Ctx) {
  const { v, lv, variant } = c;
  const patch = .13 + lv * .12;
  if (variant === 0) {
    stone(v, [0, 0, 0], 2.45 + lv * .40, 1.75 + lv * .55, 2.4 + lv * .32, grayRock, 3, false, patch);
    if (lv >= 4) stone(v, [4.2, 0, 3], 1.12 + .32 * (lv - 4), .95 + .4 * (lv - 4), 1.34, grayRock, 2, false, patch / 2);
  } else if (variant === 1) {
    const spread = 1.75 + lv * .16;
    stone(v, [-spread, 0, -.64], 1.44 + lv * .17, 1.26 + lv * .51, 2.3 + lv * .17, granite, 2, true, patch);
    stone(v, [spread, 0, .55], 1.28 + lv * .16, 1.08 + lv * .38, 2.19 + lv * .13, grayRock, 6, true, patch * .83);
    if (lv >= 4) stone(v, [0, 0, 2.34], 1.12, 1 + (lv - 4) * .52, 1.75, grayRock, 9, true, .41);
  } else if (variant === 2) {
    stone(v, [-.5, 0, .3], 2.95 + lv * .43, 1.32 + lv * .22, 2.53 + lv * .25, grayRock, 9, false, patch);
    if (lv >= 3) stone(v, [2.9, 0, -2.85], 2.10, .72 + lv * .25, 1.16, grayRock, 7, true, .35);
    if (lv >= 4) stone(v, [-4, 0, 3.5], 1.47, .75 + lv * .16, 1.27, grayRock, 2, false, .28);
  } else {
    stone(v, [-.5, 0, -.5], 2.55 + lv * .43, 1.8 + lv * .33, 2.30 + lv * .4, granite, 4, true, patch * .7);
    stone(v, [-1, 2 + Math.floor(lv / 2), -.5], 1.8 + lv * .35, 1.17 + lv * .24, 1.6 + lv * .16, granite, 8, true, .37 + patch);
    if (lv >= 3) stone(v, [3.7, 0, .2], 1.25 + lv * .21, .9 + lv * .25, 2.1, grayRock, 3, true, patch);
    if (lv === 5) stone(v, [-4, 0, 2.9], 1.4, 1, 1.56, granite, 1, true, patch);
  }
}

type Slab = readonly [x: number, z: number, rx: number, rz: number, lift: number];
function torStack(v: PixelVox, slabs: readonly Slab[], offset: number, tinted: boolean) {
  let y0 = 0;
  for (const [idx, [cx, cz, rx, rz, lift]] of slabs.entries()) {
    for (let dz = Math.ceil(cz - rz); dz <= Math.floor(cz + rz); dz++) {
      for (let dx = Math.ceil(cx - rx); dx <= Math.floor(cx + rx); dx++) {
        const x = Math.abs((dx - cx) / rx), z = Math.abs((dz - cz) / rz);
        const shape = Math.max(x, z) * .8 + (x + z) * .26;
        const seam = Math.abs(dx * 17 + dz * 13 + idx * 7 + offset) % 10;
        if (shape > 1 + (seam - 4) * .015) continue;
        const height = lift + Number(seam > 7 && shape < .72 && idx > 0);
        for (let y = y0; y < y0 + height; y++) {
          // Dark seams align with the actual sedimentation planes and offset edges.
          const paint = y === y0 && idx > 0 ? granite[0] : y === y0 + height - 1 ? granite[2] : granite[1];
          v.put(dx, y, dz, tinted && idx > 1 && seam === 3 && y === y0 + height - 1 ? moss[0] : paint);
        }
      }
    }
    y0 += lift;
  }
}

export function graniteTor(c: Ctx) {
  const { v, lv, variant } = c;
  if (variant === 0) {
    const layers: Slab[] = [[0, 0, 3.2 + lv * .39, 2.4 + lv * .25, 2], [-.4, -.7, 2.5, 2.25, 1 + Number(lv >= 3)],
      [.65, -.42, 2.65 + lv * .25, 2.05 + lv * .16, 2], [.9, -.8, 3.22 + lv * .27, 2.38 + lv * .15, 1 + Number(lv >= 4)]];
    torStack(v, layers.slice(0, lv === 1 ? 2 : lv === 2 ? 3 : 4), 1, lv >= 5);
  } else if (variant === 1) {
    const x = 2 + lv * .25;
    const left: Slab[] = [[-x, 0, 1.75, 2.8, 2], [-x - .2, -.5, 1.7, 1.9, 2],
      [-x - .5, -.4, 1.34, 1.6, 1 + Number(lv >= 4)], [-x, 0, 1.74, 1.39, 1]];
    const right: Slab[] = [[x + .1, 1, 1.67, 2.25, 2], [x + .3, .3, 1.85, 1.55, 1],
      [x + .5, .2, 1.48, 1.56, 2]];
    torStack(v, left.slice(0, Math.min(4, lv + 1)), 2, lv >= 5);
    torStack(v, right.slice(0, lv >= 3 ? 3 : 2), 9, lv >= 5);
  } else if (variant === 2) {
    const layers: Slab[] = [[-.2, .9, 3.55 + lv * .39, 2.55 + lv * .19, 1],
      [.2, .15, 3.45 + lv * .24, 2.2 + lv * .21, 1], [.7, -.85, 3.12 + lv * .21, 1.8 + lv * .12, 2],
      [1.15, -.95, 2.66, 1.6 + lv * .11, 1]];
    torStack(v, layers.slice(0, Math.min(4, lv + 1)), 4, lv >= 5);
    if (lv >= 4) stone(v, [-4, 0, 3], 1.65, 1.25, 1.45, granite, 8, true);
  } else {
    const layers: Slab[] = [[-.3, 0, 3.17, 2.95, 2], [0, -.1, 2.53, 2.45, 2],
      [.73, -.42, 2.25, 1.9, 2], [.3, -.37, 2.65, 1.62, 2], [.83, -.65, 1.62, 1.46, 2],
      [1.25, -.72, 1.35, 1.6, 2]];
    torStack(v, layers.slice(0, lv + 1), 5, lv === 5);
  }
  if (lv === 5 && variant !== 1) stone(v, [-4, 0, -3.4], 1.65, 1.12, 1.42, granite, 9, true, .45);
}

function basaltPrism(v: PixelVox, x: number, z: number, h: number, r: number, index: number) {
  for (let dz = Math.ceil(z - r); dz <= Math.floor(z + r); dz++) {
    for (let dx = Math.ceil(x - r); dx <= Math.floor(x + r); dx++) {
      const u = dx - x, w = dz - z;
      const cap = Math.max(Math.abs(u), Math.abs(u * .5 + w * .866), Math.abs(u * .5 - w * .866));
      if (cap > r) continue;
      for (let y = 0; y <= h; y++) {
        v.put(dx, y, dz, y === h ? basalt[(index + (cap > r * .65 ? 0 : 1)) % 2 + 1] :
          (index + Math.round(Math.atan2(w, u) / Math.PI * 3) + 9) % 4 === 1 ? basalt[0] : basalt[1]);
      }
    }
  }
}

export function basaltColumns(c: Ctx) {
  const { v, lv, variant } = c;
  const layouts = [
    [[0, -.8, 1.2, 3], [-1.9, .45, 1.04, 1], [1.9, 0, 1.13, 2], [-1.75, -2.7, 1, 0], [1.4, -2.86, 1, 1], [-2.8, 2.2, .9, -1], [2.3, 2.1, .96, -1], [0, 2.7, 1.18, -2]],
    [[-.2, 0, 1.10, 2], [-2.3, -1.72, 1.15, 0], [2.1, -1.25, 1.12, 4], [3.85, -.23, 1.17, 6], [-4.2, -1.65, 1.14, -1], [-1.4, 2.1, 1.22, -1], [1.05, 2.2, 1.25, 1], [4.38, 2.1, 1.07, 3]],
    [[-3.55, -.7, 1.2, 2], [3.5, -.85, 1.2, 4], [-4.25, 1.4, 1.1, 0], [4.35, 1.25, .95, 1], [-4.1, -2.85, .92, 3], [3.75, -3.15, 1.18, 2], [-2.4, 2.3, .83, -1], [2.35, 2.2, .80, -1]],
    [[-1.2, 0, 1.47, -1], [1.2, .2, 1.54, -2], [0, -2.25, 1.51, 0], [3.35, -.8, 1.43, -1], [-3.35, -.32, 1.41, -2], [-.5, 2.35, 1.47, -2], [3, 2.35, 1.59, -2], [-4.35, 1.95, 1.34, -2]],
  ][variant];
  const n = Math.min(layouts.length, 2 + lv + Number(lv === 5));
  for (let i = 0; i < n; i++) {
    const [x, z, r, beats] = layouts[i];
    const h = Math.max(1, variant === 3 ? Math.floor(lv * .65) + beats + 2 : 2 + lv * 1.2 + beats);
    basaltPrism(v, x, z, Math.floor(h), r + (lv >= 2 ? .08 : 0), i);
  }
}

function coastSpire(c: Ctx, x: number, z: number, breadth: number, depth: number, height: number,
  lean: number, waveCut: boolean, band: number) {
  const { v, lv } = c;
  const ridge = (y: number): Point => [x + lean * (y / height) ** 2, y, z + (band % 2 ? -.75 : .55) * (y / height)];
  stroke(v, ridge(0), ridge(height), seaStone[1]);
  for (let y = 0; y <= height; y++) {
    const t = y / height;
    const [centerX, , centerZ] = ridge(y);
    const cx = Math.round(centerX), cz = Math.round(centerZ);
    const pinch = waveCut && y >= 1 && y <= 3 ? .68 + y * .06 : 1;
    const radius = Math.max(.69, breadth * (1 - t * .78) * pinch + .21 * Math.cos(y * .83 + band));
    const stretch = Math.max(.62, depth * (1 - t * .65) * pinch);
    for (let dz = Math.ceil(cz - stretch); dz <= Math.floor(cz + stretch); dz++) {
      for (let dx = Math.ceil(cx - radius); dx <= Math.floor(cx + radius); dx++) {
        const u = (dx - cx) / radius, w = (dz - cz) / stretch;
        if (u * u + w * w > 1.11 + .17 * Math.sin(dx * 2 + y * 3.6 + dz * .4)) continue;
        const stratum = (Math.round(y + dx * .22 + dz * .1) + band + 8) % 4;
        const color = lv >= 2 && stratum === 1 ? seaStone[2] : y <= 2 || stratum === 3 ? seaStone[0] : seaStone[1];
        v.put(dx, y, dz, color);
      }
    }
  }
}

export function seaStack(c: Ctx) {
  const { v, lv, variant } = c;
  if (variant === 0) {
    coastSpire(c, -.5, 0, 2.35 + lv * .12, 2, 5 + lv * 2, .44 + lv * .24, lv >= 2, 2);
    if (lv === 2) stone(v, [-1.6, 0, 1.4], 1.54, 1.15, 1.16, seaStone, 2, true);
    if (lv >= 4) coastSpire(c, 3.7, 1.2, 1.18, 1.21, 2 + lv, .8, true, 1);
  } else if (variant === 1) {
    coastSpire(c, -2.4, 0, 2.05 + lv * .13, 2.3, 4 + lv * 2, -.9, lv >= 2, 4);
    coastSpire(c, 2.25, -1.9, 1.48 + lv * .15, 1.8, 3 + Math.floor(lv * 1.49), .67, lv >= 2, 2);
    if (lv === 5) stone(v, [2.8, 0, 3], 1.4, 1.2, 1.26, seaStone, 1, true);
  } else if (variant === 2) {
    const h = 4 + lv;
    coastSpire(c, -3.18, 0, 2.18 + lv * .1, 2.4, h + 2, .82, lv >= 2, 0);
    coastSpire(c, 3.05, -.55, 1.55 + lv * .08, 1.95, h, -.65, lv >= 2, 2);
    for (let x = -3; x <= 3; x++) {
      const rise = Math.round(Math.sin((x + 3) / 6 * Math.PI) * 2);
      const y = h - 1 + rise, z = -.75 + x * .21;
      stone(v, [x, y, z], 1.14, 1.11 + lv * .18, 1.42 + lv * .18, seaStone, x + 5, true);
    }
    // The pavement-height gap is visible from both sides of the natural arch.
    v.clear(-1, 0, -3, 2, Math.max(2, h - 2), 4);
    if (lv >= 4) coastSpire(c, -4.1, 2.4, 1.16, 1.2, lv - 1, -.4, true, 3);
  } else {
    coastSpire(c, .7, .4, 3.1 + lv * .24, 2.7 + lv * .21, 4 + lv, -.58, lv >= 2, 3);
    if (lv >= 3) stone(v, [-2.8, 0, 0], 2.07, 1.2 + lv * .31, 2.1, seaStone, 4, true);
    if (lv >= 4) stone(v, [.3, 0, 3.15], 2.18, 1.06 + lv * .22, 1.8, seaStone, 2, true);
  }
}

export function alpineScree(c: Ctx) {
  const { v, lv, variant } = c;
  const sites = [
    [[0, -2], [-1.8, -.4], [1.4, .2], [0, 1.4], [-3.5, 1.8], [3.35, 2.25], [-1.7, 3.25], [4.25, 3.8], [-4.3, 3.5], [.3, 4.3], [2.8, 4.8]],
    [[-4, -3.5], [-2.55, -2.7], [-1.0, -1.4], [.25, -.3], [1.35, 1], [2.6, 2.08], [3.9, 3.31], [4.6, 4.2], [-4.05, -1.3], [-.12, 2], [2.1, 4.3]],
    [[-2.7, -1.7], [1.9, -1.15], [.3, 1.9], [-3.3, 2.05], [3.65, 2.1], [-.2, -3.62], [0, 4.75], [-4.35, -.24]],
    [[-.35, -.44], [-3, .21], [2.4, -1.9], [2.95, 3], [-2.5, -2.8], [-.4, 2.7], [-4.65, 3], [4.15, .55], [.3, -3.95], [3.6, -3.95], [-2, 4.7]],
  ][variant];
  const number = variant === 2 ? Math.min(sites.length, 1 + lv) : Math.min(sites.length, 2 * lv + 1);
  for (let i = 0; i < number; i++) {
    const [x, z] = sites[i];
    const boulder = variant === 2 && i < 3;
    const size = boulder ? 1.88 + lv * .19 + (i % 2) * .16 : .78 + (i * 7 % 4) * .26 + lv * .042;
    const h = boulder ? 1.2 + lv * .32 : .61 + (i % 3) * .37;
    stone(v, [x, 0, z], size, h, size * (variant === 1 ? .75 : .93),
      i % 3 === 1 ? granite : grayRock, i, true, lv >= 4 ? .21 : 0);
    if (lv >= 4 && i % 3 === 1) {
      const xx = x + Math.min(1.35, size), zz = z + .2;
      stroke(v, [xx, 0, zz], [xx, 1, zz + .75], i % 2 ? GREEN[1] : "#a1a46b");
    }
  }
}

function logDisc(v: PixelVox, x: number, y: number, z: number, r: number, paint: PlantInk, cut: boolean, hollow: boolean) {
  const outer = r + (hollow ? .39 : .15);
  for (let dz = -Math.ceil(outer); dz <= Math.ceil(outer); dz++) for (let dy = -Math.ceil(outer); dy <= Math.ceil(outer); dy++) {
    const d = Math.hypot(dy, dz);
    if (d > outer || y + dy < 0 || hollow && d < r * .53) continue;
    const grain = Math.abs(dz * 3 + dy * 2 + x) % 7;
    const color = cut ? d < r - .38 ? (Math.round(d * 1.5) % 2 ? paint[2] : "#a87142") : paint[0] :
      grain <= 1 ? paint[0] : paint[1];
    v.put(x, y + dy, z + dz, color);
  }
}

const forestBark: PlantInk = ["#574030", "#765337", "#bc915c"];
const openBark: PlantInk = ["#533c2c", "#685038", "#d0a774"];
const shoreWood: PlantInk = ["#9a8268", "#b8a382", "#dbc6a3"];
export function fallenLog(c: Ctx) {
  const { v, lv, variant } = c;
  const x0 = variant === 3 ? -3 - Math.floor(lv / 2) : -2 - Math.floor(lv / 2);
  const x1 = 2 + Math.ceil(lv / 2) + Number(variant === 0 || variant === 3);
  const r = variant === 1 ? 1.67 + lv * .18 : variant === 2 ? 1.84 + lv * .16 : 1.3 + lv * .14;
  const h = variant === 2 ? 2 : variant === 1 ? 1.45 : 1.15 + lv * .085;
  const ink = variant === 2 ? openBark : forestBark;
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const z = variant === 1 ? Math.floor(Math.sin(t * Math.PI) * .8) : Math.round(Math.sin(t * Math.PI * 1.2) * 1.13);
    const y = Math.round(h + (variant === 0 ? .8 * t : .2 * t));
    logDisc(v, x, y, z, r - (variant === 0 ? t * .27 : 0), ink, lv >= 2 && (x === x0 || x === x1),
      variant === 2 && x >= x1 - (lv >= 3 ? 2 : 1));
    if (variant === 1 || lv >= 4) {
      if ((x - x0) % 3 !== 0 && x < x1) {
        v.put(x, y + Math.floor(r), z, moss[x % 2 ? 0 : 1]);
        if (lv >= 4) v.put(x, y + Math.floor(r), z + 1, moss[2]);
      }
    }
  }
  if (variant === 0) {
    for (const [dy, dz] of [[1, 0], [-1, 1], [0, -1]]) {
      const color = dz % 2 === 0 ? forestBark[2] : forestBark[0];
      stroke(v, [x1 - 1, 2, dz], [Math.min(7, x1 + 1), Math.max(0, 2 + dy), dz], color);
    }
  }
  if (lv >= 3 || variant === 3) {
    branch(v, [[-.5, h, 1], [-1.5, h + 1, 2], [-2.2, h + (variant === 1 ? .85 : 2), 2.9 + (variant === 3 ? lv * .34 : 0)]], ink[1], variant === 3);
  }
  if (variant === 3) {
    branch(v, [[-1, h, .4], [-2, h + .4, -1.5], [-3.8, 2.3 + lv * .2, -2.5]], ink[1], true);
    for (let i = 0; i < 2 + Number(lv >= 4); i++) {
      branch(v, [[x0, 1, 0], [x0 + .75, 0, (i - 1) * 1.36], [x0 + i * .85, 0, (i - 1) * 2.33]], ink[0]);
    }
  }
  if (lv >= 4) for (let i = 0; i < lv; i++) {
    const x = Math.round(-1.1 + .9 * i), y = 1 + (i % 2);
    let z = Math.ceil(r) + 1;
    while (z >= 0 && !v.v.has(packVoxKey(x, y, z))) z--;
    if (z >= 0) {
      v.put(x, y, z + 1, i % 3 === 0 ? "cream" : "#b78f63");
      if (i > 0) v.put(x, y + 1, z + 1, "#916c4d");
    }
  }
  if (lv === 5 && variant === 1) {
    branch(v, [[-.6, 1.7, .6], [-2.2, 2.1, 2.45], [-3.10, 1.4, 3.35]], forestBark[0]);
    v.put(-3, 2, 3, moss[2]).put(-2, 2, 3, moss[1]);
  }
}

export function driftwood(c: Ctx) {
  const { v, lv, variant } = c;
  const span = 2.85 + lv * .5, r = 1.2 + lv * .06;
  if (variant === 0) {
    const h = 2.2 + lv * .68;
    branch(v, [[-2, 0, 1], [-1, 1, 0], [0, h * .7, -.8], [2, h, -.9], [3.2, h - .5, .65]], shoreWood[1], true);
    for (let i = 0; i < 2 + lv; i++) {
      const a = i * 2.13;
      const arm = polar(-.75, h * .70 + (i % 3) * .2, -.2, a, 1.65 + lv * .28);
      const tip = polar(arm[0], i % 2 === 0 ? h + 1 : .35, arm[2], a + .47, .85 + lv * .12);
      branch(v, [[0, h * .69, -.8], arm, tip], i % 3 ? shoreWood[1] : shoreWood[0]);
      v.put(tip[0], tip[1], tip[2], shoreWood[2]);
    }
  } else if (variant === 1) {
    let a: Point = [-span, 0, -1];
    for (let n = 1; n <= 9; n++) {
      const t = n / 9;
      const b: Point = [-span + 2 * span * t, .4 + Math.sin(t * Math.PI) * (1 + lv * .12), -.6 + Math.sin(t * TURN) * (1.45 + lv * .14)];
      stroke(v, a, b, n % 2 ? shoreWood[1] : shoreWood[0], n > 2 && n < 7);
      stroke(v, [a[0], a[1] + .7, a[2]], [b[0], b[1] + .7, b[2]], shoreWood[2]);
      a = b;
    }
    if (lv >= 2) branch(v, [[-1.6, 1, .9], [-2.6, 1.5, 2], [-3.4, 1.2, 2.4 + lv * .22]], shoreWood[1]);
    if (lv >= 4) branch(v, [[2, 1, -2], [3, 1.8, -2.8], [4.2, .9, -3.3]], shoreWood[1]);
  } else if (variant === 2) {
    branch(v, [[-3.3, 0, -.3], [-1.4, .4, -.2], [.35, 1.4, 0]], shoreWood[1], true);
    for (const s of [-1, 1]) {
      const tip: Point = [span, 1.5 + lv * .37, s * (1.9 + lv * .51)];
      const elbow: Point = [1.9, 1.65 + s * .5, s * 2.13];
      branch(v, [[-.18, 1, 0], elbow, tip], shoreWood[1], true);
      stroke(v, [elbow[0], elbow[1] + .77, elbow[2]], tip, shoreWood[2]);
      if (lv >= 3) stroke(v, elbow, [2.6, 1, s * (2.75 + .28 * lv)], shoreWood[0]);
      if (lv >= 4) {
        branch(v, [elbow, [2.45, 2.35, s * 3.4], [3.95, 1.35, s * (3.65 + (lv - 4) * .85)]], shoreWood[2]);
      }
    }
  } else {
    for (let i = 0; i < 3 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0); i++) {
      const a = i * 2.74;
      const end = polar(0, i % 3 === 1 ? 0 : 1.2 + lv * .27, .4, a, span - i % 3 * .55);
      const start = polar(0, 0, .4, a + Math.PI, (1.82 + i * .29) * r);
      const high = polar(0, 1.4 + (i % 3) * .57, .4, a + .44, .82);
      branch(v, [start, high, end], shoreWood[i % 3], i === 0);
      if (lv >= 3) stroke(v, high, polar(high[0], 2.3 + i % 2, high[2], a - .69, 1.5), shoreWood[2]);
    }
  }
  if (lv === 5) {
    stroke(v, [-3.6, 0, 3.7], [-1.55, .35, 3.85], shoreWood[1]);
    stroke(v, [-2.65, 0, 3.45], [-2.05, .2, 2.95], shoreWood[2]);
    if (variant === 2) stroke(v, [-4.1, 0, -3.2], [-2.15, .25, -2.08], shoreWood[1]);
  }
}

function mushroom(v: PixelVox, x: number, z: number, h: number, r: number, type: number, age: number) {
  const [shade, cap, edge] = [
    ["#a34a43", "#c85d56", "#edd7ad"], ["#6b5038", "#a68050", "#c9aa79"],
    ["#ba752c", "#de9738", "#efd27d"], ["#7b5769", "#aa8294", "#e3c3bd"],
  ][type];
  const stem = type === 2 ? "#dfaa5c" : "#e1c6a1";
  v.box(x, 0, z, x + 1, h + 1, z + 1, stem);
  if (r >= 1.6) v.put(x + 1, 0, z, "#bba480");
  if (type === 2) {
    disc(v, x + .5, z + .5, h - 1, h, Math.max(.63, r - .8), shade);
    disc(v, x + .5, z + .5, h, h + 1, r, (_x, _y, _z, d, a) =>
      d <= r * .37 ? shade : Math.sin(a * 5) > .64 ? edge : cap);
    disc(v, x + .5, z + .5, h + 1, h + 2, r, edge, Math.max(.65, r - .62));
  } else {
    disc(v, x + .5, z + .5, h, h + 1, r, (_x, _y, _z, d) => d > r - .39 ? shade : edge);
    const raised = type === 0 ? Math.max(.65, r * .79) : type === 1 ? r : r * .75;
    disc(v, x + .5, z + .5, h + 1, h + 2, raised, (_x, _y, _z, d) => d > raised - .34 ? shade : cap);
    if (type === 0 && age >= 2) {
      disc(v, x + .5, z + .5, h + 2, h + 3, r * .5, cap);
      v.put(x + Number(r > 1.5), h + 2, z, edge);
      if (r >= 1.8) v.put(x - 1, h + 1, z + 1, edge);
    } else if (type === 3 && r > 1.25) v.put(x, h + 2, z, edge);
  }
}

export function mushroomRing(c: Ctx) {
  const { v, lv, variant } = c;
  const total = 3 + lv + Number(lv >= 4) + Number(variant === 3);
  for (let i = 0; i < total; i++) {
    const a = i * TURN / total + (i % 3 - 1) * .12 + variant * .52;
    const radius = variant === 2 ? 2.05 + lv * .27 : 2.1 + lv * .40 + (variant === 1 ? .53 : 0);
    const dd = variant === 2 ? radius * (i % 3 === 1 ? .58 : 1.02) : radius;
    const cx = Math.round(Math.cos(a) * dd), cz = Math.round(Math.sin(a) * dd * (variant === 1 ? .77 : 1.05));
    const large = i === 0 || (i + lv) % 3 === 1;
    const r = variant === 3 ? (large ? 1.25 + lv * .072 : .89) : large ? 1.26 + lv * .14 : 1.02 + lv * .065;
    const h = (large ? 2 : 1) + Number(lv >= 3 && i % 2 === 0) + Number(variant === 0 && lv === 5 && i === 0);
    mushroom(v, cx, cz, h, r, variant === 3 ? (i % 2 ? 3 : 1) : variant, lv);
    if (lv >= 4 && i % 4 === 1) stroke(v, [cx, 0, cz - 1], [cx, 1, cz - 2], moss[1]);
  }
}

function butterfly(c: Ctx, at: Point, second: boolean, loop: boolean) {
  const ink = second ? ["#725281", "#c296c5"] : ["#a45838", "#edaa48"];
  const wings = (up: boolean) => {
    const part = new PixelVox(c.v.seed);
    part.box(0, 0, -1, 1, 1, 1, "#524a3d");
    for (const s of [-1, 1]) {
      part.put(s, 0, up ? -1 : 0, ink[0]);
      part.put(s, up ? 1 : 0, up ? -1 : 1, ink[1]);
    }
    return part;
  };
  // Two states of the same butterfly share position. The static pose uses the open wings.
  const keys = (closed: boolean): PathKey[] => Array.from({ length: 16 }, (_, n) => {
    const a = n * TURN / 16, phase = n / 16;
    return [phase, loop ? Math.sin(a) * 1.8 : 0, Math.sin(a * 2) * .45, loop ? (Math.cos(a) - 1) * .82 : .27 * Math.sin(a),
      (n % 2 === (closed ? 1 : 0)) ? 1 : 0];
  });
  for (const closed of [false, true]) c.addRotor({
    vox: wings(closed), pivot: [...at], axis: "y", speed: 0,
    path: { period: loop ? 3.35 : 1.1, offset: second ? .21 : 0, hideAtRest: closed, keys: keys(closed), linear: true },
  });
}

export function butterflyMeadow(c: Ctx) {
  const { v, lv, variant } = c;
  const count = 3 + lv + Number(lv >= 3) + Number(lv >= 4);
  const color = ["#cc9dc2", "#e1bf66", "#87a5c4", "#f0e5cf"];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), a = i * 2.4;
    const r = variant === 3 ? 3.3 + lv * .22 : 1.15 + (i % 4) * .87 + lv * .08;
    const x = variant === 0 ? -3.75 + 7.5 * t : Math.cos(a) * r;
    const z = variant === 0 ? Math.sin(t * Math.PI * 1.6) * 2.6 : Math.sin(a) * r * (variant === 2 ? .79 : 1.05);
    const h = variant === 2 ? 2.5 + i % 3 + lv * .28 : (i % 3 ? 1 : 2) + lv * .16;
    starFlower(v, x, z, h, color[(i + variant) % color.length], i % 3);
    if (lv >= 3) {
      const blade = polar(x, 1, z, a, .86);
      stroke(v, [x, 0, z], blade, GREEN[1]);
    }
  }
  butterfly(c, [-.7, variant === 2 ? 5.2 + lv * .35 : 4 + lv * .18, .6], false, lv >= 3);
  if (lv >= 4) butterfly(c, [2.1, variant === 2 ? 6.25 : 4.3, -1.45], true, true);
  if (variant === 2 && lv >= 2) starFlower(v, -.83, 3.56, lv === 2 ? 3.45 : 4.05, color[lv % 4], 1);
}

type CairnStone = readonly [y: number, x: number, z: number, rx: number, rz: number, lift: number];
function cairn(v: PixelVox, x0: number, z0: number, layers: readonly CairnStone[], lv: number) {
  for (const [i, [y, x, z, rx, rz, h]] of layers.entries()) {
    stone(v, [x0 + x, y, z0 + z], rx, h, rz, i % 2 ? grayRock : granite, i * 13 + x0, false, lv >= 4 && i === 1 ? .18 : 0);
  }
}

export function rockCairn(c: Ctx) {
  const { v, lv, variant } = c;
  const forms: readonly CairnStone[][] = [
    [[0, 0, 0, 2.6, 2.3, 1], [2, -.18, .26, 2.28, 1.17, .35], [3, .36, 0, 1.75, 1.13, .24],
      [4, .62, -.4, 1.66, .88, .22], [5, -.27, -.3, 1.28, .95, .24], [6, .15, 0, 1.2, .81, .14], [7, .36, .1, .64, .78, .15]],
    [[0, 0, 0, 2.56, 2.4, 1.18], [2, .17, .14, 1.98, 1.8, 1.2], [4, -.28, -.15, 1.52, 1.36, .83],
      [5, .32, .06, 1.22, .98, .7], [6, -.21, -.29, 1.13, 1.02, 1], [8, .15, .1, .87, .9, .65], [9, .15, 0, .55, .65, .55]],
    [[0, 0, 0, 1.92, 1.77, .9], [1, .2, .15, 1.43, 1.4, .79], [2, .38, -.3, 1.22, .99, .87],
      [3, .12, -.15, .91, .97, .51], [4, -.07, -.2, .86, .83, .51], [5, .25, .13, .73, .73, .49], [6, .16, .20, .65, .7, .05]],
    [[0, 0, 0, 2.23, 1.89, 1.35], [2, -.5, .1, 1.31, 1.14, 1.75], [4, -.73, .36, 1.68, 1.22, .81],
      [5, -.31, .42, 1.04, 1.32, 1.15], [7, .14, .42, 1.38, .98, 1.64], [9, .58, .39, 1.24, 1.06, 1.15],
      [11, .28, .4, .83, .84, .76]],
  ];
  const levels = forms[variant].slice(0, lv + 2);
  if (variant === 2) {
    cairn(v, -2.45, 0, levels, lv);
    cairn(v, 2.43, 1.4, levels.slice(0, Math.max(2, levels.length - (lv >= 3 ? 1 : 2))), lv);
  } else {
    cairn(v, 0, 0, levels, lv);
    if (lv >= 4) stone(v, [2.9, 0, 1.8], 1.16 + (lv - 4) * .41, lv >= 5 ? 1.28 : .89, 1.04, grayRock, 1, true);
  }
  if (lv === 2) v.put(variant === 2 ? -2 : 1, levels.at(-1)![0], 1, granite[2]);
  if (lv === 5) {
    stone(v, [-2.95, 0, -1.85], 1.25, 1.03, 1.08, grayRock, 4);
    stone(v, [.65, 0, 3.15], 1.18, 1.04, .88, granite, 7, true);
  }
}
