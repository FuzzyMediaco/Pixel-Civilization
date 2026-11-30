import { ELEMENT_BY_ID } from "./catalog";
import { withinMap } from "./mapBounds";
import { roadSiteAccess } from "./parcelEdges";
import { corridorArt, corridorTransform, roadBounds, type CorridorArt } from "./roadCorridors";
import { MAX_ELEVATION, MIN_ELEVATION } from "./sculptEngine";
import { roadWidth, type RoadAxis } from "./roadStandards";
import { buildOccupancyMap, type GameState, type PlacedElement } from "./simulation";
import { CONDUIT_CLEARANCE, getTerrainCell, islandMargin, roadPavementEdge, roadPortOpen, tileKey, type GridPoint } from "./terrain";
import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";
import { sampleVoxelColumn, VOXELS_PER_TILE } from "./voxelTerrain";

/** Absolute pavement heights in metres. Shared mouths are ordered north, east, south, west. */
export interface RoadGrade {
  center: number;
  edges: [number, number, number, number];
  /** This narrow road was designed to be benched into authored terrain. */
  bench?: true;
  /** Follow the drawn alignment on a slope outside normal engineering limits. */
  terrain?: true;
}

type RoadSite = Pick<PlacedElement, "gx" | "gz" | "defId" | "roadAxis" | "overWater">;
type Occupancy = ReadonlyMap<string, PlacedElement>;

export interface RoadGradePlan {
  valid: boolean;
  reason?: string;
  blocked?: GridPoint;
  profiles: Record<string, RoadGrade>;
}

export const ROAD_GRADE_CUT = .85;
export const ROAD_GRADE_FILL = 1.05;
export const ROAD_PAVEMENT_CLEARANCE = .025;
const STANDARD_EARTHWORK = { cut: ROAD_GRADE_CUT, fill: ROAD_GRADE_FILL } as const;
const MOUNTAIN_EARTHWORK = { cut: 2.25, fill: 1.75 } as const;
const TERRAIN_EARTHWORK = { cut: Infinity, fill: Infinity } as const;
type Treatment = Pick<RoadGrade, "bench" | "terrain">;
const BENCH_ROADS = new Set(["roads", "two_lane_roads", "pretty_roads", "dirt_roads", "country_roads"]);
const EPSILON = .00001;
const MAX_ROAD_HEIGHT = 64;
const TRACK_HALF_RISE = .78;
const BENCH_HALF_RISE = 1.5;
const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const DECK_ARCHETYPES = new Set(["bridge_span", "bridge_suspension", "road_overpass", "road_underpass"]);
const TRACK_IDS = new Set(["country_roads", "dirt_roads", "paths", "walking_paths", "trails"]);
const HALF_TILE = TILE_SIZE / 2;
const pavedHalfWidths: Readonly<Record<string, number>> = {
  dirt_roads: .75, country_roads: .75, paths: .5, trails: .5, walking_paths: .75,
  side_walks: 1.25, two_lane_roads: 1.25, highways: 1.75, freeways: 1.75,
};
const pavedHalfWidth = (id: string) => pavedHalfWidths[id] ?? 1;
const ARC_ROADS = new Set(["dirt_roads", "country_roads", "walking_paths", "paths", "trails"]);
const limit = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const pavement = (elevation: number) => elevation + ROAD_PAVEMENT_CLEARANCE;

export function isGradeRoad(state: GameState, site: RoadSite): boolean {
  const def = ELEMENT_BY_ID[site.defId];
  return Boolean(def?.isRoadNetwork && !site.overWater && site.defId !== "boardwalks" &&
    !DECK_ARCHETYPES.has(def.archetype) && !state.infrastructure?.spans[tileKey(site.gx, site.gz)]);
}

export function canBenchRoad(state: GameState, site: RoadSite): boolean {
  if (!BENCH_ROADS.has(site.defId) || !isGradeRoad(state, site)) return false;
  const key = tileKey(site.gx, site.gz), infra = state.infrastructure;
  const patch = infra?.voxels?.[key], cell = infra?.cells[key];
  return Boolean(patch && Object.keys(patch.cols).length && !patch.beach && !infra?.conduits[key] &&
    !cell?.gate && !cell?.source && cell?.freeLevel == null && (!cell || cell.water === "dry"));
}

export function roadEarthworkLimits(grade?: Treatment): Readonly<{ cut: number; fill: number }> {
  if (grade?.terrain) return TERRAIN_EARTHWORK;
  return grade?.bench === true ? MOUNTAIN_EARTHWORK : STANDARD_EARTHWORK;
}

