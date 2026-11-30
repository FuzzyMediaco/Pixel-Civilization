import { withinMap } from "./mapBounds";
import { corridorArt, roadBounds } from "./roadCorridors";
import {
  canBenchRoad, getRoadGrade, isGradeRoad, roadEarthworkLimits, ROAD_PAVEMENT_CLEARANCE,
  roadColumnSurfaceHeight, roadPavementContains, roadSubgradeHeight, validRoadGrade, type RoadGrade,
} from "./roadGrades";
import { buildOccupancyMap, getNetworkConnMask, type GameState, type PlacedElement } from "./simulation";
import { ensureInfrastructure, markInfrastructureChanged, SEA, tileKey } from "./terrain";
import { TILE_SIZE } from "./voxelCore";
import { sampleVoxelColumn, VOXEL_PITCH, VOXELS_PER_TILE, voxelToTileLocal, writeVoxelEditsToState, type VoxelColumnEdit } from "./voxelTerrain";

type Profiles = Readonly<Record<string, RoadGrade>>;
type EarthworkLimits = ReturnType<typeof roadEarthworkLimits>;
const HALF_TILE = TILE_SIZE / 2;
const EPSILON = 1e-6;

function columnEdit(state: GameState, vx: number, vz: number, top: number, limits: EarthworkLimits): VoxelColumnEdit | undefined {
  const {gx, gz, idx} = voxelToTileLocal(vx, vz), key = tileKey(gx, gz);
  const infra = state.infrastructure, patch = infra?.voxels?.[key], source = patch?.cols[idx];
  if (source?.o || (source?.w && source.w !== "dry") || patch?.beach?.[idx] != null) return;
  const ground = sampleVoxelColumn(state, vx, vz);
  if (ground.water !== "dry" || ground.wet || ground.beach || ground.overhang) return;
  const ceiling = top - ROAD_PAVEMENT_CLEARANCE;
  if (ground.elevation <= ceiling + EPSILON && ground.elevation >= top - VOXEL_PITCH - EPSILON) return;
  // Target the final native step directly. Clipping the delta would let each retry excavate deeper.
  const y = roadSubgradeHeight(top);
  const delta = y - ground.elevation;
  if (Math.abs(delta) < EPSILON || delta < -limits.cut - EPSILON || delta > limits.fill + EPSILON || y <= SEA + .35) return;
  const col = source ? {...source, y} : {y, m: ground.material, ...(ground.form && {form:ground.form})};
  return {vx, vz, gx, gz, idx, tileKey:key, col};
}

/** The graded construction preview and the committed edit use exactly the same dry-ground columns. */
export function planRoadEarthworks(state: GameState, roads: readonly PlacedElement[], profiles?: Profiles): VoxelColumnEdit[] {
  if (!roads.length) return [];
  const occupied = buildOccupancyMap(state.elements);
  const sites = roads.filter(road => {
    const other = occupied.get(tileKey(road.gx, road.gz));
    return isGradeRoad(state, road) && (!other || other.id === road.id || other.sculptsTerrain);
  });
  for (const road of sites) occupied.set(tileKey(road.gx, road.gz), road);
  const tops = new Map<string, {vx:number; vz:number; top:number; limits:EarthworkLimits}>();
  for (const road of sites) {
    const grade = profiles ? profiles[tileKey(road.gx, road.gz)] : getRoadGrade(state, road.gx, road.gz, occupied);
    if (!validRoadGrade(grade)) continue;
    const limits = roadEarthworkLimits(grade.bench && canBenchRoad(state, road) ? grade : undefined);
    const corridor = corridorArt(road, occupied);
    const mask = getNetworkConnMask(state.elements, road, occupied, state);
    const {minX, minZ, maxX, maxZ} = roadBounds(road);
    for (let gz = Math.floor(minZ); gz < maxZ; gz++) for (let gx = Math.floor(minX); gx < maxX; gx++) {
      const key = tileKey(gx, gz), other = occupied.get(key);
      if (!withinMap(gx, gz) || (other && other.id !== road.id && !other.sculptsTerrain)) continue;
      const infra = state.infrastructure, cell = infra?.cells[key];
      if (infra?.spans[key] || infra?.conduits[key] || cell?.gate || cell?.source || cell?.freeLevel != null ||
          (cell && cell.water !== "dry")) continue;
      for (let lz = 0; lz < VOXELS_PER_TILE; lz++) for (let lx = 0; lx < VOXELS_PER_TILE; lx++) {
        const vx = gx * VOXELS_PER_TILE + lx, vz = gz * VOXELS_PER_TILE + lz;
        const x = (vx - road.gx * VOXELS_PER_TILE + .5) * VOXEL_PITCH - HALF_TILE;
        const z = (vz - road.gz * VOXELS_PER_TILE + .5) * VOXEL_PITCH - HALF_TILE;
        if (!roadPavementContains(road.defId, mask, x, z, corridor)) continue;
        // A flat-topped voxel must clear the low corner of either pavement at an intersection.
        const top = roadColumnSurfaceHeight(grade, x, z, corridor);
        const coord = tileKey(vx, vz), previous = tops.get(coord);
        if (!previous || top < previous.top) tops.set(coord, {vx, vz, top, limits});
      }
    }
  }
  const edits: VoxelColumnEdit[] = [];
  for (const {vx, vz, top, limits} of tops.values()) {
    const edit = columnEdit(state, vx, vz, top, limits);
    if (edit) edits.push(edit);
  }
  return edits;
}

export function applyRoadEarthworks(state: GameState, roads: readonly PlacedElement[], profiles?: Profiles): void {
  const edits = planRoadEarthworks(state, roads, profiles);
  if (!edits.length) return;
  const infra = ensureInfrastructure(state);
  writeVoxelEditsToState(state, edits);
  markInfrastructureChanged(infra, true);
}
