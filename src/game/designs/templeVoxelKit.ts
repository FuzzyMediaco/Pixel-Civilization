import { columnRing } from "./islandExpansionKit";
import type { Ctx } from "./kit";

type RoofAxis = "x" | "z";

/** Drawing frame for site-specific temple plans. Plans use a 32 × 32 reference grid. */
export class TempleVoxels {
  readonly level: number;
  readonly rise: number;
  private readonly unitX: number;
  private readonly unitZ: number;

  constructor(readonly ctx: Ctx) {
    this.level = ctx.lv;
    this.rise = Math.floor((ctx.lv - 1) / 2);
    this.unitX = (ctx.hx - 1) / 16;
    this.unitZ = (Math.min(ctx.hz, ctx.hx + 5) - 1) / 16;
  }

  x(x: number): number {
    return Math.round(x * this.unitX);
  }

  z(z: number): number {
    return Math.round(z * this.unitZ);
  }

  box(x: number, y: number, z: number, X: number, Y: number, Z: number, color: string, emit = 0) {
    if (X <= x || Y <= y || Z <= z) return;
    const left = this.x(x), back = this.z(z);
    this.ctx.v.box(left, y, back, Math.max(left + 1, this.x(X)), Y, Math.max(back + 1, this.z(Z)), color, emit);
  }

  shell(x: number, y: number, z: number, X: number, Y: number, Z: number, color: string) {
    if (X <= x || Y <= y || Z <= z) return;
    const left = this.x(x), back = this.z(z);
    this.ctx.v.hollowBox(left, y, back, Math.max(left + 1, this.x(X)), Y, Math.max(back + 1, this.z(Z)), color);
  }

  frontWindow(x: number, y: number, front: number, width: number, height: number, arch: boolean, glass: string) {
    const left = this.x(x - width / 2), right = Math.max(left + 1, this.x(x + width / 2));
    const z = this.z(front) - 1;
    const v = this.ctx.v;
    const lights = Math.max(1, right - left);
    const cap = arch ? Math.min(Math.ceil(lights / 2), height - 1) : 0;
    v.box(left, y, z, right, y + height - cap, z + 1, glass, .08);
    for (let i = 0; i < cap; i++) {
      const inset = Math.floor((i + 1) * (lights - 1) / (cap * 2));
      v.box(left + inset, y + height - cap + i, z, right - inset, y + height - cap + i + 1, z + 1, glass, .08);
    }
  }

  sideWindow(side: number, y: number, z: number, width: number, height: number, face: -1 | 1, glass: string) {
    const x = this.x(side) - Number(face === 1);
    const back = this.z(z - width / 2), front = Math.max(back + 1, this.z(z + width / 2));
    this.ctx.v.box(x, y, back, x + 1, y + height, front, glass, .07);
  }

  gable(x: number, y: number, z: number, X: number, Z: number, rise: number, roof: string, wall: string, axis: RoofAxis = "z") {
    const [left, right, back, front] = [this.x(x), this.x(X), this.z(z), this.z(Z)];
    const across = axis === "z" ? [left, right] : [back, front];
    const [lo, hi] = across;
    for (let h = 0; h < rise; h++) {
      const inset = Math.floor(h * (hi - lo - 1) / (2 * rise));
      const next = Math.floor((h + 1) * (hi - lo - 1) / (2 * rise));
      const a = lo + inset, A = hi - inset;
      const depth = Math.max(1, next - inset + 1);
      const v = this.ctx.v, row = y + h;
      if (axis === "z") {
        v.box(a, row, back, a + depth, row + 1, front, roof);
        v.box(A - depth, row, back, A, row + 1, front, roof);
        if (A - a > 2) {
          v.box(a + 1, row, back + 1, A - 1, row + 1, back + 2, wall);
          v.box(a + 1, row, front - 2, A - 1, row + 1, front - 1, wall);
        }
      } else {
        v.box(left, row, a, right, row + 1, a + depth, roof);
        v.box(left, row, A - depth, right, row + 1, A, roof);
        if (A - a > 2) {
          v.box(left + 1, row, a + 1, left + 2, row + 1, A - 1, wall);
          v.box(right - 2, row, a + 1, right - 1, row + 1, A - 1, wall);
        }
      }
    }
  }

