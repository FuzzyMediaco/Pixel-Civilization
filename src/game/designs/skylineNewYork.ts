import { disc } from "./commerceKit";
import { archway, type Ctx } from "./kit";
import { namedTowerSummit } from "../namedTowerDimensions";
import { approach, beam, belt, entryCanopy, frontDoors, glazedSkin, loft, mast, roofRailing } from "./skylineArtKit";

const limestone = "#cfc2a6";
const carved = "#e6d8b8";
const sandstone = "#a99c82";
const darkGlass = "#374b58";
const bronze = "#745a45";
const window = "#6b9da9";
const aluminum = "#b0bfca";
const terraces = "#d1c7ad";

export function empireStateBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const w = 4 + Number(lv >= 3), d = 9 + Math.floor(lv / 2);
  const floor = 6 + Number(lv >= 3);
  const antenna = Math.round(height * .14);
  const crown = height - 12 - antenna;
  const shoulder = Math.round(crown * .66);
  const upper = Math.round(crown * .84);
  const upperDepth = d - (variant === 2 ? 5 : 4);
  const sideWidth = w - Number(variant !== 1);
  const upperWidth = sideWidth - 1;
  const light = variant === 3 ? .45 : .12;
  const stone = { wall: limestone, glass: darkGlass, trim: carved, pitch: 2, light };
  glazedSkin(v, 0, 0, 0, w + 1, d + 1, floor, stone);
  glazedSkin(v, 0, -1, floor, sideWidth, d - 1, shoulder, stone);
  glazedSkin(v, 0, -1, shoulder, upperWidth, d - 3, upper, stone);
  glazedSkin(v, 0, -1, upper, Math.max(1, upperWidth - 1), upperDepth, crown, stone);

  if (lv >= 2) {
    belt(v, 0, shoulder - 2, -1, sideWidth, d - 1, carved);
    for (const x of [-sideWidth, sideWidth]) {
      v.box(x, floor + 1, d - 1, x + 1, shoulder - 1, d + 1, sandstone);
    }
  }
  if (lv >= 3) {
    belt(v, 0, upper - 2, -1, upperWidth, d - 3, carved);
    for (const x of [-1, 1]) v.box(x, upper + 1, upperDepth - 1, x + 1, crown - 1, upperDepth + 1, carved);
  }
  const crownWidth = variant === 2 || lv >= 3 ? 2 : 1;
  glazedSkin(v, 0, -1, crown, crownWidth, 3, crown + 5,
    { wall: carved, glass: "#75969d", trim: aluminum, pitch: 2, floor: 3, light: variant === 3 ? .72 : .16 });
  for (let tier = 0; tier < 3; tier++) {
    const r = 3 - tier;
    v.box(-r, crown + 5 + tier * 2, -r - 1, r + 1, crown + 7 + tier * 2, r, tier === 2 ? aluminum : carved);
  }
  mast(c, 0, crown + 11, -1, antenna);
  if (lv >= 4 || variant === 2) {
    belt(v, 0, upper - 1, -1, upperWidth, d - 3, sandstone);
    roofRailing(v, 0, upper, -1, upperWidth, d - 3);
    v.box(0, upper - 3, d - 4, 1, upper, d - 3, aluminum);
  }
  if (lv === 5) belt(v, 0, crown + 4, -1, crownWidth + 1, 4, aluminum);

  const front = d + 1;
  if (variant === 1) {
    glazedSkin(v, -w, -d + 4, 0, 2, 5, floor + 5 + lv, stone);
    for (const x of [-w, -w + 2, -w + 4]) v.box(x, 0, front, x + 1, floor + 2, front + 1, carved);
    entryCanopy(v, -2, front, 4, 2, 4, bronze, carved);
  } else if (variant === 2) {
    entryCanopy(v, 1, front, 3, 3, 3, carved, sandstone);
  } else if (variant === 3) {
    for (const x of [-w + 2, w - 2]) {
      glazedSkin(v, x, front - 2, 0, 2, 2, floor + 2, stone);
      v.box(x - 1, 3, front + 1, x + 2, 4, front + 2, "warmGlow", .6);
    }
    entryCanopy(v, 0, front, 3, 2, 4, bronze, carved);
  } else frontDoors(v, 0, 0, front, 2, 4, bronze);
  approach(c, 0, front + 1, 2 + Number(variant === 1), lv >= 4 ? 5 : 3);
}