/** Each half tile is two horizontal game metres. Divided roads require the gentlest approaches. */
export function roadMaxHalfRise(defId: string, grade?: Treatment): number {
  if (grade?.terrain) return Infinity;
  if (grade?.bench && BENCH_ROADS.has(defId)) return BENCH_HALF_RISE;
  return roadWidth(defId) > 1 ? .44 : TRACK_IDS.has(defId) ? TRACK_HALF_RISE : .65;
}

export function roadNaturalPavementHeight(state: GameState, gx: number, gz: number): number {
  if (state.infrastructure?.voxels?.[tileKey(gx, gz)]) {
    const half = VOXELS_PER_TILE / 2;
    return pavement(sampleVoxelColumn(state, gx * VOXELS_PER_TILE + half, gz * VOXELS_PER_TILE + half).elevation);
  }
  return pavement(getTerrainCell(state, gx, gz).elevation);
}

/** Whole mouths stay level across their width. At a corner both bordering edges contribute. */
export function sampleRoadGrade(grade: RoadGrade, x: number, z: number): number {
  const dx = limit(x, 0, 1) * 2 - 1, dz = limit(z, 0, 1) * 2 - 1;
  const u = Math.abs(dx), v = Math.abs(dz);
  const horizontal = grade.edges[dx < 0 ? 3 : 1], vertical = grade.edges[dz < 0 ? 0 : 2];
  if (u === 1) return v === 1 ? (horizontal + vertical) / 2 : horizontal;
  if (v === 1) return vertical;
  const a = u * (1 - v), b = v * (1 - u), distance = Math.max(u, v);
  if (!distance) return grade.center;
  const edge = a + b > EPSILON ? (horizontal * a + vertical * b) / (a + b) : (horizontal + vertical) / 2;
  return grade.center + distance * (edge - grade.center);
}

/** x and z are metres from the routing tile's centre after the road's width taper. */
export function sampleRoadMeshHeight(grade: RoadGrade, x: number, z: number, corridor?: CorridorArt): number {
  if (corridor?.axis === "x") z /= corridorTransform(corridor, x, 1);
  else if (corridor) x /= corridorTransform(corridor, z, 1);
  return sampleRoadGrade(grade, .5 + x / TILE_SIZE, .5 + z / TILE_SIZE);
}

/** The low corner sets the cut depth for the full, flat top of a terrain column. */
export function roadColumnSurfaceHeight(grade: RoadGrade, x: number, z: number, corridor?: CorridorArt): number {
  const radius = VOXEL_SIZE / 2;
  return Math.min(sampleRoadMeshHeight(grade, x - radius, z - radius, corridor),
    sampleRoadMeshHeight(grade, x + radius, z - radius, corridor),
    sampleRoadMeshHeight(grade, x - radius, z + radius, corridor),
    sampleRoadMeshHeight(grade, x + radius, z + radius, corridor));
}

export function roadSubgradeHeight(pavementTop: number): number {
  return Math.floor((pavementTop - ROAD_PAVEMENT_CLEARANCE + .000001) / VOXEL_SIZE) * VOXEL_SIZE;
}

/** Only the lane and its driveway aprons need a grade. Decorative verges keep their terrain. */
export function roadPavementContains(id: string, mask: number, x: number, z: number, corridor?: CorridorArt): boolean {
  const width = pavedHalfWidth(id);
  if (corridor) {
    const along = corridor.axis === "x" ? x : z, across = corridor.axis === "x" ? z : x;
    return Math.abs(along) < HALF_TILE && Math.abs(across) < corridorTransform(corridor, along, width);
  }
  const drives = (mask >> 4) & 15, arms = (mask & 15) || (drives ? 0 : 5);
  const xArm = x < 0 ? 8 : 2, zArm = z < 0 ? 1 : 4;
  const apron = Math.min(width, .25);
  if (((drives & xArm) && Math.abs(z) < apron) || ((drives & zArm) && Math.abs(x) < apron)) return true;
  if (ARC_ROADS.has(id) && (arms === 3 || arms === 6 || arms === 12 || arms === 9)) {
    const cx = arms & 2 ? HALF_TILE : -HALF_TILE, cz = arms & 4 ? HALF_TILE : -HALF_TILE;
    return Math.abs(Math.hypot(x - cx, z - cz) - HALF_TILE) < width;
  }
  return Math.hypot(x, z) < width || Boolean((arms & xArm) && Math.abs(z) < width) ||
    Boolean((arms & zArm) && Math.abs(x) < width);
}

