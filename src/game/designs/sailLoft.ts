import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";
import { trailFeature } from "./outdoorTrailKit";

export function sailLoft(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 2, 6 + Math.floor(lv / 2));
  const rear = -Math.min(hz - 1, 6 + lv);
  const loft = Math.min(0, rear + 6);
  const front = Math.min(hz - 2, 5 + lv);
  const height = 8 + Number(lv >= 2) * 3 + Number(lv >= 4);
  const timber = "woodDark", roof = "slate", cloth = "#f6ead4", seam = "#b37c53";
  const deck = (left: number, back: number, right: number, end: number) => {
    for (let z = back; z < end; z++) v.box(left, 0, z, right, 1, z + 1, z % 4 ? "wood" : "woodLight");
    for (const x of [left, right - 1]) for (let z = back; z < end; z += 4) {
      v.box(x, -4, z, x + 1, 1, z + 1, timber);
    }
  };
  const beam = (x: number, z: number, top: number, material = timber) => v.box(x, 1, z, x + 1, top, z + 1, material);
  const frame = (z: number, top: number) => {
    for (const x of [-width, width]) beam(x, z, top);
    v.box(-width, top - 1, z, width + 1, top, z + 1, timber);
  };
  const workbench = (x: number, z: number, span: number) => {
    beam(x, z, 3);
    beam(x + span - 1, z, 3);
    v.box(x, 3, z, x + span, 4, z + 2, "woodLight");
    v.box(x + 1, 4, z + 1, x + span - 1, 5, z + 2, cloth);
  };
  const sail = (x: number, z: number, low: number, h: number, span: number, side: 1 | -1, turn = false) => {
    for (let y = 0; y < h; y++) {
      const reach = Math.max(1, Math.round(span * (1 - y / h)));
      for (let n = 0; n < reach; n++) {
        const bend = Math.floor(Math.sin(n * Math.PI / span) * 1.35);
        const color = y === 0 || n === 0 ? seam : y === 2 ? "#d7b793" : cloth;
        if (turn) v.box(x + bend, low + y, z + n * side, x + bend + 2, low + y + 1, z + n * side + 1, color);
        else v.box(x + n * side, low + y, z + bend, x + n * side + 1, low + y + 1, z + bend + 2, color);
      }
    }
  };

  deck(-width, rear, width + 1, loft + 2);
  if (variant === 3) {
    deck(width - 4, loft + 1, width + 1, front);
    deck(-width, loft + 1, -width + 2, loft + 4);
  } else {
    deck(-width, loft + 1, -width + 3, front);
    deck(width - 2, loft + 1, width + 1, front);
  }
  const sailHeight = 5 + Number(lv >= 2) * 2 + Number(lv >= 5);
  const compact = width + 1 + Number(lv >= 2) * 2;

  switch (variant) {
    case 0:
      frame(rear + 1, height);
      frame(loft - 2, height);
      gable(c, -width, height, rear, 2 * width + 1, loft - rear, .87, roof, timber);
      frame(loft, height + 1);
      v.box(-width + 1, height - 1, loft, -width + 2, height + 1, loft + 1, timber);
      sail(-width + 1, loft, height - sailHeight, sailHeight, compact, 1);
      workbench(-width + 2, loft - 3, 2 * width - 3);
      trailFeature(c, "eave", 0, height + Math.round(width * .87), loft - 1, 4);
      break;
    case 1: {
      const towerEnd = rear + 5;
      const towerTop = height + 5 + Number(lv >= 4) * 2;
      v.hollowBox(-width, 1, rear, -width + 5, towerTop, towerEnd, "brick");
      v.clear(-width + 1, 2, towerEnd - 1, -width + 4, 7, towerEnd);
      v.box(-width - 1, towerTop, rear, -width + 6, towerTop + 1, towerEnd + 1, roof);
      v.box(-width + 1, towerTop - 2, towerEnd - 1, width - 2, towerTop - 1, towerEnd + 1, timber);
      v.box(width - 4, towerTop - 4, towerEnd, width - 3, towerTop - 1, towerEnd + 1, "steelDark");
      const drop = 7 + Number(lv >= 2) * 2 + Number(lv >= 5);
      sail(width - 4, towerEnd, towerTop - 4 - drop, drop, width + 2, -1);
      workbench(-width + 4, loft - 1, width + 1);
      trailFeature(c, "eave", -width + 2, towerTop, towerEnd, 2);
      break;
    }
    case 2:
      frame(rear + 1, height);
      frame(loft, height);
      frame(loft + 3, height - 1);
      for (const x of [-width, width]) v.box(x, height - 2, rear + 1, x + 1, height - 1, loft + 4, timber);
      sail(width - 1, loft, height - 1 - sailHeight, sailHeight, compact, -1);
      if (lv >= 2) {
        v.box(-width, height - 2, loft + 3, -width + 2, height - 1, loft + 4, timber);
        sail(-width + 1, loft + 3, height - sailHeight - 1, sailHeight, Math.max(3, front - loft - 3), 1, true);
      }
      workbench(-width + 1, loft - 3, width + 2);
      trailFeature(c, "gate", 0, height - 2, loft + 3, 4);
      break;
    case 3:
      frame(rear + 1, height + 3);
      frame(loft - 1, height + 3);
      for (let z = rear; z <= loft; z++) {
        const rise = (z - rear) % 4;
        v.box(-width, height + rise - 1, z, width + 1, height + rise + 1, z + 1, rise === 3 ? "glass" : roof);
        if (rise === 3) v.box(-width, height - 1, z, width + 1, height + 2, z + 1, "glass");
      }
      frame(loft + 1, height - 1);
      sail(-width + 1, loft + 1, height - 2 - sailHeight, sailHeight, compact + 1, 1);
      workbench(-width + 1, loft - 2, 2 * width - 2);
      trailFeature(c, "eave", 0, height + (loft - rear) % 4, loft, 4);
      break;
  }

  if (lv >= 3 && variant === 3) {
    const end = Math.min(front - 1, loft + 7);
    for (const z of [loft + 2, end]) beam(width, z, height + 2);
    v.box(width - 1, height, loft + 2, width + 1, height + 2, end + 1, timber);
    sail(width - 1, loft + 2, height - 5, 6, end - loft - 1, 1, true);
    workbench(width - 4, end - 1, 4);
  } else if (lv >= 3) {
    const z = Math.min(front - 1, loft + 7);
    frame(z, height + 2);
    v.box(width - 2, height, z, width, height + 1, z + 1, timber);
    sail(width - 2, z, height - 4, 5, width, -1);
    workbench(width - 2, z - 2, 3);
  }
  if (lv >= 4) {
    v.box(-width, 5, rear + 1, -1, 6, loft, "woodLight");
    v.box(-width, 6, loft - 1, -1, 7, loft, timber);
    for (const x of [-width, -2]) beam(x, loft - 1, 7);
    v.box(-width, 6, rear + 2, -width + 1, 7, loft, timber);
  }
  if (lv >= 5) {
    const end = front - 2;
    const x = variant === 3 ? width - 3 : -width;
    for (const z of [end - 5, end]) beam(x, z, height + 1);
    v.box(x, height - 1, end - 5, x + 2, height, end + 1, timber);
    sail(x + 1, end, height - 7, 7, 6, -1, true);
  }
}
