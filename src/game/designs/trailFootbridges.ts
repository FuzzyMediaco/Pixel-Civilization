import { sculpt } from "./commerceKit";
import type { Ctx } from "./kit";
import { trailBeam as beam } from "./outdoorTrailKit";

export function logFootbridge(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const edge = hz - 1;
  const bark = ["oak", "woodDark", "#845d47", "#776253"][variant];
  const deck = variant === 2 ? "woodLight" : "wood";
  const width = variant === 1 ? 3 : 2;
  for (let z = -hz; z <= edge; z++) {
    const inset = Math.min(z + hz, edge - z);
    const end = inset === 0;
    const y = end ? 1 : variant === 2 && inset >= 2 ? 3 : 2;
    if (variant === 0) {
      v.box(-2, y - 1, z, 3, y + 1, z + 1, bark);
      v.box(-1, y - 2, z, 2, y - 1, z + 1, bark);
    } else if (variant === 1) {
      for (const x of [-2, 2]) {
        v.box(x - 1, y - 2, z, x + 2, y + 1, z + 1, bark);
        if (end || lv >= 2 && inset % 2 === 0) v.box(-width, y, z, width + 1, y + 1, z + 1, deck);
      }
      v.put(0, y, z, deck);
    } else if (variant === 2) {
      v.box(-2, y - 2, z, 3, y + 1, z + 1, bark);
      v.box(-1, y - 3, z, 2, y - 2, z + 1, bark);
      if ((z + hz) % 2 === 0) v.box(-1, y, z, 2, y + 1, z + 1, deck);
    } else {
      const off = z > 2 ? 1 : 0;
      v.box(-2 - off, y - 1, z, 1, y + 1, z + 1, bark);
      v.box(0, y - 2, z, 3, y + 1, z + 1, bark);
      if (z >= 1 && z < edge) v.put(-2 - off, y + 1, z, bark);
    }
    if (!end && lv >= 2 && (z + hz) % 3 === 1) {
      v.box(-width, y + 1, z, width + 1, y + 2, z + 1, deck);
    }
    if (lv >= 3 && (inset === 1 || lv >= 5 && inset === 6)) {
      for (const x of [-width, width]) v.box(x, -2, z, x + 1, y, z + 1, bark);
      v.box(-width, y - 2, z, width + 1, y - 1, z + 1, "woodDark");
    }
    if (lv >= 4 && !end) {
      const x = variant === 3 ? -width - 1 : width;
      const rise = variant === 2 ? 2 : 3;
      if (inset % 3 === 1) v.box(x, y + 1, z, x + 1, y + rise, z + 1, bark);
      v.put(x, y + rise, z, deck);
      if (lv === 5 && inset % 3 === 1) v.put(x, y + rise + 1, z, "woodLight");
    }
  }
  for (const z of [-hz, edge]) for (const x of variant === 1 ? [-2, 2] : [0]) v.put(x, 0, z, "woodLight");
}

export function stoneFootbridge(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const edge = hz - 1;
  const stone = ["stone", "slate", "granite", "limestone"][variant];
  const cap = variant === 1 ? "stone" : "marbleShade";
  for (let z = -hz; z <= edge; z++) {
    const distance = Math.min(z + hz, edge - z);
    const arch = Math.round(3.4 * Math.sqrt(1 - ((z + .5) / hz) ** 2));
    const span = variant === 1 ? 2 + Number(lv >= 3) : variant === 2 ? 2 : 3;
    let y: number;
    let underside: number;
    switch (variant) {
      case 1:
        y = distance === 0 ? 1 : 2;
        underside = distance <= 1 || distance === 5 ? -2 : 1;
        break;
      case 2:
        y = 1 + Math.floor(distance * .68);
        underside = Math.max(-1, y - 2);
        break;
      case 3:
        y = 1 + 2 * Math.floor(distance / 3);
        underside = distance <= 1 ? -1 : Math.max(0, y - 2);
        break;
      default:
        y = distance === 0 ? 1 : arch + 1;
        underside = distance <= 1 ? -1 : Math.max(0, arch - 1);
    }
    v.box(-span, underside, z, span + 1, y, z + 1, stone);
    v.box(-span, y, z, span + 1, y + 1, z + 1, z % 3 === 0 ? stone : cap);
    for (const x of [-span, span]) {
      if (lv >= 2 && distance === 1) {
        const outer = x + Math.sign(x);
        v.box(outer, -1, z, outer + 1, Math.max(1, y), z + 1, "limestone");
      }
      if (lv >= 2 && distance > 1 && variant !== 1) v.put(x + Math.sign(x), underside, z, "limestone");
      if (lv >= 3 && distance > 0) {
        v.put(x, y + 1, z, stone);
        if (variant !== 1 || distance % 3 === 1) v.put(x, y + 2, z, cap);
      }
      if (lv >= 4 && distance === 1) v.box(x - 1, -2, z, x + 2, y, z + 2, stone);
      if (lv === 5 && distance > 1 && distance % 3 === 2) v.put(x, y + 3, z, "limestone");
    }
  }
}