export function validRoadGrade(value: unknown): value is RoadGrade {
  if (!value || typeof value !== "object") return false;
  const grade = value as Partial<RoadGrade>;
  const validHeight = (height: unknown): height is number =>
    typeof height === "number" && Number.isFinite(height) && Math.abs(height) <= MAX_ROAD_HEIGHT;
  const { center, edges, bench, terrain } = grade;
  if (terrain !== undefined && (terrain !== true || bench !== undefined)) return false;
  if (terrain && (!validHeight(center) || center < MIN_ELEVATION - EPSILON || center > pavement(MAX_ELEVATION) + EPSILON)) return false;
  const maxRise = terrain ? Infinity : bench ? BENCH_HALF_RISE : TRACK_HALF_RISE;
  return (bench === undefined || bench === true) && validHeight(center) && Array.isArray(edges) && edges.length === 4 &&
    DIRECTIONS.every((_, side) => validHeight(edges[side]) && Math.abs(edges[side] - center) <= maxRise + EPSILON);
}

function savedGrade(road: PlacedElement): RoadGrade | undefined {
  const grade = (road as PlacedElement & { roadGrade?: RoadGrade }).roadGrade;
  return validRoadGrade(grade) ? grade : undefined;
}

const occupancyCache = new WeakMap<PlacedElement[], { length: number; stamp: number | string; revision: number; map: Occupancy }>();
function roadOccupancy(state: GameState): Occupancy {
  const elements = state.elements, stamp = state.infrastructure?.stamp ?? 0;
  const revision = state.infrastructure?.revision ?? 0;
  let cache = occupancyCache.get(elements);
  if (!cache || cache.length !== elements.length || cache.stamp !== stamp || cache.revision !== revision) {
    cache = { length: elements.length, stamp, revision, map: buildOccupancyMap(elements) };
    occupancyCache.set(elements, cache);
  }
  return cache.map;
}

type Ground = { elevation: number; depth: number; overhang?: readonly [number, number] };
function surfaceReader(state: GameState) {
  const flatTiles = new Map<string, Ground | null>();
  return (x: number, z: number): Ground => {
    const gx = Math.floor(x), gz = Math.floor(z), key = tileKey(gx, gz);
    if (!withinMap(gx, gz)) return { elevation: 0, depth: Infinity };
    let flat = flatTiles.get(key);
    if (flat === undefined) {
      const noVoxels = !state.infrastructure?.voxels?.[key];
      const coarse = state.infrastructure?.cells[key];
      const inland = noVoxels && !coarse && islandMargin((gx + .5) * TILE_SIZE, (gz + .5) * TILE_SIZE, state.terrainVersion) >= 8;
      flat = noVoxels && coarse ? coarse : inland ? getTerrainCell(state, gx, gz) : null;
      flatTiles.set(key, flat);
    }
    return flat ?? sampleVoxelColumn(state, Math.floor(x * VOXELS_PER_TILE), Math.floor(z * VOXELS_PER_TILE));
  };
}

type Footprint = { mask: number; corridor?: CorridorArt };

function roadFootprint(state: GameState, road: RoadSite, occupied: Occupancy): Footprint {
  const corridor = corridorArt(road, occupied);
  let mask = 0;
  for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
    const key = tileKey(road.gx + dx, road.gz + dz), neighbor = occupied.get(key);
    if (!neighbor || !roadPortOpen(state, road.gx, road.gz, dx, dz)) continue;
    const def = ELEMENT_BY_ID[neighbor.defId];
    if (def?.isRoadNetwork) mask |= 1 << side;
    else if (def && !def.isNetwork && !def.passiveNature) mask |= 1 << (side + 4);
  }
  if (!mask) mask = corridor?.axis === "x" ? 10 : 5;
  return { mask, corridor };
}

function readStation(
  read: ReturnType<typeof surfaceReader>,
  road: RoadSite,
  side: number,
  distance: number,
  footprint?: Footprint,
): Ground[] {
  const [dx, dz] = DIRECTIONS[side];
  const wide = road.roadAxis === (dx ? "x" : "z") ? roadWidth(road.defId) : 1;
  const across = (pavedHalfWidth(road.defId) - .125) * wide / TILE_SIZE;
  const samples: Ground[] = [];
  for (const offset of [-across, 0, across]) {
    const x = dx * distance + dz * offset, z = dz * distance + dx * offset;
    if (!footprint || roadPavementContains(road.defId, footprint.mask, x * TILE_SIZE, z * TILE_SIZE, footprint.corridor))
      samples.push(read(road.gx + .5 + x, road.gz + .5 + z));
  }
  return samples;
}

