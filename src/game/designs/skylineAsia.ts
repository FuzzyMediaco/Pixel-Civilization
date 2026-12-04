import { disc } from "./commerceKit";
import type { Ctx } from "./kit";
import { namedTowerSummit } from "../namedTowerDimensions";
import { approach, beam, entryCanopy, frontDoors, glazedSkin, loft, mast } from "./skylineArtKit";

const frosted = "#b9ccd0";
const mullion = "#809197";
const pale = "#d4dbda";
const baseStone = "#8d9895";

export function taipei101(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const modules = [3, 4, 5, 6, 8][lv - 1];
  const yBase = Math.round(height * .14) + (variant === 2 ? 3 : 0);
  const pitch = Math.floor((height * .84 - yBase) / modules);
  const w = 5 + Number(lv >= 4);
  const base = { wall: "#829b9a", glass: "#35616d", trim: "#c5c7bc", pitch: 3, light: .12 };
  glazedSkin(v, 0, 0, 0, w + Number(variant === 2), w - 1, yBase, base);
  const yTop = yBase + modules * pitch;
  const widths = Array.from({ length: yTop - yBase }, (_, y) => {
    const tier = Math.floor(y / pitch);
    const course = y % pitch;
    const skirt = variant === 1 ? 3 : 2;
    return w - skirt + Math.round(course * skirt / (pitch - 1)) + Number(tier < 2 && lv >= 4);
  });
  loft(v, -w - 1, w + 2, -w - 1, w + 2, yBase, yTop, (x, y, z) => {
    const r = widths[y - yBase];
    return Math.abs(x) <= r && Math.abs(z) <= r && Math.abs(x) + Math.abs(z) < r * 2 - Number(lv >= 3);
  }, (x, y, z) => {
    const course = (y - yBase) % pitch;
    if (course === pitch - 1) return [variant === 3 ? "#87bdbf" : frosted, variant === 3 ? .35 : .08];
    if (course === 0) return "#274b53";
    const jamb = Math.abs(x) === widths[y - yBase] && (z + 40) % 3 === 0 ||
      Math.abs(z) === widths[y - yBase] && (x + 40) % 3 === 0;
    return jamb ? mullion : [course % 4 === 0 ? "#558c8f" : "#4c8385", variant === 3 ? .24 : .11];
  });
  glazedSkin(v, 0, 0, yTop, 3 + Number(lv >= 4), 3, yTop + 4 + lv, base);
  v.box(-2, yTop + 4 + lv, -2, 3, yTop + 7 + lv, 3, frosted);
  mast(c, 0, yTop + 7 + lv, 0, height - yTop - 8 - lv, "silver");
  if (lv >= 3) for (const x of [-5, 5]) for (const z of [-5, 5]) {
    const h = yBase + pitch - 2;
    v.box(x, h, z, x + 1, h + 2, z + 1, "#94a98f");
  }
  if (variant === 2) {
    const front = w - 1;
    glazedSkin(v, 0, front - 1, 0, 5, 2, 7 + lv, { ...base, wall: frosted });
    entryCanopy(v, 0, front + 1, 4, 2, 4, pale, mullion);
  } else if (variant === 1) {
    for (const x of [-w + 1, w - 1]) v.box(x, 0, w - 1, x + 1, yBase + 1, w + 1, mullion);
    frontDoors(v, 0, 0, w - 1, 2, 4, "steelDark");
  } else if (variant === 3) {
    entryCanopy(v, 1, w - 1, 4, 3, 5, "steelDark", "#7a9696");
    v.box(-2, 5, w + 1, 5, 6, w + 2, "warmGlow", .45);
  } else frontDoors(v, 0, 0, w - 1, 2, 3, "steelDark");
}

