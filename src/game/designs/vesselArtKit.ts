import { vesselHull } from "../travelNetwork";
import { VOXEL_SIZE } from "../voxelCore";
import { PixelVox, type Ctx } from "./kit";
import type { boats } from "../islandExpansionData";

export type Vessel = (typeof boats)[number];
type Point3 = readonly [number, number, number];
type CabinRoof = "arch" | "flat" | "swept" | "stepped";
type SailShape = "square" | "junk" | "gaff" | "crab";

export interface Livery {
  lower: string;
  hull: string;
  trim: string;
  deck: string;
  wall: string;
  roof: string;
  glass: string;
}

interface HullLines {
  bow: number;
  stern: number;
  floor: "flat" | "round" | "keel";
  width?: number;
  curve?: number;
  sternRise?: number;
  bowRise?: number;
  baseline?: number;
}

/** Coordinates are quarter metres, +z is the bow and the water plane is y = 0. */
export class VesselArt {
  readonly level: number;
  readonly slot: number;
  readonly left: number;
  readonly right: number;
  readonly stern: number;
  readonly bow: number;
  readonly bottom: number;
  readonly top: number;
  readonly deck: number;

  constructor(readonly c: Ctx, data: Vessel, readonly paint: Livery, freeboard: number) {
    const dimensions = vesselHull({ defId: data.id, level: c.lv } as Parameters<typeof vesselHull>[0]);
    const width = Math.min(2 * c.hx - 2, Math.floor(dimensions.beam / VOXEL_SIZE));
    const length = Math.min(c.hz - 2, 6 + Math.round(c.spanZ * 2.4) + c.lv - 1);
    this.level = c.lv;
    this.slot = c.variant;
    this.left = -Math.floor(width / 2);
    this.right = this.left + width;
    this.stern = -length;
    this.bow = length;
    this.bottom = -Math.floor(dimensions.draft / VOXEL_SIZE);
    this.top = Math.floor(dimensions.height / VOXEL_SIZE);
    this.deck = Math.min(freeboard, this.top - 2);
  }

  box(x: number, y: number, z: number, X: number, Y: number, Z: number, color: string, emit = 0) {
    const a = Math.max(this.left, Math.round(x));
    const b = Math.max(this.bottom, Math.round(y));
    const d = Math.max(this.stern, Math.round(z));
    const e = Math.min(this.right, Math.round(X));
    const f = Math.min(this.top, Math.round(Y));
    const g = Math.min(this.bow + 1, Math.round(Z));
    if (a < e && b < f && d < g) this.c.v.box(a, b, d, e, f, g, color, emit);
  }