function isDry(samples: readonly Ground[]): boolean {
  return samples.every(sample => sample.depth <= .1 && Number.isFinite(sample.elevation));
}

function fits(samples: readonly Ground[], top: number, {cut, fill} = roadEarthworkLimits()): boolean {
  return samples.every(sample => !sample.overhang &&
    top >= pavement(sample.elevation) - cut - EPSILON &&
    top <= pavement(sample.elevation) + fill + EPSILON);
}

/** In older saves only local seams that can carry both existing roads are graded. Never change the save on read. */
export function getRoadGrade(state: GameState, gx: number, gz: number, occupancy?: Occupancy): RoadGrade | undefined {
  const occupied = occupancy ?? roadOccupancy(state);
  const road = occupied.get(tileKey(gx, gz));
  if (!road || !isGradeRoad(state, road)) return;
  const saved = savedGrade(road);
  if (saved) return saved;
  const center = roadNaturalPavementHeight(state, gx, gz);
  const edges: RoadGrade["edges"] = [center, center, center, center];
  let read: ReturnType<typeof surfaceReader> | undefined;
  for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
    const other = occupied.get(tileKey(gx + dx, gz + dz));
    if (!other || !isGradeRoad(state, other) || !roadPortOpen(state, gx, gz, dx, dz)) continue;
    const opposite = (side + 2) % 4, preset = savedGrade(other);
    const otherCenter = preset?.center ?? roadNaturalPavementHeight(state, gx + dx, gz + dz);
    const seam = preset?.edges[opposite] ?? (center + otherCenter) / 2;
    if (Math.abs(seam - center) <= EPSILON || Math.abs(seam - center) > roadMaxHalfRise(road.defId) ||
        Math.abs(seam - otherCenter) > roadMaxHalfRise(other.defId, preset)) continue;
    read ??= surfaceReader(state);
    const here = readStation(read, road, side, .46875), there = readStation(read, other, opposite, .46875);
    if (!isDry(here) || !fits(here, seam) || !isDry(there) || !fits(there, seam)) continue;
    const slope = readStation(read, road, side, .25), oppositeSlope = readStation(read, other, opposite, .25);
    if (isDry(slope) && fits(slope, (center + seam) / 2) &&
        isDry(oppositeSlope) && fits(oppositeSlope, (otherCenter + seam) / 2)) edges[side] = seam;
  }
  if (edges.some(edge => edge !== center)) return { center, edges };
}

interface GradeNode {
  low: number;
  high: number;
  sum: number;
  count: number;
  road: RoadSite;
  highGround: RoadSite;
  links: { to: GradeNode; rise: number }[];
}

function node(road: RoadSite): GradeNode {
  return { low: -Infinity, high: Infinity, sum: 0, count: 0, road, highGround: road, links: [] };
}

function applySamples(vertex: GradeNode, samples: readonly Ground[], road: RoadSite, {cut, fill}: ReturnType<typeof roadEarthworkLimits>): void {
  for (const sample of samples) {
    const height = pavement(sample.elevation);
    if (height - cut > vertex.low) {
      vertex.low = height - cut;
      vertex.highGround = road;
    }
    vertex.high = Math.min(vertex.high, height + fill);
    vertex.sum += height;
    vertex.count++;
  }
}

function setAnchor(vertex: GradeNode, height: number): void {
  vertex.low = Math.max(vertex.low, height);
  vertex.high = Math.min(vertex.high, height);
}

function propagate(vertices: GradeNode[], update: (from: GradeNode, to: GradeNode, rise: number) => boolean): void {
  const queue = [...vertices], queued = new Set(queue);
  for (let index = 0; index < queue.length; index++) {
    const from = queue[index];
    queued.delete(from);
    for (const { to, rise } of from.links) {
      if (update(from, to, rise) && !queued.has(to)) {
        queue.push(to);
        queued.add(to);
      }
    }
  }
}