export function petronasTwinTowers(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const w = 5 + Number(lv >= 4), half = w + (variant === 1 ? 3 : 2);
  const top = Math.round(height * .83), bell = Math.round(height * .93);
  const loftRadius = Array.from({ length: top }, (_, y) => {
    const tier = Math.floor(6 * y / top);
    return Math.max(3, w - Math.max(0, tier - 1));
  });
  const ribs = variant === 2 ? .71 : .85;
  const light = variant === 3 ? .38 : .12;
  for (const side of [-1, 1]) {
    const x = side * half;
    loft(v, x - w, x + w + 1, -w, w + 1, 0, top, (xx, y, z) => {
      const r = loftRadius[y], ax = Math.abs(xx - x), az = Math.abs(z);
      const square = Math.max(ax, az) <= Math.floor(r * ribs);
      const diamond = ax + az <= r + Number(variant !== 2);
      return square || diamond;
    }, (xx, y, z) => {
      const ridge = Math.floor(6 * (y + 1) / top) !== Math.floor(6 * y / top);
      if (y % (variant === 2 ? 4 : 3) === 0 || ridge) return [frosted, variant === 3 ? .23 : 0];
      const panel = (Math.abs(xx - x) + Math.abs(z)) % 3;
      return panel === 0 ? "#adbbbf" : ["#527a8d", light];
    });
    for (let y = top; y <= bell; y++) {
      const r = 3.4 - (y - top) * 2.3 / (bell - top);
      disc(v, x + .5, .5, y, y + 1, r, y % 3 === 0 ? "silver" : "chrome");
    }
    mast(c, x, bell + 1, 0, height - bell - 2, "chrome");
    if (lv >= 4) disc(v, x + .5, .5, bell + 2, bell + 3, 1.5, "silver");
    if (variant === 3) {
      glazedSkin(v, x, 4, 0, 3, 3, 5 + lv, { wall: frosted, glass: "#81a4ae", trim: pale, light: .34 });
      frontDoors(v, x, 0, 7, 2, 3, mullion);
    } else frontDoors(v, x, 0, w - 1, 2, 3, mullion);
    if (lv >= 4) approach(c, x, w, 2, 3);
  }
  const walkway = Math.floor(top * .45) + Number(lv >= 3) * 2;
  const reach = half - 3;
  const length = variant === 1 ? 3 : 2;
  v.box(-reach, walkway - 1, -length, reach + 1, walkway + 1, length + 1, "steel");
  for (const z of [-length, length]) {
    for (const y of [walkway + 1, walkway + 3]) {
      v.box(-reach, y, z, reach + 1, y + 1, z + 1, "#b9dfe4", variant === 3 ? .48 : .18);
    }
    v.box(-reach, walkway + 2, z, reach + 1, walkway + 3, z + 1, "steel");
    for (let x = -reach; x <= reach; x += 3) {
      v.box(x, walkway + 1, z, x + 1, walkway + 5, z + 1, "steelLight");
    }
  }
  v.box(-reach, walkway + 4, -length, reach + 1, walkway + 5, length + 1, frosted);
  if (variant === 1 || lv >= 3) for (const side of [-1, 1]) {
    const tower = side * (half - 2);
    for (const z of [-1, 1]) beam(v, [tower, walkway - 7, z], [side * 2, walkway - 1, z], mullion);
  }
  if (variant === 1 && lv >= 4) v.box(-reach, walkway + 5, -1, reach + 1, walkway + 6, 2, frosted);
}

export function hsbcHongKong(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 8 + Number(lv >= 4), d = 4 + Number(lv >= 3);
  const ground = variant === 2 ? 7 : 4;
  const blocks = 2 + Number(lv >= 2) + Number(lv >= 4);
  const summit = namedTowerSummit(c.id, lv);
  const floor = Math.floor((summit - ground - (lv >= 4 ? 3 : 0)) / blocks) - 2;
  const skin = { wall: "#67808b", glass: "#395b6b", trim: "#929d9e", floor: 3, pitch: 2, light: variant === 3 ? .40 : .12 };
  const height = ground + blocks * (floor + 2);
  for (let i = 0; i < blocks; i++) {
    const y = ground + i * (floor + 2);
    const width = w - Number(i === blocks - 1);
    glazedSkin(v, 0, -1, y, width, d, y + floor, skin);
    if (i < blocks - 1) for (const x of [-w + 2, w - 2]) {
      v.box(x, y + floor, -d, x + 2, y + floor + 2, d, "#73888a");
    }
    // The sloping ties express floors suspended from the outer steel masts.
    for (const z of [-d - 2, d]) {
      const reach = w + 2;
      const tie = variant === 1 ? 3 : 2;
      beam(v, [-reach, y + floor + 1, z], [0, y + floor - tie, z], pale);
      beam(v, [reach, y + floor + 1, z], [0, y + floor - tie, z], pale);
      if (variant === 1 || lv >= 5) beam(v, [-reach, y + floor, z], [reach, y + floor, z], mullion);
    }
  }

  for (const x of [-w - 2, w + 2]) {
    for (const z of [-d - 2, d]) {
      v.box(x, 0, z, x + 2, height, z + 1, "steelDark");
      v.box(x, 0, z + 1, x + 1, height, z + 2, frosted);
    }
    const branch = x < 0 ? height - 5 : height - 9;
    v.box(Math.min(x, x - Math.sign(x) * 3), branch, -d - 1, Math.max(x, x - Math.sign(x) * 3) + 1, branch + 2, d + 1, pale);
    if (variant === 1 || lv >= 3) beam(v, [x, branch, -d - 2], [x, branch - 5, d], mullion);
  }
  if (variant === 2 || lv >= 3) for (const sign of [-1, 1]) {
    const offset = sign * 4;
    beam(v, [offset, 0, d + 2], [offset, ground, d - 4], "chrome");
    if (variant === 2) approach(c, offset, d + 2, 1, 5);
  }
  if (variant === 3) {
    glazedSkin(v, w - 2, 0, ground, 2, 3, height - 3, { ...skin, light: .47 });
    for (const z of [-3, 3]) v.box(w, 0, z, w + 1, ground + 1, z + 1, frosted);
  }
  if (lv >= 4) {
    v.box(-4, height - 2, -4, 4, height + 1, -3, "silver");
    for (const x of [-3, 3]) v.box(x, height - 1, -4, x + 1, height + 3, -3, "steelDark");
  }
}

