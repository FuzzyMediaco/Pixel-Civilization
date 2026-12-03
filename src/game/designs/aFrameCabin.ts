import type { Ctx } from "./kit";

export function aFrameCabin(c: Ctx) {
  const { v, lv, variant } = c;
  const roof = ["terracotta", "slate", "charcoal", "tealDark"][variant];
  const timber = variant === 2 ? "charcoal" : "oak";
  const rim = variant === 2 ? "steelLight" : "woodDark";
  const shell = (cx: number, back: number, front: number, width: number, height: number) => {
    // Stepped roof planes frame the deep glazed gable.
    let previous = width;
    for (let y = 0; y <= height; y++) {
      const reach = Math.round(width * (height - y) / height);
      for (const sign of [-1, 1]) {
        const from = cx + Math.min(sign * reach, sign * previous);
        const to = cx + Math.max(sign * reach, sign * previous);
        v.box(from, y, back - 1, to + 1, y + 1, front + 2, roof);
        v.put(cx + sign * reach, y, front + 1, rim);
      }
      for (let x = cx - reach + 1; x < cx + reach; x++) {
        const mullion = y === 4 || x === cx;
        v.put(x, y, back, timber);
        if (y <= 2 && x === cx) v.put(x, y, front, "woodDark");
        else if (lv >= 2 || Math.abs(x - cx) < 2 && y < 5) {
          v.put(x, y, front, mullion ? timber : "glass", mullion ? 0 : .16);
        } else v.put(x, y, front, timber);
      }
      previous = reach;
    }
  };
  const front = variant === 3 ? 2 : 3;
  switch (variant) {
    case 0: shell(0, -5, front, 5, 9 + Number(lv >= 5)); break;
    case 1:
      shell(-3, -5, front, 3, 8);
      shell(3, -3, front - 1, 3, 6 + Number(lv >= 5));
      v.box(-1, 0, -2, 2, 3, 2, timber);
      break;
    case 2:
      shell(0, -6, front, 5, 7 + Number(lv >= 5));
      v.box(3, 1, -3, 6, 4, 1, "glass", .12);
      v.box(3, 4, -3, 6, 5, 1, "slate");
      break;
    case 3:
      shell(0, -4, front, 4, 12 + Number(lv >= 5));
      v.box(-1, 5, 2, 2, 8, 5, timber);
      v.box(-1, 6, 5, 2, 8, 6, "glass", .13);
      v.box(-2, 8, 2, 3, 9, 6, roof);
      break;
  }
  if (lv >= 2) {
    v.box(-2, 0, front + 1, 2, 1, front + 3, "woodLight");
    const entry = variant === 1 ? -3 : 0;
    for (const x of [entry - 1, entry + 1]) v.box(x, 0, front + 1, x + 1, 4, front + 2, rim);
    v.box(entry - 1, 4, front, entry + 2, 5, front + 3, timber);
    v.put(entry + 1, 2, front + 2, "warmGlow", .55);
  }
  if (lv >= 3) {
    const loft = variant === 1 ? -3 : 0;
    const loftZ = variant === 3 ? 5 : front + 1;
    v.box(loft - 1, 5, front, loft + 2, 7, loftZ + 1, "glass", .18);
    v.box(loft - 1, 7, front, loft + 2, 8, loftZ + 1, rim);
    v.put(loft, 8, loftZ, roof);
  }
  if (lv >= 4) {
    const annex = variant === 2 ? -1 : 1;
    for (let i = 0; i <= 2; i++) {
      const x = annex * (4 + i);
      v.box(x, 0, 1, x + 1, 4 - i, 5, timber);
      v.box(x, 4 - i, 0, x + 1, 5 - i, 6, roof);
    }
    v.put(annex * 5, 1, 5, "glass", .08);
  }
  if (lv === 5) {
    v.box(-4, 0, 5, 5, 1, 7, "woodLight");
    v.box(2, 1, 6, 5, 2, 7, timber);
    for (const x of [-4, 4]) {
      v.put(x, 1, 6, timber);
      v.put(x, 2, 6, "warmGlow", .6);
    }
  }
}
