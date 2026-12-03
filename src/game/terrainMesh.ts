// Fast drawing of sculpted ground. One tile is 16 × 16 columns; every column gets a top face and a
// side face wherever a neighbour is lower. Tops carry the slope of the land around them as their
// normal, so the sun shades a hillside as one smooth form while the steps stay crisp.
import * as THREE from "three";
import { terraceSandColor } from "./beachTerraces";
import { SEA, type Material } from "./terrain";
import { OceanColumnMask, OCEAN_MASK_BLOCKED, packOceanColumns } from "./oceanColumnMask";
import { COL_BEACH, COL_STRATA, COL_WET, COLUMN_FORMS, COLUMN_MATERIALS } from "./voxelTerrain";
import { drawWaterLevel } from "./waterSurface";

/** Thickness of one layer of strata on a rock face, metres. */
const STRATUM = 0.75;

// Columns along one side of a tile (VOXELS_PER_TILE) and their width in metres (VOXEL_PITCH). Written out
// because this module can load part-way through the terrain modules importing each other.
const N = 16, VOXEL_PITCH = 0.25;
/** How far past the tile edge the slope of the land is read. */
const PAD = 4, PW = N + PAD * 2;

/** Growable vertex buffers for quads with a colour and a normal each. */
export class QuadBuffer {
  private pos = new Float32Array(6 * 3 * 512);
  private col = new Float32Array(6 * 3 * 512);
  private nor = new Float32Array(6 * 3 * 512);
  private n = 0;
  get empty() { return this.n === 0; }
  get vertexCount() { return this.n / 3; }
  reset() { this.n = 0; }

  waterSurface(y: number, ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number) {
    this.quad(ax, y, az, bx, y, bz, cx, y, cz, dx, y, dz, 1, 1, 1, 0, 1, 0);
  }
  private room() {
    if (this.n + 18 <= this.pos.length) return;
    const grow = (a: Float32Array) => { const b = new Float32Array(a.length * 2); b.set(a); return b; };
    this.pos = grow(this.pos); this.col = grow(this.col); this.nor = grow(this.nor);
  }
  /** Two triangles a-b-c, a-c-d. */
  quad(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number,
    r: number, g: number, b: number, nx: number, ny: number, nz: number) {
    this.room();
    const p = this.pos, c = this.col, m = this.nor;
    let i = this.n;
    p[i] = ax; p[i + 1] = ay; p[i + 2] = az; p[i + 3] = bx; p[i + 4] = by; p[i + 5] = bz; p[i + 6] = cx; p[i + 7] = cy; p[i + 8] = cz;
    p[i + 9] = ax; p[i + 10] = ay; p[i + 11] = az; p[i + 12] = cx; p[i + 13] = cy; p[i + 14] = cz; p[i + 15] = dx; p[i + 16] = dy; p[i + 17] = dz;
    for (let k = 0; k < 6; k++, i += 3) { c[i] = r; c[i + 1] = g; c[i + 2] = b; m[i] = nx; m[i + 1] = ny; m[i + 2] = nz; }
    this.n = i;
  }
  /** A mesh of everything added so far, or null when there is nothing to draw. */
  mesh(material: THREE.Material): THREE.Mesh | null {
    if (!this.n) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos.slice(0, this.n), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(this.col.slice(0, this.n), 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(this.nor.slice(0, this.n), 3));
    return new THREE.Mesh(geo, material);
  }
}

/** The columns of one tile, as stored (TileColumns) or as a gesture is shaping them (SculptTile). */
export interface ColumnSource {
  m: Uint8Array;
  w: Uint8Array;
  wl: Float32Array;
  f: Uint8Array;
  form: Uint8Array;
  /** Underside and top of rock spanning above the ground; top <= underside means none. */
  ob: Float32Array;
  ot: Float32Array;
}

/** Fills `out` with the [underside, top] of any rock span at a column beyond the tile's edge. */
export type SpanLookup = (vx: number, vz: number, out: Float32Array) => void;
type TileNeighbors = {
  spanAt?: SpanLookup;
  waterAt?: (vx: number, vz: number) => number;
  tidalRiver?: boolean;
  oceanBits?: Uint8Array;
};

type RGB = [number, number, number];
const rgb = (hex: number): RGB => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

export interface TerrainPalette {
  top: Record<Material, number>;
  side: Record<Material, number>;
}

const padded = new Float32Array(PW * PW);
const SW = N + 2;
const spanLow = new Float32Array(SW * SW), spanHigh = new Float32Array(SW * SW), spanOut = new Float32Array(2);
const waterLevels = new Float64Array(SW * SW);
const river = COLUMN_FORMS.indexOf("river");

