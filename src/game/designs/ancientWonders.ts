import { disc, sculpt, spinner } from "./commerceKit";
import { gable, outdoorTree } from "./islandExpansionKit";
import type { Ctx } from "./kit";
import { trailBeam as beam } from "./outdoorTrailKit";
import { surfaceAt } from "./periodMasonry";

const stone = "limestone";
const dark = "marbleShade";
const brick = "#bd9866";
const shell = "marble";

function column(c: Ctx, x: number, y: number, z: number, height: number, material = stone) {
  const { v } = c;
  v.box(x - 1, y, z - 1, x + 2, y + 1, z + 2, dark);
  v.box(x, y + 1, z, x + 1, y + height - 1, z + 1, material);
  v.box(x - 1, y + height - 1, z, x + 2, y + height, z + 1, material);
  v.box(x - 1, y + height, z - 1, x + 2, y + height + 1, z + 2, dark);
}

function stair(c: Ctx, left: number, right: number, z: number, height: number, color = stone) {
  const reach = Math.max(1, Math.min(height, c.hz - z));
  for (let i = 0; i < reach; i++) c.v.box(left, 0, z + i, right, Math.ceil(height * (1 - i / reach)), z + i + 1, color);
}

function hangingGardens(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const w = Math.min(hx - 5, 10 + lv);
  const back = -Math.min(hz - 4, 12);
  const tiers = [1, 2, 3, 3, 4][lv - 1];
  const planted = (left: number, right: number, y: number, z: number, color = "leaf") => {
    for (let x = left + 1; x < right - 1; x++) {
      if (x % 3 !== 0) {
        v.put(x, y, z, x % 2 === 0 ? color : "leafLight");
        if ((x + y) % 4 === 0) v.put(x, y - 1, z + 1, "leafDark");
      }
    }
  };
  switch (variant) {
    case 0:
      for (let n = 0; n < tiers; n++) {
        const y = n * 4, a = w - 2 * n, front = 8 - n * 4;
        v.hollowBox(-a, y, back + n, a + 1, y + 4, front, brick);
        v.box(-a, y + 3, back + n, a + 1, y + 4, front, stone);
        planted(-a, -2, y + 4, front - 1);
        planted(3, a + 1, y + 4, front - 1);
        for (let step = 0; step < 4; step++) v.box(-2, y, front + step, 3, y + 4 - step, front + step + 1, stone);
        if (lv >= 3) for (let i = 0; i < 5; i++) v.put(4, y + 3 - Math.min(3, i), front - 1 + i, "water");
        if (lv >= 4) for (let x = -a + 1; x < a - 4; x += 4) {
          v.clear(x, y + 1, front - 1, x + 2, y + 3, front);
          v.put(x, y + 3, front - 1, dark);
        }
      }
      break;
    case 1:
      for (let n = 0; n < tiers; n++) {
        const y = n * 5, a = w - n, front = 8 - n * 3;
        for (let x = -a; x < a; x += 4) {
          v.box(x, y, back + n * 2, x + 1, y + 4, front, brick);
          v.box(x, y + 3, front - 2, x + 3, y + 4, front, stone);
          if (lv >= 4) v.put(x + 1, y + 2, front - 1, dark);
        }
        v.box(-a, y + 4, back + n * 2, a + 1, y + 5, front, stone);
        planted(-a, a + 1, y + 5, front - 1);
        if (lv >= 3) v.box(-2, y + 5, front - 3, 2, y + 6, front - 2, "water");
        if (n === 0) stair(c, a - 4, a + 1, front, 5);
      }
      break;
    case 2:
      for (const side of [-1, 1]) for (let n = 0; n < tiers; n++) {
        const y = n * 4, out = w - n, inner = 3 + n;
        const x = side < 0 ? -out : inner, end = side < 0 ? -inner + 1 : out + 1;
        const front = 7 - n * 3 + Number(side > 0);
        v.hollowBox(x, y, back + n, end, y + 4, front, brick);
        v.box(x - 1, y + 3, back + n, end + 1, y + 4, front, stone);
        planted(x - 1, end + 1, y + 4, front - 1);
        if (lv >= 3) {
          const a = side * (inner + 1);
          v.box(a, y + 3, front - 3, a + 1, y + 4, front + 1, "water");
          v.box(a, y + 1, front, a + 1, y + 4, front + 1, "water");
        }
        if (lv >= 4 && n === 0) v.clear(x + 1, 1, front - 1, end - 1, 3, front);
      }
      v.box(-2, 0, 0, 3, 1, 9, "water");
      stair(c, -3, 4, 9, 2, brick);
      break;
    case 3:
      for (let n = 0; n < tiers; n++) {
        const y = n * 4;
        const radius = w - n * 2;
        const cz = -2 - n;
        disc(v, .5, cz, y, y + 3, radius,
          (x, yy, z) => z > cz && Math.abs(x) < Math.max(2, radius - 4) ? null : yy === y + 2 ? dark : brick,
          Math.max(1, radius - 4));
        disc(v, .5, cz, y + 3, y + 4, radius + .4,
          (x, _, z) => z > cz && Math.abs(x) < Math.max(2, radius - 4) ? null : stone,
          Math.max(1, radius - 5));
        for (let x = -radius + 2; x < radius - 1; x += 3) {
          const at = cz - Math.floor(Math.sqrt(radius ** 2 - x ** 2)) + 1;
          v.put(x, y + 4, at, "leaf");
          if (lv >= 4) v.put(x, y + 5, at, "leafLight");
        }
        if (lv >= 3) v.box(-1, y + 3, cz - radius + 2, 2, y + 4, cz - radius + 3, "water");
      }
      disc(v, .5, 2.5, 0, 1, 2.4, "water");
      break;
  }
  if (lv >= 5) for (const x of [-w + 2, w - 2]) {
    const z = variant === 3 ? -4 : 0;
    outdoorTree(c, x, surfaceAt(v, x, z, 22), z, 4, 2, "leafDark", "leafLight");
  }
}