export function chryslerBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const w = 4 + Number(lv >= 4);
  const d = 4 + Number(lv >= 3);
  const tierCount = (variant === 1 ? 5 : 4) + Number(lv >= 2) + Number(lv >= 4);
  const tierH = variant === 3 ? 3 : 2;
  const needle = Math.round(height * .11);
  const h = height - tierCount * tierH - needle - 3;
  const stone = { wall: "#c5c2b3", glass: "#445664", trim: "#ded9c8", light: variant === 3 ? .44 : .1 };
  const landing = 8 + 2 * (lv >= 2 ? 1 : 0);
  glazedSkin(v, 0, 0, 0, w + 1, d + 1, landing, stone);
  glazedSkin(v, 0, 0, landing, w, d, h, stone);
  for (const x of [-w, w]) for (const z of [-d, d]) {
    v.box(x, landing, z, x + 1, h + 2, z + 1, carved);
  }
  const start = h - 2;
  const radius = w + Number(variant === 1);
  for (let tier = 0; tier < tierCount; tier++) {
    const y = start + tier * tierH;
    const reach = Math.max(1, Math.round(radius * (1 - tier / tierCount)));
    const archDepth = Math.min(reach, 5) + 1;
    for (let layer = 0; layer < tierH; layer++) {
      disc(v, .5, .5, y + layer, y + layer + 1, reach + .5 - layer * .35, layer === 0 ? "chrome" : aluminum);
    }
    if (reach < 2) continue;
    for (const sign of [-1, 1]) {
      for (let offset = -reach + 1; offset < reach; offset++) {
        const archY = y + Math.max(1, Math.round((1 - Math.abs(offset) / reach) * archDepth));
        const face = sign * Math.max(1, Math.round(Math.sqrt(reach * reach - offset * offset) - 1));
        const fan = offset % 3 !== 0 && (lv >= 3 || tier % 2 === 0) ? darkGlass : "chrome";
        v.box(offset, y, face, offset + 1, archY + 1, face + 1, fan, variant === 3 && offset === 0 ? .65 : 0);
        v.box(face, y, offset, face + 1, archY + 1, offset + 1, fan, variant === 3 && offset === 0 ? .65 : 0);
        v.put(offset, archY + 1, face, "chrome");
        v.put(face, archY + 1, offset, "chrome");
      }
    }
  }
  const summit = start + tierCount * tierH;
  v.box(-1, summit - 1, -1, 2, summit + 4, 2, "chrome");
  mast(c, 0, summit + 4, 0, needle, "chrome");
  if (lv >= 3 || variant === 2) {
    for (const x of [-w, w]) for (const z of [-d, d]) {
      beam(v, [x, h - 5, z], [x + Math.sign(x) * 2, h - 3, z], "chrome");
      beam(v, [x, h - 5, z], [x, h - 3, z + Math.sign(z) * 2], "chrome");
    }
  }
  if (lv >= 5) belt(v, 0, start - 2, 0, w + 1, d + 1, "chrome");
  if (variant === 0) frontDoors(v, 0, 0, d + 1, 2, 3, bronze);
  if (variant === 1) {
    glazedSkin(v, 0, -1, landing, w - 1, d, landing + 3, stone);
    frontDoors(v, 0, 0, d + 1, 2, 4, "steelDark");
  }
  if (variant === 2) {
    archway(v, 0, 0, d, d + 2, 7, 6, carved);
    frontDoors(v, 0, 0, d, 2, 4, bronze);
    for (const x of [-6, 6]) v.box(x, 0, d + 1, x + 1, landing - 1, d + 3, carved);
  }
  if (variant === 3) {
    const entry = d + 1;
    v.clear(-3, 0, entry - 2, 4, 6, entry + 1);
    frontDoors(v, 0, 0, entry - 2, 2, 4, "steel");
    entryCanopy(v, 0, entry, 4, 2, 5, "chrome");
  }
}

