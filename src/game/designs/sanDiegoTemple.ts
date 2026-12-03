import { columnRing, outdoorTree } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export function sanDiegoTemple(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const wall = "marble", relief = "marbleShade", window = "#7a949f";
  const reach = Math.min(hx - 4, 12 + lv);
  const depth = Math.min(hz - 5, 12 + lv);
  const hallTop = 6 + lv;
  const tower = (x: number, z: number, base: number, shaft: number, cap: number, r: number, octagon: boolean) => {
    for (let y = base; y < shaft; y++) {
      const inset = Math.floor((y - base) / Math.max(3, (shaft - base) / 2));
      columnRing(c, x, z, y, y + 1, Math.max(1, r - inset), y % 5 === 4 ? relief : wall, octagon);
      if (y > base + 1 && y < shaft - 2 && inset === 0) v.put(x, y, z + r, window, .06);
    }
    for (let y = shaft; y < shaft + cap; y++) {
      const d = Math.max(0, r - 1 - Math.floor((y - shaft) * r / cap));
      columnRing(c, x, z, y, y + 1, d, octagon ? relief : wall, octagon);
    }
  };
  const hall = (x: number, z: number, endX: number, endZ: number, top: number) => {
    v.hollowBox(x, 0, z, endX, top, endZ, wall);
    for (let p = x + 2; p < endX - 1; p += 3) {
      v.box(p, 2, endZ - 1, p + 1, top - 1, endZ, window, .08);
      v.box(p + 1, 1, endZ, p + 2, top, endZ + 1, relief);
    }
  };
  let door = depth - 1;
  switch (variant) {
    case 0: {
      const center = Math.floor(reach * .62);
      const crown = hallTop + 11 + lv;
      for (const side of [-1, 1]) {
        const x = center * side;
        hall(x - 5, -depth + 2, x + 6, depth - 2, hallTop);
        tower(x, 1, 0, crown, 10 + lv, 4, true);
        for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
          tower(x + dx, 1 + dz, 0, hallTop + 4 + Number(lv >= 3) * 3, 5, 2, true);
        }
        if (lv >= 2) for (let t = 0; t < 4; t++) {
          const step = side * (center - 3 + Math.floor(t / 2));
          v.box(step - 1, t + 1, 4 + t, step + 2, hallTop - t, 6 + t, relief);
        }
      }
      hall(-center + 3, -depth + 3, center - 2, -3, hallTop - 1);
      for (let n = 0; n < 4 + Number(lv >= 3); n++) {
        const inset = Math.min(n, center - 5);
        v.box(-center + 4 + inset, hallTop - 1 + n, -depth + 5 + inset,
          center - 3 - inset, hallTop + n, -3 - inset, window, .12);
      }
      door = -3;
      break;
    }
    case 1: {
      const offset = reach - 3;
      hall(-reach + 1, -depth + 3, reach, depth - 3, hallTop);
      for (const side of [-1, 1]) for (let n = -1; n <= 1; n++) {
        const x = side * (offset - Math.abs(n) * 2);
        const z = n * (depth - 5);
        const highPair = n === -1;
        tower(x, z, 0, hallTop + (highPair ? 10 : 5) + lv, highPair ? 13 : 8, 3, true);
      }
      for (let x = -reach + 4; x < reach - 3; x += 5) {
        const base = hallTop - 1;
        v.box(x - 2, base, depth - 7, x + 3, base + 2, depth - 3, wall);
        v.box(x - 1, base + 2, depth - 7, x + 2, base + 3, depth - 3, relief);
        if (lv >= 3) v.box(x, base + 3, depth - 7, x + 1, base + 4, depth - 3, relief);
        v.box(x - 1, base + 1, depth - 4, x + 2, base + 2, depth - 3, window, .08);
      }
      door = depth - 3;
      break;
    }
    case 2: {
      const wing = reach - 2;
      hall(-wing, -depth + 2, wing + 1, depth - 3, hallTop + 4);
      for (let x = -wing + 2; x <= wing - 2; x += 2) {
        v.box(x, 1, depth - 3, x + 1, hallTop + 4, depth - 2, relief);
      }
      for (const side of [-1, 1]) for (let n = -1; n <= 1; n++) {
        const x = wing * side;
        const z = n * (depth - 4);
        const shaft = hallTop + 12 + lv + n * 2 + (side > 0 ? 2 : 0);
        tower(x, z, 0, shaft, 5, 3, false);
        v.box(x, shaft + 3, z, x + 1, shaft + 11, z + 1, "gold");
      }
      door = depth - 3;
      break;
    }
    case 3: {
      const half = reach - 3;
      hall(-half, -depth + 3, half + 1, depth - 2, hallTop - 1);
      // The Las Vegas hall has offset mono-pitch roof planes with a high glazed edge.
      for (let x = -half; x <= half; x++) {
        const inner = x >= -1;
        const rise = inner ? Math.floor((half - x) * .39) : Math.floor((half + x) * .29);
        const roofY = hallTop - 1 + rise;
        const back = -depth + 3, front = depth - 2 - Number(inner) * 3;
        v.box(x, hallTop - 2, back, x + 1, roofY + 1, back + 1, wall);
        v.box(x, hallTop - 2, front - 1, x + 1, roofY + 1, front, x % 3 ? window : relief);
        v.box(x, roofY, back - 1, x + 1, roofY + 1, front + 1, "#454e4c");
      }
      for (const side of [-1, 1]) for (const z of [-depth + 6, 0, depth - 6]) {
        const x = half * side;
        const shaft = hallTop + (z < 0 ? 4 : 7) + lv;
        tower(x, z, 0, shaft, z === 0 ? 9 : 6, 2, false);
      }
      door = depth - 2;
      break;
    }
  }

  v.box(-1, 0, door - 1, 2, 4, door, window, .12);
  if (lv >= 2) v.box(-3, 3, door, 4, 4, door + 2, wall);
  if (lv >= 3) for (const x of [-3, 3]) v.box(x, 0, door + 1, x + 1, 3, door + 2, relief);
  if (lv >= 4) {
    v.box(-2, 0, door, 3, 1, Math.min(hz - 1, door + 5), "path");
    for (const x of [-reach + 4, reach - 4]) outdoorTree(c, x, depth, 0, 4, 1, "leaf", "leafLight");
  }
  if (lv === 5) for (const x of [-4, 4]) {
    v.put(x, 0, depth - 2, relief);
    v.put(x, 1, depth - 2, "warmGlow", .5);
  }
}