function artemis(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const width = Math.min(hx - 4, 8 + Number(lv >= 3) * 2 - Number(variant === 3) * 2);
  const back = -Math.min(hz - 3, 13), front = Math.min(hz - 6, variant === 3 ? 3 : 8);
  const depth = front - back;
  const top = 7 + lv;
  const base = (variant === 3 ? 4 : 2) + Number(lv >= 4);
  const historicTile = variant === 2 ? "terracotta" : "marbleShade";
  // The stepped stylobate directly supports the peristyle.
  for (let i = 0; i < base; i++) v.box(-width - 1 + i, i, back + i, width + 2 - i, i + 1, front + 2 - i, stone);
  stair(c, -4, 5, front + 1, base);
  const firstRow = -width + 2, lastRow = width - 2;
  const cellaLeft = -width + 4, cellaRight = width - 3;
  if (variant === 1) {
    for (const x of [cellaLeft, cellaRight]) v.box(x, base, back + 4, x + 1, base + 3, front - 3, stone);
    for (let n = 0; n < 3 + lv; n++) {
      const z = back + 2 + n * 3;
      if (z >= front - 1) break;
      column(c, n % 2 ? firstRow : lastRow, base, z, n % 3 === 0 ? 3 + lv : 5 + lv);
    }
    v.box(cellaLeft, base, back + 4, cellaRight, base + 2, back + 5, dark);
  } else {
    const rear = back + 4;
    v.hollowBox(cellaLeft, base, rear, cellaRight + 1, top + 2, front - 4, stone);
    v.clear(-1, base, front - 5, 2, base + 5, front - 4);
    for (let x = firstRow; x <= lastRow; x += 3) {
      column(c, x, base, front - 1, top - base);
      column(c, x, base, back + 2, top - base);
      if (lv >= 2) column(c, x, base, front - 4, top - base);
    }
    for (const x of [firstRow, lastRow]) for (let z = back + 5; z < front - 2; z += 3) {
      column(c, x, base, z, top - base);
      if (lv >= 3) column(c, x - Math.sign(x) * 2, base, z, top - base - 1);
    }
    v.box(firstRow - 1, top + 1, back + 1, lastRow + 2, top + 2, front + 1, dark);
    gable(c, firstRow - 1, top + 2, back + 1, lastRow - firstRow + 3, depth, .43, historicTile, stone);
    if (variant === 2) {
      const pavilionX = firstRow - 2;
      const raised = 4 + Number(lv >= 4);
      for (const x of [pavilionX - 2, pavilionX + 2]) for (const z of [front + 2, front + 6]) {
        column(c, x, 0, z, raised, stone);
      }
      gable(c, pavilionX - 3, raised + 1, front + 1, 7, 7, .5, "terracotta", stone);
    } else if (variant === 3) {
      const courtEnd = Math.min(hz - 3, front + 7 + lv);
      for (const x of [-width, width]) {
        for (let z = front + 2; z <= courtEnd; z += 3) column(c, x, 0, z, base + 1);
        v.box(x - 1, base + 2, front + 1, x + 2, base + 3, courtEnd + 1, "terracotta");
        v.box(x - 1, 0, front + 1, x + 2, 1, courtEnd + 1, stone);
        v.put(x, base + 1, courtEnd, "warmGlow", .6);
      }
      if (lv >= 3) v.box(-width - 1, base + 2, courtEnd, width + 2, base + 3, courtEnd + 2, stone);
    }
  }
  if (lv >= 4) for (let x = firstRow; x <= lastRow; x += 3) {
    if (variant === 1) {
      const z = front - 1, y = surfaceAt(v, x, z, base);
      v.box(x - 1, y, z - 1, x + 2, y + 1, z + 1, dark);
      if (x % 2 === 0) v.put(x, y + 1, z, stone);
    } else {
      v.put(x, top + 2, front - 1, "brass");
    }
  }
  if (lv >= 5) for (const x of [firstRow, lastRow]) {
    v.box(x - 1, 0, front + 3, x + 2, 1, front + 5, dark);
    v.box(x, 1, front + 4, x + 1, 4, front + 5, stone);
    v.put(x, 4, front + 4, "brass");
  }
}