export function historicWorldTradeCenter(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const height = namedTowerSummit(c.id, lv);
  const w = 5 + Number(lv >= 4);
  const offset = w + 2 + Number(variant === 2 && lv < 4);
  const rise = Math.round(height * .79);
  const street = { wall: "#b8c3c7", glass: "#4e6873", trim: "#d4dbdc", pitch: 2, floor: 7, light: variant === 3 ? .32 : .12 };
  const plaza = variant === 1;
  for (const side of [-1, 1]) {
    const x = side * offset, z = -side * (plaza ? 5 : 3);
    const top = rise + Number(side < 0);
    glazedSkin(v, x, z, 0, w, w, top, street);
    for (let rib = -w; rib <= w; rib += 2) for (const face of [-1, 1]) {
      const facade = w + Number(variant === 2 && (rib + w) % 6 === 2);
      const shadow = variant === 2 ? "#b6c0c7" : aluminum;
      v.box(x + rib, lv >= 2 ? 4 : 1, z + face * facade, x + rib + 1, top - 1, z + face * facade + 1, shadow);
      v.box(x + face * facade, lv >= 2 ? 4 : 1, z + rib, x + face * facade + 1, top - 1, z + rib + 1, shadow);
    }
    if (lv >= 2 || plaza) {
      const lobbyTop = plaza ? 6 : 4;
      for (const a of [-w, -w + 3, w - 3, w]) {
        v.box(x + a, 0, z + w, x + a + 1, lobbyTop + 1, z + w + 2, aluminum);
        beam(v, [x + a, lobbyTop - 1, z + w + 1], [x + a + Math.sign(a), lobbyTop + 2, z + w], aluminum);
      }
    }
    frontDoors(v, x, 0, z + w, 2, variant === 3 ? 4 : 3, "steel");
    for (const y of [Math.floor(top * .40), Math.floor(top * .77)]) belt(v, x, y, z, w, w, "#74848b");
    if (side < 0) mast(c, x, top, z, height - top - 1, "silver");
    if (lv >= 3 && side > 0) roofRailing(v, x, top, z, w - 1, w - 1, aluminum);
    if (lv >= 5) belt(v, x, top - 2, z, w, w, "chrome");
    if (variant === 3) {
      entryCanopy(v, x, z + w, 4, 3, 4, "steelDark", "steelLight");
      if (side < 0) v.box(x - 2, top, z + 2, x + 3, top + 2, z + 4, "steelLight");
    }
    if (lv >= 4 || plaza) {
      approach(c, x, z + w + 1, 2, Math.min(5, hz - 1 - z - w));
    }
  }
  if (plaza || lv >= 4) {
    const width = Math.min(hx - 3, offset + 2);
    v.box(-width, 0, 10, width + 1, 1, 12, "concrete2");
  }
}

