import { disc } from "./commerceKit";
import { archway, clockFace, PixelVox, type Ctx } from "./kit";
import { namedTowerSummit } from "../namedTowerDimensions";
import { approach, at, beam, belt, entryCanopy, frontDoors, glazedSkin, loft, mast, roofRailing } from "./skylineArtKit";

const limestone = "#c8bd9f";
const crownStone = "#e1d8be";
const glass = "#4e717f";
const slate = "#4e5056";
const steel = "#8c9da8";
const rim = "#9ba7ac";

export function willisTower(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const roof = Math.round(height * .84);
  const w = 3 + Number(lv >= 3);
  const spacing = w * 2 + 1, edge = spacing + w;
  // North is -Z. The northwest and southeast tubes end at floor 50. The two
  // top tubes are the west and center. Skin the union to avoid internal walls.
  const tiers = [[50, 90, 66], [108, 108, 90], [66, 90, 50]];
  const tubeRoofs = tiers.map(row => row.map(floor => Math.round(roof * floor / 108)));
  const tubeTop = (x: number, z: number) => tubeRoofs[Math.floor((z + edge) / spacing)][Math.floor((x + edge) / spacing)];
  const mechanicalFloors = [.27, .49, .63, .83].map(level => Math.round(roof * level));
  const tubeSeam = (a: number) => a + edge === spacing || a + edge === spacing * 2;
  loft(v, -edge, edge + 1, -edge, edge + 1, 0, roof, (x, y, z) => {
    const groove = variant === 2 && y >= 4 && ((Math.abs(x) >= edge - 1 && tubeSeam(z)) || (Math.abs(z) >= edge - 1 && tubeSeam(x)));
    return !groove && y < tubeTop(x, z);
  }, (x, y, z) => {
    if (y >= tubeTop(x, z) - 1) return lv >= 5 ? "#667077" : "#343b42";
    if (mechanicalFloors.some(level => Math.abs(level - y) < 2)) return "#222b32";
    const rib = (x + edge) % (variant === 2 ? 3 : 2) === 0 && (z + edge) % 2 === 0;
    if (rib || y % 4 === 0) return "#33393f";
    return [variant === 3 ? "#665f53" : "#485863", variant === 3 ? .36 : .08];
  });
  mast(c, -spacing, roof, 0, height - roof - 1, "steelLight");
  mast(c, 0, roof, 0, height - roof - (lv >= 4 ? 3 : 5), "steelLight");
  if (variant === 1 || lv >= 4) {
    const deck = -spacing - w;
    for (const x of [-2, 2]) {
      v.box(deck - 2, roof - 5, x - 1, deck + 2, roof - 2, x + 2, "glass", .2);
      if (variant === 1) v.box(deck - 2, roof - 2, x - 2, deck + 1, roof - 1, x + 3, "steelDark");
    }
  }
  const z = edge;
  if (variant === 3) {
    entryCanopy(v, 0, z, 5, 3, 5, "#252c32", "steel");
    v.box(-4, 4, z + 1, 5, 5, z + 2, "warmGlow", .35);
  } else if (variant === 2) {
    for (const x of [-spacing, spacing]) frontDoors(v, x, 0, z, 2, 4, "steelDark");
  } else frontDoors(v, 0, 0, z, 2, 3, "steelDark");
  if (lv >= 3 || variant === 1) approach(c, 0, z + 1, 3, 5);
}

