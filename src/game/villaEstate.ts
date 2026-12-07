// Courtyard Villa estates: one deterministic ground recipe per style and level, shared by the
// terrain sculptor (real island voxels) and the voxel model (which stands on that ground).
// Pure module: no rendering, no game state.
import { VILLA_FOOTPRINTS, villaLevel } from "./courtyardVilla";

export const ESTATE_VOX = 16;
/** Terrain materials an estate paints. Index order is stored in column maps. */
export const ESTATE_MATS = ["grass", "sand", "rock", "clay", "wetland", "snow"] as const;
export type EstateMat = (typeof ESTATE_MATS)[number];
export const M = { grass: 0, sand: 1, rock: 2, clay: 3, wetland: 4, snow: 5 } as const;

/** Half-open rectangle in master voxel coordinates. */
export type Rect = readonly [x0: number, z0: number, x1: number, z1: number];

export interface Feature {
  rect: Rect;
  /** First level at which the feature exists (it also needs to fit inside the estate). */
  min: number;
  /** Last level (exclusive replacement by a grander feature). */
  max?: number;
}

/** Ground for one master column. `h` is in voxels above the estate base. */
export interface GroundCol {
  h: number;
  m: number;
  /** Water surface in voxels above the base (fresh water); the column top is the basin floor. */
  w?: number;
  /** Zone tag for the model (style-defined small integer). */
  z: number;
  /** Natural ground: softened toward the estate edge and planted with wild scatter. */
  wild?: boolean;
  /** Built retaining edge: faces get stone facing when they stand above a neighbour. */
  built?: boolean;
}

export interface EstateStyle {
  name: string;
  /** House centre in master voxels: the estate grows around it. */
  anchor: readonly [number, number];
  /** Master outline (negative inside). Lobes, coves and ridges live here. */
  shape(x: number, z: number): number;
  features: Record<string, Feature>;
  /** Hand-placed level rectangles (nested, tile aligned, sized like VILLA_FOOTPRINTS). */
  rects?: readonly Rect[];
  /** Overall relief multiplier per level (1 at Lv.15). */
  relief?: (level: number) => number;
  ground(site: EstateSite, x: number, z: number): GroundCol;
}

// ---------- deterministic noise ----------
export const hash2 = (x: number, z: number, k = 0) =>
  (((Math.imul(x + 4099, 73856093) ^ Math.imul(z + 4099, 19349663) ^ Math.imul(k + 7, 83492791)) >>> 0) % 10007) / 10007;
export function vnoise(x: number, z: number, k = 0) {
  const xi = Math.floor(x), zi = Math.floor(z), u0 = x - xi, v0 = z - zi;
  const u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0);
  return (hash2(xi, zi, k) * (1 - u) + hash2(xi + 1, zi, k) * u) * (1 - v) + (hash2(xi, zi + 1, k) * (1 - u) + hash2(xi + 1, zi + 1, k) * u) * v;
}
export const fbm = (x: number, z: number, k = 0) =>
  vnoise(x / 38, z / 38, k) * 0.6 + vnoise(x / 14 + 50, z / 14, k + 1) * 0.3 + vnoise(x / 6, z / 6 + 20, k + 2) * 0.1;

