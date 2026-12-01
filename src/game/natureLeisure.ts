import { ELEMENT_BY_ID, type CivElementDef } from "./catalog";
import { plantSpacing } from "./outdoorCatalog";
import type { GameState } from "./simulation";
import { sampleVoxelColumn, VOXELS_PER_TILE } from "./voxelTerrain";

const publicGreen = new Set([
  "park", "little_parks", "large_parks", "gardens", "italian_gardens", "public_square", "floodplain_park",
  "supertree_grove", "wireless_light_garden", "floating_sky_garden",
]);

export function offersPassiveLeisure(def: CivElementDef): boolean {
  return Boolean(def.recreation && (def.category === "nature_terrain" || publicGreen.has(def.id)));
}

export type NatureArea = { gx: number; gz: number; rating: number; greenery: number; landform: number };
export interface NatureLeisure {
  key: string;
  areas: NatureArea[];
  landforms: number;
  brushPlants: number;
}

let cached: NatureLeisure | undefined;
const byMemory = new WeakMap<object, { signature: string; value: { landform: number; greenery: number } }>();

/** Nature has a modest island-wide contribution and a more concentrated effect near a feature. */
export function natureLeisure(state: GameState): NatureLeisure {
  const infra = state.infrastructure;
  if (!infra?.voxels && !infra?.outdoors) return { key: "", areas: [], landforms: 0, brushPlants: 0 };
  const plots = state.elements
    .filter(e => !ELEMENT_BY_ID[e.defId]?.passiveNature || e.sculptsTerrain)
    .map(e => [e.gx, e.gz, e.spanX, e.spanZ].join(","));
  const realm = [state.islandId, state.terrainVersion ?? 1].join("/");
  const key = [realm, infra.stamp ?? infra.revision, ...plots].join("/");
  if (cached?.key === key) return cached;
  const occupied = new Set<string>();
  for (const plot of plots) {
    const [x, z, w, h] = plot.split(",").map(Number);
    for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < h; dz++) occupied.add((x + dx) + "," + (z + dz));
  }

  const keys = new Set([...Object.keys(infra.voxels ?? {}), ...Object.keys(infra.outdoors ?? {})]);
  const areas: NatureArea[] = [];
  let landforms = 0;
  let brushPlants = 0;
  const native = { terrainVersion: state.terrainVersion, infrastructure: undefined };
  for (const tile of keys) {
    if (occupied.has(tile)) continue;
    const [gx, gz] = tile.split(",").map(Number);
    const patch = infra.voxels?.[tile];
    let landform = 0, greenery = 0;
    if (patch) {
      const signature = realm + "/" + tile;
      const prior = byMemory.get(patch);
      if (prior && prior.signature === signature) {
        ({ landform, greenery } = prior.value);
      } else {
        let relief = 0, scenic = 0, wet = 0, damp = 0;
        for (const [index, col] of Object.entries(patch.cols)) {
          if (col.o || col.s || col.form === "canyon") scenic++;
          if (col.m === "wetland") damp++;
          if (col.w === "fresh" || (col.w === "salt" && col.form === "river")) {
            if ((col.wl ?? 0) - col.y >= .20) wet++;
          } else if (!col.p && Number(index) % 3 === 0) {
            const vx = gx * VOXELS_PER_TILE + (Number(index) % VOXELS_PER_TILE);
            const vz = gz * VOXELS_PER_TILE + Math.floor(Number(index) / VOXELS_PER_TILE);
            if (Math.abs(col.y - sampleVoxelColumn(native, vx, vz).elevation) >= .75) relief += 3;
          }
        }
        const beach = patch.beach?.filter(h => h != null).length ?? 0;
        const scenicArea = Math.min(256, Math.max(relief, scenic) + wet + beach);
        landform = scenicArea >= 12 ? Math.max(1, Math.round(Math.sqrt(scenicArea / 28) * 2)) : 0;
        greenery = Math.min(1.6, damp / 100);
        byMemory.set(patch, { signature, value: { landform, greenery } });
      }
    }
    let planted = 0;
    for (const [, species] of infra.outdoors?.[tile]?.plants ?? []) {
      const spread = plantSpacing(species) ?? 1;
      planted += spread >= 8 ? 2.0 : .65;
      greenery += spread >= 8 ? .30 : .09;
    }
    planted = Math.min(10, Math.round(planted));
    landforms += landform;
    brushPlants += planted;
    if (landform || planted || greenery) areas.push({ gx, gz, rating: landform + planted, greenery: Math.min(2.5, greenery), landform });
  }
  const taper = (count: number) => Math.round(80 * Math.log1p(count / 80));
  cached = { key, areas, landforms: taper(landforms), brushPlants: taper(brushPlants) };
  return cached;
}
