import { outdoorTree } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export function sideCourtWalkups(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const left = -hx + 1, right = hx - 1, rear = -hz + 2, front = Math.min(7, hz - 7);
  const width = Math.max(4, Math.floor(hx * .56));
  const height = lv >= 5 ? 13 : lv >= 3 ? 10 : 7;
  const walls = ["brick", "plaster", "woodLight", "concrete2"];
  const bands = ["brickDark", "terracotta", "oak", "steelLight"];
  const wall = walls[variant], band = bands[variant];
  const deck = (x: number, y: number, z: number, endX: number, endZ: number) => {
    v.box(x, y, z, endX, y + 1, endZ, band);
    for (let n = x; n < endX; n += 2) v.put(n, y + 1, endZ - 1, "iron");
  };
  const wing = (x: number, z: number, w: number, d: number, top: number, inward: -1 | 1) => {
    v.hollowBox(x, 0, z, x + w, top, z + d, wall);
    const court = inward === 1 ? x + w - 1 : x;
    const street = inward === 1 ? x : x + w - 1;
    const edge = z + d - 1;
    v.box(x + 1, 0, edge, x + 3, 3, edge + 1, "woodDark");
    v.box(x, top, z, x + w, top + 1, edge + 1, band);
    for (let y = 2; y < top - 1; y += 3) {
      for (let i = z + 1; i < edge; i += 3) {
        v.box(court, y, i, court + 1, y + 2, Math.min(i + 2, edge), "glass", .12);
        v.box(street, y, i, street + 1, y + 2, Math.min(i + 2, edge), "glass", .08);
        if (variant === 1) v.put(court + inward, y, i, "tealDark");
      }
      v.box(x + w - 2, y, edge, x + w - 1, y + 2, edge + 1, "glass", .13);
    }
  };
  const stair = (x: number, z: number, base: number, dir: -1 | 1 = 1) => {
    for (let n = 0; n < 4; n++) {
      const stepZ = z + dir * n;
      v.box(x, base + n, stepZ, x + 2, base + n + 1, stepZ + 1, band);
      v.put(x, base + n + 2, stepZ, "iron");
    }
  };

  switch (variant) {
    case 0:
      wing(left, rear, width + 1, front - rear, height, 1);
      wing(left + width, rear, Math.min(5, right - left - width), 5, 7, 1);
      if (lv >= 2) stair(left + width + 1, front - 1, 0, -1);
      if (lv >= 3) wing(right - width + 1, rear + 1, width, 7, height - 2, -1);
      if (lv >= 4) deck(left + width, 4, rear + 4, right - width + 1, rear + 6);
      if (lv === 5) deck(left + 1, 9, front, left + width + 2, front + 2);
      break;
    case 1: {
      wing(right - width, rear + 2, width, front - rear - 1, height, -1);
      const arcade = right - width - 2;
      for (let z = rear + 3; z < front; z += 4) {
        v.box(arcade, 0, z, arcade + 1, 4, z + 1, "limestone");
        v.box(arcade, 3, z, right - width + 1, 4, Math.min(front, z + 3), "limestone");
      }
      deck(arcade, 4, rear + 3, right - width + 1, front);
      if (lv >= 2) stair(arcade - 1, front + 2, 0, -1);
      if (lv >= 3) wing(left + 1, rear + 3, width, 8, height - 1, 1);
      if (lv >= 4) deck(left + width, 4, rear + 3, arcade, rear + 5);
      if (lv === 5) {
        deck(arcade, 7, rear + 4, right - width + 1, front - 2);
        v.box(-1, 0, rear + 7, 2, 1, rear + 11, "water");
      }
      break;
    }
    case 2:
      for (let i = 0; i < 2; i++) {
        const wingX = left + 2 - i;
        const wingZ = rear + 2 + 6 * i;
        wing(wingX, wingZ, width, 6, height - i, 1);
        if (lv >= 3) wing(right - width - 1 + i, wingZ + 2, width, 6, height - i, -1);
      }
      if (lv >= 2) stair(-1, front + 1, 0, -1);
      if (lv >= 4) deck(left + width, 4, front - 4, right - width, front - 2);
      if (lv === 5) {
        stair(-1, front - 5, 4, -1);
        deck(left + width, 8, rear + 5, 2, rear + 7);
      }
      break;
    case 3:
      wing(left, rear, right - left, 5, 7, 1);
      wing(left, rear + 5, width, front - rear - 3, height, 1);
      deck(left, 4, front + 2, left + width + 2, front + 4);
      if (lv >= 2) stair(left + width, front + 3, 0, -1);
      if (lv >= 3) wing(right - width, rear + 4, width, front - rear - 5, height, -1);
      if (lv >= 4) deck(left + width - 1, 7, rear + 5, right - width + 1, rear + 7);
      if (lv === 5) {
        deck(left + 1, 10, front - 2, left + width + 2, front);
        deck(right - width - 2, 8, front - 6, right - 1, front - 4);
      }
      break;
  }
  v.box(-1, 0, front, 1, 1, hz - 1, "path");
  if (lv >= 4) outdoorTree(c, 2, front - 2, 0, 4, 1, "leaf", "leafLight");
  if (lv === 5) v.box(-2, 0, front + 1, -1, 1, front + 4, "woodLight");
}
