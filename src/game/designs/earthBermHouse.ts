import { sculpt } from "./commerceKit";
import { outdoorTree } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export function earthBermHouse(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const turf = "grass2", grassEdge = "grass3", window = "glass", timber = "oak";
  const front = lv >= 3 ? 0 : 2;
  const rear = -Math.min(hz - 3, 5 + lv);
  const width = Math.min(hx - 2, 5 + lv);
  const arch = (x: number, z: number, radius: number, color: string) => {
    for (let dx = -radius; dx <= radius; dx++) {
      const lintel = 2 + Math.floor(Math.sqrt(radius ** 2 - dx ** 2));
      v.box(x + dx, 0, z, x + dx + 1, lintel, z + 1, color);
      v.put(x + dx, lintel, z, "stone");
    }
  };

  switch (variant) {
    case 0: {
      // The door interrupts the green dome at the mouth of a crescent court.
      for (let x = -width; x <= width; x++) {
        const rise = Math.sqrt(Math.max(0, 1 - (x / (width + 1)) ** 2));
        const lip = front + Math.floor(Math.abs(x) / 3);
        const back = Math.round(rear * rise);
        for (let z = back; z <= lip; z++) {
          const mound = Math.max(0, 1 - ((z - lip + 3) / Math.max(4, lip - back)) ** 2);
          const height = Math.max(1, Math.round((5 + Math.floor(lv / 2)) * rise * Math.sqrt(mound)));
          v.put(x, height, z, (x - z) % 5 ? turf : grassEdge);
          if (z === back || z === lip || Math.abs(x) === width) {
            v.box(x, 0, z, x + 1, height, z + 1, z === lip ? "stone" : "soil");
          }
        }
      }
      arch(0, front + 1, 2, timber);
      v.put(-3, 2, front + 2, window, .15);
      if (lv >= 3) v.box(2, 1, front + 1, 5, 3, front + 2, window, .12);
      if (lv >= 4) {
        v.box(3, 0, front + 2, width, 3, front + 3, "stone");
        arch(width - 2, front + 3, 1, timber);
      }
      if (lv === 5) v.box(-2, 6, -4, 2, 7, -2, window);
      break;
    }
    case 1: {
      // A slanted solar face sits between rammed-earth cheeks.
      const height = 4 + lv;
      const wall = "#a27855";
      sculpt(v, -width, 0, rear, width + 1, height, front + 3, (_, h, __, x, y, z) => {
        const pitch = front + 2 - Math.floor(y / 2);
        if (z > pitch || y > 2 - z + Math.floor(lv / 2)) return null;
        if (z === pitch && Math.abs(x) < width - 1 && y > 0) {
          return (x + width) % 3 ? [window, .12] : timber;
        }
        return h > .6 ? turf : y % 2 ? "#c4a37e" : wall;
      });
      v.box(-1, 0, front + 2, 2, 3, front + 3, timber);
      if (lv >= 2) for (const x of [-width, width - 1]) {
        v.box(x, 0, front, x + 2, 3, front + 4, wall);
      }
      if (lv >= 3) v.box(2, 1, front + 2, width - 1, 4, front + 3, window);
      if (lv >= 4) {
        v.box(-width, 0, front + 3, -3, 2, front + 5, wall);
        v.box(-width, 2, front + 3, -3, 3, front + 5, turf);
      }
      if (lv === 5) {
        const roof = height - 1;
        v.box(-4, roof, -5, 5, roof + 1, -3, "path");
        v.box(-2, roof + 1, -5, 3, roof + 2, -4, window);
      }
      break;
    }
    case 2: {
      // Windows occupy horizontal rock faults. The sides taper into the hill.
      const rock = "granite";
      const height = 5 + lv;
      sculpt(v, -width, 0, rear, width + 1, height + 1, front + 2, (u, h, w, x, y, z) => {
        const ridge = 1 - Math.abs(u - .45) * .8 - (1 - w) * .28;
        const cut = front + 1 - Math.floor(y / 3) + Math.floor(x / 4);
        if (h > ridge || z > cut) return null;
        if (z === cut && y % 3 === 2 && Math.abs(x + 1) <= width - 2) return [window, .13];
        if (h > ridge - .1) return turf;
        return y % 3 === 1 ? "slate" : rock;
      });
      v.box(-2, 0, front, 1, 3, front + 1, timber);
      if (lv >= 2) v.box(2, 0, front + 1, width, 2, front + 2, rock);
      if (lv >= 3) v.box(1, 2, front + 1, width - 1, 4, front + 2, window, .12);
      if (lv >= 4) {
        v.box(-width, 0, front + 2, -3, 4, front + 4, "slate");
        v.box(-width + 1, 2, front + 3, -3, 4, front + 4, window);
      }
      if (lv === 5) v.box(-2, 8, -1, 3, 9, 1, window);
      break;
    }
    case 3: {
      // Two sod roof planes meet at a timber ridge and a glazed gable.
      const eaves = 2 + Math.floor(lv / 2);
      for (let x = -width; x <= width; x++) {
        const height = eaves + Math.floor((width - Math.abs(x)) * .9);
        v.box(x, height, rear, x + 1, height + 1, front + 2, turf);
        v.box(x, 0, front, x + 1, height, front + 1, timber);
        v.box(x, 0, rear, x + 1, height, rear + 1, "stone");
        if (Math.abs(x) >= width - 1) v.box(x, 0, rear, x + 1, eaves, front, "soil");
        if (Math.abs(x) < 3) v.box(x, 2, front, x + 1, height - 1, front + 1, window, .12);
      }
      v.box(-1, 0, front, 1, 3, front + 1, "woodDark");
      if (lv >= 2) v.box(-width, 0, front + 1, -width + 2, 2, front + 4, "stone");
      if (lv >= 3) {
        v.box(2, 0, front + 1, width, 4, front + 3, window, .14);
        v.box(2, 4, front + 1, width, 5, front + 3, turf);
      }
      if (lv >= 4) {
        v.box(-width + 1, 0, front + 2, -2, 3, front + 4, timber);
        v.box(-width, 3, front + 1, -2, 4, front + 5, turf);
      }
      if (lv === 5) v.box(-1, eaves + width - 2, -4, 2, eaves + width, -2, window);
      break;
    }
  }

  if (lv >= 2) v.box(-1, 0, front + 2, 2, 1, Math.min(hz - 1, front + 5), "path");
  if (lv >= 4) {
    for (let step = 0; step < 3; step++) {
      v.box(-4 + step, step, front + 3, -3 + step, step + 1, front + 5, "stone");
    }
  }
  if (lv === 5) outdoorTree(c, width - 2, front + 6, 0, 3, 1, "leaf", "leafLight");
}