function preferredHeights(vertices: GradeNode[]): Map<GradeNode, number> {
  const below = new Map<GradeNode, number>(), above = new Map<GradeNode, number>();
  for (const vertex of vertices) {
    const preferred = limit(vertex.sum / vertex.count, vertex.low, vertex.high);
    below.set(vertex, preferred);
    above.set(vertex, preferred);
  }
  // The two envelopes satisfy every half-tile slope limit, and their average keeps cuts and fills balanced.
  propagate(vertices, (from, to, rise) => {
    const low = Math.max(above.get(to)!, above.get(from)! - rise);
    const high = Math.min(below.get(to)!, below.get(from)! + rise);
    const changed = low !== above.get(to) || high !== below.get(to);
    above.set(to, low);
    below.set(to, high);
    return changed;
  });
  for (const vertex of vertices) below.set(vertex, (below.get(vertex)! + above.get(vertex)!) / 2);
  return below;
}

function existingMouth(
  state: GameState, occupied: Occupancy, road: RoadSite, side: number, plannedDeckContext: () => GameState,
): number | undefined {
  const span = state.infrastructure?.spans[tileKey(road.gx, road.gz)];
  if (span && !span.run.startsWith("junction-") && span.mode !== "rail") {
    const [dx, dz] = DIRECTIONS[side], direction = span.axis === "x" ? dx : dz;
    if (direction) return direction === span.direction ? span.endHeight : span.startHeight;
  }
  if (isGradeRoad(state, road))
    return getRoadGrade(state, road.gx, road.gz, occupied)?.edges[side] ?? roadNaturalPavementHeight(state, road.gx, road.gz);
  const def = ELEMENT_BY_ID[road.defId];
  if (!span && def?.isRoadNetwork && DECK_ARCHETYPES.has(def.archetype)) {
    const [dx, dz] = DIRECTIONS[side];
    return roadPavementEdge(plannedDeckContext(), road.gx, road.gz, dx, dz, occupied);
  }
}

const REFIT = "The road needs a terrain-following grade.";
const HEADROOM = "The aqueduct channel is too low for the road above this ground. Raise the channel to make room.";
const FIXED_BANK = "The existing landing is lower than the protected ground under this aqueduct.";
const WET = "The road and its shoulders need dry ground. Use a crossing at the water.";
const ARCH = "A rock overhang obstructs this road. Choose a route around it.";

function checkPavedVoxels(
  state: GameState, road: RoadSite, profile: RoadGrade, {mask, corridor}: Footprint,
): { reason?: string; bedEdit?: true } | undefined {
  const voxels = state.infrastructure?.voxels;
  if (!voxels) return;
  const { minX, minZ, maxX, maxZ } = roadBounds(road);
  const {cut, fill} = roadEarthworkLimits(profile);
  const pitch = VOXELS_PER_TILE;
  let bedEdit: true | undefined;
  for (let gz = Math.floor(minZ); gz < maxZ; gz++) for (let gx = Math.floor(minX); gx < maxX; gx++) {
    const patch = voxels[tileKey(gx, gz)];
    if (!patch) continue;
    const columns = new Set([...Object.keys(patch.cols), ...Object.keys(patch.beach ?? {})]);
    for (const key of columns) {
      const idx = Number(key), vx = gx * pitch + idx % pitch, vz = gz * pitch + Math.floor(idx / pitch);
      const x = ((vx + .5) / pitch - road.gx - .5) * TILE_SIZE, z = ((vz + .5) / pitch - road.gz - .5) * TILE_SIZE;
      if (!roadPavementContains(road.defId, mask, x, z, corridor)) continue;
      const sample = sampleVoxelColumn(state, vx, vz);
      if (!isDry([sample])) return { reason: WET };
      if (sample.overhang) return { reason: ARCH };
      const top = roadColumnSurfaceHeight(profile, x, z, corridor);
      if (sample.elevation <= top - ROAD_PAVEMENT_CLEARANCE + EPSILON &&
          sample.elevation >= top - VOXEL_SIZE - EPSILON) continue;
      const delta = roadSubgradeHeight(top) - sample.elevation;
      if (delta < -cut - EPSILON || delta > fill + EPSILON) return { reason: REFIT };
      if (Math.abs(delta) > EPSILON) bedEdit = true;
    }
  }
  return { bedEdit };
}

interface ProtectedBed {
  road: RoadSite;
  vertices: GradeNode[];
  ceiling: number;
  corners: { weights: number[]; floor: number }[];
}