export function tribuneTower(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 4 + Number(lv >= 4), d = 4 + Number(variant === 1);
  const lobby = 6 + Number(variant === 1) * 2;
  const top = namedTowerSummit(c.id, lv) - (lv === 5 ? 17 : 10 + lv);
  const light = variant === 3 ? .32 : .12;
  const face = { wall: limestone, glass: "#3b525b", trim: crownStone, light };
  glazedSkin(v, 0, -1, 0, w + 1, d + 1, lobby, face);
  glazedSkin(v, 0, -1, lobby, w, d, top, face);
  const porch = d;
  if (variant === 1 || lv >= 4) {
    const a = variant === 1 ? 4 : 3;
    for (let y = 1; y < 7; y++) {
      const opening = Math.min(a - 1, Math.max(0, 6 - y));
      v.clear(-opening, y, porch - 1, opening + 1, y + 1, porch + 1);
      for (const x of [-opening - 1, opening + 1]) v.put(x, y, porch, crownStone);
    }
    frontDoors(v, 0, 0, porch - 1, 2, 4, "#5b5143");
  } else frontDoors(v, 0, 0, porch, 2, 3, "#5b5143");

  if (lv >= 2) for (const x of [-w + 1, -2, 2, w - 1]) {
    v.box(x, lobby, d - 2, x + 1, top, d, crownStone);
  }
  const crownW = variant === 2 ? 2 : 3;
  glazedSkin(v, 0, -1, top, crownW, crownW, top + 6 + lv, face);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const toe = w - 1 + Number(variant === 2);
    const spire = top + (variant === 2 ? 8 : 5) + lv;
    v.box(x * toe, top - 4, z * toe - 1, x * toe + 1, spire - 2, z * toe, limestone);
    if (lv >= 3 || variant === 2) {
      beam(v, [x * toe, top + 1, z * toe - 1], [x * crownW, spire - 1, z * crownW - 1], crownStone);
      beam(v, [x * toe, top + 2, z * toe - 1], [x * crownW, spire, z * crownW - 1], crownStone);
    }
    v.put(x * toe, spire - 2, z * toe - 1, crownStone, variant === 3 ? .5 : 0);
    if (lv >= 4) v.put(x * toe, spire - 1, z * toe - 1, crownStone);
  }
  if (variant === 3) {
    glazedSkin(v, -w, -1, 0, 2, 4, lobby + 5, face);
    belt(v, 0, top + 2, -1, crownW + 1, crownW + 1, "cream");
  }
  if (lv === 5) {
    for (const x of [-2, 2]) v.box(x, top + 6, -1, x + 1, top + 10 + lv, 0, crownStone);
    v.box(0, top + 6, -1, 1, top + 12 + lv, 0, limestone);
  }
  if (variant === 1 || lv >= 3) approach(c, 0, porch + 1, variant === 1 ? 3 : 2, 4);
}

export function wrigleyBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const x = 6 + Number(lv >= 3);
  const depth = 4 + Number(lv >= 3);
  const height = namedTowerSummit(c.id, lv);
  const clock = height - (lv >= 4 ? 13 + lv : 10);
  const base = Math.round(clock * .80);
  const short = Math.round(height * .62);
  const pale = "#e2dbca", shadow = "#b9b7aa", dark = "#4a6670";
  const wall = { wall: pale, glass: dark, trim: "cream", light: variant === 3 ? .38 : .1 };
  const secondZ = variant === 1 ? -2 : 0;
  glazedSkin(v, -x, -1, 0, 4, depth + 1, base, wall);
  glazedSkin(v, x, secondZ, 0, 4, depth, short - 6, wall);
  glazedSkin(v, -x, -1, base, 3, 4, clock + 4, wall);
  for (let tier = 0; tier < 3; tier++) {
    const r = 3 - tier;
    const y = clock + 4 + tier * 2;
    v.box(-x - r, y, -1 - r, -x + r + 1, y + 2, r, tier % 2 ? shadow : pale);
  }
  clockFace(v, -x, clock, 4, 2, variant === 3 ? "warmGlow" : "white", "#444943");
  v.box(x - 3, short - 6, secondZ - 3, x + 4, short - 4, secondZ + 4, pale);
  v.box(x - 2, short - 4, secondZ - 2, x + 3, short - 2, secondZ + 3, shadow);
  v.box(x - 1, short - 2, secondZ - 1, x + 2, short, secondZ + 2, pale);
  if (lv >= 2) for (const [offset, z, y] of [[-x, -1, base], [x, secondZ, short - 6]]) {
    belt(v, offset, y - 2, z, 5, depth, pale);
  }
  if (lv >= 3 || variant === 1) {
    const bridgeY = Math.floor(base * (variant === 1 ? .62 : .45));
    v.box(-x + 3, bridgeY, -2, x - 2, bridgeY + 1, 2, shadow);
    for (let a = -x + 4; a < x - 3; a += 2) {
      v.box(a, bridgeY + 1, -2, a + 1, bridgeY + 3, 2, pale);
      v.put(a + 1, bridgeY + 1, 1, dark, variant === 3 ? .3 : .1);
    }
    v.box(-x + 3, bridgeY + 3, -2, x - 2, bridgeY + 4, 2, pale);
    if (lv >= 4 && variant === 1) v.box(-x + 3, bridgeY - 7, -1, x - 2, bridgeY - 5, 2, pale);
  }
  if (lv >= 4) v.box(-x, clock + 10, -1, -x + 1, clock + 13 + lv, 0, pale);
  if (lv === 5) belt(v, -x, clock + 3, -1, 4, 5, pale);
  frontDoors(v, -x, 0, depth, 2, 3, shadow);
  if (variant === 2) {
    for (const a of [-x, x]) entryCanopy(v, a, depth + secondZ, 4, 3, 4, pale, shadow);
    approach(c, x, depth + 3, 3, 4);
  } else if (variant === 3) {
    entryCanopy(v, -x, depth, 3, 2, 4, shadow);
    v.box(-x - 2, 4, depth + 2, -x + 3, 5, depth + 3, "warmGlow", .45);
  }
}

