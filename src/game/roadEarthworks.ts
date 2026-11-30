import { withinMap } from "./mapBounds";
import { corridorArt, corridorTransform, roadBounds } from "./roadCorridors";
import {
  getRoadGrade, isGradeRoad, ROAD_GRADE_CUT, ROAD_GRADE_FILL, ROAD_PAVEMENT_CLEARANCE,
  sampleRoadMeshHeight, type RoadGrade,
} from "./roadGrades";
import { buildOccupancyMap, getNetworkConnMask, type GameState, type PlacedElement } from "./simulation";
import { ensureInfrastructure, markInfrastructureChanged, SEA, tileKey } from "./terrain";
import { TILE_SIZE } from "./voxelCore";
import { sampleVoxelColumn, VOXEL_PITCH, VOXELS_PER_TILE, voxelToTileLocal, writeVoxelEditsToState, type VoxelColumnEdit } from "./voxelTerrain";

type Profiles = Readonly<Record<string, RoadGrade>>;
const HALF_TILE = TILE_SIZE / 2;
const EPSILON = 1e-6;
const halfWidths: Readonly<Record<string, number>> = {
  dirt_roads: .75, country_roads: .75, paths: .5, trails: .5, walking_paths: .75,
  side_walks: 1.25, two_lane_roads: 1.25, highways: 1.75, freeways: 1.75,
};
const arcRoads = new Set(["dirt_roads", "country_roads", "walking_paths", "paths", "trails"]);

// The continuous lane (and the narrower entrance aprons) can take a bench. Furniture,
// turning bulbs and the decorative outer verge keep the original mountain beneath them.
function laneContains(id: string, mask: number, x: number, z: number): boolean {
  const width = halfWidths[id] ?? 1;
  const drives = (mask >> 4) & 15;
  const arms = (mask & 15) || (drives ? 0 : 5);
  const xArm = x < 0 ? 8 : 2, zArm = z < 0 ? 1 : 4;
  const apron = Math.min(width, .25);
  if (((drives & xArm) && Math.abs(z) < apron) || ((drives & zArm) && Math.abs(x) < apron)) return true;
  if (arcRoads.has(id) && (arms === 3 || arms === 6 || arms === 12 || arms === 9)) {
    const cx = arms & 2 ? HALF_TILE : -HALF_TILE, cz = arms & 4 ? HALF_TILE : -HALF_TILE;
    return Math.abs(Math.hypot(x - cx, z - cz) - HALF_TILE) < width;
  }
  return Math.hypot(x, z) < width || Boolean((arms & xArm) && Math.abs(z) < width) ||
    Boolean((arms & zArm) && Math.abs(x) < width);
}

function columnEdit(state: GameState, vx: number, vz: number, top: number): VoxelColumnEdit | undefined {
  const {gx, gz, idx} = voxelToTileLocal(vx, vz), key = tileKey(gx, gz);
  const infra = state.infrastructure, patch = infra?.voxels?.[key], source = patch?.cols[idx];
  if (source?.o || (source?.w && source.w !== "dry") || patch?.beach?.[idx] != null) return;
  const ground = sampleVoxelColumn(state, vx, vz);
  if (ground.water !== "dry" || ground.wet || ground.beach || ground.overhang) return;
  const ceiling = top - ROAD_PAVEMENT_CLEARANCE;
  if (ground.elevation <= ceiling + EPSILON && ground.elevation >= top - VOXEL_PITCH - EPSILON) return;
  // Target the final native step directly. Clipping the delta would let each retry excavate deeper.
  const y = Math.floor((ceiling + EPSILON) / VOXEL_PITCH) * VOXEL_PITCH;
  const delta = y - ground.elevation;
  if (Math.abs(delta) < EPSILON || delta < -ROAD_GRADE_CUT - EPSILON || delta > ROAD_GRADE_FILL + EPSILON || y <= SEA + .35) return;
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
  const tops = new Map<string, {vx:number; vz:number; top:number}>();
  for (const road of sites) {
    const grade = profiles ? profiles[tileKey(road.gx, road.gz)] : getRoadGrade(state, road.gx, road.gz, occupied);
    if (!grade || !Number.isFinite(grade.center) || grade.edges.length !== 4 || !grade.edges.every(Number.isFinite)) continue;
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
        if (corridor) {
          const along = corridor.axis === "x" ? x : z, across = corridor.axis === "x" ? z : x;
          if (Math.abs(along) >= HALF_TILE || Math.abs(across) >= corridorTransform(corridor, along, halfWidths[road.defId] ?? 1)) continue;
        } else if (!laneContains(road.defId, mask, x, z)) continue;
        // A flat-topped voxel must clear the low corner of either pavement at an intersection.
        const r = VOXEL_PITCH / 2;
        const top = Math.min(sampleRoadMeshHeight(grade, x-r, z-r, corridor), sampleRoadMeshHeight(grade, x+r, z-r, corridor),
          sampleRoadMeshHeight(grade, x-r, z+r, corridor), sampleRoadMeshHeight(grade, x+r, z+r, corridor));
        const coord = tileKey(vx, vz), previous = tops.get(coord);
        if (!previous || top < previous.top) tops.set(coord, {vx, vz, top});
      }
    }
  }
  const edits: VoxelColumnEdit[] = [];
  for (const {vx, vz, top} of tops.values()) {
    const edit = columnEdit(state, vx, vz, top);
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
