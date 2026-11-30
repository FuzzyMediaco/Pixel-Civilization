import { GRID_MIN, GRID_MAX, GRID_SIZE, withinMap } from "./mapBounds";
import type { GameState } from "./simulation";
import { getTerrainCell, type TerrainCell } from "./terrain";
import { COL_WET, readTileColumns, type TileColumns, type VoxelTilePatch } from "./voxelTerrain";
import { VOXELS_PER_TILE as N } from "./voxelCore";

const CHUNK_TILES = 8;
const CHUNK_GRID = Math.ceil(GRID_SIZE / CHUNK_TILES);
const MAX_FINE_CHUNKS = 96;
const TILES_PER_FRAME = 64;

const groundColors = [
  [135, 177, 93], [223, 203, 146], [142, 141, 127], [167, 127, 93], [117, 153, 112], [222, 236, 232],
];
const wetSand = [190, 166, 113];
const saltWater = [49, 172, 202];
const freshWater = [69, 177, 198];

export function paintMapTilePixels(columns: TileColumns, pixels: Uint8ClampedArray) {
  for (let i = 0; i < N * N; i++) {
    const span = columns.ot[i] > columns.ob[i];
    const height = span ? columns.ot[i] : columns.y[i];
    const depth = columns.w[i] ? columns.wl[i] - height : 0;
    const material = span ? 2 : columns.m[i];
    const wet = !span && material === 1 && Boolean(columns.f[i] & COL_WET);
    const submerged = depth > 0.02;
    const color = submerged ? columns.w[i] === 2 ? saltWater : freshWater : wet ? wetSand : groundColors[material];
    const shade = submerged ? -Math.min(depth, 7) * 6 : Math.max(-17, Math.min(18, height * 2));
    const offset = i * 4;
    pixels[offset] = color[0] + shade;
    pixels[offset + 1] = color[1] + shade;
    pixels[offset + 2] = color[2] + shade;
    pixels[offset + 3] = 255;
  }
}

function coordinates(key: string): [number, number] {
  const split = key.indexOf(",");
  return [Number(key.slice(0, split)), Number(key.slice(split + 1))];
}

type Parcel = { gx: number; gz: number; patch: VoxelTilePatch; cell?: TerrainCell };
type Parcels = Map<number, Parcel>;
type FineRaster = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; painted: Parcels; source?: Parcels };

/** The overview stays a one-pixel-per-tile canvas. Only visible edited chunks can allocate a fine raster. */
export class MapTerrainRaster {
  private readonly base = document.createElement("canvas");
  private readonly baseCtx = this.base.getContext("2d")!;
  private readonly tileImage = this.baseCtx.createImageData(N, N);
  private readonly fine = new Map<number, FineRaster>();
  private chunks = new Map<number, Parcels>();
  private coarse = new Map<string, TerrainCell>();
  private version: number | undefined;
  private islandId: string | undefined;
  private coastStamp: string | undefined;
  private cells: Record<string, TerrainCell> | undefined;
  private patches: Record<string, VoxelTilePatch> | undefined;

  draw(ctx: CanvasRenderingContext2D, state: GameState, x: number, z: number, zoom: number, width: number, height: number, dpr: number) {
    this.sync(state);
    ctx.drawImage(this.base, x, z, GRID_SIZE * zoom, GRID_SIZE * zoom);
    if (zoom * dpr < N / 2 || !this.chunks.size) return;
    const chunkSize = CHUNK_TILES * zoom;
    const minX = Math.max(0, Math.floor(-x / chunkSize)), maxX = Math.min(CHUNK_GRID - 1, Math.floor((width - x) / chunkSize));
    const minZ = Math.max(0, Math.floor(-z / chunkSize)), maxZ = Math.min(CHUNK_GRID - 1, Math.floor((height - z) / chunkSize));
    const visible: { id: number; bx: number; bz: number; parcels: Parcels }[] = [];
    for (let bz = minZ; bz <= maxZ; bz++) for (let bx = minX; bx <= maxX; bx++) {
      const id = bz * CHUNK_GRID + bx, parcels = this.chunks.get(id);
      if (parcels) visible.push({ id, bx, bz, parcels });
      if (visible.length > MAX_FINE_CHUNKS) return;
    }

    let budget = TILES_PER_FRAME;
    for (const { id, bx, bz, parcels } of visible) {
      const raster = this.getFineRaster(id, budget > 0);
      if (!raster) continue;
      if (raster.source !== parcels) budget = this.updateFineRaster(raster, parcels, state, budget);
      ctx.drawImage(raster.canvas, x + bx * chunkSize, z + bz * chunkSize, chunkSize, chunkSize);
    }
  }