export function drawnColumnGround(ground: number, flags: number) {
  return flags & COL_BEACH ? ground : Math.round(ground * 4) / 4;
}

export function drawnColumnWater(src: ColumnSource, index: number, ground: number, seaPlane: boolean, tidalRiver: boolean) {
  return drawWaterLevel(src.w[index] !== 0, ground, src.wl[index], seaPlane, tidalRiver && src.form[index] === river);
}

export class TerrainMesher {
  private readonly top: RGB[];
  private readonly side: RGB[];
  /** Grass, marsh and snow keep their surface colour over the top half metre of a step; only taller cuts show earth. */
  private readonly lip: (RGB | null)[];
  private readonly wetSand = [rgb(0xd2b882), rgb(0xcab079)];
  private readonly wetSandDeep = [rgb(0xb49668), rgb(0xad8f62)];
  private readonly wetSandSide = rgb(0xa98d62);
  private readonly snowyRock = [rgb(0xe4eeea), rgb(0xd8e4e0)];
  private readonly beachCache = new Map<number, RGB>();

  constructor(palette: TerrainPalette, private readonly oceanWithWaves: boolean, private readonly oceanColumns: OceanColumnMask) {
    this.top = COLUMN_MATERIALS.map((m) => rgb(palette.top[m]));
    this.side = COLUMN_MATERIALS.map((m) => rgb(palette.side[m]));
    this.lip = COLUMN_MATERIALS.map((m, i) => (m === "grass" || m === "wetland" || m === "snow" ? this.top[i] : null));
  }

  private beach(y: number, checker: number): RGB {
    const hex = terraceSandColor(y, checker);
    let c = this.beachCache.get(hex);
    if (!c) this.beachCache.set(hex, (c = rgb(hex)));
    return c;
  }

