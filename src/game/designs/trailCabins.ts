import { disc } from "./commerceKit";
import { bench, door, gable, type Ctx } from "./kit";
import { leanRoof, trailBeam, trailFeature } from "./outdoorTrailKit";

function logs(c: Ctx, x: number, z: number, right: number, front: number, top: number, round = false) {
  const { v } = c;
  for (let y = 0; y < top; y++) {
    const color = y % 2 === 0 ? "oak" : "wood";
    const notches = Number(y % 2 === 0 && round);
    for (const a of [x, right - 1]) v.box(a, y, z - notches, a + 1, y + 1, front + notches, color);
    for (const d of [z, front - 1]) v.box(x - 1 + notches, y, d, right + 1 - notches, y + 1, d + 1, color);
  }
}

export function logCabin(c: Ctx) {
  const { v, lv, variant } = c;
  const right = variant === 2 ? 2 : variant === 3 ? 5 : 4;
  const left = variant === 2 ? -5 : -4;
  const rear = variant === 1 ? -6 : -5;
  const front = variant === 3 ? 4 : 3;
  const eave = 4 + Number(lv >= 3) + (variant === 3 ? 2 : 0);
  logs(c, left, rear, right, front, eave, variant === 1);
  if (variant === 3) {
    for (let x = left - 1; x <= right; x++) {
      const y = eave + Math.floor((x - left + 1) * .56);
      v.box(x, y, rear - 1, x + 1, y + 1, front + 2, "slate");
      v.box(x, eave, front - 1, x + 1, y, front, "glass", .10);
    }
    v.box(left + 1, 2, front - 1, right - 1, eave, front, "glass", .15);
    for (const x of [left + 2, right - 2]) v.box(x, 2, front, x + 1, eave + 1, front + 1, "oak");
  } else {
    gable(v, left - 1, eave - 1, rear - 1, right, front, "x", "slate", "oak");
    v.box(1, 2, front - 1, 3, 4, front, "glass", .16);
  }
  if (variant === 2) {
    logs(c, 2, -5, 6, 0, 4 + Number(lv >= 4));
    gable(v, 1, 3 + Number(lv >= 4), -6, 6, 0, "z", "slate", "oak");
    v.box(3, 0, 0, 6, 1, front + 1, "woodLight");
  }
  if (variant === 1) {
    v.box(-3, 0, rear + 2, -1, eave + 4, rear + 4, "granite");
    v.box(-4, eave + 3, rear + 1, 0, eave + 4, rear + 5, "stone");
  }
  door(v, variant === 2 ? -3 : -1, 0, front - 1, "woodDark", 2, 3, lv >= 2);
  if (lv >= 2) {
    v.box(left, 0, front, right, 1, front + 2, "woodLight");
    for (const x of [left, right - 1]) v.box(x, 0, front + 1, x + 1, eave - 1, front + 2, "oak");
    v.box(left - 1, eave - 1, front, right + 1, eave, front + 3, "woodDark");
  }
  if (lv >= 3) {
    const x = variant === 1 ? -3 : right - 2;
    v.box(x, eave - 2, rear + 2, x + 2, eave + 5, rear + 4, "granite");
    v.box(x - 1, eave + 4, rear + 1, x + 3, eave + 5, rear + 5, "stone");
    v.box(right - 2, 2, front - 1, right - 1, 4, front + 1, "woodDark");
    c.smoke(x + 1, eave + 5, rear + 3);
  }
  if (lv >= 4 && variant !== 3) {
    v.hollowBox(left + 1, eave + 1, -1, left + 4, eave + 4, front, "oak");
    v.put(left + 2, eave + 2, front - 1, "glass", .15);
    gable(v, left, eave + 3, -1, left + 4, front, "x", "slate", "oak");
  } else if (lv >= 4) {
    v.box(left, 3, front + 1, right, 4, front + 3, "woodLight");
    for (const x of [left, right - 1]) v.box(x, 0, front + 2, x + 1, 5, front + 3, "oak");
  }
  if (lv === 5) {
    bench(v, left + 1, 1, front + 1, "x", "woodLight");
    v.box(right - 2, 1, front + 1, right, 2, front + 2, "crate");
    v.put(right - 1, eave - 2, front + 1, "warmGlow", .65);
  }
  trailFeature(c, "eave", Math.trunc((left + right) / 2), eave, front - 1, 3);
}

