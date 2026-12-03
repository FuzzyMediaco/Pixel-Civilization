import type { CivElementDef } from "./catalog";
import type { Ctx } from "./designs/kit";
import { FOOTBRIDGE_IDS } from "./outdoorCatalog";
import type { GameState, PlacedElement } from "./simulation";
import { getTerrainCell, tileKey } from "./terrain";
import { isLandformElement } from "./terrainInteraction";
import { packVoxKey } from "./voxelCore";
import { sampleTerrainAt, type VoxelTilePatch } from "./voxelTerrain";

type Contact = "bed" | "surface";
type Site = Pick<PlacedElement, "gx" | "gz" | "spanX" | "spanZ">;
export type OutdoorGround = (x: number, z: number) => { ground: number; water: number };

const groundedSacredSites = new Set([
  "garden_of_gethsemane", "mount_sinai", "rock_cut_tomb_garden", "sacred_grove",
]);

export function outdoorContact(def: CivElementDef, nativeTerrain: boolean): Contact | undefined {
  if (def.id === "galilee_shore_gathering") return "surface";
  if (groundedSacredSites.has(def.id)) return "bed";
  if (def.category !== "nature_terrain" || !nativeTerrain || FOOTBRIDGE_IDS.has(def.id)) return;
  if (def.id === "beaches" || def.id === "beach_umbrellas") return;
  if (["water_lilies", "ponds", "lakes", "swamps", "alligators"].includes(def.id)) return "surface";
  if (!isLandformElement(def.id) && !def.isNetwork) return "bed";
}

const patchIds = new WeakMap<VoxelTilePatch, number>();
let nextPatchId = 0;

/** Track the ground inside this parcel, independently of edits elsewhere on the island. */
export function outdoorGroundKey(state: GameState, site: Site, base: number) {
  const signature = [state.islandId, state.terrainVersion ?? 1, site.gx, site.gz, base];
  for (let z = site.gz; z < site.gz + site.spanZ; z++) {
    for (let x = site.gx; x < site.gx + site.spanX; x++) {
      const patch = state.infrastructure?.voxels?.[tileKey(x, z)];
      if (patch && !patchIds.has(patch)) patchIds.set(patch, ++nextPatchId);
      const cell = getTerrainCell(state, x, z);
      signature.push(patch ? patchIds.get(patch)! : 0, cell.kind, cell.elevation);
    }
  }
  return signature.join("/");
}

export function sampleOutdoorGround(
  state: GameState, wx: number, wz: number, rotation: number, base: number, contact: Contact,
): OutdoorGround {
  const cos = [1, 0, -1, 0][rotation & 3], sin = [0, 1, 0, -1][rotation & 3];
  return (x, z) => {
    const terrain = sampleTerrainAt(state, wx + x * cos + z * sin, wz - x * sin + z * cos);
    const ground = terrain.elevation - base;
    return { ground, water: contact === "surface" && terrain.depth > 0.02 ? terrain.waterLevel - base : ground };
  };
}

/** Seat each connected prop as a whole and extend its feet to its own dry or shallow contact points. */
export function seatOutdoorProps(c: Ctx, unit: number, groundShift: number, sample: OutdoorGround) {
  const width = c.hx * 2, count = width * c.hz * 2;
  const index = (x: number, z: number) => (z + c.hz) * width + x + c.hx;
  const xyz = (k: number) => [(k >> 20) - 512, ((k >> 10) & 1023) - 512, (k & 1023) - 512] as const;
  const lowest = new Int16Array(count).fill(32767);
  const relief = c.id === "mount_sinai" ? new Uint8Array(count) : undefined;
  const hasFloatingProps = c.id === "water_lilies" || c.id === "galilee_shore_gathering";
  for (const key of c.v.v.keys()) {
    const [x, y, z] = xyz(key), i = index(x, z);
    lowest[i] = Math.min(lowest[i], y);
    if (relief && y > 0) relief[i] = 1;
  }

  const seen = new Uint8Array(count), shifts = new Int16Array(count);
  const voxelHeight = (h: number) => Math.round((h - groundShift) / unit);
  const sampleAt = (i: number) => sample((i % width - c.hx + 0.5) * unit, (Math.floor(i / width) - c.hz + 0.5) * unit);
  const support: [number, number, number, number][] = [];
  for (let start = 0; start < count; start++) {
    if (seen[start] || lowest[start] === 32767) continue;
    const group = [start], contacts: {i: number; shift: number; foot: number}[] = [];
    seen[start] = 1;
    for (let n = 0; n < group.length; n++) {
      const i = group[n], x = i % width;
      if (lowest[i] <= 1) {
        const h = sampleAt(i);
        // Keep pads and basin details on the surface. Let genuine rooted feet touch the bed.
        const foot = h.water - h.ground < unit * 5 && !hasFloatingProps ? h.ground : h.water;
        contacts.push({i, shift:voxelHeight(h.water) - Math.max(0, lowest[i]), foot:voxelHeight(foot)});
      }
      const visit = (j: number) => {
        if (!seen[j] && lowest[j] !== 32767) { seen[j] = 1; group.push(j); }
      };
      if (x > 0) visit(i - 1);
      if (x + 1 < width) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i + width < count) visit(i + width);
    }
    if (!contacts.length) continue;
    // The painted switchback follows the saved slope one tread at a time.
    if (relief && group.every(i => relief[i] === 0)) {
      for (const {i, shift} of contacts) shifts[i] = shift;
      continue;
    }
    const rises = contacts.map(contact => contact.shift).sort((a,b) => a-b);
    const shift = rises[Math.floor((rises.length - 1) * 0.55)];
    for (const i of group) shifts[i] = shift;
    for (const {i, foot} of contacts) {
      const x = i % width - c.hx, z = Math.floor(i / width) - c.hz, y = lowest[i];
      const style = c.v.v.get(packVoxKey(x, y, z))!;
      for (let fill = Math.max(foot, y+shift-40); fill < y+shift; fill++) support.push([x, fill, z, style]);
    }
  }
  const seated = new Map<number, number>();
  for (const [key, style] of c.v.v) {
    const [x, y, z] = xyz(key);
    seated.set(packVoxKey(x, y + shifts[index(x, z)], z), style);
  }
  for (const [x, y, z, style] of support) seated.set(packVoxKey(x, y, z), style);
  c.v.v = seated;
  return (x: number, z: number) => (shifts[index(Math.floor(x), Math.floor(z))] ?? 0) * unit;
}