  private paintCoarse(state: GameState, gx: number, gz: number) {
    const cell = getTerrainCell(state, gx, gz);
    const grain = ((Math.imul(gx, 733) ^ Math.imul(gz, 571)) & 7) - 4;
    this.baseCtx.fillStyle = cell.kind === "land" ? `hsl(94 35% ${53 + grain + cell.elevation * 3}%)`
      : cell.kind === "coast" ? "#dfcb92"
      : `hsl(192 62% ${50 + grain * .3 - cell.depth * 2.1}%)`;
    this.baseCtx.fillRect(gx - GRID_MIN, gz - GRID_MIN, 1, 1);
  }

  private sync(state: GameState) {
    const { infrastructure } = state;
    const version = state.terrainVersion ?? 1;
    const reset = version !== this.version;
    const stamp = infrastructure?.coastlineStamp ?? infrastructure?.stamp;
    const cells = infrastructure?.cells;
    const patches = infrastructure?.voxels;
    if (!reset && state.islandId === this.islandId && stamp === this.coastStamp &&
        (stamp !== undefined || (cells === this.cells && patches === this.patches))) return;

    const coarse = new Map(Object.entries(cells ?? {}));
    if (reset) {
      this.base.width = this.base.height = GRID_SIZE;
      this.fine.clear();
      this.chunks.clear();
      for (let gz = GRID_MIN; gz <= GRID_MAX; gz++) for (let gx = GRID_MIN; gx <= GRID_MAX; gx++) this.paintCoarse(state, gx, gz);
    } else {
      for (const [key, cell] of coarse) {
        if (this.coarse.get(key) === cell) continue;
        const [gx, gz] = coordinates(key);
        if (withinMap(gx, gz)) this.paintCoarse(state, gx, gz);
      }
      for (const key of this.coarse.keys()) {
        if (coarse.has(key)) continue;
        const [gx, gz] = coordinates(key);
        if (withinMap(gx, gz)) this.paintCoarse(state, gx, gz);
      }
    }
    this.coarse = coarse;

    const chunks = new Map<number, Parcels>();
    for (const [key, patch] of Object.entries(patches ?? {})) {
      const [gx, gz] = coordinates(key);
      if (!withinMap(gx, gz)) continue;
      const x = gx - GRID_MIN, z = gz - GRID_MIN;
      const chunk = Math.floor(z / CHUNK_TILES) * CHUNK_GRID + Math.floor(x / CHUNK_TILES);
      const spot = (z % CHUNK_TILES) * CHUNK_TILES + x % CHUNK_TILES;
      const before = this.chunks.get(chunk)?.get(spot);
      const cell = coarse.get(key);
      // Deposited beach sand is reprofiled against the surrounding coastline.
      const stable = before && before.patch === patch && before.cell === cell && (!patch.beach?.length || this.coastStamp === stamp);
      const parcels = chunks.get(chunk) ?? new Map<number, Parcel>();
      if (!chunks.has(chunk)) chunks.set(chunk, parcels);
      parcels.set(spot, stable ? before : { gx, gz, patch, cell });
    }
    for (const chunk of this.fine.keys()) if (!chunks.has(chunk)) this.fine.delete(chunk);
    this.chunks = chunks;
    this.version = version;
    this.islandId = state.islandId;
    this.coastStamp = stamp;
    this.cells = cells;
    this.patches = patches;
  }

  private getFineRaster(id: number, allowCreate: boolean) {
    let raster = this.fine.get(id);
    if (raster) this.fine.delete(id);
    else {
      if (!allowCreate) return undefined;
      if (this.fine.size >= MAX_FINE_CHUNKS) this.fine.delete(this.fine.keys().next().value!);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = CHUNK_TILES * N;
      const ctx = canvas.getContext("2d");
      if (!ctx) return undefined;
      raster = { canvas, ctx, painted: new Map() };
    }
    this.fine.set(id, raster);
    return raster;
  }

  private updateFineRaster(raster: FineRaster, parcels: Parcels, state: GameState, budget: number) {
    for (const [spot, parcel] of raster.painted) {
      if (parcels.get(spot) === parcel) continue;
      raster.ctx.clearRect((spot % CHUNK_TILES) * N, Math.floor(spot / CHUNK_TILES) * N, N, N);
      raster.painted.delete(spot);
    }
    for (const [spot, parcel] of parcels) {
      if (!budget) break;
      if (raster.painted.has(spot)) continue;
      paintMapTilePixels(readTileColumns(state, parcel.gx, parcel.gz), this.tileImage.data);
      raster.ctx.putImageData(this.tileImage, (spot % CHUNK_TILES) * N, Math.floor(spot / CHUNK_TILES) * N);
      raster.painted.set(spot, parcel);
      budget--;
    }
    if (raster.painted.size === parcels.size) raster.source = parcels;
    return budget;
  }
}