export function oneWorldTradeCenter(c: Ctx) {
  const { v, lv, variant } = c;
  const height = namedTowerSummit(c.id, lv);
  const w = 9 + Math.floor(lv / 3) + Number(variant === 2);
  const lobby = 5 + Number(variant === 2) * 3;
  const summit = Math.round(height * .76);
  const top = summit + 3;
  const cut = Array.from({ length: top }, (_, y) => {
    const progress = (y - lobby) / (top - lobby);
    return y < lobby ? 2 * w - Number(variant === 2) : Math.round(2 * w - progress * (w + Number(variant === 1)));
  });
  loft(v, -w, w + 1, -w, w + 1, 0, top, (x, y, z) => {
    const widest = y < lobby ? w - Number(variant === 2 && y < 4) : w;
    return Math.abs(x) <= widest && Math.abs(z) <= widest && Math.abs(x) + Math.abs(z) <= cut[y];
  }, (x, y, z) => {
    if (y < lobby) return y % 2 ? "#8b9daa" : "#b2bdc1";
    if (y >= summit) return x % 2 === z % 2 ? "steel" : darkGlass;
    const bevel = Math.abs(x) + Math.abs(z) === cut[y];
    const face = Math.abs(x) > Math.abs(z) ? "#6597ae" : "#466f8c";
    if (lv >= 3 && variant === 3 && y % 9 === 0) return ["#8ab4c4", .3];
    if (bevel && (lv >= 2 || variant === 1)) {
      return x * z < 0 ? "#85b5c7" : "#45708c";
    }
    return [face, variant === 3 && y % 4 < 2 ? .19 : .035];
  });
  if (lv >= 3 || variant === 1) for (let y = lobby + 2; y < summit - 1; y++) {
    const z = Math.min(w, cut[y]);
    const x = Math.min(w, cut[y] - z);
    v.put(x, y, z, aluminum);
    v.put(-x, y, -z, aluminum);
  }
  if (lv >= 4 || variant === 3) {
    for (const x of [-3, 3]) v.box(x, summit + 1, -2, x + 1, summit + 5, 3, "steel");
    disc(v, .5, .5, summit + 3, summit + 4, 3.5, "steelDark");
  }
  v.box(-1, top - 1, -1, 2, top + 2, 2, aluminum);
  mast(c, 0, top + 2, 0, height - top - 3, "steelDark");
  if (lv === 5) for (const y of [top + 4, top + 9]) disc(v, .5, .5, y, y + 1, 1.8, "silver");

  if (variant === 2) {
    entryCanopy(v, 0, w, 5, 3, 4, "steelLight", darkGlass);
    frontDoors(v, 0, 0, w - 1, 3, 4, "steel");
  } else if (variant === 3) {
    v.clear(-3, 0, w - 1, 4, 5, w + 1);
    frontDoors(v, 0, 0, w - 2, 3, 4, "steel");
    for (const x of [-4, 4]) v.box(x, 0, w, x + 1, 5, w + 2, "steel");
    v.box(-4, 5, w, 5, 6, w + 2, "warmGlow", .5);
  } else frontDoors(v, 0, 0, w, 2, 3, "steel");
  if (lv >= 4) approach(c, 0, w + 1, 3, 4);
}

export function flatironBuilding(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const back = -hz + 1;
  const front = hz - 4 + Number(lv >= 3);
  const w = hx - 3;
  const top = namedTowerSummit(c.id, lv) - (variant === 3 || lv === 5 ? 4 : 0);
  const relief = variant === 1 ? 2 : 1;
  const nose = (z: number) => {
    if (z === front) return 0;
    if (z >= front - 2) return z === front - 1 ? 1 : 2;
    return Math.min(w, Math.max(2, Math.round((front - z) / (front - back) * w)));
  };
  const midCourse = 5 + Number(lv >= 4);
  const cornice = top - 3;
  loft(v, -w - relief, w + relief + 1, back, front + 1, 0, top, (x, y, z) => {
    const ledge = (lv >= 3 && y >= cornice) || y === midCourse || (variant === 1 && y === 2);
    const projecting = ledge && z < front - 1 ? relief : 0;
    if (variant === 2 && z >= front - 7 && z < front - 2 && y < 4 && (z - front) % 3 !== 0) {
      return Math.abs(x) < nose(z) + projecting;
    }
    return Math.abs(x) <= nose(z) + projecting;
  }, (x, y, z) => {
    if (y >= cornice || y === midCourse) return carved;
    if (y < midCourse) return y > 1 && y < 5 && (z - back) % 3 === 1 ? [darkGlass, .15] : sandstone;
    if (y % 3 >= 1 && (z - back) % 3 !== 0 && Math.abs(x) > 0) return [window, .12];
    return limestone;
  });
  if (lv >= 2) for (let z = back + 4; z < front - 2; z += 4) {
    for (const side of [-1, 1]) {
      const x = side * nose(z);
      v.box(x, midCourse + 1, z, x + 1, top - 3, z + 1, variant === 1 ? carved : sandstone);
    }
  }
  if (variant === 0 || lv >= 4) {
    v.box(-1, 1, front - 2, 2, 5, front - 1, darkGlass, .15);
    v.box(-2, 5, front - 2, 3, 6, front - 1, carved);
    approach(c, 0, front + 1, 1, 3);
  }
  if (variant === 1 || lv >= 4) {
    for (const side of [-1, 1]) {
      v.box(side, 0, front, side + 1, 4, front + 1, carved);
      beam(v, [side, 3, front], [side * 2, 7, front - 2], carved);
    }
  }
  if (variant === 2) {
    v.box(-2, 4, front - 2, 3, 5, front + 1, bronze);
    approach(c, 0, front - 1, 2, 5, "stone");
  }
  if (variant === 3 || lv === 5) {
    const roofBack = back + 3;
    glazedSkin(v, 0, roofBack + 3, top, Math.min(3, w - 1), 3, top + (variant === 3 ? 3 : 2),
      { wall: sandstone, glass: darkGlass, trim: carved, floor: 2 });
    if (lv >= 3) v.box(-1, top + (variant === 3 ? 3 : 2), roofBack, 2, top + 4, roofBack + 2, bronze);
  }
}