export function rookeryBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 6, d = 6;
  const courtX = (variant === 2 ? 4 : 3) + Number(lv >= 4 && variant !== 2);
  const courtZ = 3 + Number(variant === 1 || lv >= 3);
  const top = namedTowerSummit(c.id, lv) - Number(lv === 5 || variant === 3);
  const outer = "#9a5a4b", inner = "#c7a584", face = "#b77760", cast = "#73534a";
  loft(v, -w, w + 1, -d, d + 1, 0, top, (x, y, z) => {
    if (Math.abs(x) <= courtX && Math.abs(z) <= courtZ) return false;
    return !(variant === 2 && y >= 6 && x <= 1 && x >= -courtX - 2 && z >= courtZ);
  }, (x, y, z) => {
    if (y === top - 1) return "#9d6453";
    const inside = Math.abs(x) <= courtX + 1 && Math.abs(z) <= courtZ + 1;
    const open = (x + z + 80) % 4 <= 1 && y % 4 >= 1 && y % 4 <= 2;
    if (open) return ["#464f53", inside || variant === 3 ? .30 : .1];
    return inside ? inner : y % 4 === 0 ? face : outer;
  });
  if (lv >= 2 || variant === 3) {
    for (const x of [-3, 0, 3]) {
      if (variant === 2 && x < 2 && x > -courtX - 2) continue;
      archway(v, x, 0, d - 1, d + 1, 3, 6, inner);
      v.box(x - 1, 0, d - 1, x + 2, 4, d, glass, .15);
    }
  } else frontDoors(v, 0, 0, d, 2, 4, cast);
  if (lv >= 3 || variant === 1) {
    const y = variant === 1 ? top - 2 : Math.floor(top * .65);
    const reach = courtX + 1;
    for (let z = -courtZ - 1; z <= courtZ + 1; z += 3) {
      beam(v, [-reach, y, z], [0, y + 3, z], "iron");
      beam(v, [0, y + 3, z], [reach, y, z], "iron");
      if (variant === 1) {
        for (const x of [-2, 0, 2]) {
          v.put(x, y + 3 - Math.floor(Math.abs(x) / 2), z + 1, "glass");
        }
      }
    }
    v.box(0, y + 3, -courtZ - 1, 1, y + 4, courtZ + 2, "iron");
  }
  if (variant === 2) {
    const stairX = -courtX + 1;
    for (let n = 0; n < 9; n++) {
      v.box(stairX, 0, courtZ - n, stairX + 2, n + 1, courtZ - n + 1, "steelDark");
    }
    v.box(-courtX - 1, 8, -courtZ, stairX + 2, 9, -courtZ + 2, cast);
  }
  if (lv >= 4 || variant === 3) {
    for (let y = 5; y < top; y += 5) {
      for (const x of [-w + 1, w - 1]) v.box(x, y, -d, x + 2, y + 1, d + 1, face);
      if (variant !== 2) v.box(-w, y, d, w + 1, y + 1, d + 2, inner);
    }
    approach(c, 0, d + 1, 2, 3, "granite");
  }
  if (lv === 5 || variant === 3) {
    if (variant !== 2) belt(v, 0, top, 0, w, d, face);
    if (variant === 3) entryCanopy(v, 0, d, 4, 2, 5, face, outer);
  }
}