  dot(x: number, y: number, z: number, color: string, emit = 0) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    this.box(x, y, z, x + 1, y + 1, z + 1, color, emit);
  }

  line(from: Point3, to: Point3, color: string) {
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))));
    for (let n = 0; n <= steps; n++) {
      const t = n / steps;
      this.dot(from[0] + dx * t, from[1] + dy * t, from[2] + dz * t, color);
    }
  }

  /** A single skin with shaped stations, a narrower keel, rail and usable working deck. */
  hull(lines: HullLines, stern = this.stern, bow = this.bow) {
    const width = (this.right - this.left) * (lines.width ?? 1);
    const center = (this.right + this.left) / 2;
    for (let z = stern; z <= bow; z++) {
      const section = 2 * (z - stern) / (bow - stern) - 1;
      const factor = Math.abs(section);
      const end = section > 0 ? lines.bow : lines.stern;
      const reach = Math.max(1, Math.round(width * (1 - end * factor ** 3)));
      const shift = Math.round((lines.curve ?? 0) * Math.sin(section * Math.PI));
      const x = Math.floor(center - reach / 2) + shift;
      const rise = Math.round((section > 0 ? lines.bowRise ?? 0 : lines.sternRise ?? 0) * Math.max(0, factor * 2 - 1) ** 2);
      const deck = this.deck + rise;
      const keel = lines.floor === "flat" ? 0 : lines.floor === "round" ? 1 : 2;
      const baseline = Math.max(this.bottom, lines.baseline ?? this.bottom);
      const shelf = baseline < 0 ? baseline + Math.round(factor ** 4 * -baseline) : baseline;
      for (let y = shelf; y < deck; y++) {
        const inset = Math.min(Math.floor((reach - 1) / 2), Math.max(0, -y) + (y === 0 && keel > 1 ? 1 : 0), keel);
        const color = y < 0 ? this.paint.lower : y === deck - 1 ? this.paint.deck : this.paint.hull;
        this.box(x + inset, y, z, x + reach - inset, y + 1, z + 1, color);
      }
      this.dot(x, deck - 1, z, this.paint.trim);
      this.dot(x + reach - 1, deck - 1, z, this.paint.trim);
      if (reach > 2 && rise === 0) {
        this.dot(x, deck, z, this.paint.hull);
        this.dot(x + reach - 1, deck, z, this.paint.hull);
      }
    }
  }

  /** A pontoon or canoe is a hull in its own right. The space between floats stays empty. */
  float(x: number, width: number, stern: number, bow: number, nose: number,
    top = this.deck, lower = this.bottom, color = this.paint.hull) {
    const center = x + width / 2;
    for (let z = stern; z <= bow; z++) {
      const end = Math.abs(2 * (z - stern) / (bow - stern) - 1);
      const reach = Math.max(1, Math.round(width * (1 - nose * end ** 4)));
      const left = Math.ceil(center - reach / 2 - .5);
      const keel = Math.min(0, lower + Math.round(end ** 4 * -lower));
      for (let y = keel; y < top; y++) {
        const slide = Math.min(Math.floor((reach - 1) / 2), y === keel && y < 0 ? 1 : 0);
        this.box(left + slide, y, z, left + reach - slide, y + 1, z + 1,
          y < 0 ? this.paint.lower : y === top - 1 ? this.paint.trim : color);
      }
    }
  }

  twin(width: number, bowTaper: number, bridgeStern: number, bridgeBow: number) {
    const floatTop = Math.max(1, this.deck - 1);
    this.float(this.left, width, this.stern, this.bow, bowTaper, floatTop);
    this.float(this.right - width, width, this.stern, this.bow, bowTaper, floatTop);
    // The deck rests on the two floats and stops short of their ends.
    this.box(this.left, floatTop, bridgeStern, this.right, this.deck, bridgeBow, this.paint.deck);
  }

  bench(x: number, X: number, z: number, face: -1 | 1 = 1, height = 1, color = this.paint.wall, y = this.deck) {
    this.box(x, y, z, X, y + height, z + 1, color);
    this.box(x, y, z - face, X, y + height + 1, z - face + 1, this.paint.trim);
  }

  rail(x: number, stern: number, bow: number, y = this.deck, size = 2) {
    for (let z = stern; z < bow; z += 3) this.box(x, y - 1, z, x + 1, y + size, z + 1, this.paint.wall);
    this.box(x, y + size - 1, stern, x + 1, y + size, bow, this.paint.trim);
  }

  /** Windows follow the shell of the cabin, including a bevel at its exposed front. */
  cabin(x: number, X: number, z: number, Z: number, height: number, roof: CabinRoof = "flat", y = this.deck) {
    height = Math.min(height, this.top - y);
    if (height < 2) return;
    const railY = y + height - 1;
    for (let row = y; row < railY; row++) {
      const slope = roof === "swept" ? row - y : 0;
      const round = roof === "arch" ? Math.floor((row - y) / 2) : 0;
      const first = x + round, last = X - round;
      this.box(first, row, z, last, row + 1, Z - slope, this.paint.wall);
      if (row > y || height === 2) {
        for (let p = z + 1; p < Z - slope - 1; p++) if ((p - z) % 4 !== 0) {
          this.dot(first, row, p, this.paint.glass, .14);
          this.dot(last - 1, row, p, this.paint.glass, .14);
        }
        this.box(first + 1, row, Z - slope - 1, last - 1, row + 1, Z - slope, this.paint.glass, .13);
      }
    }
    const ridge = roof === "arch" && X - x > 3 ? 1 : 0;
    const front = Z - (roof === "swept" ? Math.max(1, height - 2) : 0);
    this.box(x + ridge, railY, z, X - ridge, railY + 1, front, this.paint.roof);
    if (roof === "stepped") this.box(x + 1, railY + 1, z + 1, X - 1, railY + 2, front - 2, this.paint.roof);
  }

  shade(x: number, X: number, z: number, Z: number, peak: number, crown: "straight" | "curved" | "stripe" = "straight", y = this.deck) {
    const rise = crown === "straight" || X - x < 4 ? 0 : 1;
    const rim = Math.max(y + 1, Math.min(peak - rise, this.top - rise - 1));
    for (const edge of [x, X - 1]) for (const end of [z, Z - 1]) this.box(edge, y, end, edge + 1, rim + 1, end + 1, this.paint.wall);
    for (let a = x; a < X; a++) {
      const curved = a > x && a < X - 1 ? rise : 0;
      this.box(a, rim, z, a + 1, rim + curved + 1, Z,
        crown === "stripe" && (a - x) % 3 === 0 ? this.paint.trim : this.paint.roof);
    }
  }

  coverDisc(x: number, z: number, radius: number, peak: number, color = this.paint.roof, y = this.deck) {
    const base = Math.min(peak, this.top - 2);
    for (let a = x - radius; a <= x + radius; a++) for (let b = z - radius; b <= z + radius; b++) {
      const reach = Math.hypot(a - x, b - z);
      if (reach > radius + .3) continue;
      this.box(a, base, b, a + 1, base + 1 + Number(reach <= radius - 1), b + 1, reach > radius - .8 ? this.paint.trim : color);
    }
    for (const [a, b] of [[x - radius + 1, z], [x + radius - 1, z], [x, z - radius + 1], [x, z + radius - 1]]) {
      this.box(a, y, b, a + 1, base, b + 1, this.paint.wall);
    }
  }

  sail(z: number, height: number, width: number, shape: SailShape, stripe = false, x = 0, y = this.deck) {
    height = Math.min(height, this.top - y);
    if (height < 3) return;
    const mast = this.paint.trim;
    this.box(x, Math.min(this.deck - 1, y), z, x + 1, y + height, z + 1, mast);
    for (let n = 1; n < height - 1; n++) {
      const t = n / (height - 1);
      const reach = shape === "square" ? width * (.64 + .36 * Math.sin(Math.PI * t)) :
        shape === "junk" ? (.55 + .45 * t) * width : shape === "gaff" ? (1 - t) * width : Math.abs(t * 2 - 1) * width;
      const w = Math.max(1, Math.round(reach));
      const shift = shape === "junk" ? Math.floor(t * width / 3) : shape === "crab" ? Math.floor(width * t) - 1 : 0;
      const at = z - Number(n > 2 && n < height - 3);
      const left = this.left === -1 ? x : x - w + shift;
      const right = shape === "gaff" ? x + 2 : x + w + shift + 1;
      const panel = (shape === "junk" && n % 2 === 0) || (stripe && n % 4 === 1) ? this.paint.trim : this.paint.roof;
      this.box(left, y + n, at, right, y + n + 1, at + 1, panel);
      if (at !== z) this.dot(x, y + n, at + 1, mast);
    }
    this.dot(x, y + height - 1, z, this.paint.wall);
  }

  cleat(x: number, z: number) {
    this.box(x - 1, this.deck, z, x + 2, this.deck + 1, z + 1, "steelDark");
  }

  lamp(x: number, y: number, z: number, color = "warmGlow") {
    if (x < this.left || x >= this.right || y < this.bottom || y >= this.top || z < this.stern || z > this.bow) return;
    this.dot(x, y, z, color, .74);
    this.c.blink(x, y, z, color);
  }

  /** Cable drum stays inside the frame and preserves the lane above the deck. */
  winch(x: number, y: number, z: number, width: number) {
    const near = Math.max(this.left, x - width), far = Math.min(this.right, x + width + 1);
    const drum = new PixelVox();
    drum.box(near - x, 0, 0, far - x, 1, 1, "steel");
    if (y + 2 <= this.top) drum.box(near - x + 1, 1, 0, far - x - 1, 2, 1, this.paint.trim);
    this.box(near, y - 1, z - 1, far, y, z + 2, this.paint.wall);
    this.c.addRotor({ vox: drum, pivot: [x, y, z], axis: "x", speed: .72 });
  }
}
