import * as THREE from "three";
import { GRID_HALF, GRID_MIN, GRID_SIZE } from "./mapBounds";
import { TILE_SIZE, VOXELS_PER_TILE } from "./voxelCore";

const bytesPerTile = VOXELS_PER_TILE ** 2 / 8;
const texelsPerTileX = 2;
const texelsPerTileZ = bytesPerTile / (4 * texelsPerTileX);
const width = GRID_SIZE * texelsPerTileX;
const height = GRID_SIZE * texelsPerTileZ;

export const OCEAN_MASK_MIXED = 128;
export const OCEAN_MASK_BLOCKED = 255;

/** The same exact column bits can be prepared before the visible atlas is updated. */
export function packOceanColumns(packed: Uint8Array, blocked: (index: number) => boolean): number {
  packed.fill(0);
  let count = 0;
  for (let index = 0; index < VOXELS_PER_TILE ** 2; index++) {
    if (!blocked(index)) continue;
    packed[index >> 3] |= 1 << (index & 7);
    count++;
  }
  return !count ? 0 : count === VOXELS_PER_TILE ** 2 ? OCEAN_MASK_BLOCKED : OCEAN_MASK_MIXED;
}

/** Exact mask for the animated sea plane. A mixed parcel uses 256 bits, one per terrain column.
 * Pack the bits into 2×4 RGBA texels per parcel so the atlas stays below 1024px on each side. */
export class OceanColumnMask {
  private readonly pixels = new Uint8Array(width * height * 4);
  readonly texture = new THREE.DataTexture(this.pixels, width, height);
  private readonly working = new Uint8Array(bytesPerTile);
  private readonly dirtyRows = new Set<number>();
  private fullUpload = true;

  constructor() {
    this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter;
    this.texture.onUpdate = () => {
      this.fullUpload = false;
      this.dirtyRows.clear();
    };
    this.texture.needsUpdate = true;
  }

  writeTile(gx: number, gz: number, blocked: (index: number) => boolean): number {
    const mode = packOceanColumns(this.working, blocked);
    if (mode === OCEAN_MASK_MIXED) this.restoreTile(gx, gz, this.working);
    return mode;
  }

  readTile(gx: number, gz: number): Uint8Array {
    const packed = new Uint8Array(bytesPerTile);
    const rowBytes = texelsPerTileX * 4;
    for (let row = 0; row < texelsPerTileZ; row++) {
      const offset = this.rowOffset(gx, gz, row);
      packed.set(this.pixels.subarray(offset, offset + rowBytes), row * rowBytes);
    }
    return packed;
  }

  restoreTile(gx: number, gz: number, packed: Uint8Array): void {
    const data = this.pixels;
    const rowBytes = texelsPerTileX * 4;
    let changed = false;
    for (let row = 0; row < texelsPerTileZ; row++) {
      const offset = this.rowOffset(gx, gz, row);
      const start = row * rowBytes;
      let rowChanged = false;
      for (let byte = 0; byte < rowBytes; byte++) {
        const value = packed[start + byte];
        if (data[offset + byte] === value) continue;
        data[offset + byte] = value;
        rowChanged = true;
      }
      if (!rowChanged) continue;
      changed = true;
      if (this.fullUpload || this.dirtyRows.has(offset)) continue;
      this.dirtyRows.add(offset);
      if (this.dirtyRows.size > 128) {
        // A broad rewrite is cheaper as one upload than many tiny GL calls.
        this.texture.clearUpdateRanges();
        this.fullUpload = true;
      } else this.texture.addUpdateRange(offset, rowBytes);
    }
    if (changed) this.texture.needsUpdate = true;
  }

  private rowOffset(gx: number, gz: number, row: number) {
    return ((gz - GRID_MIN) * texelsPerTileZ + row) * width * 4 + (gx - GRID_MIN) * texelsPerTileX * 4;
  }
}

export const maskOceanFragment = `
  float oceanPreview = 0.0;
  vec2 parcelUV = (vWorksXZ + vec2(${(GRID_HALF * TILE_SIZE).toFixed(1)})) / ${TILE_SIZE.toFixed(1)};
  if (all(greaterThanEqual(parcelUV, vec2(0.0))) && all(lessThan(parcelUV, vec2(${GRID_SIZE}.0)))) {
    vec4 works = texture2D(uWorksMask, parcelUV / ${GRID_SIZE}.0);
    float oceanMask = works.g;
    oceanPreview = works.a;
    if (oceanMask > 0.75) discard;
    if (oceanMask > 0.25) {
      vec2 column = floor(fract(parcelUV) * ${VOXELS_PER_TILE}.0);
      float index = column.y * ${VOXELS_PER_TILE}.0 + column.x;
      float byteIndex = floor(index / 8.0);
      vec2 address = floor(parcelUV) * vec2(${texelsPerTileX}.0, ${texelsPerTileZ}.0)
        + vec2(mod(floor(byteIndex / 4.0), ${texelsPerTileX}.0), floor(byteIndex / ${texelsPerTileX * 4}.0));
      vec4 bytes = texture2D(uOceanColumnMask, (address + 0.5) / vec2(${width}.0, ${height}.0));
      int channel = int(mod(byteIndex, 4.0));
      float octet = floor(bytes[channel] * 255.0 + 0.5);
      if (mod(floor(octet / exp2(mod(index, 8.0))), 2.0) > 0.5) discard;
    }
  }`;