function seatedZeus(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const center = variant === 2 ? -2 : 0;
  const footing = 2;
  const leg = 5 + Math.floor(lv / 2);
  const torso = leg + 6 + lv;
  const beard = torso + 2;
  const top = beard + 5;
  const gold = "#cea667", flesh = "marble";
  const w = Math.min(hx - 4, 10);
  const z = -3;
  const frame = "#745b43";
  v.box(center - 5, 0, z - 4, center + 6, footing, z + 6, stone);
  v.box(center - 4, footing, z - 3, center + 5, leg, z - 1, frame);
  v.box(center - 5, leg, z - 4, center + 6, leg + 2, z + 2, frame);
  v.box(center - 5, leg + 1, z - 4, center - 3, torso + 1, z - 2, frame);
  v.box(center + 4, leg + 1, z - 4, center + 6, torso + 1, z - 2, frame);
  sculpt(v, center - 4, leg + 1, z - 3, center + 5, torso + 3, z + 3, (u, h, depth) =>
    Math.hypot((u - .5) * 1.7, (depth - .5) * 1.65) < .78 - .16 * h ? (u < h * .7 ? gold : flesh) : null);
  for (const x of [center - 2, center + 2]) {
    v.box(x - 1, footing, z + 3, x + 2, leg + 3, z + 5, gold);
    v.box(x - 1, leg, z + 1, x + 2, leg + 3, z + 4, flesh);
    v.box(x - 1, footing, z + 3, x + 2, footing + 2, z + 6, flesh);
  }
  disc(v, center + .5, z + .5, torso, beard, 1.35, flesh);
  for (let h = beard; h < top; h++) {
    disc(v, center + .5, z + .5, h, h + 1, h === top - 1 ? 1.6 : 2.2, h <= beard + 1 ? "woodDark" : flesh);
  }
  v.box(center, beard + 2, z + 2, center + 1, beard + 4, z + 3, flesh);
  // One arm supports the small symbolic figure, while the other rests on the throne.
  beam(v, [center - 3, torso - 2, z], [center - 5, leg + 3, z + 1], flesh, 2);
  beam(v, [center + 3, torso - 2, z], [center + 5, leg + 3, z + 3], flesh, 2);
  if (lv >= 2) {
    v.box(center - 5, leg + 2, z - 2, center - 2, leg + 3, z + 3, gold);
    v.box(center + 4, leg + 3, z + 3, center + 5, leg + 7, z + 4, gold);
    v.box(center + 3, leg + 5, z + 3, center + 6, leg + 6, z + 4, gold);
  }
  if (variant !== 0 || lv >= 3) {
    const front = Math.min(hz - 6, 7);
    const back = z - 7;
    const roofY = top + 1;
    const post = (x: number, zz: number) => column(c, x, 0, zz, roofY);
    if (variant === 2) {
      for (const x of [-w, -w + 4, w - 4, w]) post(x, front);
      for (const zz of [back, back + 5, front - 4]) for (const x of [-w,w]) post(x, zz);
      if (lv >= 3) gable(c, -w - 1, roofY + 1, back, 2*w + 3, 5, .45, dark, stone);
      if (lv >= 4) v.box(-w, roofY, front - 4, w + 1, roofY + 1, front - 1, stone);
    } else if (variant === 1) {
      for (const zz of [back, 0, front]) post(-w, zz);
      post(w, back);
      v.box(-w, 0, back, w + 1, roofY, back + 1, stone);
      v.box(-w, roofY, back, w + 1, roofY + 1, 0, dark);
      if (lv >= 4) gable(c, -w, roofY + 1, back, 2*w + 1, 9, .36, dark, stone);
    } else if (variant === 3) {
      for (const x of [-w, -5, 5, w]) post(x, front);
      v.box(-6, roofY, front - 1, 7, roofY + 2, front + 2, dark);
      for (const x of [-w, w]) for (let zz = back; zz < front; zz++) {
        v.box(x, 0, zz, x + 1, 4 + Number(lv >= 4), zz + 1, stone);
      }
      if (lv >= 4) stair(c, -4, 5, front, 3);
    } else {
      for (const x of [-w + 2,w - 2]) post(x, back);
      if (lv >= 4) v.box(-w + 2, roofY, back - 1, w - 1, roofY + 1, back + 4, stone);
    }
    if (lv >= 5) for (const x of [-4,4]) {
      v.box(x, 0, front - 1, x + 1, 3, front, stone);
      v.put(x, 3, front - 1, "warmGlow", .73);
    }
  }
}