// The aqueduct's support geometry uses the native grade. Keep its unedited columns below
// the whole pavement, including wide shoulders crossing a conduit on a neighboring tile.
function protectedAqueductBed(state: GameState, road: RoadSite, {mask, corridor}: Footprint): Omit<ProtectedBed, "vertices"> | undefined {
  const conduits = state.infrastructure?.conduits;
  if (!conduits) return;
  const {minX, maxX, minZ, maxZ} = roadBounds(road);
  const corners = new Map<string,{x:number; z:number; floor:number}>();
  let ceiling = Infinity;
  const pitch = VOXELS_PER_TILE;
  for (let gz = Math.floor(minZ); gz < maxZ; gz++) for (let gx = Math.floor(minX); gx < maxX; gx++) {
    const duct = conduits[tileKey(gx, gz)];
    if (!duct) continue;
    const headroom = duct.height - CONDUIT_CLEARANCE;
    // A minimum-rise channel is measured from its native ground. Preserve that legacy opening
    // for the thin pavement skin, without using the tolerance to raise an uphill road further.
    const native = pavement(getTerrainCell(state,gx,gz).elevation);
    const maxPavement = limit(native,headroom,headroom + ROAD_PAVEMENT_CLEARANCE);
    for (let lz = 0; lz < pitch; lz++) for (let lx = 0; lx < pitch; lx++) {
      const vx = gx * pitch + lx, vz = gz * pitch + lz;
      const x = (vx - road.gx * pitch) * VOXEL_SIZE - HALF_TILE, z = (vz - road.gz * pitch) * VOXEL_SIZE - HALF_TILE;
      if (!roadPavementContains(road.defId, mask, x + VOXEL_SIZE / 2, z + VOXEL_SIZE / 2, corridor)) continue;
      ceiling = Math.min(ceiling, maxPavement);
      const floor = pavement(sampleVoxelColumn(state, vx, vz).elevation);
      for (const dx of [0, VOXEL_SIZE]) for (const dz of [0, VOXEL_SIZE]) {
        const key = tileKey(x + dx, z + dz);
        if (floor > (corners.get(key)?.floor ?? -Infinity)) corners.set(key, {x:x + dx, z:z + dz, floor});
      }
    }
  }
  if (!corners.size) return;
  const basis: RoadGrade[] = Array.from({length:5}, (_, index) => ({
    center:Number(index === 0), edges:[1,2,3,4].map(i => Number(index === i)) as RoadGrade["edges"],
  }));
  return {road, ceiling, corners:[...corners.values()].map(({x,z,floor}) => ({
    weights:basis.map(profile => sampleRoadMeshHeight(profile, x, z, corridor)), floor,
  }))};
}

// An unused end normally follows its tile centre. Beside an aqueduct, reserve a landing
// high enough for the next stroke to cross the unchanged bank without modifying this road.
function reserveAqueductMouth(state: GameState, road: RoadSite, side: number, future: Occupancy): number | undefined {
  const [dx,dz]=DIRECTIONS[side], gx=road.gx+dx, gz=road.gz+dz, key=tileKey(gx,gz);
  const ducts=state.infrastructure?.conduits;
  if (!ducts?.[key] || ducts[tileKey(road.gx,road.gz)] || future.has(key) || !roadPortOpen(state,road.gx,road.gz,dx,dz)) return;
  const next={...road,gx,gz}, corridor=corridorArt(next,future);
  const bed=protectedAqueductBed(state,next,{mask:dx ? 10 : 5,corridor});
  if (!bed) return;
  let low=-Infinity;
  const opposite=(side+2)%4;
  for (const {weights,floor} of bed.corners) {
    if (floor>bed.ceiling+EPSILON) return; // This opening cannot carry a road at present.
    const weight=weights[opposite+1];
    if (weight>EPSILON) low=Math.max(low,(floor-(1-weight)*bed.ceiling)/weight);
  }
  if (!Number.isFinite(low)) return;
  const here=roadNaturalPavementHeight(state,road.gx,road.gz), there=roadNaturalPavementHeight(state,gx,gz);
  return limit((here+there)/2,Math.min(low+VOXEL_SIZE/2,bed.ceiling),bed.ceiling);
}