export function ropeFootbridge(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const width = variant === 0 ? 2 : 3;
  const edge = hz - 1;
  const timber = variant === 3 ? "#6b5737" : "oak";
  const rope = variant === 1 ? "#b58d62" : "#c8b38a";
  const roofY = 5 + variant + Number(lv >= 2) + Number(lv >= 4);
  const endTread = 3 + Number(variant === 2); // Follow footbridgeGrade at both bank ports.
  const anchorLength = lv >= 3 ? 1 : 0;
  const tread = (z: number) => {
    const distance = Math.min(z + hz, edge - z);
    const curve = Math.round((2 + Number(variant === 1) + Number(lv >= 4)) * ((z + .5) / hz) ** 2);
    return Math.max(endTread - distance, Math.min(endTread, curve));
  };
  const handrope = (z: number) => {
    const distance = Math.min(z + hz, edge - z);
    if (distance <= anchorLength) return roofY;
    return Math.min(roofY, tread(z) + 2 + Number(lv >= 2) + Number(variant === 1 && distance <= 3));
  };
  for (let z = -hz; z <= edge; z++) {
    const distance = Math.min(z + hz, edge - z);
    const y = tread(z);
    const sill = distance <= 1 || (z + hz) % 3 !== 1;
    const bed = z > -hz ? Math.min(y, tread(z - 1)) : y;
    if (sill) v.box(-width, bed, z, width + 1, y + 1, z + 1, distance === 0 ? timber : "woodLight");
    else v.box(-width + 1, y, z, width, y + 1, z + 1, "wood");
    for (const x of [-width, width]) {
      v.put(x, y, z, rope);
      if (distance <= anchorLength) {
        v.box(x, -2, z, x + 1, roofY + 1, z + 1, timber);
      } else if (variant !== 0 || lv >= 2) {
        const rail = handrope(z), last = handrope(z - 1);
        v.box(x, Math.min(rail, last), z, x + 1, Math.max(rail, last) + 1, z + 1, rope);
        if (lv >= 3 && distance % 2 === 1) beam(v, [x, y + 1, z], [x, rail, z], rope);
        if (variant === 2 || lv >= 5) v.put(x, Math.round((rail + y) / 2), z, rope);
        if (variant === 3 && lv >= 3 && z < edge - 1) {
          beam(v, [x, y + 1, z], [x, rail, z + 1], rope);
        }
      }
    }
    if (distance === 0 && variant > 0) v.box(-width, roofY, z, width + 1, roofY + 1, z + 1, timber);
    if (lv >= 4 && distance === 1) {
      for (const x of [-width, width]) beam(v, [x, 0, z], [x, roofY - 2, z - Math.sign(z)], timber);
    }
    if (lv >= 5 && distance === 1) {
      for (const x of [-width, width]) v.box(x - 1, roofY + 1, z - 1, x + 2, roofY + 2, z + 2, "woodLight");
    }
  }
}