export function stoneBothy(c: Ctx) {
  const { v, lv, variant } = c;
  const top = 4 + Number(lv >= 3);
  const front = variant === 3 ? 2 : 3;
  const wall = variant === 1 ? "limestone" : "granite";
  const entry = variant === 3 ? 2 : -1;
  if (variant === 1) {
    for (let y = 0; y <= top + 2 + Number(lv >= 4); y++) {
      const r = y <= 2 ? 4.6 : Math.max(1, 4.5 - (y - 2) * .8);
      disc(v, .5, -.5, y, y + 1, r, (x, _, z) => (x + y + z) % 4 ? wall : "stone", y < 3 ? r - 1.4 : -1);
    }
    v.clear(-1, 0, 1, 2, 3, 5);
    v.box(-1, 0, 1, 2, 3, 2, "woodDark");
    for (const x of [-2, 2]) v.box(x, 0, 2, x + 1, 3, 4, "limestone");
    v.box(-2, 3, 2, 3, 4, 5, "slate");
  } else {
    const w = variant === 0 ? 5 : variant === 2 ? 3 : 5;
    const rear = variant === 0 ? -3 : -5;
    v.hollowBox(-w, 0, rear, w + 1, top, front, wall);
    for (let y = 0; y < top; y++) for (const x of [-w, w]) {
      for (let z = rear + y % 2; z < front; z += 3) v.put(x, y, z, "stone");
    }
    if (variant === 3) {
      leanRoof(v, -w - 1, w + 2, rear - 1, front + 1, top, 2, "slate", "x");
      for (let x = -w; x <= w; x++) v.box(x, top - 1, front - 1, x + 1, top + Math.round((x + w) / w), front, wall);
    } else {
      gable(v, -w - 1, top - 1, rear - 1, w + 1, front, variant === 0 ? "z" : "x", "slate", wall);
    }
    door(v, entry, 0, front - 1, "woodDark", 2, 3, false);
    if (variant === 2) v.box(-4, 0, rear, -2, 3, 1, "stone");
  }
  if (lv >= 2) {
    v.box(2, top - 1, -2, 4, top + 4, 0, "stone");
    v.box(1, top + 3, -3, 5, top + 4, 1, "slate");
    v.box(entry - 1, 0, front, entry + 3, 1, front + 2, "stone");
  }
  if (lv >= 3) {
    const x = variant === 1 ? 2 : variant === 3 ? -2 : 3;
    v.box(x, 1, front - 1, x + 1, 3, front, "glass", .10);
    v.box(x - 1, 3, front - 1, x + 2, 4, front + 1, "limestone");
  }
  if (lv >= 4) {
    const x = variant === 3 ? 5 : -5;
    for (let i = 0; i < 4; i++) v.box(x, 0, front + i, x + 1, i < 2 ? 2 : 1, front + i + 1, wall);
    if (variant === 0 || variant === 2) {
      v.box(-3, 3, front - 1, 2, 4, front + 2, "slate");
      v.box(-3, 0, front + 1, -2, 3, front + 2, "oak");
    }
  }
  if (lv === 5) {
    v.box(-3, 0, front + 2, -1, 2, front + 3, "wood");
    v.put(entry + 2, 2, front, "warmGlow", .5);
    c.smoke(3, top + 4, -1);
  }
  trailFeature(c, "eave", 0, top, front - 1, 2);
}

export function gardenGazebo(c: Ctx) {
  const { v, lv, variant } = c;
  const height = 5 + Math.floor(lv / 2);
  const roof = ["#4a6864", "terracotta", "oak", "slate"][variant];
  const columns: readonly [number, number][] = variant === 0 || variant === 3 ?
    [[-3,-3],[-3,3],[3,-3],[3,3],[0,-4],[-4,0],[4,0]] :
    variant === 1 ? [[-3,-2], [3,-2], [-3,3], [3,3]] : [[-4,-3],[4,-3],[-4,3],[4,3]];
  for (const [x, z] of columns) {
    v.put(x, 0, z, variant === 3 ? "marbleShade" : "stone");
    v.box(x, 1, z, x + 1, height + 1, z + 1, variant === 3 ? "iron" : "oak");
    if (lv >= 3) trailBeam(v, [x, height - 2, z], [Math.round(x / 2), height, z], "woodDark");
  }
  if (variant === 0) {
    for (let tier = 0; tier < 4; tier++) disc(v, .5, .5, height + tier, height + tier + 1, 5.4 - tier, roof);
  } else if (variant === 1) {
    for (let y = 0; y < 4; y++) {
      const w = 5 - y;
      v.box(-w, height + y, -w + 1, w + 1, height + y + 1, w + 1, roof);
      v.put(w, height + y + 1, w, "gold");
      v.put(-w, height + y + 1, -w + 1, "gold");
    }
    if (lv >= 4) v.box(-2, height + 4, -2, 3, height + 5, 3, roof);
  } else if (variant === 2) {
    for (const x of [-4, 4]) v.box(x, height, -4, x + 1, height + 1, 5, "woodDark");
    for (let z = -4; z <= 4; z += 2) v.box(-5, height + 1, z, 6, height + 2, z + 1, roof);
    if (lv >= 4) for (let x = -3; x <= 3; x += 2) v.box(x, height + 2, -4, x + 1, height + 3, 5, roof);
  } else {
    for (let y = 0; y < 6; y++) disc(v, .5, .5, height + y, height + y + 1, 4.8 - y * .8, y % 2 ? "slate" : roof);
    v.box(0, height + 5, 0, 1, height + 8, 1, "brass");
  }
  if (lv >= 2) bench(v, -2, 0, -2, "x", "woodLight");
  if (lv >= 4) for (const x of [-3, 3]) {
    v.box(x, 1, -2, x + 1, 2, 2, "oak");
    for (const z of [-1, 1]) v.put(x, 0, z, "stone");
  }
  if (lv >= 5) {
    v.box(-2, 0, 1, 3, 1, 3, "path");
    v.box(0, height - 2, 0, 1, height + 1, 1, "iron");
    v.put(0, height - 2, 0, "warmGlow", .72);
  }
  trailFeature(c, "pavilion", 0, height, 2, 3);
}

