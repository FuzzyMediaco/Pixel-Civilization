import { withinMap } from "./mapBounds";
import { plantSpacing, FOOTBRIDGE_IDS } from "./outdoorCatalog";
import type { PlacedElement } from "./simulation";
import { VOXELS_PER_TILE } from "./voxelCore";

const COLUMNS = VOXELS_PER_TILE ** 2;
const N = VOXELS_PER_TILE;

export function blocksOutdoorColumn(site: PlacedElement | undefined, vx: number, vz: number, planting: boolean) {
  if (!site || site.sculptsTerrain) return false;
  const x=vx+.5-(site.gx+site.spanX*.5)*N, z=vz+.5-(site.gz+site.spanZ*.5)*N;
  const spacing=plantSpacing(site.defId);
  if (spacing && site.spanX===1 && site.spanZ===1) {
    // A path can cross under a canopy. A new plant leaves space for neighbouring roots and branches.
    const radius=planting?spacing*.52:spacing>=8?1.5:2.5;
    return x*x+z*z<radius*radius;
  }
  if (FOOTBRIDGE_IDS.has(site.defId) && !planting) return Math.abs(site.rotation%2?z:x)<4.25;
  return true;
}

export type BrushPlant = [column: number, species: string, variant: number];
export interface OutdoorTile {
  /** Two bits per ground column, packed little-endian, then base64. */
  track?: string;
  plants?: BrushPlant[];
}
export type OutdoorTiles = Record<string, OutdoorTile>;

export function decodeOutdoorTrack(track: string | undefined) {
  const result = new Uint8Array(COLUMNS);
  if (!track || track.length !== 88) return result;
  try {
    const bytes = atob(track);
    if (bytes.length !== COLUMNS / 4) return result;
    for (let i=0; i<COLUMNS; i++) result[i] = (bytes.charCodeAt(i >> 2) >> ((i & 3) * 2)) & 3;
  } catch { /* Malformed data on an imported save has no path pixels. */ }
  return result;
}

export function encodeOutdoorTrack(track: Uint8Array) {
  const bytes = new Uint8Array(COLUMNS / 4);
  for (let i=0; i<COLUMNS; i++) bytes[i >> 2] |= track[i] << ((i & 3) * 2);
  return btoa(String.fromCharCode(...bytes));
}

export function validOutdoorTiles(value: unknown): value is OutdoorTiles {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.entries(value).every(([key,tile])=>{
    if (!/^-?\d+,-?\d+$/.test(key)) return false;
    const [x,z]=key.split(",").map(Number);
    if (!withinMap(x,z) || !tile || typeof tile!=="object" || Array.isArray(tile)) return false;
    if (tile.track!==undefined && (typeof tile.track!=="string" || !/^[A-Za-z0-9+/]{86}==$/.test(tile.track))) return false;
    if (tile.plants===undefined) return true;
    return Array.isArray(tile.plants) && tile.plants.length<=64 && tile.plants.every((p: unknown)=>
      Array.isArray(p) && p.length===3 && Number.isInteger(p[0]) && p[0]>=0 && p[0]<COLUMNS &&
      typeof p[1]==="string" && plantSpacing(p[1])!==undefined && Number.isInteger(p[2]) && p[2]>=0 && p[2]<4);
  });
}