export function marinaBaySands(c: Ctx) {
  const { v, lv, variant, hx } = c;
  const separation = 10 + Number(lv >= 3) * 2 + Number(variant === 2);
  const towerWidth = 3 + Number(lv >= 4);
  const roof = namedTowerSummit(c.id, lv) - (variant === 1 || lv >= 4 ? 6 : 3);
  const alignment = (x: number) => -Math.round(x * .04);
  for (const center of [-separation, 0, separation]) {
    const w = towerWidth;
    const offset = alignment(center);
    const sections = Array.from({ length: roof }, (_, y) => {
      const course = y / (roof - 1);
      const sweep = (variant === 0 ? 2 : 2.5) * Math.sin(Math.PI * course);
      const shoulder = 3 + Number(lv >= 2) + Math.floor(sweep) + Number(variant === 3 && course > .84);
      return [offset - shoulder + Math.round(1.5 * course), offset + shoulder - Math.round(2.3 * course)];
    });
    loft(v, center - w, center + w + 1, -7, 8, 0, roof, (x, y, z) => {
      const [back, front] = sections[y];
      return z >= back && z <= front && !(Math.abs(x - center) >= w && (z === back || z === front));
    }, (x, y, z) => {
      const spine = Math.abs(x - center) === w || (x - center + w) % 3 === 0;
      if (spine || y % 6 === 0) return frosted;
      return [z > offset ? "#6a9fb1" : "#458397", variant === 3 ? .45 : .13];
    });
    if (lv >= 2) frontDoors(v, center, 0, sections[0][1], 2, 3, mullion);
    if (lv >= 3 || variant === 3) {
      entryCanopy(v, center, sections[0][1], 3, 3, 3, "glassDark", "#9caa9e");
    }
  }

  const west = -Math.min(hx - 2, separation + (variant === 2 ? 10 : 8) + Number(lv >= 3));
  const east = Math.min(hx - 2, separation + (variant === 2 ? 6 : 7));
  const depth = variant === 1 ? 5 : 4;
  const rows = Array.from({ length: east - west + 1 }, (_, i) => {
    const t = i / (east - west);
    return Math.round(depth * Math.pow(Math.sin(Math.PI * t), .55));
  });
  for (let x = west; x <= east; x++) {
    const r = rows[x - west];
    const z = alignment(x);
    const rise = 1 + Number(x < west + (variant === 2 ? 6 : 3) && lv >= 2);
    const tint = variant === 3 && (x + 50) % 4 === 0 ? "silver" : pale;
    v.box(x, roof, z - r, x + 1, roof + rise + 1, z + r + 1, tint);
    v.box(x, roof + 1, z - r - 1, x + 1, roof + 2, z + r + 2, "#a0aaa7");
    if (lv >= 3 || variant === 2) for (const edge of [z - r - 1, z + r + 1]) {
      v.put(x, roof + 2, edge, "steelLight", variant === 3 ? .3 : 0);
    }
  }
  // Garden decks and the infinity pool are built into the occupied skypark.
  if (variant === 1 || lv >= 4) {
    for (const x of [-6, 0, 6]) {
      for (let dx = x - 2; dx < x + 3; dx++) {
        const z = alignment(dx);
        v.box(dx, roof + 2, z - 3, dx + 1, roof + 3, z, "leafDark");
      }
      const tree = alignment(x) - 2;
      v.put(x, roof + 3, tree, "wood");
      v.box(x - 1, roof + 4, tree - 1, x + 2, roof + 5, tree + 2, "leaf");
      v.put(x, roof + 5, tree, "leafLight");
    }
    for (let x = -7; x < 9; x++) {
      const z = alignment(x);
      v.box(x, roof + 2, z + 1, x + 1, roof + 3, z + 3, "water");
    }
  }
  if (variant === 2 || lv === 5) {
    for (let x = west + 4; x < west + 10; x++) {
      const z = alignment(x);
      v.box(x, roof + 2, z - 2, x + 1, roof + 3, z + 3, "limestone");
      for (const side of [-2, 2]) v.put(x, roof + 3, z + side, mullion);
    }
  }
}