// ---------- signed distance helpers ----------
export const sdEllipse = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
export function sdRoundRect(x: number, z: number, cx: number, cz: number, hx: number, hz: number, r: number) {
  const qx = Math.abs(x - cx) - (hx - r), qz = Math.abs(z - cz) - (hz - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
export const sdRect = (x: number, z: number, r: Rect) => {
  const hx = (r[2] - r[0]) / 2, hz = (r[3] - r[1]) / 2;
  return sdRoundRect(x, z, r[0] + hx, r[1] + hz, hx, hz, 0);
};
export const inRect = (x: number, z: number, r: Rect) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];

// ---------- level rectangles ----------
const FINAL = VILLA_FOOTPRINTS[VILLA_FOOTPRINTS.length - 1];
/** Lv.15 master frame, centred on the origin. */
export const MASTER: Rect = [-FINAL[0] * 8, -FINAL[1] * 8, FINAL[0] * 8, FINAL[1] * 8];

const rectCache = new Map<string, Rect[]>();
/** Nested level rectangles: each level contains the previous one, centred on the house where room allows. */
export function levelRects(style: EstateStyle): Rect[] {
  const cached = rectCache.get(style.name);
  if (cached) return cached;
  if (style.rects) {
    rectCache.set(style.name, style.rects as Rect[]);
    return style.rects as Rect[];
  }
  const rects: Rect[] = new Array(VILLA_FOOTPRINTS.length);
  rects[rects.length - 1] = MASTER;
  for (let i = rects.length - 2; i >= 0; i--) {
    const outer = rects[i + 1], [w, d] = VILLA_FOOTPRINTS[i];
    const W = w * ESTATE_VOX, D = d * ESTATE_VOX;
    const snap = (v: number) => Math.round(v / ESTATE_VOX) * ESTATE_VOX;
    const x0 = Math.max(outer[0], Math.min(outer[2] - W, snap(style.anchor[0] - W / 2)));
    const z0 = Math.max(outer[1], Math.min(outer[3] - D, snap(style.anchor[1] - D / 2)));
    rects[i] = [x0, z0, x0 + W, z0 + D];
  }
  rectCache.set(style.name, rects);
  return rects;
}

/** Shared level rectangles for estates whose house sits a little behind the centre. */
export const COMMON_RECTS: readonly Rect[] = [
  [-16, -32, 16, -16], [-16, -32, 16, 0], [-16, -32, 32, 0], [-16, -48, 32, 0], [-16, -48, 32, 0],
  [-32, -48, 32, 16], [-32, -64, 48, 16], [-48, -64, 48, 32], [-48, -80, 64, 32], [-64, -80, 64, 48],
  [-80, -96, 80, 64], [-96, -112, 96, 80], [-112, -112, 96, 112], [-128, -128, 112, 128], [-128, -144, 128, 144],
];

const DEFAULT_RELIEF = [0.18, 0.24, 0.3, 0.36, 0.42, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.86, 0.91, 0.96, 1];

// ---------- the site: one style at one level ----------
export class EstateSite {
  readonly level: number;
  readonly rect: Rect;
  readonly w: number;
  readonly d: number;
  /** Local voxel half extents (model coordinates run -hx..hx-1, -hz..hz-1). */
  readonly hx: number;
  readonly hz: number;
  readonly relief: number;
  /** Per local column (index (x+hx)*2hz + z+hz): height, material, water, zone, flags. */
  readonly h: Int16Array;
  readonly m: Uint8Array;
  readonly w8: Int16Array;
  readonly zone: Uint8Array;
  readonly wild: Uint8Array;
  readonly built: Uint8Array;
  readonly inside: Uint8Array;
  /** Tiles the estate claims, local tile index tx * d + tz. */
  readonly claims: Uint8Array;
  private readonly enabled = new Map<string, boolean>();

  constructor(readonly style: EstateStyle, readonly styleIndex: number, level: number) {
    this.level = villaLevel(level);
    this.rect = levelRects(style)[this.level - 1];
    [this.w, this.d] = VILLA_FOOTPRINTS[this.level - 1];
    this.hx = this.w * 8;
    this.hz = this.d * 8;
    this.relief = (style.relief ?? ((l: number) => DEFAULT_RELIEF[l - 1]))(this.level);
    const n = this.hx * 2 * this.hz * 2;
    this.h = new Int16Array(n);
    this.m = new Uint8Array(n);
    this.w8 = new Int16Array(n).fill(-32768);
    this.zone = new Uint8Array(n);
    this.wild = new Uint8Array(n);
    this.built = new Uint8Array(n);
    this.inside = new Uint8Array(n);
    this.claims = new Uint8Array(this.w * this.d);
    const counts = new Uint16Array(this.w * this.d);
    for (let tx = 0; tx < this.w; tx++) for (let tz = 0; tz < this.d; tz++) this.claims[tx * this.d + tz] = estateTileClaimed(this.w, this.d, tx, tz) ? 1 : 0;
    const open: [number, number][] = [];
    for (let tx = 0; tx < this.w; tx++) for (let tz = 0; tz < this.d; tz++) if (!this.claims[tx * this.d + tz]) open.push([tx * ESTATE_VOX - this.hx, tz * ESTATE_VOX - this.hz]);
    const margin = this.level <= 5 ? 2 : 6;
    for (let x = -this.hx; x < this.hx; x++) for (let z = -this.hz; z < this.hz; z++) {
      const i = this.idx(x, z), [mx, mz] = this.toMaster(x, z);
      // Keep clear of the parcel edge and of unclaimed tiles so the ground can blend back to the island.
      let room = Math.min(x + this.hx, this.hx - 1 - x, z + this.hz, this.hz - 1 - z) + 0.5;
      for (const [ux, uz] of open) room = Math.min(room, Math.hypot(Math.max(ux - x, 0, x - ux - 15), Math.max(uz - z, 0, z - uz - 15)));
      const sd = Math.max(this.sd(mx, mz), margin - room);
      if (sd >= 0) continue;
      const g = style.ground(this, mx, mz);
      let h = g.h;
      // Natural ground (and anything near the outline) relaxes to the base level at the edge.
      const edge = Math.max(0, -sd - 1) * (0.55 + 0.45 * fbm(mx, mz, 31));
      if (g.wild || h > edge || h < -edge) h = Math.max(-edge, Math.min(edge, h));
      this.h[i] = Math.round(h);
      this.m[i] = g.m;
      // Water keeps its depth over ground that tapers toward the outline.
      if (g.w !== undefined && g.w > g.h) this.w8[i] = this.h[i] + Math.round(g.w - g.h);
      this.zone[i] = g.z;
      this.wild[i] = g.wild ? 1 : 0;
      this.built[i] = g.built ? 1 : 0;
      this.inside[i] = 1;
      counts[Math.floor((x + this.hx) / ESTATE_VOX) * this.d + Math.floor((z + this.hz) / ESTATE_VOX)]++;
    }
    // The model never draws on a tile it does not claim.
    for (let x = -this.hx; x < this.hx; x++) for (let z = -this.hz; z < this.hz; z++) {
      if (!this.claims[Math.floor((x + this.hx) / ESTATE_VOX) * this.d + Math.floor((z + this.hz) / ESTATE_VOX)]) this.inside[this.idx(x, z)] = 0;
    }
    void counts;
  }

  idx(x: number, z: number) {
    return (x + this.hx) * this.hz * 2 + (z + this.hz);
  }
  has(x: number, z: number) {
    return x >= -this.hx && x < this.hx && z >= -this.hz && z < this.hz && this.inside[this.idx(x, z)] === 1;
  }
  /** Ground height (voxels above base) at a local column; NaN outside the estate. */
  H(x: number, z: number) {
    x = Math.floor(x); z = Math.floor(z);
    return this.has(x, z) ? this.h[this.idx(x, z)] : NaN;
  }
  Z(x: number, z: number) {
    x = Math.floor(x); z = Math.floor(z);
    return this.has(x, z) ? this.zone[this.idx(x, z)] : -1;
  }
  water(x: number, z: number) {
    if (!this.has(x, z)) return undefined;
    const w = this.w8[this.idx(x, z)];
    return w === -32768 ? undefined : w;
  }
  toMaster(x: number, z: number): [number, number] {
    return [x + this.hx + this.rect[0], z + this.hz + this.rect[1]];
  }
  toLocal(mx: number, mz: number): [number, number] {
    return [mx - this.rect[0] - this.hx, mz - this.rect[1] - this.hz];
  }
  /** Organic outline at this level. */
  sd(mx: number, mz: number) {
    const [x0, z0, x1, z1] = this.rect;
    const r = Math.min(x1 - x0, z1 - z0) * 0.16;
    const box = sdRoundRect(mx, mz, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 2, (z1 - z0) / 2 - 2, r) + (fbm(mx, mz, 17) - 0.5) * 10;
    let shape = this.style.shape(mx, mz);
    for (const [name, f] of Object.entries(this.style.features)) {
      if (this.on(name)) shape = Math.min(shape, sdRect(mx, mz, f.rect) - 2);
    }
    return Math.max(shape, box);
  }
  /** A feature exists at this level and fits comfortably inside the level's rectangle. */
  on(name: string) {
    let v = this.enabled.get(name);
    if (v !== undefined) return v;
    const f = this.style.features[name];
    if (!f) throw new Error("Unknown estate feature " + name);
    const [x0, z0, x1, z1] = this.rect, m = this.level <= 5 ? 3 : 8;
    v = this.level >= f.min && (f.max === undefined || this.level <= f.max) &&
      f.rect[0] >= x0 + m && f.rect[1] >= z0 + m && f.rect[2] <= x1 - m && f.rect[3] <= z1 - m;
    this.enabled.set(name, v);
    return v;
  }
  /** Scale a master relief height by this level's relief. */
  lift(h: number) {
    return Math.round(h * this.relief);
  }
  /** Local rectangle of a feature. */
  local(name: string): Rect {
    const r = this.style.features[name].rect;
    const [a, b] = this.toLocal(r[0], r[1]);
    return [a, b, a + r[2] - r[0], b + r[3] - r[1]];
  }
  claimed(tx: number, tz: number) {
    return tx >= 0 && tz >= 0 && tx < this.w && tz < this.d && this.claims[tx * this.d + tz] === 1;
  }
}

/**
 * Tiles an estate of w×d tiles claims: everything but the rounded-off corners. The rule is symmetric
 * under rotation, so placement checks need only the parcel's world spans.
 */
export function estateTileClaimed(w: number, d: number, tx: number, tz: number) {
  const hx = w * 8, hz = d * 8, r = Math.min(hx, hz) * 2 * 0.16;
  const cx = (tx + 0.5) * ESTATE_VOX - hx, cz = (tz + 0.5) * ESTATE_VOX - hz;
  return sdRoundRect(cx, cz, 0, 0, hx - 2, hz - 2, r) < 4;
}

/** Legacy rectangular parcels keep their original footprint. */
export function estateClaimsTile(spanX: number, spanZ: number, dx: number, dz: number) {
  if (!VILLA_FOOTPRINTS.some(([w, d]) => (w === spanX && d === spanZ) || (w === spanZ && d === spanX))) return true;
  return estateTileClaimed(spanX, spanZ, dx, dz);
}

/** Fit a smaller estate inside its owned cells, including lots with open corners. */
export function estateModelFit(width: number, depth: number, modelWidth: number, modelDepth: number) {
  let fit = Math.min(1, width / modelWidth, depth / modelDepth);
  if (fit === 1) return fit;
  for (let x = 0; x < width; x++) for (let z = 0; z < depth; z++) {
    if (estateClaimsTile(width, depth, x, z)) continue;
    const clearX = Math.max(0, Math.abs(x + .5 - width / 2) - .5);
    const clearZ = Math.max(0, Math.abs(z + .5 - depth / 2) - .5);
    fit = Math.min(fit, Math.max(2 * clearX / modelWidth, 2 * clearZ / modelDepth));
  }
  return fit;
}

// ---------- registry ----------
const STYLES: EstateStyle[] = [];
export function registerEstateStyles(list: EstateStyle[]) {
  STYLES.length = 0;
  STYLES.push(...list);
  siteCache.clear();
  rectCache.clear();
}
export const estateStyleCount = () => STYLES.length;
const siteCache = new Map<string, EstateSite>();
export function estateSite(variant: number, level: number): EstateSite | undefined {
  if (!STYLES.length) return undefined;
  const v = ((variant % STYLES.length) + STYLES.length) % STYLES.length, l = villaLevel(level);
  const key = v + ":" + l;
  let site = siteCache.get(key);
  if (!site) {
    site = new EstateSite(STYLES[v], v, l);
    if (siteCache.size > 24) siteCache.delete(siteCache.keys().next().value!);
    siteCache.set(key, site);
  }
  return site;
}

// ---------- rotation between local estate tiles and world tiles ----------
/**
 * World tile offset (from the element's min corner) of a local tile, for a parcel of local size
 * w×d placed at rotation r (three.js: local +z faces world +z, +x, -z, -x for r = 0..3).
 */
export function localTileToWorld(r: number, w: number, d: number, tx: number, tz: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [tz, w - 1 - tx];
    case 2: return [w - 1 - tx, d - 1 - tz];
    case 3: return [d - 1 - tz, tx];
    default: return [tx, tz];
  }
}
export function worldTileToLocal(r: number, w: number, d: number, dx: number, dz: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [w - 1 - dz, dx];
    case 2: return [w - 1 - dx, d - 1 - dz];
    case 3: return [dz, d - 1 - dx];
    default: return [dx, dz];
  }
}
/** Local voxel column (model coordinates) for a world voxel offset from the parcel's min corner. */
export function worldVoxelToLocal(r: number, hx: number, hz: number, ox: number, oz: number): [number, number] {
  const W = hx * 2, D = hz * 2;
  switch (((r % 4) + 4) % 4) {
    case 1: return [W - 1 - oz - hx, ox - hz];
    case 2: return [W - 1 - ox - hx, D - 1 - oz - hz];
    case 3: return [oz - hx, D - 1 - ox - hz];
    default: return [ox - hx, oz - hz];
  }
}
/** Rotate a local tile vector into world tile axes. */
export function rotateVec(r: number, x: number, z: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
}