export function stMaryAxe(c: Ctx) {
  const { v, lv, variant } = c;
  const reach = 6 + Number(lv >= 4 || variant === 1);
  const top = namedTowerSummit(c.id, lv) - Number(lv === 5);
  const sweep = (variant === 1 ? 14 : 11) / top;
  const lower = variant === 2 ? 2 : 0;
  const radius = Array.from({ length: top }, (_, y) => {
    const t = (y + .55) / top;
    return Math.max(1.35, Math.pow(Math.sin(Math.PI * (.17 + .83 * t)), .69) * reach);
  });
  const angle = (x: number, z: number, y: number) => Math.atan2(z, x) * 3 / Math.PI + sweep * y;
  loft(v, -reach - 1, reach + 2, -reach - 1, reach + 2, 0, top, (x, y, z) => {
    if (y < 3 && z > 3 && Math.abs(x) <= lower) return false;
    const r = radius[y];
    if (Math.hypot(x, z) <= r) return true;
    const diagrid = Math.abs(Math.sin(angle(x, z, y) * Math.PI)) < .24;
    const backed = Math.min(Math.hypot(Math.max(0, Math.abs(x) - 1), z),
      Math.hypot(x, Math.max(0, Math.abs(z) - 1))) <= r;
    return variant === 1 && diagrid && y > 4 && backed && Math.hypot(x, z) <= r + .85;
  }, (x, y, z) => {
    if (y < 3) return "#68757a";
    if (y > top - (variant === 2 ? 7 : 4)) return [variant === 2 ? "#7eb3b0" : "#5c9397", .15];
    const phase = angle(x, z, y);
    const groove = Math.abs(phase - Math.round(phase));
    const second = angle(x, z, -y);
    const diamond = Math.abs(second - Math.round(second)) < .1;
    if (groove < (variant === 0 ? .15 : .10)) return variant === 3 ? ["#9cbab6", .43] : "#263f4d";
    if (diamond && (lv >= 2 || variant === 1)) return "#a4bfbe";
    return [y % 5 === 0 ? "#69969b" : "#527d86", .1];
  });
  const front = Math.floor(radius[1]);
  if (variant === 2 || lv >= 3) {
    frontDoors(v, 0, 0, front - 1, 2 + Number(variant === 2), 4, "steelLight");
    entryCanopy(v, 0, front - 1, variant === 2 ? 5 : 3, 2, 4, "glassDark", rim);
    approach(c, 0, front + 1, 2, 4);
  }
  if (variant === 3) {
    glazedSkin(v, -5, 1, 0, 2, 4, 4 + Math.floor(lv / 2), { wall: rim, glass, trim: "steelDark", light: .37 });
  }
  if (lv >= 4) disc(v, .5, .5, top - 2, top - 1, 2, "chrome");
  if (lv === 5) v.put(0, top, 0, "#accac8", .3);
}

export function theShard(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 5 + Number(variant === 2), d = 9 + Number(lv >= 3) * 2;
  const top = namedTowerSummit(c.id, lv);
  const split = variant === 1 ? .78 : .87;
  const section = Array.from({ length: top }, (_, y) => {
    const t = y / (top - 1);
    return [
      -Math.max(1, Math.round(w * (1 - t))),
      Math.max(1, Math.round((w + 1) * (1 - t * .95))),
      -Math.max(2, Math.round(d * (1 - t * .87))),
      Math.max(0, Math.round(d * (1 - t * 1.14))),
    ];
  });
  loft(v, -w, w + 2, -d, d + 1, 0, top, (x, y, z) => {
    const [left, right, back, front] = section[y];
    if (x < left || x > right || z < back || z > front) return false;
    if (y < top * split) return Math.abs(x) + Math.abs(z) < w + d - Math.floor(y * .08);
    const plane = (x === left && z <= front - 1) || (x === right && z >= back + 1) || z === back || z === front;
    if (!plane) return false;
    if (z === front && Math.abs(x) < (variant === 3 ? 2 : 1) && y > top * .9) return false;
    return (x < 0 || y <= top - 2) && (z < -1 || y <= top - (variant === 1 ? 8 : 5));
  }, (x, y, z) => {
    const [left, right, back, front] = section[y];
    if (y < (variant === 2 ? 8 : 4)) return z > 0 ? ["#7ca6ad", .20] : steel;
    const reflected = x === left || z === back;
    const glint = (x === right || z === front) && y % 8 === 0;
    if ((lv >= 2 || variant === 3) && glint) return variant === 3 ? ["#b6d9dc", .4] : "#8aaebd";
    return [reflected ? "#75a7bf" : "#406481", variant === 3 ? .22 : .04];
  });
  if (variant === 2 || lv >= 4) {
    const x = variant === 3 ? -2 : 0;
    glazedSkin(v, x, d - 2, 0, variant === 3 ? 4 : 5, 3, variant === 3 ? 6 : 7, { wall: steel, glass: "#75a9ba", trim: "#b3c7ca", pitch: 4, light: .23 });
    entryCanopy(v, x, d + 1, 4, 2, 5, "glassDark", rim);
    approach(c, 0, d + 2, 3, 3);
  } else if (variant === 3) {
    entryCanopy(v, -2, d - 1, 3, 3, 4, "steelDark", rim);
  }
  if (lv >= 3) {
    const low = Math.floor(top * .72);
    for (let y = low; y < top - 1; y++) {
      const [, right, , front] = section[y];
      if (at(v, right, y, front - 1)) v.put(right + 1, y, front - 1, "#9fc9d2");
    }
  }
  if (lv === 5) belt(v, 0, Math.floor(top * .53), -1, Math.ceil(w * .46), Math.ceil(d * .37), "#a9c6cf");
}