function clearAqueductGround(bed: ProtectedBed, heights: Map<GradeNode,number>, canRaise: boolean): boolean {
  // The sampler is linear in the five control heights. Raise only contributing controls,
  // respecting previously built mouths and the lowest ceiling of every connected bay.
  for (const {weights,floor} of bed.corners) {
    for (let step = 0; step <= weights.length; step++) {
      const top = weights.reduce((sum,w,i) => sum + w * heights.get(bed.vertices[i])!, 0);
      if (top >= floor - EPSILON) break;
      if (!canRaise) return false;
      const movable = new Map<GradeNode,number>();
      for (const [i, vertex] of bed.vertices.entries())
        if (weights[i] > 0 && heights.get(vertex)! < vertex.high)
          movable.set(vertex,(movable.get(vertex) ?? 0) + weights[i]);
      if (!movable.size || step === weights.length) return false;
      const weight = [...movable.values()].reduce((a,b) => a+b, 0);
      for (const vertex of movable.keys()) heights.set(vertex,Math.min(vertex.high, heights.get(vertex)! + (floor-top)/weight));
    }
  }
  return true;
}

/** Fit road centres and shared mouths to the corridor, or reject the whole stroke without touching terrain. */
export function planRoadGrades(state: GameState, roads: readonly RoadSite[], occupancy?: Occupancy): RoadGradePlan {
  let plan = fitRoadGrades(state, roads, occupancy, "standard");
  if (plan.reason === REFIT && roads.some(road => canBenchRoad(state, road)))
    plan = fitRoadGrades(state, roads, occupancy, "bench");
  return plan.reason === REFIT ? fitRoadGrades(state, roads, occupancy, "terrain") : plan;
}