export function rockefellerPlaza(c: Ctx) {
  const { v, lv, variant } = c;
  const width = 4 + Number(variant === 1 || lv >= 4);
  const depth = 10 + Number(lv >= 3);
  const base = 7 + lv;
  const crown = namedTowerSummit(c.id, lv) - (lv === 5 || variant === 3 ? 4 : 0);
  const first = Math.round(crown * .66);
  const second = Math.round(crown * .84);
  const light = variant === 3 ? .4 : .14;
  const stone = { wall: "#c3bda7", glass: "#3d5967", trim: "#ddd5b9", light };
  glazedSkin(v, 0, -1, 0, width + 1, depth, base, stone);
  glazedSkin(v, 0, -2, base, width, depth - 1, first, stone);
  glazedSkin(v, 0, -3, first, width - 1, depth - 4, second, stone);
  glazedSkin(v, variant === 3 ? -1 : 0, -4, second, width - (variant === 0 ? 3 : 2), depth - 6, crown, stone);
  if (lv >= 2) {
    for (let x = -width + 1; x < width; x += 3) {
      v.box(x, base, depth - 3, x + 1, first, depth - 1, x % 2 ? carved : limestone);
    }
  }
  if (variant === 1 || lv >= 3) {
    glazedSkin(v, -width + 1, -4, 0, 2, depth - 4, base + 9 + lv * 2, stone);
    if (variant === 1) glazedSkin(v, width - 1, -2, 0, 2, depth - 4, base + 5 + lv, stone);
  }
  if (lv >= 4) {
    belt(v, 0, second - 1, -3, width - 1, depth - 4, limestone);
    roofRailing(v, 0, second, -3, width - 1, depth - 4, bronze);
  }
  if (lv === 5 || variant === 3) {
    v.box(-2, crown, -8, 3, crown + 3, 0, carved);
    for (const x of [-2, 2]) v.box(x, crown + 2, -7, x + 1, crown + 4, -1, bronze);
  }
  const z = depth - 1;
  if (variant === 2) {
    v.clear(-4, 0, z - 2, 5, 7, z + 1);
    frontDoors(v, 0, 0, z - 2, 3, 5, bronze);
    for (const x of [-5, -4, 4, 5]) v.box(x, 0, z, x + 1, 8, z + 2, carved);
    v.box(-5, 7, z, 6, 8, z + 2, carved);
  } else frontDoors(v, 0, 0, z, 2, 4, bronze);
  if (lv >= 4 || variant === 2) {
    approach(c, 0, z + 1, 3, 5, terraces);
    for (const x of [-5, 5]) v.box(x, 0, z + 1, x + 1, 2, z + 5, limestone);
  }
}