export function lloydsBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 4 + Number(lv >= 4), d = 4 + Number(lv >= 3);
  const yTop = namedTowerSummit(c.id, lv) - (variant === 1 ? 8 : 7);
  const body = { wall: "#56666e", glass: "#4a7285", trim: "#aebdc4", light: variant === 3 ? .30 : .11 };
  glazedSkin(v, 0, -1, 0, w, d, yTop, body);
  if (variant === 2) {
    v.clear(-4, yTop - 2, -4, 5, yTop, 4);
    for (let z = -4; z <= 4; z += 3) {
      beam(v, [-4, yTop - 1, z], [0, yTop + 2, z], "steelLight");
      beam(v, [0, yTop + 2, z], [4, yTop - 1, z], "steelLight");
    }
  }
  const offsets: [number, number, number][] = [[-w, -d, 0], [w, -d, 2], [-w, d - 2, 4], [w, d - 2, 3]];
  if (lv >= 2 || variant === 1) offsets.push([w + 1, 0, -2], [-w - 1, 0, variant === 1 ? 5 : -1]);
  for (const [x, z, extra] of offsets) {
    const r = variant === 1 && x < 0 ? 1.95 : 1.55;
    const shaftTop = yTop + extra;
    disc(v, x + .5, z + .5, 0, 2, r, "steelDark");
    disc(v, x + .5, z + .5, 2, shaftTop, r, (xx, y, zz) => {
      if (y % 5 === 0) return "chrome";
      if (Math.abs(xx - x) === 0 && zz >= z + 1) return ["#4f727b", variant === 3 ? .5 : .14];
      return y % 5 === 1 ? "steelDark" : steel;
    }, r - 1.2);
    disc(v, x + .5, z + .5, shaftTop, shaftTop + 2, r + .4, "silver");
    if (lv >= 3 || variant === 1) {
      const pipeX = x + Math.sign(x);
      v.box(pipeX, 0, z, pipeX + 1, shaftTop - 1, z + 1, "chrome");
      for (let y = 5; y < yTop - 3; y += 7) beam(v, [pipeX, y, z], [x - Math.sign(x) * 2, y, z], "steel");
    }
    if (lv >= 4) v.box(x - 1, shaftTop + 2, z - 1, x + 2, shaftTop + 3, z + 2, "steelDark");
  }
  if (lv === 5 || variant === 3) {
    for (const x of [-5, 5]) {
      v.box(x, yTop, -3, x + 1, yTop + 3, -2, "steelDark");
      beam(v, [x, yTop + 2, -3], [x, yTop + 2, 3], "chrome");
    }
  }
  if (lv >= 3) {
    const liftX = w + 1, liftZ = d - 3;
    for (const z of [liftZ - 2, liftZ + 2]) {
      v.box(liftX, 0, z, liftX + 1, yTop, z + 1, "steelLight");
      v.box(w - 1, yTop - 1, z, liftX + 2, yTop, z + 1, "steel");
    }
    v.box(w - 1, 1, liftZ - 2, liftX + 2, 2, liftZ + 3, "steelDark");
    const cabin = new PixelVox(v.seed + 13);
    cabin.box(0, 0, -1, 1, 1, 2, "steelDark");
    cabin.box(0, 1, -1, 1, 3, 2, "glassDark", .3);
    cabin.box(0, 3, -1, 1, 4, 2, "steel");
    c.addRotor({
      vox: cabin, pivot: [liftX, 2, liftZ], axis: "y", speed: 0,
      path: { period: 19, keys: [[0, 0, 0, 0, 1], [.1, 0, 0, 0, 1],
        [.5, 0, yTop - 7, 0, 1], [.6, 0, yTop - 7, 0, 1]] },
    });
  }
  const front = d - 1;
  frontDoors(v, 0, 0, front, 3, 4, "steel");
  if (variant === 2) entryCanopy(v, 0, front, 4, 3, 5, "glassDark", "steel");
  if (variant === 3) {
    entryCanopy(v, 0, front, 5, 3, 4, "steelDark", "steel");
    v.box(-4, 3, front + 1, 5, 4, front + 2, "warmGlow", .47);
  }
  if (lv >= 4) approach(c, 0, front + 1, 2, 3, "granite");
}