function fitRoadGrades(state: GameState, roads: readonly RoadSite[], occupancy: Occupancy | undefined, mode: "standard" | "bench" | "terrain"): RoadGradePlan {
  const profiles: Record<string, RoadGrade> = {};
  const fail = (reason: string, { gx, gz }: RoadSite): RoadGradePlan => ({ valid: false, reason, blocked:{ gx, gz }, profiles:{} });
  const eligible = roads.filter(road => isGradeRoad(state, road)).sort((a, b) => a.gx - b.gx || a.gz - b.gz);
  const route = new Map(eligible.map(road => [tileKey(road.gx, road.gz), road]));
  if (!route.size) return { valid: true, profiles };
  const occupied = occupancy ?? roadOccupancy(state), read = surfaceReader(state);
  const sites = new Map(roads.map(road => [tileKey(road.gx, road.gz), road]));
  const future = new Map(occupied);
  for (const [key,site] of sites) future.set(key, {spanX:1,spanZ:1,...site} as PlacedElement);
  let deckContext: GameState | undefined;
  // Legacy deck ramps depend on which neighbouring road types meet them after this stroke.
  const plannedDeckContext = () => deckContext ??= {
    ...state,
    elements: [...new Set(future.values())],
  };
  const vertices: GradeNode[] = [];
  const pieces = new Map<string, { center: GradeNode; edges: GradeNode[]; footprint: Footprint; treatment: Treatment }>();
  const protectedBeds: ProtectedBed[] = [];
  for (const [key, road] of route) {
    if (!withinMap(road.gx, road.gz)) return fail("Draw a continuous route inside the island.", road);
    const center = node(road), edges: GradeNode[] = [];
    const footprint = roadFootprint(state, road, future);
    const treatment: Treatment = mode === "terrain" ? {terrain:true} :
      mode === "bench" && canBenchRoad(state, road) ? {bench:true} : {};
    const limits = roadEarthworkLimits(treatment);
    vertices.push(center);
    const centerSamples = [...readStation(read, road, 0, 0, footprint), ...readStation(read, road, 1, 0, footprint)];
    if (!centerSamples.length)
      centerSamples.push(...DIRECTIONS.flatMap((_, side) => readStation(read, road, side, .25, footprint)));
    if (!centerSamples.length) centerSamples.push(read(road.gx + .5, road.gz + .5));
    if (!isDry(centerSamples)) return fail(WET, road);
    if (centerSamples.some(sample => sample.overhang)) return fail(ARCH, road);
    applySamples(center, centerSamples, road, limits);
    for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
      const reservation = reserveAqueductMouth(state,road,side,future);
      if (!(footprint.mask & (17 << side)) && reservation === undefined) {
        edges.push(center);
        continue;
      }
      const neighborKey = tileKey(road.gx + dx, road.gz + dz), opposite = (side + 2) % 4;
      const open = roadPortOpen(state, road.gx, road.gz, dx, dz);
      const shared = open && route.has(neighborKey) ? pieces.get(neighborKey)?.edges[opposite] : undefined;
      const edge = shared ?? node(road);
      if (!shared) vertices.push(edge);
      const samples = readStation(read, road, side, .46875, footprint);
      if (!samples.length) samples.push(read(road.gx + .5 + dx * .46875, road.gz + .5 + dz * .46875));
      if (!isDry(samples)) return fail(WET, road);
      if (samples.some(sample => sample.overhang)) return fail(ARCH, road);
      applySamples(edge, samples, road, limits);
      const before = open && !route.has(neighborKey) ? sites.get(neighborKey) ?? occupied.get(neighborKey) : undefined;
      const anchor = before ? existingMouth(state, occupied, before, opposite, plannedDeckContext) : reservation;
      if (anchor !== undefined) setAnchor(edge, anchor);
      else if (before && !ELEMENT_BY_ID[before.defId]?.isNetwork && !ELEMENT_BY_ID[before.defId]?.passiveNature) {
        const site = getTerrainCell(state, road.gx + dx, road.gz + dz);
        const curb = pavement(site.elevation);
        const gate = mode === "terrain" && site.depth <= .1 &&
          roadSiteAccess(road, future).some(port => port.dx === dx && port.dz === dz);
        if (gate) setAnchor(edge, curb);
        else if (site.depth <= .1 && Math.abs(curb - center.sum / center.count) <= 1.25 &&
            edge.low <= curb + 1.25 && edge.high >= curb - 1.25) {
          edge.low = Math.max(edge.low, curb - 1.25);
          edge.high = Math.min(edge.high, curb + 1.25);
        }
      }
      const rise = roadMaxHalfRise(road.defId, treatment);
      center.links.push({ to: edge, rise });
      edge.links.push({ to: center, rise });
      edges.push(edge);
    }
    pieces.set(key, { center, edges, footprint, treatment });
    const crossing = protectedAqueductBed(state, road, footprint);
    if (crossing) {
      const bed = {...crossing, vertices:[center,...edges]};
      protectedBeds.push(bed);
      for (const vertex of bed.vertices) vertex.high = Math.min(vertex.high, bed.ceiling);
    }
  }
  const localObstruction = vertices.find(vertex => vertex.low > vertex.high + EPSILON);
  if (localObstruction) return fail(mode === "terrain" ? HEADROOM : REFIT, localObstruction.highGround);
  propagate(vertices, (from, to, rise) => {
    const low = Math.max(to.low, from.low - rise), high = Math.min(to.high, from.high + rise);
    const changed = low !== to.low || high !== to.high;
    if (low > to.low) to.highGround = from.highGround;
    to.low = low;
    to.high = high;
    return changed;
  });
  const impossible = vertices.find(vertex => vertex.low > vertex.high + EPSILON);
  if (impossible) return fail(REFIT, impossible.highGround);
  const heights = preferredHeights(vertices);
  for (const bed of protectedBeds) {
    if (!clearAqueductGround(bed, heights, mode === "terrain")) {
      const blocked = bed.corners.some(corner => corner.floor > bed.ceiling + EPSILON) ? HEADROOM : FIXED_BANK;
      return fail(mode === "terrain" ? blocked : REFIT, bed.road);
    }
  }
  for (const [key, { center, edges, footprint, treatment }] of pieces) {
    const road = center.road, top = heights.get(center)!;
    const profile: RoadGrade = {
      center: top, edges: [heights.get(edges[0])!, heights.get(edges[1])!, heights.get(edges[2])!, heights.get(edges[3])!],
      ...treatment,
    };
    if (!validRoadGrade(profile)) return fail(mode === "terrain" ? "This road has an invalid terrain or landing height." : REFIT, road);
    const ground = checkPavedVoxels(state, road, profile, footprint);
    if (ground?.reason) return fail(ground.reason, road);
    const native = roadNaturalPavementHeight(state, road.gx, road.gz);
    const naturalFlat = Math.abs(top - native) <= EPSILON && profile.edges.every(edge => Math.abs(edge - native) <= EPSILON);
    if (naturalFlat && !ground?.bedEdit && !state.infrastructure?.voxels?.[key] && !road.roadAxis) continue;
    for (const [side] of DIRECTIONS.entries()) {
      const samples = readStation(read, road, side, .25, footprint);
      if (!isDry(samples)) return fail(WET, road);
      if (samples.some(sample => sample.overhang)) return fail(ARCH, road);
      const mid = (profile.center + profile.edges[side]) / 2;
      if (!fits(samples, mid, roadEarthworkLimits(profile))) return fail(REFIT, road);
    }
    if (!naturalFlat || ground?.bedEdit) profiles[key] = profile;
  }
  return { valid: true, profiles };
}