function halicarnassus(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const half = Math.min(hx - 5, 7 + Number(lv >= 2) * 2);
  const deep = Math.min(hz - 5, 7 + Number(variant === 1));
  const crypt = (variant === 2 ? 3 : 4) + lv;
  const posts = 3 + Math.floor(lv * .66);
  const cornice = crypt + posts + 1;
  const steps = lv >= 4 ? 5 + Number(lv === 5) : 3;
  const approach = variant === 1 ? half - 2 : variant === 3 ? 5 : 3;
  v.hollowBox(-half, 0, -deep, half + 1, crypt, deep, dark);
  v.box(-half, crypt - 1, -deep, half + 1, crypt, deep, stone);
  if (variant === 2) {
    v.clear(-half, 1, 0, half + 1, crypt, deep);
    v.box(-half, 0, 0, half + 1, 1, deep, stone);
    v.box(-half, 1, -1, half + 1, crypt, 0, dark);
    v.box(-4, 1, -2, 5, 2, 4, stone);
    v.box(-3, 2, 0, 4, 3, 3, "brass");
    v.box(-3, 3, 0, 4, 4, 2, shell);
    for (const x of [-half, half]) {
      v.box(x, 1, 0, x + 1, 3 + Number(lv >= 4), deep, stone);
      if (lv >= 2) column(c, x, 2, deep - 1, 2 + Number(lv >= 4), shell);
    }
  } else {
    v.clear(-1, 0, deep - 1, 2, Math.min(5, crypt), deep);
    v.box(-2, 4, deep - 1, 3, 5, deep + 1, stone);
    for (const x of [-2, 2]) v.box(x, 0, deep, x + 1, 4, deep + 1, stone);
  }
  if (lv >= 2) {
    for (const x of [-half, half]) v.box(x, 2, -deep, x + 1, 3, deep, shell);
    stair(c, -approach, approach + 1, deep, Math.min(5, crypt));
  }
  const postWidth = half - (variant === 1 ? 1 : 2);
  const postDepth = deep - 2;
  for (let x = -postWidth; x <= postWidth; x += 3) {
    column(c, x, crypt, -postDepth, posts);
    if (variant !== 2 && (lv >= 3 || variant === 3)) column(c, x, crypt, postDepth, posts);
  }
  for (const x of [-postWidth, postWidth]) for (let z = -postDepth + 3; z < postDepth; z += 3) {
    if (variant !== 2 || z < 0) column(c, x, crypt, z, posts);
  }
  v.box(-postWidth - 1, cornice, -postDepth - 1, postWidth + 2, cornice + 1, variant === 2 ? 0 : postDepth + 2, dark);
  for (let n = 0; n < steps; n++) {
    const w = Math.max(2, postWidth - n);
    const d = Math.max(2, postDepth - n);
    const f = variant === 2 ? 0 : d + 1;
    v.box(-w, cornice + 1 + n, variant === 2 ? -postDepth : -d, w + 1, cornice + 2 + n, f, stone);
  }
  if (lv === 5) {
    const y = cornice + steps + 1;
    // Chariot platform, runners and paired horse silhouettes.
    const crownZ = variant === 2 ? -2 : 0;
    v.box(-2, y, crownZ - 1, 3, y + 1, crownZ + 2, shell);
    for (const x of [-1,1]) {
      v.box(x, y + 1, crownZ - 1, x + 1, y + 3, crownZ + 2, shell);
      v.put(x, y + 3, crownZ + 1, dark);
    }
    v.put(0, y + 2, crownZ - 1, "brass");
  }
  if (variant === 3) for (const side of [-1,1]) {
    const x = side * (approach + 2);
    const height = 4 + Number(lv >= 4);
    column(c, x, 0, deep + 1, height);
    column(c, x, 0, deep + 5, height);
    v.box(x - 1, height + 1, deep, x + 2, height + 2, deep + 7, stone);
    if (lv >= 3) v.box(x - 1, 0, deep + 1, x + 2, 1, deep + 6, dark);
  }
}