  /**
   * Add one tile to the buffers.
   * `heights` are the tile's own ground heights; `heightAt` answers for columns beyond its edge.
   * Returns the tile’s ocean mask mode. Mixed tiles retain the exact column mask in the ocean atlas.
   */
  tile(src: ColumnSource, heights: Float32Array, gx: number, gz: number, heightAt: (vx: number, vz: number) => number,
    solid: QuadBuffer, water: QuadBuffer, {spanAt, waterAt, tidalRiver = false, oceanBits}: TileNeighbors = {}): number {
    const baseVx = gx * N, baseVz = gz * N, x0 = gx * N * VOXEL_PITCH, z0 = gz * N * VOXEL_PITCH;
    for (let lz = -PAD; lz < N + PAD; lz++) for (let lx = -PAD; lx < N + PAD; lx++) {
      const inside = lx >= 0 && lx < N && lz >= 0 && lz < N;
      const i = lz * N + lx;
      padded[(lz + PAD) * PW + lx + PAD] = inside ? drawnColumnGround(heights[i], src.f[i]) : heightAt(baseVx + lx, baseVz + lz);
    }
    const hasWater = src.w.some(w => w !== 0);
    if (hasWater) {
      for (let z = -1; z <= N; z++) for (let x = -1; x <= N; x++) {
        const inside = x >= 0 && x < N && z >= 0 && z < N, i = z * N + x;
        const level = inside ? drawnColumnWater(src, i, padded[(z + PAD) * PW + x + PAD], this.oceanWithWaves, tidalRiver)
          : waterAt?.(baseVx + x, baseVz + z) ?? -Infinity;
        waterLevels[(z+1)*SW+x+1] = level;
      }
    } else waterLevels.fill(-Infinity);
    let oceanMask = OCEAN_MASK_BLOCKED;
    if (this.oceanWithWaves && hasWater) {
      const blocked = (i: number) => {
        const x = i % N, z = Math.floor(i / N);
        const level = waterLevels[(z + 1) * SW + x + 1];
        const ground = padded[(z + PAD) * PW + x + PAD];
        // Keep a little sea coverage behind a rising river at the join. The mesh above
        // supplies its real grade; the plane fills samples between its edge and the mask.
        return level < SEA || level > SEA + 0.12 || ground >= SEA - 0.01;
      };
      oceanMask = oceanBits ? packOceanColumns(oceanBits, blocked) : this.oceanColumns.writeTile(gx, gz, blocked);
    }
    for (let lz = 0; lz < N; lz++) for (let lx = 0; lx < N; lx++) {
      const i = lz * N + lx, p = (lz + PAD) * PW + lx + PAD;
      const j = (lz + 1) * SW + lx + 1;
      const y = padded[p], mat = src.m[i], wl = waterLevels[j], f = src.f[i];
      const depth = Math.max(0, wl - y);
      const ax = x0 + lx * VOXEL_PITCH, az = z0 + lz * VOXEL_PITCH, bx = ax + VOXEL_PITCH, bz = az + VOXEL_PITCH;
      const checker = (baseVx + lx + baseVz + lz) & 1;
      const usesLiveOcean = this.oceanWithWaves && wl === SEA;
      const skipDeepSeabed = usesLiveOcean && y < -2.25;
      if (!skipDeepSeabed) {
        let c = this.top[mat];
        const wetSand = Boolean(f & COL_WET) && mat === 1;
        if (f & COL_BEACH) c = this.beach(y, checker);
        else if (wetSand) c = (depth > 0.02 ? this.wetSandDeep : this.wetSand)[checker];
        else if (mat === 2 && y > 6.8) c = this.snowyRock[checker];
        // The lie of the land around the column, read wide enough that 0.25 m steps shade as one slope.
        let sx = ((padded[p + 2] - padded[p - 2]) / 4 + (padded[p + 4] - padded[p - 4]) / 8) * 0.5 / VOXEL_PITCH;
        let sz = ((padded[p + 2 * PW] - padded[p - 2 * PW]) / 4 + (padded[p + 4 * PW] - padded[p - 4 * PW]) / 8) * 0.5 / VOXEL_PITCH;
        const steep = Math.hypot(sx, sz);
        if (steep > 1.4) { sx *= 1.4 / steep; sz *= 1.4 / steep; }
        const inv = 1 / Math.sqrt(sx * sx * 0.64 + 1 + sz * sz * 0.64);
        // A touch of fixed relief shading, so hills read clearly at noon and at dusk alike:
        // slopes facing the upper left of the default view catch the light, the far side falls into shade.
        const relief = 1 + 0.2 * Math.max(-1, Math.min(1, 0.8 * sx + 0.35 * sz)) - 0.07 * Math.min(1, Math.hypot(sx, sz));
        solid.quad(ax, y, az, ax, y, bz, bx, y, bz, bx, y, az, c[0] * relief, c[1] * relief, c[2] * relief, -sx * 0.8 * inv, inv, -sz * 0.8 * inv);

        const sideC = wetSand ? this.wetSandSide : this.side[mat], lipC = this.lip[mat];
        // North, south, west, east: a side face wherever the neighbour is lower.
        for (let d = 0; d < 4; d++) {
          const neighbor = padded[d === 0 ? p - PW : d === 1 ? p + PW : d === 2 ? p - 1 : p + 1];
          // The open sea hides the deep bed. Do not leave tall underwater skirts
          // visible through the translucent waves along the former coast.
          const ny = usesLiveOcean ? Math.max(neighbor, -2.25) : neighbor;
          if (ny >= y - 0.005) continue;
          const lip = lipC ? Math.max(ny, y - 0.5) : y;
          const nx = d === 2 ? -1 : d === 3 ? 1 : 0, nz = d === 0 ? -1 : d === 1 ? 1 : 0;
          // Corner pairs along the shared edge, wound to face outward.
          const ex0 = d === 0 ? ax : d === 1 ? bx : d === 2 ? ax : bx, ez0 = d === 0 ? az : d === 1 ? bz : d === 2 ? bz : az;
          const ex1 = d === 0 ? bx : d === 1 ? ax : d === 2 ? ax : bx, ez1 = d === 0 ? az : d === 1 ? bz : d === 2 ? az : bz;
          if (lipC && lip < y - 0.005) solid.quad(ex0, lip, ez0, ex0, y, ez0, ex1, y, ez1, ex1, lip, ez1, lipC[0], lipC[1], lipC[2], nx, 0, nz);
          if (lip <= ny + 0.005) continue;
          if (f & COL_STRATA) this.strata(solid, ex0, ez0, ex1, ez1, ny, lip, nx, nz);
          else solid.quad(ex0, ny, ez0, ex0, lip, ez0, ex1, lip, ez1, ex1, ny, ez1, sideC[0], sideC[1], sideC[2], nx, 0, nz);
        }
      }
      // At sea level the animated plane already covers this wet column precisely.
      if (depth > 0 && !usesLiveOcean) {
        water.waterSurface(wl, ax, az, ax, bz, bx, bz, bx, az);
        // A stepped water surface still covers the entire join. The higher column fills
        // the face, except at the sea plane where the local mesh owns the join.
        for (let side = 0; side < 4; side++) {
          const next = waterLevels[j + (side === 0 ? -SW : side === 1 ? SW : side === 2 ? -1 : 1)];
          if (!Number.isFinite(next) || Math.abs(wl - next) < 0.001 || (next > wl && next !== SEA)) continue;
          const vertical = side >= 2;
          const ex = side === 3 ? bx : ax, ez = side === 1 ? bz : az;
          const tx = vertical ? ex : bx, tz = vertical ? bz : ez;
          water.quad(ex, wl, ez, tx, wl, tz, tx, next, tz, ex, next, ez, 1, 1, 1, 0, 1, 0);
        }
      }
    }
    this.spans(src, baseVx, baseVz, x0, z0, solid, spanAt);
    return oceanMask;
  }