export function burjKhalifa(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const top = Math.round(height * .87);
  const reach = 12 + Number(lv >= 4) + Number(variant === 1);
  const levelCount = [9, 12, 15, 17, 20][lv - 1];
  const angles = [Math.PI * .5, Math.PI * 7 / 6, Math.PI * 11 / 6].map(a => [Math.cos(a), Math.sin(a)] as const);
  const sections = Array.from({ length: top }, (_, y) => {
    const floor = y / (top - 1);
    const base = Math.max(1, Math.round(6 * (1 - floor) ** .94));
    const lengths = angles.map((_, side) => {
      const stage = Math.min(levelCount, Math.floor(floor * levelCount + side / 3));
      const taper = 1 - stage / levelCount;
      return Math.max(base + 1, Math.round(reach * taper ** (variant === 1 ? 1.09 : .84)) - (stage % 3 === side ? 2 : 0));
    });
    return { base, lengths };
  });
  loft(v, -reach - 1, reach + 2, -reach - 1, reach + 2, 0, top, (x, y, z) => {
    const { base, lengths } = sections[y];
    if (Math.hypot(x, z) <= base + .3) return true;
    return angles.some(([cx, sz], i) => {
      const along = x * cx + z * sz;
      if (along <= 0 || along > lengths[i]) return false;
      const side = -x * sz + z * cx;
      const width = Math.max(.95, base - 2 * (along / lengths[i]) ** 4);
      return Math.abs(side) <= width;
    });
  }, (x, y, z) => {
    const strip = (Math.abs(x) + Math.abs(z)) % 3 === 0;
    const tier = Math.floor(y / top * levelCount);
    const level = tier !== Math.floor((y + 1) / top * levelCount);
    if (level) return frosted;
    if (strip) return [variant === 3 ? "#a7bfcd" : mullion, variant === 3 ? .27 : 0];
    return [y % 4 === 0 || tier % 3 === 0 ? "#7b9eb3" : "#5b839c", variant === 3 ? .23 : .07];
  });
  const collar = top + Math.round((height - top) * .32);
  disc(v, .5, .5, top, collar, 1.75, "chrome");
  mast(c, 0, collar, 0, height - collar - 1, "steelLight");
  if (lv >= 4) disc(v, .5, .5, collar - 1, collar, 2.25, "silver");

  const front = sections[1].lengths[0];
  if (variant === 2) {
    glazedSkin(v, 0, front - 2, 0, 4, 2, 5 + lv, { wall: pale, glass: "#739caa", trim: "steel", pitch: 4 });
    entryCanopy(v, 0, front, 4, 2, 4, "#83aabb", "steel");
  } else if (variant === 1) {
    for (const sign of [-1, 1]) {
      const x = sign * 4;
      beam(v, [x, 0, front - 3], [x, 4 + lv, front - 7], mullion);
    }
  } else if (variant === 3) {
    entryCanopy(v, 0, front, 3, 2, 4, "steelDark", "steel");
    v.box(-2, 4, front + 1, 3, 5, front + 2, "#a7c8d1", .49);
  }
  if (lv >= 3 || variant === 2) approach(c, 0, front + 1, 2, 4, "#b4b4a9");
}