function rhodes(c: Ctx) {
  const { v, lv, variant, hx, hz } = c;
  const height = 14 + 3 * lv;
  const feet = 3;
  const knee = feet + Math.floor(height * .28);
  const hips = feet + Math.floor(height * .48);
  const shoulder = feet + Math.floor(height * .77);
  const neck = feet + Math.floor(height * .85);
  const top = feet + height;
  const bronze = "#997550", patina = "#6c7964", warm = "#b08a5b";
  const stance = Math.min(2, 1 + Number(lv >= 3));
  const z = -1;
  const foot = Math.min(hx - 4, 4 + Number(lv >= 3));
  const footingFront = 3;
  v.box(-foot, 0, -4, foot + 1, feet, footingFront, stone);
  v.box(-foot + 1, feet - 1, -3, foot, feet, footingFront - 1, dark);
  for (const side of [-1, 1]) {
    const x = side * stance;
    beam(v, [x - 1, feet, z + 1], [x - 1, knee, z - 1 + Number(side < 0)], bronze, 2);
    beam(v, [x - 1, knee, z - 1 + Number(side < 0)], [side - 1, hips + 1, z - 1], warm, 2);
    v.box(x - 1, feet, z, x + 1, feet + 1, z + 3, patina);
  }
  sculpt(v, -4, hips - 1, z - 3, 5, neck + 1, z + 3, (u, h, d) => {
    const width = .48 + .34 * Math.sin(Math.PI * h * .85);
    if (Math.hypot((u - .5) * 2 / width, (d - .5) * 1.9) > 1) return null;
    return (variant === 3 && u < .64 || lv >= 3 && u < h * .45) ? patina : bronze;
  });
  disc(v, 0, z, neck - 1, neck + 1, 1.1, bronze);
  for (let y = neck + 1; y <= top; y++) {
    const t = (y - neck) / (top - neck);
    disc(v, 0, z, y, y + 1, 1.35 + 1.1 * Math.sin(t * Math.PI), t > .8 ? patina : warm);
  }
  v.box(0, neck + 2, z + 1, 1, neck + 4, z + 3, warm);
  if (variant === 2) {
    beam(v, [-3, shoulder, z], [-6, shoulder - 4, z + 2], bronze, 2);
    beam(v, [3, shoulder, z], [4, hips + 2, z - 1], bronze, 2);
    for (let y = -4; y <= 4; y++) for (let x = -3; x <= 3; x++) {
      if ((x / 3.4) ** 2 + (y / 4.5) ** 2 <= 1) v.put(x - 5, shoulder - 3 + y, z + 3, x ** 2 + y ** 2 < 4 ? warm : patina);
    }
  } else if (variant === 3) {
    beam(v, [-3, shoulder, z], [-3, hips, z], bronze, 2);
    beam(v, [3, shoulder, z], [2, hips + 1, z + 1], bronze, 2);
    for (let y = hips - 5; y < shoulder; y++) {
      const width = Math.min(4, 2 + Math.floor((shoulder - y) / 4));
      v.box(-width, y, z - 2, -width + 2, y + 1, z + 2, y % 3 ? patina : bronze);
    }
  } else {
    const high = variant === 1 ? top + 5 : top - 1;
    const reach = variant === 1 ? -4 : -7;
    beam(v, [-3, shoulder, z], [-5, shoulder + 3, z + 1], bronze, 2);
    beam(v, [-5, shoulder + 3, z + 1], [reach, high, z + 2], warm, 2);
    beam(v, [3, shoulder, z], [3, hips + 2, z + 1], bronze, 2);
    if (variant === 1) {
      v.box(reach, high + 2, z + 2, reach + 1, high + 4, z + 3, "iron");
      v.put(reach, high + 4, z + 2, "warmGlow", lv >= 3 ? 1.05 : .6);
    }
  }
  if (lv >= 2) {
    v.box(-foot, 0, footingFront, foot + 1, 1, footingFront + 1, stone);
    stair(c, -2, 3, footingFront, 3);
  }
  if (lv >= 4) for (const side of [-1,1]) beam(v, [side, top - 1, z], [side * 3, top + 1, z], patina);
  if (lv === 5) for (const x of [-foot, foot]) {
    v.box(x, 0, 5, x + 1, 3, 6, stone);
    v.put(x, 3, 5, "warmGlow", .65);
  }
}