  /** A rock face drawn as level bands of alternating stone, the way layered sandstone weathers. */
  private strata(solid: QuadBuffer, ex0: number, ez0: number, ex1: number, ez1: number, from: number, to: number, nx: number, nz: number) {
    let a = from;
    while (a < to - 0.005) {
      const layer = Math.floor((a + 40.001) / STRATUM), b = Math.min(to, (layer + 1) * STRATUM - 40);
      const c = this.side[layer % 2 ? 3 : 2];
      solid.quad(ex0, a, ez0, ex0, b, ez0, ex1, b, ez1, ex1, a, ez1, c[0], c[1], c[2], nx, 0, nz);
      a = b;
    }
  }

  /** Rock held above the ground (natural arches): a top, an underside and whichever sides are open to the air. */
  private spans(src: ColumnSource, baseVx: number, baseVz: number, x0: number, z0: number, solid: QuadBuffer, spanAt?: SpanLookup) {
    let any = false;
    for (let i = 0; i < N * N; i++) if (src.ot[i] > src.ob[i]) { any = true; break; }
    if (!any) return;
    for (let lz = -1; lz <= N; lz++) for (let lx = -1; lx <= N; lx++) {
      const s = (lz + 1) * SW + lx + 1;
      if (lx >= 0 && lx < N && lz >= 0 && lz < N) { spanLow[s] = src.ob[lz * N + lx]; spanHigh[s] = src.ot[lz * N + lx]; }
      else if (spanAt) { spanAt(baseVx + lx, baseVz + lz, spanOut); spanLow[s] = spanOut[0]; spanHigh[s] = spanOut[1]; }
      else spanLow[s] = spanHigh[s] = 0;
    }
    const clay = 3, rock = 2;
    for (let lz = 0; lz < N; lz++) for (let lx = 0; lx < N; lx++) {
      const s = (lz + 1) * SW + lx + 1, low = spanLow[s], high = spanHigh[s];
      if (high <= low) continue;
      const ax = x0 + lx * VOXEL_PITCH, az = z0 + lz * VOXEL_PITCH, bx = ax + VOXEL_PITCH, bz = az + VOXEL_PITCH;
      // Banded sandstone: the colour follows the height of the rock, as on a canyon wall.
      const mat = Math.floor(((low + high) * 0.5 + 40) / 0.75) % 2 ? clay : rock;
      const top = this.top[mat], side = this.side[mat];
      solid.quad(ax, high, az, ax, high, bz, bx, high, bz, bx, high, az, top[0], top[1], top[2], 0, 1, 0);
      solid.quad(ax, low, az, bx, low, az, bx, low, bz, ax, low, bz, side[0] * 0.8, side[1] * 0.8, side[2] * 0.8, 0, -1, 0);
      const p = (lz + PAD) * PW + lx + PAD;
      for (let d = 0; d < 4; d++) {
        const ns = d === 0 ? s - SW : d === 1 ? s + SW : d === 2 ? s - 1 : s + 1;
        const ground = padded[d === 0 ? p - PW : d === 1 ? p + PW : d === 2 ? p - 1 : p + 1];
        const nLow = spanLow[ns], nHigh = spanHigh[ns];
        const nx = d === 2 ? -1 : d === 3 ? 1 : 0, nz = d === 0 ? -1 : d === 1 ? 1 : 0;
        const ex0 = d === 0 ? ax : d === 1 ? bx : d === 2 ? ax : bx, ez0 = d === 0 ? az : d === 1 ? bz : d === 2 ? bz : az;
        const ex1 = d === 0 ? bx : d === 1 ? ax : d === 2 ? ax : bx, ez1 = d === 0 ? az : d === 1 ? bz : d === 2 ? az : bz;
        const from = Math.max(low, ground);
        if (from >= high - 0.005) continue;
        const face = (a: number, b: number) => { if (b > a + 0.005) this.strata(solid, ex0, ez0, ex1, ez1, a, b, nx, nz); };
        // The neighbour's own span hides the part of this side it covers.
        if (nHigh > nLow) { face(from, Math.min(high, nLow)); face(Math.max(from, nHigh), high); }
        else face(from, high);
      }
    }
  }
}