export function plankFootbridge(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const width = variant === 2 ? 4 : 2 + Number(variant === 3);
  const edge = hz - 1;
  for (let z = -hz; z <= edge; z++) {
    const distance = Math.min(z + hz, edge - z);
    const y = distance === 0 ? 1 : variant === 1 ? Math.min(4, distance + 1) : 2;
    const timber = z % 3 === 0 ? "oak" : "woodLight";
    v.box(-width, y, z, width + 1, y + 1, z + 1, timber);
    const bent = distance === 0 || distance % (lv >= 4 ? 2 : 3) === 1;
    for (const x of [-width, width]) {
      if (bent) {
        v.box(x, variant === 1 ? -4 : -2, z, x + 1, y + 1, z + 1, "woodDark");
        if (lv >= 2) beam(v, [x, y - 2, z], [Math.trunc(x / 2), y, z], "woodDark");
        if (lv >= 3 || variant === 3) v.box(x, y + 1, z, x + 1, y + (variant === 3 ? 5 : 3), z + 1, "oak");
      }
      if (lv >= 3 && distance > 0) {
        if (variant === 3) {
          v.put(x + Math.sign(x), y + 2, z, "woodDark");
          if (bent) v.put(x, y + 2, z, "oak");
        } else {
          v.put(x, y + (variant === 2 ? 1 : 3), z, "woodDark");
        }
      }
    }
    if (variant === 3 && distance >= 2) {
      for (let x = -width - 1; x <= width + 1; x++) {
        const rise = Math.floor((width + 1 - Math.abs(x)) / 2);
        v.put(x, y + 5 + rise, z, z % 3 === 0 ? "slateLight" : "slate");
      }
    }
    if (lv >= 2 && distance === 1) for (const x of [-width, width]) {
      v.box(x - 1, -2, z, x + 2, y + 1, z + 1, "oak");
    }
    if (lv === 5 && distance <= 1) {
      for (const x of [-width - 1, width + 1]) v.box(x, -1, z, x + 1, y + 4, z + 1, "oak");
      if (distance === 1) v.box(-width - 1, y + 3, z, width + 2, y + 4, z + 1, "woodDark");
    }
  }
}

export function steppingStones(c: Ctx) {
  const { v, lv, variant, hz } = c;
  const edge = hz - 1;
  const gaps = lv >= 3 ? [-hz, -5, -1, 3, edge - 2] : [-hz, -3, 3, edge - 2];
  for (const [index, z] of gaps.entries()) {
    const nearBank = index === 0 || index === gaps.length - 1;
    const x = nearBank || variant === 0 ? 0 : variant === 2 ? (index % 2 ? -2 : 2) :
      Math.round(1.6 * Math.sin(index * (variant === 1 ? 1.1 : 1.7)));
    const width = variant === 3 ? (nearBank ? 3 : 2 + Number(index % 2 === 0)) : 2;
    const depth = variant === 1 ? 2 + Number(index % 2 === 0 && !nearBank) : 2 + Number(lv >= 4 && index % 2 === 0);
    const top = 1 + Number(lv >= 2 && !nearBank);
    const rock = variant === 0 ? "granite" : variant === 1 ? "stone" : variant === 2 ? "slate" : "basalt";
    sculpt(v, x - width, -1, z, x + width + 1, top + 1, Math.min(hz, z + depth),
      (u, h, w, xx, yy, zz) => {
        if (variant === 1 && Math.hypot((u - .5) * 1.3, (w - .5), (h - .56) * .85) > .75) return null;
        if (variant === 2 && h > .55 && Math.abs(u - .5) > .4) return null;
        if (variant === 3 && (h - .4) - (w * .22) > .42) return null;
        return lv >= 5 && yy === top && (xx + zz) % 4 === 1 ? "moss" : rock;
      });
  }
  // Landing toes are contiguous with both bank connections, leaving real water between stones.
  for (const z of [-hz, edge]) v.box(-1, 0, z, 2, 2, z + 1, variant === 2 ? "slate" : "stone");
  if (lv >= 4) for (const z of [-hz + 1, edge - 1]) {
    const side = variant === 2 ? 1 : -1;
    v.box(2 * side - 1, 0, z, 2 * side + 2, lv === 5 ? 3 : 2, z + 1, "limestone");
  }
}

export const trailFootbridgeDesigns: Readonly<Record<string, (c: Ctx) => void>> = {
  log_footbridge: logFootbridge,
  stone_footbridge: stoneFootbridge,
  rope_footbridge: ropeFootbridge,
  plank_footbridge: plankFootbridge,
  stepping_stone_bridge: steppingStones,
};