export function hearstTower(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 4 + Number(variant === 1 || lv >= 4);
  const d = 5 + Number(lv >= 4);
  const height = namedTowerSummit(c.id, lv);
  const base = Math.max(7, Math.round(height * .17)) + Number(variant === 1);
  const top = height - (lv === 5 ? 3 : 0);
  const ribSize = variant === 2 ? 7 : 6;
  const depth = variant === 2 ? 4 : 2;
  glazedSkin(v, 0, -1, 0, w + 1, d + 1, base,
    { wall: sandstone, glass: "#394d59", trim: carved, pitch: variant === 1 ? 2 : 3 });
  belt(v, 0, base - 2, -1, w + 2, d + 1, carved, 2);
  if (lv >= 2 || variant === 1) for (let x = -w; x <= w; x += 3) {
    v.box(x, 1, d, x + 1, base - 1, d + 2, carved);
  }
  loft(v, -w, w + 1, -d, d + 1, base, top, (x, y, z) => {
    const clipped = lv >= 3 || variant === 2 ? depth : 1;
    const flare = y > top - 7 ? Math.max(1, clipped - 1) : clipped;
    return Math.abs(x) + Math.abs(z) <= w + d - flare;
  }, (x, y, z) => {
    const edge = Math.abs(z) >= d - depth ? x : z;
    const phase = y - base + ribSize * 3;
    const trim = (phase + edge) % ribSize === 0 || (phase - edge) % ribSize === 0;
    if (trim || y === top - 1) return [aluminum, variant === 3 ? .36 : .035];
    return ["#56839a", variant === 3 ? .25 : .08];
  });
  if (lv >= 4) belt(v, 0, base, 0, w, d, "steelDark");
  if (lv === 5) {
    v.box(-2, top, -3, 3, top + 2, 3, "steelDark");
    v.box(-2, top + 2, -3, 3, top + 3, 3, aluminum);
  }
  if (variant === 1) {
    for (const x of [-w, w]) {
      v.box(x - 1, 0, d, x + 2, base - 1, d + 2, sandstone);
      v.box(x - 1, base - 1, d, x + 2, base + 1, d + 2, carved);
    }
    archway(v, -2, 0, d - 2, d + 1, 7, 6, carved);
    frontDoors(v, -2, 0, d - 2, 2, 4, bronze);
  } else if (variant === 2) {
    entryCanopy(v, 1, d, 4, 2, 3, "glassDark", "steel");
    frontDoors(v, 1, 0, d, 2, 3, "steelDark");
  } else {
    frontDoors(v, 0, 0, d, 2, 3, bronze);
    if (variant === 3) entryCanopy(v, 0, d, 4, 2, 4, "steelDark", carved);
  }
  if (lv >= 3) approach(c, 0, d + 1, 2, 3);
}

export function seagramBuilding(c: Ctx) {
  const { v, lv, variant } = c;
  const w = 5 + Number(lv >= 4 && variant !== 1);
  const d = 4 + Number(lv >= 3);
  const z = -1;
  const lobby = (variant === 1 ? 7 : 5) + Number(lv >= 3);
  const top = namedTowerSummit(c.id, lv) - (lv >= 4 ? 2 : 0);
  const shade = "#493d34";
  const pane = variant === 3 ? "#795944" : "#574d48";
  const cladding = { wall: bronze, glass: pane, trim: shade, pitch: 2, floor: 3, light: variant === 3 ? .38 : .08 };
  glazedSkin(v, 0, z, 0, w - 2, d - 2, lobby, { wall: shade, glass: "#69818a", trim: bronze, pitch: 4, floor: 8, light: .18 });
  glazedSkin(v, 0, z, lobby, w, d, top, cladding);
  for (let x = -w; x <= w; x += variant === 2 ? 2 : 3) {
    for (const face of [-1, 1]) {
      v.box(x, lobby, z + face * d, x + 1, top - 1, z + face * d + 1, bronze);
      if (variant === 2) v.box(x, lobby, z + face * (d + 1), x + 1, top - 1, z + face * (d + 1) + 1, bronze);
    }
  }
  for (const x of [-w + 1, 0, w - 1]) for (const face of [-1, 1]) {
    v.box(x, 0, z + face * (d - 1), x + 1, lobby + 1, z + face * (d - 1) + 1, shade);
  }
  if (lv >= 2) frontDoors(v, 0, 0, z + d - 2, 3, 3, bronze);
  if (lv >= 2 || variant === 1) belt(v, 0, lobby, z, w + Number(variant === 1), d, bronze);
  if (variant === 3) {
    glazedSkin(v, -w + 3, -5, 0, 2, 2, lobby + 1, cladding);
    glazedSkin(v, w - 3, -5, 0, 2, 2, lobby + 1, cladding);
  }
  if (lv >= 3 || variant === 1) approach(c, 0, z + d - 1, variant === 1 ? 4 : 2, 5, "granite");
  if (lv >= 4) {
    belt(v, 0, top - 2, z, w + 1, d + 1, bronze);
    const roof = variant === 3 ? 2 : 3;
    v.box(-roof, top, z - 3, roof + 1, top + 2, z + 3, shade);
  }
  if (lv === 5 && variant !== 2) {
    for (const x of [-w + 2, w - 3]) v.box(x, 0, z + d + 1, x + 2, 1, z + d + 3, "#577b87");
  }
}