function telescope(c: Ctx, x: number, y: number, z: number, size: number, kind: number) {
  const { v } = c;
  const base = y + 3;
  const leg = kind === 2 ? "steelLight" : "woodDark";
  for (const [dx, dz] of [[-1, 1], [1, 1], [0,-1]]) trailBeam(v, [x + dx, y, z + dz], [x, base, z], leg);
  const objective: [number, number, number] = [x + 1, base + size, z - size];
  trailBeam(v, [x - 1, base - 1, z + 1], objective, kind === 1 ? "brass" : "steelDark", size >= 3 ? 2 : 1);
  v.put(objective[0], objective[1], objective[2] - 1, "glass", .16);
}

export function stargazingDeck(c: Ctx) {
  const { v, lv, variant } = c;
  const platform = variant === 3 || lv >= 3 && variant === 0;
  const f = platform ? (variant === 3 ? 2 + Number(lv >= 3) : 1) : 0;
  const offset = variant === 3 ? -2 : 0;
  if (variant === 3) {
    disc(v, .5, .5, f - 1, f, 4.3 + Number(lv >= 3), "oak");
    for (const x of [-3,3]) for (const z of [-2,2]) v.box(x, 0, z, x + 1, f, z + 1, "woodDark");
    for (let n = 0; n < f; n++) v.box(-1, 0, 4 + n, 2, f - n, 5 + n, "woodLight");
    if (lv >= 2) for (const x of [-3, 3]) v.box(x, f, -2, x + 1, f + 1, 3, "woodDark");
  } else if (platform) {
    v.box(-4, 0, -3, 5, 1, 3, "woodLight");
  } else if (variant === 1) {
    disc(v, .5, -.5, 0, 2 + Number(lv >= 3), Math.min(4.5, 2.8 + lv * .35), "stone",
      lv < 3 ? 2.1 : 2.7);
    v.clear(-1, 0, 1, 2, 3, 5);
  } else if (variant === 2) {
    v.put(0, 0, 0, "steelLight");
    if (lv >= 3) for (const [x, z] of [[-2,0],[2,0],[0,-3]]) {
      v.box(x, 0, z, x + 1, 1, z + 1, "steelDark");
      trailBeam(v, [x, 0, z], [0, 2, -1], "iron");
    }
  }
  telescope(c, offset, f, -1, variant === 2 ? 3 : 2 + Number(lv >= 4), variant);
  if (lv >= 2) bench(v, -2, f, 2, "x", "wood");
  if (lv >= 3 && platform) for (const x of [-3, 3]) {
    v.box(x, f, -1, x + 1, f + 2, 0, "oak");
    v.box(x, f + 1, -1, x + 1, f + 2, 3, "woodDark");
  }
  if (lv >= 4) {
    if (variant === 3 || variant === 0) telescope(c, 2, f, 1, 2, 1);
    else for (let x = -3; x < -1; x++) v.box(x, f, -2, x + 1, f + 3, 2, variant === 1 ? "stone" : "steelLight");
  }
  if (lv === 5) for (const x of [-3, 3]) {
    v.box(x, f, 2, x + 1, f + 2, 3, "oak");
    v.put(x, f + 2, 2, "warmGlow", .45);
  }
}