function pharos(c: Ctx) {
  const { v, lv, variant } = c;
  const square = variant === 1 ? 7 : variant === 2 ? 4 : 5;
  const shaft = (variant === 2 ? 13 : 9) + lv * 2;
  const oct = lv >= 2 ? 4 + lv : 2;
  const lantern = shaft + oct;
  const round = variant === 3 ? 3.8 : 2.8;
  const wall = variant === 1 ? "#c7b498" : "limestone";
  for (let y = 0; y < shaft; y++) {
    const inset = variant === 2 ? Math.floor(y / 8) : Number(y >= shaft - 3);
    const w = square - inset;
    v.box(-w, y, -w, w + 1, y + 1, -w + 1, wall);
    v.box(-w, y, w, w + 1, y + 1, w + 1, wall);
    for (const x of [-w, w]) v.box(x, y, -w + 1, x + 1, y + 1, w, wall);
    if (y > 3 && y % 4 === 2) {
      v.put(0, y, w, "woodDark");
      if (variant === 1) for (const x of [-3,3]) v.put(x, y, w, "woodDark");
    }
  }
  v.box(-square, shaft - 1, -square, square + 1, shaft, square + 1, dark);
  for (let y = shaft; y < lantern; y++) {
    const w = 3 + Number(variant === 1) - Number(y >= lantern - 2);
    for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) {
      const d = Math.max(Math.abs(x), Math.abs(z)) + .42 * Math.min(Math.abs(x), Math.abs(z));
      if (d >= w - .55 && d < w + .6) v.put(x, y, z, y === shaft ? dark : wall);
    }
  }
  disc(v, .5, .5, lantern - 1, lantern, round + .5, dark);
  const top = lantern + 2 + Number(lv >= 3);
  for (const [x, z] of [[-2,-1],[2,-1],[-2,1],[2,1]]) v.box(x, lantern, z, x + 1, top, z + 1, wall);
  if (lv >= 3) {
    const rotor = spinner(c, 0, lantern + 1, 0, "y", .36);
    rotor.box(0, 0, 0, 3, 1, 1, "#ffe4aa", 1.48);
  } else {
    v.put(0, lantern + 1, 0, "warmGlow", .88);
  }
  disc(v, .5, .5, top, top + 1, round, wall);
  if (lv >= 4 || variant !== 3) disc(v, .5, .5, top + 1, top + 2, round - 1, dark);
  if (lv === 5) v.box(0, top + 2, 0, 1, top + 5, 1, "brass");
  v.clear(-1, 0, square, 2, 3, square + 1);
  v.box(-2, 3, square, 3, 4, square + 1, stone);
  if (variant === 1 || variant === 3 || lv >= 4) {
    stair(c, variant === 1 ? -4 : -2, variant === 1 ? 5 : 3, square + 1, variant === 3 ? 4 : 3);
  }
}

const wonders: Readonly<Record<string, (c: Ctx) => void>> = {
  terraces: hangingGardens, colonnade: artemis, throne: seatedZeus,
  tomb: halicarnassus, colossus: rhodes, pharos,
};

export function ancientWonder(c: Ctx, form: string) {
  const build = wonders[form];
  if (!build) throw new Error(`Missing ancient wonder architecture for ${c.id}`);
  build(c);
}