  hip(x: number, y: number, z: number, X: number, Z: number, rise: number, cover: string, setback: number) {
    for (let n = 0; n < rise; n++) {
      const trim = n * setback / Math.max(1, rise - 1);
      this.shell(x + trim, y + n, z + trim, X - trim, y + n + 1, Z - trim, cover);
    }
  }

  shaft(x: number, z: number, base: number, cap: number, radius: number, stone: string) {
    this.shell(x - radius, base, z - radius, x + radius, cap, z + radius, stone);
  }

  cornice(x: number, z: number, y: number, radius: number, stone: string) {
    this.box(x - radius, y, z - radius, x + radius, y + 1, z + radius, stone);
  }

  spire(x: number, z: number, base: number, height: number, radius: number, stone: string) {
    for (let n = 0; n < height; n++) {
      const r = Math.max(.75, radius * (1 - n / height));
      this.box(x - r, base + n, z - r, x + r, base + n + 1, z + r, stone);
    }
  }

  dome(x: number, z: number, bottom: number, height: number, radius: number, cover: string) {
    const actual = Math.max(1, this.x(radius) - this.x(0));
    for (let n = 0; n < height; n++) {
      const r = Math.max(1, Math.round(actual * Math.sqrt(1 - (n / height) ** 2)));
      columnRing(this.ctx, this.x(x), this.z(z), bottom + n, bottom + n + 1, r, cover, true);
    }
  }

  roofPiers(xs: readonly number[], from: number, to: number, y: number, color: string) {
    for (const x of xs) {
      this.box(x - .7, 0, from, x + .7, y, to, color);
      this.box(x - 1, y - 1, from, x + 1, y, to, color);
    }
  }

  stairs(x: number, front: number, width: number, steps: number, stone: string) {
    const z = this.z(front) - 1;
    const left = this.x(x - width / 2), right = Math.max(left + 1, this.x(x + width / 2));
    for (let n = 0; n < steps; n++) {
      this.ctx.v.box(left, 0, z + n, right, steps - n, Math.min(this.ctx.hz, z + n + 1), stone);
    }
  }

  walk(x: number, from: number, to: number, width: number, stone: string) {
    this.box(x - width / 2, 0, from, x + width / 2, 1, to, stone);
  }

  bed(x: number, z: number, X: number, Z: number, leaves: string, stem = "leafDark") {
    this.box(x, 0, z, X, 1, Z, stem);
    const left = this.x(x), right = this.x(X), back = this.z(z), front = Math.max(back + 1, this.z(Z));
    for (let p = left + 1; p < right; p += 2) this.ctx.v.box(p, 1, back, p + 1, 2, front, leaves);
  }

  cypress(x: number, z: number, height: number, color = "leafDark") {
    this.box(x - .5, 0, z - .5, x + .5, height, z + .5, "wood");
    for (let h = 1; h <= height; h++) {
      const inset = h >= height - 1 ? .6 : 1.35;
      this.box(x - inset, h, z - inset, x + inset, h + 1, z + inset, color);
    }
  }

  palm(x: number, z: number, height: number) {
    this.box(x - .45, 0, z - .45, x + .45, height + 1, z + .45, "wood");
    for (const d of [-1, 1]) {
      this.box(x - 2.7, height, z - .5, x + 2.7, height + 1, z + .5, "leaf");
      this.box(x - .5, height, z - 2.7, x + .5, height + 1, z + 2.7, "leaf");
      this.box(x + d * 2.1 - .4, height - 1, z - .45, x + d * 2.1 + .4, height, z + .45, "grass3");
      this.box(x - .45, height - 1, z + d * 2.1 - .4, x + .45, height, z + d * 2.1 + .4, "grass3");
    }
    this.box(x - 1, height + 1, z - 1, x + 1, height + 2, z + 1, "grass3");
  }
}
