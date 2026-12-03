import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export function sailLoft(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 2, 6 + Math.floor(lv / 2));
  const rear = -Math.min(hz - 2, 6 + lv);
  const front = Math.min(hz - 2, 5 + lv);
  const height = 7 + Math.floor(lv / 2);
  const timber = "woodDark", roof = "slate", sail = "cream";
  // Two working piers border the open repair slip.
  for (const edge of [-width, width - 2]) {
    for (let z = rear; z <= front; z++) {
      v.box(edge, 0, z, edge + 3, 1, z + 1, z % 4 ? "wood" : "woodLight");
      if (z % 4 === 0) v.box(edge + 1, -4, z, edge + 2, 1, z + 1, timber);
    }
  }
  const workshopFront = Math.min(0, rear + 7);
  v.box(-width, 0, rear, width + 1, 1, workshopFront, "wood");
  const beam = (x: number, z: number, top: number) => v.box(x, 1, z, x + 1, top, z + 1, timber);
  const fabric = (x: number, z: number, h: number, length: number, axis: "x" | "z") => {
    for (let y = 0; y < h; y++) {
      const reach = Math.max(1, Math.round(length * (1 - y / h)));
      for (let i = 0; i < reach; i++) {
        const curve = Math.round(Math.sin(i / length * Math.PI) * (h - y) / 5);
        const color = i === 0 || y === 0 ? "woodLight" : sail;
        if (axis === "x") v.put(x + i, 3 + y, z + curve, color);
        else v.put(x + curve, 3 + y, z + i, color);
      }
    }
  };

  switch (variant) {
    case 0:
      for (const x of [-width, width]) for (const z of [rear, workshopFront]) beam(x, z, height);
      gable(c, -width, height, rear, 2 * width + 1, workshopFront - rear + 2, .7, roof, timber);
      break;
    case 1: {
      const towerEnd = Math.min(0, rear + 5);
      v.hollowBox(-width, 1, rear, -width + 5, height + 4, towerEnd, "brick");
      v.clear(-width + 1, 2, towerEnd - 1, -width + 4, 7, towerEnd);
      v.box(-width - 1, height + 4, rear, -width + 6, height + 5, towerEnd + 1, roof);
      v.box(-width + 2, height + 3, towerEnd - 1, 2, height + 4, towerEnd + 1, timber);
      break;
    }
    case 2:
      for (const x of [-width, width]) for (const z of [rear, workshopFront, Math.min(front, 3)]) beam(x, z, height + 1);
      v.box(-width, height, rear, -width + 1, height + 1, Math.min(front + 1, 4), timber);
      v.box(width, height, rear, width + 1, height + 1, Math.min(front + 1, 4), timber);
      v.box(-width, height, workshopFront, width + 1, height + 1, workshopFront + 1, timber);
      break;
    case 3:
      for (const x of [-width, width]) for (const z of [rear, workshopFront]) beam(x, z, height + 2);
      for (let z = rear; z <= workshopFront; z++) {
        const ridge = (z - rear) % 3;
        v.box(-width, height + ridge, z, width + 1, height + ridge + 1, z + 1, ridge === 2 ? "glass" : roof);
      }
      break;
  }

  v.box(-width + 1, 2, workshopFront - 2, width, 3, workshopFront, "woodLight");
  const sailHeight = lv === 1 ? 3 : variant === 1 ? 7 : 5;
  fabric(-width + 1, workshopFront, sailHeight, lv === 1 ? width - 1 : width + 2, "x");
  if (lv >= 3) {
    for (const x of [-width, width]) beam(x, 3, height + 2);
    v.box(-width, height + 1, 3, width + 1, height + 2, 4, timber);
    if (variant === 2) fabric(width - 2, workshopFront - 1, 6, 5, "z");
    v.put(width - 1, 2, 2, "crate");
  }
  if (lv >= 4) {
    v.box(-width, 5, rear, -1, 6, workshopFront - 1, "woodLight");
    v.box(-width, 6, workshopFront - 2, -1, 7, workshopFront - 1, timber);
  }
  if (lv === 5) {
    if (variant === 3) fabric(-2, 1, 5, width, "x");
    else fabric(-width + 2, 1, 7, 6, "z");
    v.box(width - 2, 1, front - 2, width, 2, front, timber);
    v.put(width - 1, 2, front - 1, "warmGlow", .5);
  }
}
