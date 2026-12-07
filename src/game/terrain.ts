import { newCropSites } from "./islandExpansionCatalog";
import { AQUEDUCT_LEVELS, AQUEDUCT_TILE_COST, AQUEDUCT_UNLOCK_STAGE, type AqueductLevel } from "./aqueductLevels";
export { AQUEDUCT_LEVELS, AQUEDUCT_TILE_COST, AQUEDUCT_UNLOCK_STAGE, type AqueductLevel } from "./aqueductLevels";
import {corridorArt,corridorConflict,shoulderAt} from "./roadCorridors";
import {roadWidth,standardRoadLanes} from "./roadStandards";
import { getRoadGrade, isGradeRoad, roadNaturalPavementHeight, sampleRoadMeshHeight, type RoadGrade } from "./roadGrades";
import {FARM_ANCHOR_IDS,FARM_MODULE_IDS} from "./expansionCatalog";
import {bridgeRunProfiles, railShape, railClearHeight, type BridgeRunProfile, type RailBridgeKind} from "./bridgeWorks";
import { stoneBridgeSections, stoneBridgeSoffit, type StoneBridgeSection } from "./stoneBridgeProfile";
import { cellIndex, withinMap as inBounds } from "./mapBounds";
import { buildingCharges, effective, stageForCityCapability, transfer } from "./cityEconomy";
import { SculptSession, type SculptReplay, type SculptTile } from "./sculptEngine";
import type { OutdoorBrushKind } from "./outdoorBrush";
import type { OutdoorTile, OutdoorTiles } from "./outdoorTiles";
export { SculptSession } from "./sculptEngine";
import { ELEMENT_BY_ID,getMaxElementLevel,REAL_STONE_BRIDGE_STAGE,type CivElementDef } from "./catalog";
import type { GameState, PlacedElement } from "./simulation";
import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";
import { networkRoadProfile } from "./designs/networks";
import { buildOccupancyMap, getNetworkConnMask } from "./simulation";
import { nextIslandEditOrder, type IslandEditOrder } from "./islandEditOrder";
import {
  cloneVoxelPatch,
  computeVoxelStrokeEdits,
  fillTileVoxelsFromCell,
  isVoxelSculptTool,
  effectiveVoxelRadius,
  voxelCenterWorld,
  gridPointToVoxelCenter,
  interpolateVoxelStroke,
  voxelToTileLocal,
  syncVoxelPatchWaterFromCell,
  syncTileCellFromVoxels,
  writeVoxelEditsToState,
  sampleVoxelColumn,
  voxelArchClearance,
  VOXELS_PER_TILE,
  type VoxelColumnEdit,
  type VoxelCoord,
  type VoxelTilePatch,
} from "./voxelTerrain";
import { applyElementTerrainInteraction, isLandformElement, planElementTerrainInteraction, type TerrainInteractionOptions } from "./terrainInteraction";
import { changedLandformColumn, claimLandformGround, historicLandformGround, landformTileGuard, releaseLandformGround, snapshotTerrainTile } from "./landformGround";

export const SEA = -0.62;
export const DIRECTIONS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
export const tileKey = (x: number, z: number) => x + "," + z;
const naturalTiles: TerrainCell[][] = [[], []];
const round = (n: number) => Math.round(n * 100) / 100;
export type Material = "grass" | "sand" | "rock" | "clay" | "wetland" | "snow";
export interface TerrainCell {
  elevation: number;
  material: Material;
  waterLevel: number;
  depth: number;
  kind: "land" | "coast" | "water";
  source: number;
  water: "dry" | "fresh" | "salt";
  gate?: "open" | "closed";
  gateKind?: "lock" | "dam";
  gateHead?: number;
  flowDir?: number;
  excavated?: boolean;
  freeLevel?: number;
  form?: "bay" | "canal" | "river" | "lake" | "spring" | "canyon" | "bank";
}
export interface GridPoint {
  gx: number;
  gz: number;
  /** Optional 0.25m voxel column coordinates (16 per 4m tile) for sub-tile precision sculpting. */
  vx?: number;
  vz?: number;
}
export type SpanMode = "foot" | "road" | "rail" | "highway" | "freeway";
export type SpanShape = "arch" | "truss" | "suspension" | "lift" | "beam";
export interface Crossing {
  tier?:number;
  corridorWidth?:number;
  railType?:RailBridgeKind;
  catalog?:boolean;
  run: string;
  axis: "x" | "z";
  shape: SpanShape;
  mode: SpanMode;
  deck: number;
  startHeight: number;
  endHeight: number;
  direction: number;
  end: boolean;
  ramp: boolean;
  lift: "auto" | "open" | "closed";
  requestedAt?: number;
  clearDelay?: number;
}
export type AqueductScope = "segment" | "section" | "network";
export type AqueductConnectionRole = "intake" | "discharge";
export type AqueductSide = -1 | 0 | 1 | 2 | 3;
export type AqueductConnection = { side: AqueductSide } & (
  { kind: "water" | "spill" | "tile" } | { kind: "facility"; id: string }
);
export type AqueductConnectionSetting = "auto" | "closed" | "cap" | AqueductConnection;
export type AqueductRouteConnection = { end: "start" | "finish"; setting: AqueductConnectionSetting };
export interface Conduit {
  height: number;
  outlet: "auto" | "north" | "east" | "south" | "west" | "cap";
  style: number;
  /** A reciprocal north/east/south/west mask. Omitted on older adjacency-based routes. */
  ports?: number;
  upgradeLevel?: AqueductLevel;
  intake?: "closed" | AqueductConnection;
  discharge?: "closed" | AqueductConnection;
}
export interface StreetControl {
  lanes: number;
  signal: "yield" | "auto" | "north" | "east";
  period: number;
  demand?: { cycle: number; north: number; east: number; fraction: number };
  axis?: "x" | "z";
  ports?: number;
  layout?: "diamond" | "trumpet" | "directional";
}
export interface Infrastructure {
  revision: number;
  stamp?: string;
  coastlineStamp?: string;
  /** Berth footprints used by the stored, tile-scale summaries of beach terraces. */
  beachTerraceLayout?: string;
  cells: Record<string, TerrainCell>;
  /** Sparse 16x16 (0.25m pitch) per-tile voxel column overrides. Optional for legacy save compatibility. */
  voxels?: Record<string, VoxelTilePatch>;
  /** Optional sub-tile paths, trails, and planted brush scenery. */
  outdoors?: OutdoorTiles;
  spans: Record<string, Crossing>;
  conduits: Record<string, Conduit>;
  streets: Record<string, StreetControl>;
  storage: Record<string, number>;
  facilities?: Record<string, { pressure?: number; heldStorage?: number }>;
  undo: UndoStroke[];
  /** Edits undone this session, newest last; cleared by any new edit. Not saved. */
  redo?: UndoStroke[];
}
export interface InfrastructureTool {
  kind:
    | OutdoorBrushKind
    | "lock"
    | "dam"
    | "raise"
    | "lower"
    | "smooth"
    | "flatten"
    | "sharpen"
    | "paint"
    | "pond"
    | "lake"
    | "river"
    | "canal"
    | "bay"
    | "peninsula"
    | "spring"
    | "valley"
    | "canyon"
    | "mountain"
    | "hill"
    | "cliff"
    | "terrace"
    | "arch"
    | "aqueduct"
    | "bridge"
    | "street"
    | "interchange"
    | "erase";
  radius?: number;
  /** Precision mode: "voxel" enables 0.25m sub-tile sculpting (0 = exact 1-voxel column). */
  precision?: "voxel" | "tile";
  /** Radius in 0.25m voxel columns (0 = single 0.25m column). */
  voxelRadius?: number;
  /** Brush strength / falloff intensity multiplier (0.25..2.0). */
  strength?: number;
  /** Optional explicit elevation target for Flatten tool. */
  targetElevation?: number;
  depth?: number;
  height?: number;
  material?: Material;
  plant?: string;
  style?: number;
  outlet?: Conduit["outlet"];
  mode?: SpanMode;
  shape?: SpanShape;
  railType?: RailBridgeKind;
  lift?: Crossing["lift"];
  lanes?: number;
  signal?: StreetControl["signal"];
  period?: number;
  layout?: StreetControl["layout"];
  orientation?: number;
  flow?: number;
  waterLevel?: number;
  gate?: "open" | "closed";
  eraseLayer?: "terrain" | "deck" | "aqueduct" | "street" | "works";
  /** Grade the channel along its route instead of following each tile's ground. */
  level?: boolean;
  upgradeLevel?: AqueductLevel;
  /** The existing segment at which an extension starts. */
  aqueductAnchor?: GridPoint;
  aqueductIntake?: AqueductRouteConnection;
  aqueductDischarge?: AqueductRouteConnection;
  /** Painted live by the sculpt bar: applied dab by dab while dragging. */
  live?: boolean;
}
interface Change {
  key: string;
  cell?: TerrainCell;
  voxel?: VoxelTilePatch;
  span?: Crossing;
  conduit?: Conduit;
  street?: StreetControl;
  outdoor?: OutdoorTile | null;
}
export interface UndoStroke extends IslandEditOrder {
  label?: string;
  before: Change[];
  after: Change[];
  removed: PlacedElement[];
  added: string[];
  cost: number;
  coastlineChanged?: boolean;
}
const newMap = (): Infrastructure => ({
  revision: 0,
  cells: {},
  spans: {},
  conduits: {},
  streets: {},
  storage: {},
  undo: [],
});
export const ensureInfrastructure = (state: GameState) => (state.infrastructure ??= newMap());
function changed(i: Infrastructure, terrainChanged = false) {
  const previousCoastline = i.coastlineStamp ?? i.stamp ?? String(i.revision);
  i.revision += 1;
  i.stamp = i.revision.toString(36) + "." + Math.random().toString(36).slice(2, 9);
  i.coastlineStamp = terrainChanged ? i.stamp : previousCoastline;
}
export function setFacilityControl(
  state: GameState,
  id: string,
  key: "pressure" | "heldStorage" | "fill",
  value?: number,
) {
  if (state.mode !== "god") return;
  const el = state.elements.find((e) => e.id === id);
  if (!el) return;
  const i = ensureInfrastructure(state);
  i.facilities ??= {};
  const entry = (i.facilities[id] ??= {});
  if (key === "fill") {
    if (value !== undefined) i.storage[id] = Math.max(0, Math.min(100 * el.level, value));
  } else if (value === undefined) delete entry[key];
  else {
    entry[key] = Math.max(0, Math.min(key === "pressure" ? 40 : 100 * el.level, value));
    if (key === "heldStorage") i.storage[id] = entry[key]!;
  }
  i.facilities[id] = entry;
  changed(i);
}
// The original coast is retained for existing cities. New games add adjoining mainland
// headlands. Both editions can reach the outer islands and the open passage around them.
const outerIslands = [
  [-252, -72, 72, 97, 2.8, 0.68],
  [208, -216, 101, 74, 3.1, 1.4],
  [40, 248, 133, 62, 2.7, 0.8],
  [-244, -264, 57, 40, 2.3, 2.4],
  [280, 176, 43, 63, 2.2, 0.3],
] as const;
const mainHeadlands = [
  [-130, -28, 109, 101, 2.85, 1.7],
  [-18, -107, 102, 92, 2.65, 0.4],
] as const;
function landformMargin(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  power: number,
  phase: number,
) {
  const ax = (x - cx) / rx,
    az = (z - cz) / rz;
  const angle = Math.atan2(az, ax),
    r = (Math.abs(ax) ** power + Math.abs(az) ** power) ** (1 / power);
  return (1 + 0.052 * Math.sin(3 * angle + phase) + 0.033 * Math.cos(5 * angle - phase) - r) * Math.min(rx, rz);
}
export function islandMargin(x: number, z: number, terrainVersion = 1): number {
  const extent = 108,
    angle = Math.atan2(z, x);
  const r = (Math.abs(x / extent) ** 3.6 + Math.abs(z / extent) ** 3.6) ** (1 / 3.6);
  let margin =
    (1 + 0.045 * Math.sin(angle * 3 + 0.7) + 0.03 * Math.cos(angle * 5 - 1.1) + 0.02 * Math.sin(angle * 7 + 2.2) - r) *
    extent;
  if (terrainVersion < 2 && Math.max(Math.abs(x), Math.abs(z)) <= 128) return margin;
  const test = (shape: readonly [number, number, number, number, number, number]) => {
    const [cx, cz, rx, rz, p, phase] = shape;
    const coastExtent = 1.15 + 37 / Math.min(rx, rz);
    if (Math.abs(x - cx) > rx * coastExtent || Math.abs(z - cz) > rz * coastExtent) return;
    margin = Math.max(margin, landformMargin(x, z, cx, cz, rx, rz, p, phase));
  };
  if (terrainVersion >= 2) for (const shape of mainHeadlands) test(shape);
  for (const shape of outerIslands) test(shape);
  return margin;
}
export function elevationFromMargin(margin: number): number {
  return margin >= 2
    ? 0
    : margin >= -7
      ? Math.round(((-(2 - margin) / 9) * 1.45) / 0.25) * 0.25
      : Math.round((-1.5 - Math.min(1, (-7 - margin) / 26) * 5.25) / 0.25) * 0.25;
}
export function naturalElevation(x: number, z: number, terrainVersion = 1) {
  return elevationFromMargin(islandMargin(x, z, terrainVersion));
}
export function getTerrainCell(
  state: Pick<GameState, "infrastructure" | "terrainVersion"> | undefined,
  gx: number,
  gz: number,
): TerrainCell {
  const edit = state?.infrastructure?.cells[tileKey(gx, gz)];
  if (edit) return edit;
  const version = state?.terrainVersion ?? 1,
    cache = naturalTiles[version >= 2 ? 1 : 0],
    inside = inBounds(gx, gz),
    index = cellIndex(gx, gz);
  if (inside && cache[index]) return cache[index];
  const x = (gx + 0.5) * TILE_SIZE,
    z = (gz + 0.5) * TILE_SIZE;
  const margin = islandMargin(x, z, version),
    elevation = elevationFromMargin(margin);
  const depth = Math.max(0, SEA - elevation);
  const cell: TerrainCell = {
    elevation,
    material: margin >= 2.2 ? "grass" : "sand",
    waterLevel: SEA,
    depth,
    source: 0,
    kind: margin >= 2.2 ? "land" : margin >= -6.5 ? "coast" : "water",
    water: depth ? "salt" : "dry",
  };
  if (inside) cache[index] = cell;
  return cell;
}
export const TOOL_STAGES: Record<InfrastructureTool["kind"], number> = {
  path_brush: 5,
  trail_brush: 11,
  plant_brush: 1,
  outdoor_erase: 1,
  lock: 9,
  dam: 12,
  raise: 4,
  lower: 4,
  smooth: 4,
  flatten: 4,
  sharpen: 4,
  paint: 1,
  pond: 2,
  lake: 4,
  river: 2,
  canal: 6,
  bay: 9,
  peninsula: 9,
  spring: 12,
  valley: 6,
  canyon: 12,
  mountain: 12,
  hill: 4,
  cliff: 6,
  terrace: 6,
  arch: 12,
  aqueduct: 6,
  bridge: 6,
  street: 2,
  interchange: 12,
  erase: 1,
};
/** Largest brush radius (0.25 m voxels, a 4 m "S" brush) for Raise, Lower and Smooth before Stage 4. */
export const EARLY_BRUSH_RADIUS = 8;
export function requiredToolStage(tool: InfrastructureTool): number {
  // Small Raise, Lower and Smooth brushes are open from the start; larger ones unlock at Stage 4.
  if ((tool.kind === "raise" || tool.kind === "lower" || tool.kind === "smooth") && (tool.voxelRadius ?? 0) <= EARLY_BRUSH_RADIUS) return 1;
  return Math.max(
    TOOL_STAGES[tool.kind],
    tool.shape === "suspension" && tool.kind === "bridge"
      ? 16
      : tool.shape === "lift" && tool.kind === "bridge"
        ? 9
        : 0,
    (isTerrain(tool) && (tool.radius ?? 0) > 1) ||
      (["pond", "lake", "river", "canal", "bay"].includes(tool.kind) && (tool.depth ?? 0) > 2)
      ? 9
      : 0,
  );
}
/** Returns a player-facing stage while access is locked, otherwise zero. */
export function toolStageAccess(state: GameState, tool: InfrastructureTool): number {
  if (tool.kind === "aqueduct") {
    if (state.mode === "god" && !effective(state, "stageRules", 0)) return 0;
    return state.highestStageReached >= AQUEDUCT_UNLOCK_STAGE ||
      (state.progression?.legacyUnlockTier ?? 0) >= TOOL_STAGES.aqueduct ? 0 : AQUEDUCT_UNLOCK_STAGE;
  }
  if (state.mode === "real" && tool.kind === "bridge" && (tool.mode ?? "road") === "road" && (tool.shape ?? "arch") === "arch") {
    return state.highestStageReached >= REAL_STONE_BRIDGE_STAGE ||
      (state.progression?.legacyUnlockTier ?? 0) >= TOOL_STAGES.bridge ? 0 : REAL_STONE_BRIDGE_STAGE;
  }
  return stageForCityCapability(state, requiredToolStage(tool));
}

function interpolate(points: GridPoint[], line: boolean): GridPoint[] {
  if (!points.length) return [];
  const out = [points[0]];
  const targets = line ? [points[points.length - 1]] : points.slice(1);
  let { gx, gz } = points[0];
  for (const p of targets) {
    const tx = line && Math.abs(p.gx - gx) < Math.abs(p.gz - gz) ? gx : p.gx;
    const tz = line && tx !== gx ? gz : p.gz;
    while (gx !== tx || gz !== tz) {
      if (Math.abs(tx - gx) >= Math.abs(tz - gz) && gx !== tx) gx += Math.sign(tx - gx);
      else gz += Math.sign(tz - gz);
      out.push({ gx, gz });
    }
  }
  return out;
}
function at(elements: PlacedElement[], x: number, z: number) {
  for (let n = elements.length - 1; n >= 0; n--) {
    const e = elements[n];
    if (x >= e.gx && x < e.gx + e.spanX && z >= e.gz && z < e.gz + e.spanZ) return e;
  }
  return undefined;
}
const clip = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export interface WorksPreview {
  valid: boolean;
  reason: string;
  cost: number;
  points: GridPoint[];
  affected: string[];
  /** Short guidance shown while confirming (for example whether an aqueduct reaches water). */
  note?: string;
  aqueduct?: {
    heights: number[];
    ports: number[];
    upgradeLevel: AqueductLevel;
    newTiles: number;
    reusedTiles: number;
    changes: ReadonlyMap<string, Conduit>;
    route: GridPoint[];
  };
}
function isTerrain(tool: InfrastructureTool) {
  return !["bridge", "aqueduct", "street", "interchange", "erase"].includes(tool.kind);
}
/** Each painted ramp has two explicit neighbors even where another ramp occupies the adjacent square. */
function interchangePorts(p: GridPoint, tool: InfrastructureTool) {
  const pieces = new Map<string, { gx: number; gz: number; ports: number }>();
  const rotated = (x: number, z: number): GridPoint => {
    for (let n = 0; n < (tool.orientation ?? 0) % 4; n++) [x, z] = [-z, x];
    return { gx: p.gx + x, gz: p.gz + z };
  };
  const port = (a: GridPoint, dx: number, dz: number) => {
    const k = tileKey(a.gx, a.gz),
      v = pieces.get(k) ?? { ...a, ports: 0 };
    v.ports |= 1 << DIRECTIONS.findIndex(([x, z]) => x === dx && z === dz);
    pieces.set(k, v);
  };
  function path(nodes: number[][], entrances = false) {
    const path = nodes.map(([x, z]) => rotated(x, z));
    for (let n = 1; n < path.length; n++) {
      const a = path[n - 1],
        b = path[n],
        dx = b.gx - a.gx,
        dz = b.gz - a.gz;
      port(a, dx, dz);
      port(b, -dx, -dz);
      if (entrances && (n === 1 || n === path.length - 1)) {
        if (n === 1) port(a, -dx, -dz);
        if (n === path.length - 1) port(b, dx, dz);
      }
    }
  }
  const delta = [-3, -2, -1, 0, 1, 2, 3];
  path(
    delta.map((x) => [x, 0]),
    true,
  );
  const full = (tool.layout ?? "diamond") === "diamond";
  path(
    (full ? delta : [0, 1, 2, 3]).map((z) => [0, z]),
    true,
  );
  for (const [x, z] of full
    ? [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]
    : [
        [-1, 1],
        [1, 1],
      ]) {
    path([
      [2 * x, 0],
      [2 * x, z],
      [x, z],
      [x, 2 * z],
      [0, 2 * z],
    ]);
  }
  if (tool.layout === "trumpet")
    path([
      [-2, 0],
      [-2, -1],
      [-1, -1],
      [-1, 0],
    ]);
  return pieces;
}
export function roadPortOpen(state: GameState | undefined, x: number, z: number, dx: number, dz: number): boolean {
  for(const [tx,tz] of [[x,z],[x+dx,z+dz]]){
    const span=state?.infrastructure?.spans[tileKey(tx,tz)];
    if(span&&!span.run.startsWith("junction-")&&(span.mode==="rail" || (span.axis==="x")!==Boolean(dx)))return false;
  }
  const streets = state?.infrastructure?.streets;
  if (!streets) return true;
  const a = streets[tileKey(x, z)]?.ports,
    b = streets[tileKey(x + dx, z + dz)]?.ports;
  if (a === undefined && b === undefined) return true;
  const dir = DIRECTIONS.findIndex(([i, j]) => i === dx && j === dz);
  return dir >= 0 && ((a ?? 15) & (1 << dir)) !== 0 && ((b ?? 15) & (1 << (dir + 2) % 4)) !== 0;
}
export function planInfrastructureStroke(state: GameState, tool: InfrastructureTool, input: GridPoint[]): WorksPreview {
  if (input.some((p) => !inBounds(p.gx, p.gz)))
    return { valid: false, reason: "Choose whole tiles inside the playable map.", cost: 0, points: [], affected: [] };
  let points = interpolate(input, tool.kind === "bridge");
  const fail = (reason: string): WorksPreview => ({ valid: false, reason, cost: 0, points, affected: [] });
  if (!points.length) return fail("Choose a tile.");
  if (tool.kind === "arch") return fail("Switch to 3D to draw a natural arch.");
  if (tool.kind === "street" && tool.lanes && ![2, 4, 6, 8,10,12].includes(tool.lanes))
    return fail("Choose an even total of 2 to 12 lanes.");
  const lockedStage = toolStageAccess(state, tool);
  if (lockedStage) return fail("Available at Stage " + lockedStage + ".");
  if (tool.kind === "aqueduct") return planAqueductRoute(state, tool, input);
  if (tool.kind === "interchange") points = [...interchangePorts(points[0], tool).values()];
  const selectedSpan =
    tool.kind === "bridge" && points.length === 1
      ? state.infrastructure?.spans[tileKey(points[0].gx, points[0].gz)]
      : undefined;
  let currentRamps = 1;
  if (selectedSpan) {
    const sections = Object.entries(state.infrastructure!.spans).filter(([, s]) => s.run === selectedSpan.run);
    if (sections.length < 3) return fail("Choose a complete bank-to-bank bridge.");
    currentRamps = Math.max(1, sections.filter(([, s]) => s.end).length / 2);
    points = sections.map(([k]) => {
      const [gx, gz] = k.split(",").map(Number);
      return { gx, gz };
    });
    points.sort((a, b) => selectedSpan.direction * (selectedSpan.axis === "x" ? a.gx - b.gx : a.gz - b.gz));
  }
  if (tool.kind === "bridge" && points.length >= 3) {
    const first = points[0],
      last = points.at(-1)!,
      dx = Math.sign(last.gx - first.gx),
      dz = Math.sign(last.gz - first.gz);
    const extra = Math.max(0, Math.ceil((tool.height ?? 2) / 2) - currentRamps);
    for (let n = 1; n <= extra; n++) {
      points.unshift({ gx: first.gx - dx * n, gz: first.gz - dz * n });
      points.push({ gx: last.gx + dx * n, gz: last.gz + dz * n });
    }
  }
  const radius = isTerrain(tool) && tool.kind !== "lock" && tool.kind !== "dam" ? clip(tool.radius ?? 0, 0, 3) : 0,
    seen = new Map<string, GridPoint>();
  for (const pt of points)
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++)
        if (dx * dx + dz * dz <= (radius + 0.33) ** 2) {
          const k = tileKey(pt.gx + dx, pt.gz + dz);
          if (dx === 0 && dz === 0 && typeof pt.vx === "number" && typeof pt.vz === "number") {
            seen.set(k, { gx: pt.gx, gz: pt.gz, vx: pt.vx, vz: pt.vz });
          } else if (!seen.has(k)) {
            seen.set(k, { gx: pt.gx + dx, gz: pt.gz + dz });
          }
        }
  points = [...seen.values()];
  const affected = new Set<string>();
  const wideId=tool.kind==="bridge" && (tool.mode==="highway"||tool.mode==="freeway")?(tool.mode==="highway"?"highways":"freeways"):undefined;
  const crossAxis=points[0].gz===points.at(-1)!.gz?"x":"z";
  const corridorOcc=wideId||isTerrain(tool)?buildOccupancyMap(state.elements):undefined;
  const fineShoulderCheck = corridorOcc && tool.kind !== "paint" && isVoxelSculptTool(tool) &&
    effectiveVoxelRadius(tool) === 0 && input.some(p => p.vx !== undefined && p.vz !== undefined);
  if (fineShoulderCheck) {
    for (const { vx, vz } of interpolateVoxelStroke(input.map(gridPointToVoxelCenter))) {
      const { gx, gz } = voxelToTileLocal(vx,vz);
      const [wx, wz] = voxelCenterWorld(vx,vz);
      if (shoulderAt(gx,gz,corridorOcc,[wx/TILE_SIZE,wz/TILE_SIZE])) {
        return fail("This work would undermine a carriageway shoulder.");
      }
    }
  }
  for (const p of points) {
    if (!inBounds(p.gx, p.gz)) return fail("Part of this project is outside the island.");
    const el = at(state.elements, p.gx, p.gz),
      def = el && ELEMENT_BY_ID[el.defId],
      k = tileKey(p.gx, p.gz),
      span = state.infrastructure?.spans[k];
    if (el) affected.add(el.id);
    if (tool.kind === "lock" || tool.kind === "dam") {
      if (getTerrainCell(state, p.gx, p.gz).depth <= 0) return fail("Choose a wet channel between opposite banks.");
      if (
        tool.kind === "dam" &&
        (!["river", "canal"].includes(getTerrainCell(state, p.gx, p.gz).form ?? "") ||
          getTerrainCell(state, p.gx, p.gz).water !== "fresh" ||
          !damBanks(state, p.gx, p.gz))
      )
        return fail("The dam needs two dry banks on opposite sides of a flowing channel.");
    }
    if (!fineShoulderCheck && isTerrain(tool) && corridorOcc && tool.kind !== "paint" && shoulderAt(p.gx,p.gz,corridorOcc)) {
      return fail("This work would undermine a carriageway shoulder.");
    }
    if(wideId && corridorOcc){
      const reason=corridorConflict(p.gx,p.gz,1,1,wideId,crossAxis,corridorOcc,()=>true);
      if(reason)return fail(reason);
    }
    if (tool.kind === "bridge" || tool.kind === "interchange") {
      const clearance = voxelArchClearance(state, p.gx, p.gz, surfaceAt(state, p.gx, p.gz));
      if (clearance < (tool.height ?? 2) + 2) return fail("The rock arch leaves too little room for the deck.");
      if (span && selectedSpan?.run !== span.run)
        return fail("An existing crossing occupies this cell. Inspect it to change its deck.");
      if (tool.kind === "interchange" && getTerrainCell(state, p.gx, p.gz).depth > 0.1)
        return fail("An interchange needs a dry site. Reclaim the ground or use a bridge.");
      if (def && !def.isRoadNetwork && !def.isRailNetwork && !(def.isNetwork && def.isWaterFeature))
        return fail("The approaches or piers would occupy " + def.name + ".");
      if (
        tool.kind === "bridge" &&
        (tool.height ?? 2) + surfaceAt(state, p.gx, p.gz) + 0.7 >=
          (state.infrastructure?.conduits[k]?.height ?? Infinity)
      )
        return fail("Raise the aqueduct above this deck.");
    } else if (tool.kind === "street") {
      if (!def?.isRoadNetwork) return fail("Select a road or draw along an existing run.");
      if (["paths", "walking_paths", "trails", "side_walks", "boardwalks"].includes(def.id))
        return fail("Pedestrian paths have no traffic lanes.");
      const min = def.id === "freeways" ? 6 : def.id === "highways" || def.id === "over_passes" ? 4 : 2;
      const max=Math.min(12,Math.max(min+2,standardRoadLanes(def.id,el!.level)));
      if (tool.lanes && (tool.lanes < min || tool.lanes > max))
        return fail(def.name + " supports " + min + "–" + max + " lanes.");
      if ((tool.lanes ?? 2) > 4 && points.some((q) => Math.abs(q.gx - p.gx) + Math.abs(q.gz - p.gz) === 1)) {
        const horizontal = points.every((q) => q.gz === p.gz);
        const neighbor = at(state.elements, p.gx + (horizontal ? 0 : 1), p.gz + (horizontal ? 1 : 0));
        if (neighbor && !ELEMENT_BY_ID[neighbor.defId]?.isNetwork)
          return fail("Widening would encroach on " + ELEMENT_BY_ID[neighbor.defId].name + ".");
      }
    } else if (
      isTerrain(tool) &&
      def?.isRoadNetwork &&
      !span &&
      !["paint", "raise", "smooth", "flatten", "sharpen"].includes(tool.kind) &&
      !["bridge_span", "bridge_suspension", "road_overpass"].includes(def.archetype)
    ) {
      return fail("Raise the road onto a bridge before cutting water underneath it.");
    } else if (isTerrain(tool) && def && !def.passiveNature && !def.isNetwork && tool.kind !== "paint") {
      return fail("This edit would flood, strand or undermine " + def.name + ".");
    }
  }
  if (tool.kind === "bridge") {
    if(tool.mode==="rail" && tool.railType && (tool.height??2)<railClearHeight[tool.railType])return fail("Choose at least "+railClearHeight[tool.railType]+" m of deck rise for this rail structure.");
    {
      if (points.length < 3) return fail("Start on one bank and end on the opposite bank.");
      const wet = (p: GridPoint) =>
        getTerrainCell(state, p.gx, p.gz).depth > 0.15 ||
        Boolean(ELEMENT_BY_ID[at(state.elements, p.gx, p.gz)?.defId ?? ""]?.isWaterFeature);
      if (wet(points[0]) || wet(points[points.length - 1])) return fail("Both approaches need a dry bank.");
      const ramps = Math.ceil((tool.height ?? 2) / 2);
      if ([...points.slice(0, ramps), ...points.slice(-ramps)].some(wet))
        return fail("The higher deck needs longer dry approaches. Choose lower supports or extend the banks.");
      if (points.length > 24 && tool.shape !== "suspension" && tool.railType !== "highlevel") return fail("Choose a suspension span for this distance.");
    }
  }
  const base = tool.kind === "bridge" ? 60 + 10 * (tool.height ?? 2)
    : tool.kind === "interchange" ? 48
    : tool.kind === "street" ? 12
    : tool.kind === "erase" ? 0
    : 3 + 2 * (tool.depth ?? 1);
  const cost = buildingCharges(state) ? Math.ceil(points.length * base) : 0;
  return {
    valid: cost <= state.money,
    reason: cost > state.money ? "Insufficient treasury for this project." : "",
    cost,
    points,
    affected: [...affected],
  };
}
export function editedCell(state: GameState, p: GridPoint, tool: InfrastructureTool): TerrainCell {
  const cell = { ...getTerrainCell(state, p.gx, p.gz) },
    amount = clip(tool.height ?? 0.75, 0.25, 9),
    depth = clip(tool.depth ?? 1, 0.25, 8);
  if (tool.kind === "lock" || tool.kind === "dam") {
    cell.gate = tool.gate ?? "open";
    cell.gateKind = tool.kind;
    cell.gateHead = tool.height ?? 1;
    return cell;
  }
  if (tool.kind === "paint") {
    cell.material = tool.material ?? "sand";
    return cell;
  }
  delete cell.freeLevel;
  if (tool.kind === "raise" || tool.kind === "mountain" || tool.kind === "peninsula")
    cell.elevation =
      tool.kind === "peninsula"
        ? Math.max(0.25, cell.elevation + amount)
        : clip(cell.elevation + (tool.kind === "mountain" ? 2 : 1) * amount, -12, 24);
  else if (tool.kind === "lower" || tool.kind === "canyon" || tool.kind === "valley")
    cell.elevation = Math.max(-12, cell.elevation - amount * (tool.kind === "canyon" ? 2 : 1));
  else if (tool.kind === "smooth") {
    const near = DIRECTIONS.map(([dx, dz]) => getTerrainCell(state, p.gx + dx, p.gz + dz).elevation);
    cell.elevation = round((cell.elevation + near.reduce((a, b) => a + b, 0)) / 5);
  } else if (tool.kind === "flatten") {
    cell.elevation = round(tool.targetElevation ?? cell.elevation);
  } else if (tool.kind === "sharpen") {
    const near = DIRECTIONS.map(([dx, dz]) => getTerrainCell(state, p.gx + dx, p.gz + dz).elevation);
    const avg = near.reduce((a, b) => a + b, 0) / near.length;
    cell.elevation = round(clip(cell.elevation + (cell.elevation - avg) * 0.75, -12, 24));
  } else {
    cell.waterLevel =
      tool.waterLevel ??
      (tool.kind === "bay" ? SEA : cell.depth > 0 ? cell.waterLevel : Math.max(SEA, cell.elevation - 0.3));
    cell.elevation = cell.waterLevel - depth;
    cell.water = tool.kind === "bay" ? "salt" : "fresh";
    cell.form =
      tool.kind === "bay"
        ? "bay"
        : tool.kind === "pond" || tool.kind === "lake"
          ? "lake"
          : tool.kind === "spring"
            ? "spring"
            : tool.kind === "canal"
              ? "canal"
              : "river";
    cell.source = tool.kind === "spring" ? (tool.flow ?? 12) : tool.kind === "river" ? (tool.flow ?? 4) : 0;
    cell.material = tool.kind === "canal" ? "clay" : "sand";
  }
  if (
    (tool.kind === "lower" || tool.kind === "valley") &&
    cell.water === "dry" &&
    cell.elevation < SEA &&
    DIRECTIONS.some(([dx, dz]) => getTerrainCell(state, p.gx + dx, p.gz + dz).water === "salt")
  ) {
    cell.water = "salt";
    cell.waterLevel = SEA;
  }
  if (tool.kind === "lower" || tool.kind === "canyon" || tool.kind === "valley") cell.excavated = true;
  if (tool.kind === "canyon") {
    cell.form = "canyon";
    cell.water = "dry";
    cell.material = "rock";
    cell.source = 0;
  }
  if (tool.kind === "mountain") {
    cell.form = "bank";
    cell.material = cell.elevation > 7 ? "snow" : "rock";
  }
  if (tool.kind === "peninsula") {
    cell.form = "bank";
    cell.material = tool.material ?? "sand";
    cell.water = "dry";
  }
  cell.depth = cell.water === "dry" ? 0 : round(Math.max(0, cell.waterLevel - cell.elevation));
  if (cell.depth === 0) {
    cell.water = "dry";
    cell.source = 0;
  }
  cell.kind = cell.depth > 0.65 ? "water" : cell.depth > 0 ? "coast" : "land";
  return cell;
}
const surfaceAt = (state: GameState, x: number, z: number) => {
  const c = getTerrainCell(state, x, z);
  return c.depth ? c.waterLevel : c.elevation;
};
export const conduitHeight = (state: GameState, p: GridPoint, tool: InfrastructureTool) =>
  Math.max(0, surfaceAt(state, p.gx, p.gz)) + (tool.height ?? 3);
/** Fall per tile along a run. Real aqueducts drop gently so the water keeps moving. */
export const CONDUIT_GRADE = 0.04;
export function conduitLevel(duct?: Conduit): AqueductLevel {
  const level = duct?.upgradeLevel;
  return level && level >= 1 && level <= 5 ? level : 1;
}

export const AQUEDUCT_OUTLETS = ["auto", "north", "east", "south", "west", "cap"] as const;
export const CONDUIT_CLEARANCE = 1.4;
export const AQUEDUCT_BRIDGE_CLEARANCE = 0.801;
const AQUEDUCT_EDGE_GAP = 0.75;
const heightPrecision = (value: number) => Math.round(value * 1000) / 1000;
const conduitCoords = (key: string) => key.split(",").map(Number) as [number, number];

/** A legacy segment accepts any adjacent legacy arm; an explicit segment only accepts a reciprocal port. */
export function aqueductPorts(ducts: Readonly<Record<string, Conduit>>, gx: number, gz: number): number {
  const segment = ducts[tileKey(gx, gz)];
  if (!segment) return 0;
  let ports = 0;
  DIRECTIONS.forEach(([dx, dz], direction) => {
    const neighbor = ducts[tileKey(gx + dx, gz + dz)];
    if (!neighbor || ((segment.ports ?? 15) & (1 << direction)) === 0 ||
      ((neighbor.ports ?? 15) & (1 << ((direction + 2) % 4))) === 0) return;
    ports |= 1 << direction;
  });
  return ports;
}

export function aqueductRoutePoints(input: readonly GridPoint[], anchor?: GridPoint): GridPoint[] {
  const supplied = input.map(({ gx, gz }) => ({ gx, gz }));
  if (anchor && supplied.length && tileKey(anchor.gx, anchor.gz) !== tileKey(supplied[0].gx, supplied[0].gz))
    supplied.unshift({ gx: anchor.gx, gz: anchor.gz });
  return interpolate(supplied, false);
}

interface AqueductClearance {
  minimum: number;
  maximum: number;
  bridge: boolean;
}

function aqueductClearance(state: GameState, gx: number, gz: number, minimumRise = CONDUIT_CLEARANCE): AqueductClearance {
  const ground = Math.max(0, surfaceAt(state, gx, gz));
  const span = state.infrastructure?.spans[tileKey(gx, gz)];
  const floor = span ? span.deck + AQUEDUCT_BRIDGE_CLEARANCE : -Infinity;
  return {
    minimum: Math.max(ground + minimumRise, floor),
    maximum: ground + AQUEDUCT_RISE.max,
    bridge: floor > ground + minimumRise,
  };
}

function aqueductHeightProblem(state: GameState, gx: number, gz: number, height: number, minimumRise?: number): string {
  const clearance = aqueductClearance(state,gx,gz,minimumRise);
  if (height + 0.0001 < clearance.minimum)
    return clearance.bridge ? "Raise the aqueduct to clear this bridge." : "The channel needs more clearance above the ground.";
  if (height - 0.0001 > clearance.maximum)
    return "The channel exceeds the maximum support height.";
  if (voxelArchClearance(state, gx, gz, height) < 0.9) return "The channel would intersect a rock arch.";
  return "";
}

export function validAqueductConnection(role: AqueductConnectionRole, value: unknown): value is AqueductConnectionSetting {
  if (value === "auto" || value === "closed") return true;
  if (value === "cap") return role === "discharge";
  if (!value || typeof value !== "object") return false;
  const {kind, side, id} = value as {kind?: unknown; side?: unknown; id?: unknown};
  if (side !== -1 && side !== 0 && side !== 1 && side !== 2 && side !== 3) return false;
  return kind === "facility" ? typeof id === "string" && id.length > 0 && id.length <= 100 :
    kind === "water" || (role === "intake" ? kind === "tile" : kind === "spill");
}

export function validAqueductRouteConnection(role: AqueductConnectionRole, value: unknown): value is AqueductRouteConnection {
  if (!value || typeof value !== "object") return false;
  const {end, setting} = value as Partial<AqueductRouteConnection>;
  return (end === "start" || end === "finish") && validAqueductConnection(role, setting);
}

function withAqueductConnection(duct: Conduit, role: AqueductConnectionRole, setting: AqueductConnectionSetting): Conduit {
  const next = {...duct};
  if (role === "discharge") next.outlet = setting === "cap" ? "cap" : "auto";
  if (setting === "auto" || setting === "cap") delete next[role];
  else if (setting === "closed") next[role] = setting;
  else {
    const {side} = setting;
    next[role] = setting.kind === "facility" ? {kind: "facility", side, id: setting.id} : {kind: setting.kind, side};
  }
  return next;
}

export function aqueductConnectionPoint(point: GridPoint, side: AqueductSide): GridPoint {
  const [dx, dz] = hydraulicSides[side + 1];
  return {gx: point.gx + dx, gz: point.gz + dz};
}

function aqueductConnectionProblem(point: GridPoint, duct: Conduit): string {
  for (const role of ["intake", "discharge"] as const) {
    const connection = duct[role];
    if (!connection || typeof connection !== "object") continue;
    if (!validAqueductConnection(role, connection)) return "Choose a valid connection.";
    const {gx, gz} = aqueductConnectionPoint(point, connection.side);
    if (!inBounds(gx, gz)) return "Choose a connection inside the map.";
  }
  if (typeof duct.intake === "object" && typeof duct.discharge === "object" && duct.intake.side === duct.discharge.side)
    return "Choose separate sides for the intake and outlet.";
  return "";
}

function aqueductDestinationHeight(state: GameState, point: GridPoint, connection: AqueductConnection) {
  const target = aqueductConnectionPoint(point, connection.side);
  const cell = getTerrainCell(state, target.gx, target.gz);
  return cell.depth > 0.15 ? cell.waterLevel : cell.elevation;
}

/** A downhill profile that preserves the preferred elevation where clearance and head allow it. */
function gravityProfile(state: GameState, points: GridPoint[], head: number, destination: number, preferred: number,
  bounds?: (point: GridPoint) => Pick<AqueductClearance, "minimum" | "maximum">): number[] | undefined {
  const limits = points.map(point => bounds?.(point) ?? aqueductClearance(state, point.gx, point.gz));
  const heights = limits.map(limit => limit.minimum);
  const end = heights.length - 1;
  heights[end] = Math.max(heights[end], destination);
  for (let index = end - 1; index >= 0; index--) {
    heights[index] = Math.max(heights[index], heights[index + 1] + CONDUIT_GRADE);
    limits[index].maximum = Math.min(limits[index].maximum, limits[index + 1].maximum + AQUEDUCT_EDGE_GAP);
  }
  if (heights[0] > head + EPS) return;
  heights[0] = Math.max(heights[0], Math.min(head, preferred, limits[0].maximum));
  for (let index = 1; index <= end; index++) {
    const upper = heights[index - 1] - CONDUIT_GRADE;
    const preferred = Math.min(upper, limits[index].maximum);
    heights[index] = Math.max(heights[index], preferred, heights[index - 1] - AQUEDUCT_EDGE_GAP);
  }
  if (heights.some((height, index) => height > limits[index].maximum + EPS)) return;
  const profile = heights.map(heightPrecision);
  if (points.some(({gx, gz}, index) => aqueductHeightProblem(state, gx, gz, profile[index]))) return;
  return profile;
}

/** Stable channel heights. An extension takes its datum from the chosen segment, never incidental adjacency. */
export function conduitProfile(
  state: GameState, points: GridPoint[], tool: InfrastructureTool, occupancy?: Map<string, PlacedElement>,
): number[] {
  if (!points.length) return [];
  if (!tool.level) return points.map(p => conduitHeight(state, p, tool));
  const ducts = state.infrastructure?.conduits ?? {};
  const first = points[0];
  const startingTile = ducts[tileKey(first.gx, first.gz)];
  const chooseIntake = !startingTile && !tool.aqueductAnchor && tool.height === undefined;
  const readIntakes = chooseIntake ? aqueductIntakeReader(state, occupancy) : undefined;
  const end = points.at(-1)!;
  const intake = tool.aqueductIntake;
  const outlet = tool.aqueductDischarge;
  const sourceAt = (point: GridPoint, position: AqueductRouteConnection["end"]) => {
    const setting = intake?.end === position ? intake.setting : undefined;
    if (setting === "closed" || (typeof intake?.setting === "object" && intake.end !== position)) return -Infinity;
    const chosen = typeof setting === "object" ? setting : undefined;
    return readIntakes?.(point.gx, point.gz, chosen).find(candidate => candidate.rate > 0)?.head ?? -Infinity;
  };
  const sourceAtStart = sourceAt(first, "start"), sourceAtEnd = sourceAt(end, "finish");
  const reverse = !startingTile && !tool.aqueductAnchor && (typeof intake?.setting === "object" ? intake.end === "finish" :
    typeof outlet?.setting === "object" ? outlet.end === "start" : sourceAtEnd > sourceAtStart);
  const route = reverse ? [...points].reverse() : points;
  const startGround = Math.max(0, surfaceAt(state, route[0].gx, route[0].gz));
  const naturalHead = reverse ? sourceAtEnd : sourceAtStart;
  let start = startingTile && (tool.aqueductAnchor || tool.height === undefined)
    ? startingTile.height
    : startGround + (tool.height ?? 3);
  if (!startingTile && tool.height === undefined && naturalHead > -Infinity) start = Math.min(start, naturalHead - 0.05);
  if (chooseIntake && (typeof intake?.setting === "object" || typeof outlet?.setting === "object") &&
      !points.some(point => ducts[tileKey(point.gx, point.gz)])) {
    const atEnd = outlet?.end === (reverse ? "start" : "finish");
    const destination = atEnd && typeof outlet.setting === "object" ? aqueductDestinationHeight(state, route.at(-1)!, outlet.setting) : -Infinity;
    const profile = gravityProfile(state, route, naturalHead === -Infinity ? Infinity : naturalHead, destination, start);
    if (profile) return reverse ? profile.reverse() : profile;
  }
  if (!startingTile && tool.height === undefined) {
    for (const [index, p] of route.entries()) {
      const clearance = aqueductClearance(state, p.gx, p.gz);
      start = Math.max(start, clearance.minimum + index * CONDUIT_GRADE);
    }
  }
  const heights = route.map((_, index) => heightPrecision(start - index * CONDUIT_GRADE));
  return reverse ? heights.reverse() : heights;
}

function planAqueductRoute(state: GameState, tool: InfrastructureTool, input: GridPoint[]): WorksPreview {
  const ducts = state.infrastructure?.conduits ?? {};
  const anchor = tool.aqueductAnchor;
  const anchorKey = anchor && tileKey(anchor.gx, anchor.gz);
  const fail = (reason: string, points: GridPoint[] = input): WorksPreview =>
    ({ valid: false, reason, cost: 0, points, affected: [] });
  if (anchor && (!inBounds(anchor.gx, anchor.gz) || !ducts[anchorKey!]))
    return fail("The extension point changed. Select the aqueduct again.");
  if (anchor && !isAqueductEndpoint(ducts,anchor.gx,anchor.gz))
    return fail("Choose an endpoint to extend this aqueduct.");
  if (anchor && Math.abs(input[0].gx - anchor.gx) + Math.abs(input[0].gz - anchor.gz) > 1)
    return fail("Start on or beside the selected aqueduct segment.");
  const level = tool.upgradeLevel ?? 1;
  if (!Number.isInteger(level) || level < 1 || level > 5)
    return fail("Choose an aqueduct level from 1 to 5.");
  if (level > 1 && state.mode !== "god") return fail("Build at Level 1, then upgrade the aqueduct.");
  if (tool.height !== undefined && (!Number.isFinite(tool.height) || tool.height < 0.25 || tool.height > AQUEDUCT_RISE.max))
    return fail("Choose a support height between 0.25 m and 12 m.");
  if (tool.style !== undefined && (!Number.isInteger(tool.style) || tool.style < 0 || tool.style > 3))
    return fail("Choose one of the four stone finishes.");
  if (tool.outlet !== undefined && !AQUEDUCT_OUTLETS.includes(tool.outlet)) return fail("Choose a valid outlet.");
  if (tool.aqueductIntake !== undefined && !validAqueductRouteConnection("intake", tool.aqueductIntake))
    return fail("Choose a valid intake.");
  if (tool.aqueductDischarge !== undefined && !validAqueductRouteConnection("discharge", tool.aqueductDischarge))
    return fail("Choose a valid outlet.");
  const route = aqueductRoutePoints(input, anchor);
  const points = [...new Map(route.map(p => [tileKey(p.gx, p.gz), p])).values()];
  const occupancy = buildOccupancyMap(state.elements);
  const heights = conduitProfile(state, points, tool, occupancy);
  const change = new Map<string, Conduit>();
  const affected = new Set<string>();
  const last = route.at(-1)!;
  const lastKey = tileKey(last.gx, last.gz);
  const startKey = tileKey(route[0].gx, route[0].gz);
  const connectionKey = (choice: AqueductRouteConnection) => choice.end === "start" ? startKey : lastKey;
  for (const [index,p] of points.entries()) {
    const key = tileKey(p.gx, p.gz);
    const old = ducts[key];
    const preserve = old && (Boolean(anchor) || tool.height === undefined);
    const height = preserve ? old.height : heights[index];
    if (!old || height !== old.height) {
      const element = occupancy.get(key);
      const def = element && ELEMENT_BY_ID[element.defId];
      if (!aqueductAllowsSite(def))
        return fail("Aqueducts arch over roads, rails, water and parks, but not over buildings.", points);
      const minimumRise = tool.level || def?.isNetwork ? CONDUIT_CLEARANCE : 0.25;
      const reason = aqueductHeightProblem(state,p.gx,p.gz,height,minimumRise);
      if (reason) return fail(reason, points);
      if (element) affected.add(element.id);
    }
    let next: Conduit = {
      ...old,
      height,
      outlet: (anchor && old ? old.outlet : key === lastKey ? tool.outlet ?? old?.outlet : old?.outlet) ?? "auto",
      style: (anchor && old ? old.style : tool.style ?? old?.style ?? (anchorKey ? ducts[anchorKey]?.style : undefined)) ?? 0,
      ports: old ? aqueductPorts(ducts,p.gx,p.gz) : 0,
      upgradeLevel: old ? conduitLevel(old) : level,
    };
    if (tool.aqueductIntake && key === connectionKey(tool.aqueductIntake))
      next = withAqueductConnection(next, "intake", tool.aqueductIntake.setting);
    if (tool.aqueductDischarge && key === connectionKey(tool.aqueductDischarge))
      next = withAqueductConnection(next, "discharge", tool.aqueductDischarge.setting);
    const connectionProblem = aqueductConnectionProblem(p, next);
    if (connectionProblem) return fail(connectionProblem, points);
    change.set(key, next);
  }
  for (let index = 1; index < route.length; index++) {
    const a = route[index - 1], b = route[index];
    const from = tileKey(a.gx, a.gz), to = tileKey(b.gx, b.gz);
    const dir = DIRECTIONS.findIndex(([x,z]) => a.gx+x===b.gx && a.gz+z===b.gz);
    if (dir < 0) continue;
    const left = change.get(from)!;
    const right = change.get(to)!;
    const wasConnected = Boolean((left.ports ?? 0) & (1 << dir));
    if (!wasConnected && (ducts[from] || ducts[to]) && Math.abs(left.height-right.height)>AQUEDUCT_EDGE_GAP)
      return fail("The channels are at different heights. Align them before joining.", points);
    left.ports = (left.ports ?? 0) | (1 << dir);
    right.ports = (right.ports ?? 0) | (1 << ((dir+2)%4));
  }
  const newTiles = points.filter(p => !ducts[tileKey(p.gx,p.gz)]).length;
  const cost = buildingCharges(state) ? AQUEDUCT_TILE_COST * newTiles * level : 0;
  const valid = cost <= state.money;
  return {
    valid,
    reason: valid ? "" : "Insufficient treasury for this project.",
    cost,
    points,
    affected: [...affected],
    aqueduct: {
      newTiles,
      reusedTiles: points.length-newTiles,
      upgradeLevel: level,
      heights: points.map(p=>change.get(tileKey(p.gx,p.gz))!.height),
      ports: points.map(p=>change.get(tileKey(p.gx,p.gz))!.ports!),
      changes: change,
      route,
    },
  };
}

/** Water a flowing aqueduct tile adds to the city's supply (about one legacy three-tile aqueduct per three tiles). */
export const CONDUIT_WATER = 64;

/**
 * Older islands (and older helpers) placed aqueducts as stand-alone 2×1 or 3×1 blocks on a grass pad. Turn
 * each one into traced aqueduct tiles at a level height, so it can join new runs and arch over roads.
 */
export function migrateLegacyAqueducts(state: GameState): boolean {
  const legacy = state.elements.filter((e) => e.defId === "aqueduct");
  if (!legacy.length) return false;
  const i = ensureInfrastructure(state);
  for (const e of legacy) {
    const tiles: GridPoint[] = [];
    for (let x = e.gx; x < e.gx + e.spanX; x++) for (let z = e.gz; z < e.gz + e.spanZ; z++) tiles.push({ gx: x, gz: z });
    const top = Math.max(...tiles.map((t) => Math.max(0, surfaceAt(state, t.gx, t.gz))));
    for (const t of tiles) {
      const k = tileKey(t.gx, t.gz);
      if (!i.conduits[k]) i.conduits[k] = { height: Math.round((top + 2 + 0.25 * Math.min(4, e.level - 1)) * 1000) / 1000, outlet: "auto", style: (e.variant ?? 0) % 4, upgradeLevel: clip(e.level,1,5) as AqueductLevel };
    }
  }
  const gone = new Set(legacy.map((e) => e.id));
  state.elements = state.elements.filter((e) => !gone.has(e.id));
  changed(i);
  return true;
}
/** End-point elevations are shared by the bridge builder and its construction ghost. */
export function bridgeGrade(state: GameState, points: GridPoint[], rise: number) {
  const first = points[0],
    last = points.at(-1)!;
  const startBank = surfaceAt(state, first.gx, first.gz),
    endBank = surfaceAt(state, last.gx, last.gz);
  const deck = Math.max(startBank, endBank) + rise;
  const ramps = Math.max(1, Math.min(Math.ceil(rise / 2), Math.floor((points.length - 1) / 2)));
  const heightAt = (n: number) =>
    n < ramps
      ? startBank + ((deck - startBank) * n) / ramps
      : n > points.length - ramps
        ? endBank + ((deck - endBank) * (points.length - n)) / ramps
        : deck;
  return { deck, ramps, heightAt };
}
function capture(i: Infrastructure, key: string): Change {
  return {
    key,
    cell: i.cells[key] && { ...i.cells[key] },
    voxel: cloneVoxelPatch(i.voxels?.[key]),
    span: i.spans[key] && { ...i.spans[key] },
    conduit: i.conduits[key] && { ...i.conduits[key] },
    street: i.streets[key] && { ...i.streets[key] },
    outdoor: i.outdoors?.[key] ?? null,
  };
}
function restore(i: Infrastructure, c: Change) {
  for (const [table, value] of [
    [i.cells, c.cell],
    [i.spans, c.span],
    [i.conduits, c.conduit],
    [i.streets, c.street],
  ] as const)
    if (value) table[c.key] = structuredClone(value) as never;
    else delete table[c.key];
  if (c.voxel) {
    i.voxels ??= {};
    i.voxels[c.key] = cloneVoxelPatch(c.voxel)!;
  } else if (i.voxels) {
    delete i.voxels[c.key];
  }
  if (c.outdoor) (i.outdoors ??= {})[c.key] = c.outdoor;
  else if (c.outdoor === null && i.outdoors) delete i.outdoors[c.key];
}
function networkPiece(id: string, p: GridPoint, uid: string): PlacedElement {
  return {
    id: uid,
    defId: id,
    ...p,
    level: 1,
    variant: 0,
    rotation: 0,
    spanX: 1,
    spanZ: 1,
    connected: true,
    hasPoliceCover: false,
    hasFireCover: false,
    nuisancePenalty: 0,
    maintTimerSec: 0,
    disrepair: false,
    onFire: false,
    animKind: "place",
    animProgress: 0,
  };
}
/** An excavated outlet accepts real stored volume. Grade barriers and occupied lots stop a spill. */
function fillExcavations(state: GameState, before: Map<string, Change>) {
  const i = ensureInfrastructure(state),
    seen = new Set<string>();
  for (const [start, wet] of Object.entries(i.cells)) {
    if (seen.has(start) || wet.water !== "fresh" || wet.gate === "closed" || !wet.depth) continue;
    const queue = [start],
      dry = new Set<string>();
    seen.add(start);
    let volume = 0,
      top = wet.waterLevel,
      source = false;
    for (let n = 0; n < queue.length; n++) {
      const k = queue[n],
        cell = i.cells[k],
        [x, z] = k.split(",").map(Number);
      volume += cell.depth;
      source ||= cell.source > 0;
      if (cell.depth) top = Math.min(top, cell.waterLevel);
      for (const [dx, dz] of DIRECTIONS) {
        const nx = x + dx,
          nz = z + dz,
          nk = tileKey(nx, nz),
          next = i.cells[nk];
        if (seen.has(nk) || !next || next.gate === "closed") continue;
        const samePool = next.water === "fresh" && next.depth > 0 && Math.abs(next.waterLevel - top) < 0.1;
        const building = at(state.elements, nx, nz);
        const accepts =
          !next.depth &&
          next.excavated &&
          next.elevation + 0.08 < top &&
          (!building || building.overWater || building.sculptsTerrain);
        if (!samePool && !accepts) continue;
        if (accepts) dry.add(nk);
        seen.add(nk);
        queue.push(nk);
      }
    }
    if (!dry.size) continue;
    let low = Math.min(...queue.map((k) => i.cells[k].elevation)),
      high = top;
    if (!source)
      for (let step = 0; step < 22; step++) {
        const test = (low + high) / 2,
          retained = queue.reduce((sum, k) => sum + Math.max(0, test - i.cells[k].elevation), 0);
        if (retained > volume) high = test;
        else low = test;
      }
    const level = source ? top : round((low + high) / 2);
    for (const k of queue) {
      const c = i.cells[k],
        depth = round(Math.max(0, level - c.elevation));
      if (!depth && !c.depth) continue;
      if (!before.has(k)) before.set(k, capture(i, k));
      i.cells[k] = {
        ...c,
        depth,
        waterLevel: level,
        water: depth ? "fresh" : "dry",
        kind: depth > 0.65 ? "water" : depth ? "coast" : "land",
      };
      const [gx, gz] = k.split(",").map(Number);
      syncVoxelPatchWaterFromCell(state, gx, gz, i.cells[k], { level, water: "fresh" });
    }
  }
}
/** Use the shared 0.25m edge for shallow natural shore water a tile's centre can miss. */
function naturalTideAlongEdge(state: GameState, gx: number, gz: number, dx: number, dz: number): boolean {
  if (getTerrainCell(state, gx, gz).depth > 0.1) return true;
  const x = gx * VOXELS_PER_TILE + (dx < 0 ? VOXELS_PER_TILE - 1 : 0);
  const z = gz * VOXELS_PER_TILE + (dz < 0 ? VOXELS_PER_TILE - 1 : 0);
  for (let edge = 0; edge < VOXELS_PER_TILE; edge++) {
    const column = sampleVoxelColumn(state, x + (dz ? edge : 0), z + (dx ? edge : 0));
    if (column.water === "salt" && column.depth > 0.02) return true;
  }
  return false;
}

function accountCoastalWater(state: GameState, before: Map<string, Change>) {
  fillExcavations(state, before);
  const i = ensureInfrastructure(state),
    seen = new Set<string>();
  const retained = new Map<string, number>();
  for (const [k, c] of Object.entries(i.cells))
    if (c.gate === "closed" && c.gateKind === "dam") {
      const [x, z] = k.split(",").map(Number),
        [dx, dz] = DIRECTIONS[c.flowDir ?? 2];
      retained.set(tileKey(x - dx, z - dz), c.waterLevel + (c.gateHead ?? 1));
    }
  for (const [start, first] of Object.entries(i.cells)) {
    if (seen.has(start) || !first.depth || first.gate === "closed") continue;
    const queue = [start];
    const seaEdges: string[] = [];
    seen.add(start);
    let ocean = false,
      lowestBank = Infinity,
      level = first.freeLevel ?? first.waterLevel,
      impounded = -Infinity;
    for (let n = 0; n < queue.length; n++) {
      const [x, z] = queue[n].split(",").map(Number),
        c = i.cells[queue[n]];
      level = Math.min(level, c.freeLevel ?? c.waterLevel);
      impounded = Math.max(impounded, retained.get(queue[n]) ?? -Infinity);
      for (const [dx, dz] of DIRECTIONS) {
        const k = tileKey(x + dx, z + dz),
          nb = i.cells[k];
        if (nb?.depth && nb.gate !== "closed" && !seen.has(k)) {
          seen.add(k);
          queue.push(k);
        } else if (!nb && naturalTideAlongEdge(state, x + dx, z + dz, dx, dz)) {
          ocean = true;
          seaEdges.push(queue[n]);
        } else if (!nb || !nb.depth) {
          lowestBank = Math.min(lowestBank, (nb ?? getTerrainCell(state, x + dx, z + dz)).elevation);
        }
      }
    }
    const brackish = new Set(seaEdges);
    let frontier = [...brackish];
    // Salt reaches the mouth. Flowing fresh branches upstream retain their own surface and source.
    if (ocean) {
      for (let step = 0; step < 2; step++) {
        const next: string[] = [];
        for (const k of frontier) {
          const [x, z] = k.split(",").map(Number);
          for (const [dx, dz] of DIRECTIONS) {
            const nk = tileKey(x + dx, z + dz);
            if (i.cells[nk]?.depth && !brackish.has(nk)) {
              brackish.add(nk);
              next.push(nk);
            }
          }
        }
        frontier = next;
      }
      level = SEA;
    } else if (Number.isFinite(impounded)) level = Math.max(level, Math.min(impounded, lowestBank));
    for (const k of queue) {
      const c = i.cells[k],
        natural = c.freeLevel ?? c.waterLevel,
        freeLevel = Number.isFinite(impounded) && !ocean ? natural : undefined,
        freshReach =
          (c.form === "spring" || (c.form === "river" && (c.source > 0 || c.flowDir !== undefined))) &&
          !brackish.has(k),
        localLevel = freshReach && !Number.isFinite(impounded) ? Math.max(ocean ? SEA : -Infinity, natural) : level,
        depth = round(Math.max(0, localLevel - c.elevation)),
        water = depth ? (ocean && !freshReach ? "salt" : "fresh") : "dry";
      if (c.depth === depth && c.water === water && c.waterLevel === localLevel && c.freeLevel === freeLevel) continue;
      if (!before.has(k)) before.set(k, capture(i, k));
      i.cells[k] = {
        ...c,
        depth,
        water,
        waterLevel: localLevel,
        freeLevel,
        kind: depth > 0.65 ? "water" : depth > 0 ? "coast" : "land",
      };
      const [gx, gz] = k.split(",").map(Number);
      // A flowing river keeps the fall the brush gave it, column by column; one level per tile would leave steps and dry gaps.
      if (freshReach && !Number.isFinite(impounded)) continue;
      // A shore tile averages out as dry land; its low columns still belong to this water.
      syncVoxelPatchWaterFromCell(state, gx, gz, i.cells[k], { level: localLevel, water: ocean && !freshReach ? "salt" : "fresh" });
      if (i.voxels?.[k]?.beach?.length) syncTileCellFromVoxels(state, gx, gz);
    }
  }
}
function eraseAqueductSegment(infra: Infrastructure, key: string, before: Map<string,Change>) {
  if (!infra.conduits[key]) return;
  const [gx,gz] = conduitCoords(key);
  DIRECTIONS.forEach(([dx,dz], direction) => {
    const neighborKey = tileKey(gx+dx,gz+dz);
    const neighbor = infra.conduits[neighborKey];
    if (neighbor?.ports === undefined) return;
    const ports = neighbor.ports & ~(1 << ((direction+2)%4));
    if (ports === neighbor.ports) return;
    if (!before.has(neighborKey)) before.set(neighborKey,capture(infra,neighborKey));
    infra.conduits[neighborKey] = {...neighbor,ports};
  });
  delete infra.conduits[key];
}

export function applyInfrastructureStroke(
  state: GameState,
  tool: InfrastructureTool,
  input: GridPoint[],
): WorksPreview {
  const plan = planInfrastructureStroke(state, tool, input);
  if (!plan.valid) return plan;
  if (plan.aqueduct) {
    const changes = plan.aqueduct.changes;
    const ducts = ensureInfrastructure(state).conduits;
    const entries = [...changes].filter(([key, duct]) => !sameConduit(ducts[key], duct));
    if (entries.length) recordInfrastructureEdit(state, entries.map(([key]) => key), plan.cost, () => {
      for (const [key, duct] of entries) ducts[key] = duct;
      if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Aqueduct construction");
    }, false, "Build aqueduct");
    return plan;
  }
  const i = ensureInfrastructure(state),
    before = new Map<string, Change>(),
    removed: PlacedElement[] = [],
    added: string[] = [];
  let points = plan.points;
  const selection = i.spans[tileKey(input[0].gx, input[0].gz)];
  if (
    (tool.kind === "bridge" || (tool.kind === "erase" && (tool.eraseLayer ?? "deck") === "deck")) &&
    points.length === 1 &&
    selection
  )
    points = Object.entries(i.spans)
      .filter(([, v]) => v.run === selection.run)
      .map(([k]) => {
        const [gx, gz] = k.split(",").map(Number);
        return { gx, gz };
      });
  const axis = points.every((p) => p.gz === points[0].gz) ? "x" : "z";
  const run = selection?.run ?? "cross-" + Date.now().toString(36) + "-" + tileKey(points[0].gx, points[0].gz);
  const grade = bridgeGrade(state, points, tool.height ?? 2);
  const { deck } = grade;
  const junction = tool.kind === "interchange" ? interchangePorts(input[0], tool) : undefined;
  const newCells = new Map<string, TerrainCell>();
  const replaceRoad = (p: GridPoint, id: string, force=false) => {
    const old = at(state.elements, p.gx, p.gz);
    if (old?.defId === id && !force) return old;
    if (old) {
      removed.push(old);
      state.elements = state.elements.filter((e) => e !== old);
    }
    const uid = "works-" + i.revision + "-" + tileKey(p.gx, p.gz) + "-" + Date.now().toString(36);
    const e = networkPiece(id, p, uid);
    if (old && ELEMENT_BY_ID[old.defId]?.isWaterFeature) {
      e.waterUnderlay = old;
      e.overWater = true;
    } else if (old?.waterUnderlay) {
      e.waterUnderlay = old.waterUnderlay;
      e.overWater = true;
    }
    added.push(uid);
    state.elements.push(e);
    return e;
  };
  const sculptLine = isTerrain(tool) && tool.radius ? interpolate(input, false) : [];
  const course = tool.kind === "canal" || tool.kind === "river" ? interpolate(input, false) : [];
  const gradient = new Map<string, { dir: number; level: number }>();
  let upstream = Infinity;
  for (let n = 0; n < course.length; n++) {
    const p = course[n],
      prev = course[n - 1] ?? p,
      next = course[n + 1];
    const dx = next ? next.gx - p.gx : p.gx - prev.gx,
      dz = next ? next.gz - p.gz : p.gz - prev.gz;
    const baseline = editedCell(state, p, tool).waterLevel;
    upstream = Math.min(baseline, upstream - 0.025);
    gradient.set(tileKey(p.gx, p.gz), { dir: DIRECTIONS.findIndex(([x, z]) => dx === x && dz === z), level: upstream });
  }
  const useSubVoxelBrush =
    isVoxelSculptTool(tool) &&
    (tool.precision === "voxel" ||
      typeof tool.voxelRadius === "number" ||
      input.some((pt) => typeof pt.vx === "number" && typeof pt.vz === "number") ||
      tool.kind === "flatten" ||
      tool.kind === "sharpen" ||
      tool.kind === "valley" ||
      tool.kind === "lake");

  if (useSubVoxelBrush) {
    const stroke = computeVoxelStrokeEdits(state, tool, input);
    for (const tk of stroke.touchedTiles) {
      before.set(tk, capture(i, tk));
    }
    const baseMeta: Partial<Pick<TerrainCell, "form" | "source" | "flowDir" | "excavated">> = {};
    if (tool.kind === "lower" || tool.kind === "canyon" || tool.kind === "valley") baseMeta.excavated = true;
    if (tool.kind === "spring") baseMeta.source = tool.flow ?? 12;
    else if (tool.kind === "river") baseMeta.source = tool.flow ?? 4;
    writeVoxelEditsToState(state, stroke.edits.values(), (tk) => {
      const seg = gradient.get(tk);
      if (seg && seg.dir >= 0) return { ...baseMeta, flowDir: seg.dir };
      return baseMeta;
    });
    accountCoastalWater(state, before);
    transfer(state, "treasury", "outside", plan.cost, "Public works");
    changed(i, true);
    appendTerrainEdit(state, {
      before: [...before.values()],
      after: [...before.keys()].map((k) => capture(i, k)),
      removed,
      added,
      cost: plan.cost,
    }, "Sculpt terrain");
    return plan;
  }

  points.forEach((p, j) => {
    const k = tileKey(p.gx, p.gz);
    before.set(k, capture(i, k));
    if (isTerrain(tool)) {
      let localTool = tool;
      if (sculptLine.length && ["mountain", "canyon", "valley", "raise", "lower", "smooth"].includes(tool.kind)) {
        const distance = Math.min(...sculptLine.map((q) => Math.hypot(p.gx - q.gx, p.gz - q.gz)));
        const strength = Math.max(0.12, 1 - (distance / (tool.radius! + 0.35)) ** 1.25);
        localTool = { ...tool, height: Math.max(0.25, (tool.height ?? 0.75) * strength) };
      }
      const cell = editedCell(state, p, localTool);
      if (course.length) {
        const center = gradient.has(k)
          ? p
          : course.reduce((best, q) =>
              (q.gx - p.gx) ** 2 + (q.gz - p.gz) ** 2 < (best.gx - p.gx) ** 2 + (best.gz - p.gz) ** 2 ? q : best,
            );
        const segment = gradient.get(tileKey(center.gx, center.gz))!;
        if (segment.dir >= 0) cell.flowDir = segment.dir;
        if (tool.kind === "river") {
          cell.waterLevel = segment.level;
          cell.elevation = cell.waterLevel - cell.depth;
        }
      }
      newCells.set(k, cell);
      return;
    }
    if (tool.kind === "erase") {
      const s = i.spans[k],
        el = at(state.elements, p.gx, p.gz);
      if (((tool.eraseLayer ?? "deck") === "deck" || tool.eraseLayer === "works") && s && el?.id.startsWith("works-")) {
        removed.push(el);
        state.elements = state.elements.filter((e) => e !== el);
        if (el.waterUnderlay) {
          state.elements.push(el.waterUnderlay);
          added.push(el.waterUnderlay.id);
        }
      }
      const layer = tool.eraseLayer ?? (s ? "deck" : i.conduits[k] ? "aqueduct" : "terrain");
      if (layer === "terrain") {
        delete i.cells[k];
        if (i.voxels) delete i.voxels[k];
      }
      if (layer === "works") {
        // Remove every built works layer on the tile; the ground stays as it is.
        delete i.spans[k];
        eraseAqueductSegment(i,k,before);
        delete i.streets[k];
      }
      if (layer === "deck") delete i.spans[k];
      if (layer === "aqueduct") eraseAqueductSegment(i,k,before);
      if (layer === "street") delete i.streets[k];
      return;
    }
    if (tool.kind === "street" || tool.kind === "interchange") {
      if (tool.kind === "interchange") {
        const base = input[0],
          rx = p.gx - base.gx,
          rz = p.gz - base.gz,
          rot = (tool.orientation ?? 0) % 2;
        const center = rx === 0 && rz === 0;
        const mainAxis = rot ? rx === 0 : rz === 0;
        const approach = mainAxis && Math.abs(rx + rz) === 1;
        const road = replaceRoad(p, center || approach ? "over_passes" : mainAxis ? "highways" : "roads");
        if (center) road.crossingAxis = rot ? "z" : "x";
        if (center)
          i.spans[k] = {
            run: "junction-" + k,
            shape: "truss",
            mode: "highway",
            axis: rot ? "z" : "x",
            deck: 1.5,
            startHeight: 1.5,
            endHeight: 1.5,
            direction: 1,
            end: false,
            ramp: false,
            lift: "closed",
          };
      }
      const network = at(state.elements, p.gx, p.gz);
      const laneRange =
        network?.defId === "freeways"
          ? [6, 8]
          : network?.defId === "highways" || network?.defId === "over_passes"
            ? [4, 6]
            : [2, 4];
      const maxLanes=Math.min(12,Math.max(laneRange[1],standardRoadLanes(network?.defId??"roads",network?.level??1)));
      const range = clip(tool.lanes ?? laneRange[0], laneRange[0],maxLanes);
      const longAxis =
        tool.kind === "interchange"
          ? undefined
          : points.length > 1
            ? points.every((q) => q.gz === points[0].gz)
              ? "x"
              : "z"
            : undefined;
      i.streets[k] = {
        ...i.streets[k],
        ports: junction?.get(k)?.ports ?? i.streets[k]?.ports,
        lanes: range,
        signal:
          tool.kind === "interchange" &&
          (tool.signal ?? "auto") === "auto" &&
          DIRECTIONS.filter((_, n) => (junction?.get(k)?.ports ?? 0) & (1 << n)).length < 3
            ? "yield"
            : (tool.signal ?? "auto"),
        period: tool.period ?? 12,
        axis: longAxis,
        layout: tool.kind === "interchange" ? (tool.layout ?? "diamond") : i.streets[k]?.layout,
      };
      return;
    }
    const prev = i.spans[k];
    const direction =
      axis === "x" ? Math.sign(points.at(-1)!.gx - points[0].gx) : Math.sign(points.at(-1)!.gz - points[0].gz);
    const { ramps, heightAt: rampHeight } = grade;
    const mode = tool.mode ?? prev?.mode ?? "road",
      railType=mode==="rail" ? tool.railType??prev?.railType??(tool.shape==="arch"?"viaduct":"steel") : undefined,
      shape = railType ? railShape[railType] : tool.shape ?? prev?.shape ?? "arch";
    const id =
      mode === "foot"
        ? "walking_paths"
        : mode === "rail"
          ? "train_tracks"
          : mode === "highway"
            ? "highways"
            : mode === "freeway"
              ? "freeways"
              : "roads";
    const existing=at(state.elements,p.gx,p.gz);
    const road = replaceRoad(p,id,roadWidth(id)>1&&existing?.roadAxis!==axis);
    if(roadWidth(id)>1)road.roadAxis=axis;
    if (road.id.startsWith("works-"))
      road.overWater = !!road.waterUnderlay || getTerrainCell(state, p.gx, p.gz).depth > 0;
    i.spans[k] = {
      run,
      axis,
      mode,
      shape,
      deck,
      corridorWidth:roadWidth(id)>1?roadWidth(id):undefined,
      tier: Math.min(mode==="foot"||mode==="rail"?5:11,prev?.tier??1),
      railType,
      startHeight: rampHeight(j),
      endHeight: rampHeight(j + 1),
      direction: direction || 1,
      end: j < ramps || j >= points.length - ramps,
      ramp: j < ramps || j >= points.length - ramps,
      lift: tool.lift ?? "auto",
    };
    if(i.spans[k].tier!>1)road.level=Math.min(getMaxElementLevel(id),i.spans[k].tier!);
  });
  for (const [k, c] of newCells) {
    i.cells[k] = c;
    if (tool.kind !== "lock" && tool.kind !== "dam") {
      const [gx, gz] = k.split(",").map(Number);
      fillTileVoxelsFromCell(state, gx, gz, c);
    }
  }
  if (newCells.size || tool.kind === "erase") accountCoastalWater(state, before);
  transfer(state, "treasury", "outside", plan.cost, "Public works");
  changed(i, newCells.size > 0 || tool.kind === "erase");
  appendTerrainEdit(state, {
    before: [...before.values()],
    after: [...before.keys()].map((k) => capture(i, k)),
    removed,
    added,
    cost: plan.cost,
  }, tool.kind === "erase" ? "Remove works" : tool.kind === "bridge" ? "Build bridge" : "Edit public works");
  return plan;
}

export function aqueductUndoTiles(stroke: UndoStroke | undefined): string[] {
  if (!stroke) return [];
  const after = new Map(stroke.after.map(change => [change.key, change.conduit]));
  return stroke.before.filter(change => !sameConduit(change.conduit, after.get(change.key))).map(change => change.key);
}
/** Once a building or crossing occupies the corridor, history cannot restore a conflicting conduit. */
function canRestoreAqueducts(
  state: GameState, elements: PlacedElement[], previous: Change[], target: Change[],
): boolean {
  const previousByKey = new Map(previous.map(change=>[change.key,change]));
  const restored = target.filter(change => change.conduit && previousByKey.get(change.key)?.conduit?.height !== change.conduit.height);
  if (!restored.length) return true;
  const infra = state.infrastructure!;
  const snapshot: GameState = {
    ...state,
    elements,
    infrastructure: { ...infra, cells: {...infra.cells}, spans: {...infra.spans}, voxels: {...infra.voxels} },
  };
  for (const change of target) {
    const copy = snapshot.infrastructure!;
    if (change.cell) copy.cells[change.key] = change.cell;
    else delete copy.cells[change.key];
    if (change.voxel) copy.voxels![change.key] = change.voxel;
    else delete copy.voxels![change.key];
    const originalSpan = previousByKey.get(change.key)?.span;
    if (JSON.stringify(change.span) !== JSON.stringify(originalSpan)) {
      if (change.span) copy.spans[change.key] = change.span;
      else delete copy.spans[change.key];
    }
  }
  const occupancy = buildOccupancyMap(elements);
  return restored.every(change => {
    const [gx,gz] = conduitCoords(change.key);
    const def = ELEMENT_BY_ID[occupancy.get(change.key)?.defId ?? ""];
    if (!aqueductAllowsSite(def)) return false;
    return !aqueductHeightProblem(snapshot,gx,gz,change.conduit!.height,def?.isNetwork ? CONDUIT_CLEARANCE : 0.25);
  });
}

export function undoInfrastructure(state: GameState): boolean {
  const i = state.infrastructure,
    edit = i?.undo.at(-1);
  if (!i || !edit) return false;
  const ids = new Set(edit.added);
  if (edit.added.some((id) => !state.elements.some((e) => e.id === id))) return false;
  const rest = state.elements.filter((e) => !ids.has(e.id));
  if (edit.removed.some((e) => at(rest, e.gx, e.gz))) return false;
  const after = new Map(edit.after.map((c) => [c.key, c]));
  if (
    edit.before.some((c) => {
      const [x, z] = c.key.split(",").map(Number);
      const e = at(rest, x, z);
      return (
        !!e &&
        !ELEMENT_BY_ID[e.defId]?.isNetwork &&
        !ELEMENT_BY_ID[e.defId]?.passiveNature &&
        JSON.stringify(c.cell) !== JSON.stringify(after.get(c.key)?.cell)
      );
    })
  )
    return false;
  const restoredElements = [...rest, ...structuredClone(edit.removed)];
  if (!canRestoreAqueducts(state,restoredElements,edit.after,edit.before)) return false;
  state.elements = restoredElements;
  for (const c of edit.before) restore(i, c);
  transfer(state, "outside", "treasury", edit.cost, "Public works refund");
  i.undo.pop();
  // Pure ground and works edits can be redone; edits that placed or removed buildings cannot.
  if (!edit.added.length && !edit.removed.length) (i.redo ??= []).push(edit);
  changed(i, edit.coastlineChanged ?? true);
  return true;
}

export function canRedoInfrastructure(state: GameState): boolean {
  return Boolean(state.infrastructure?.redo?.length);
}

export function redoInfrastructure(state: GameState): boolean {
  const i = state.infrastructure,
    edit = i?.redo?.at(-1);
  if (!i || !edit) return false;
  if (edit.cost > 0 && edit.cost > state.money) return false;
  if (!canRestoreAqueducts(state,state.elements,edit.before,edit.after)) return false;
  for (const c of edit.after) restore(i, c);
  transfer(state, "treasury", "outside", edit.cost, "Public works");
  i.redo!.pop();
  i.undo.push({...edit, order: nextIslandEditOrder(state)});
  if (i.undo.length > UNDO_DEPTH) i.undo.shift();
  changed(i, edit.coastlineChanged ?? true);
  return true;
}

/** How many ground and works edits can be undone. */
export const UNDO_DEPTH = 50;

function appendTerrainEdit(state: GameState, edit: UndoStroke, label: string) {
  if (!edit.before.length && !edit.removed.length && !edit.added.length) return;
  const i = ensureInfrastructure(state);
  i.undo.push({...edit, label, order: nextIslandEditOrder(state)});
  if (i.undo.length > UNDO_DEPTH) i.undo.shift();
  i.redo = [];
}

/** Record a finished edit made by `fn`, capturing the given tiles before and after. */
export function recordInfrastructureEdit(
  state: GameState, keys: Iterable<string>, cost: number, fn: () => void, coastlineChanged = true, label = "Edit public works",
): void {
  const i = ensureInfrastructure(state);
  const before = [...new Set(keys)].map((k) => capture(i, k));
  fn();
  appendTerrainEdit(state, { before, after: before.map((c) => capture(i, c.key)), removed: [], added: [], cost, coastlineChanged }, label);
  changed(i, coastlineChanged);
}

// ---------- Live sculpting ----------

/** The price of sculpting one tile with this tool, as charged by a classic stroke. */
export const sculptTileCost = (tool: InfrastructureTool) => 3 + 2 * (tool.depth ?? 1);

function sculptToolRestriction(state: GameState, tool: InfrastructureTool): string | undefined {
  const stage = toolStageAccess(state, tool);
  if (stage) return "Unlocks at Stage " + stage;
}

function sculptTileLocks(state: GameState) {
  const i = state.infrastructure;
  const occ = buildOccupancyMap(state.elements);
  return (key: string) => {
    if (i?.spans[key] || i?.conduits[key] || i?.cells[key]?.gate) return true;
    const [gx, gz] = key.split(",").map(Number);
    if (shoulderAt(gx, gz, occ)) return true;
    const el = occ.get(key);
    return Boolean(el && !ELEMENT_BY_ID[el.defId]?.passiveNature);
  };
}

/**
 * Start a brush gesture at a column, or explain why the tool can't be used here yet.
 * The session works on its own copy of the ground; nothing in `state` changes until commitSculpt.
 */
export function beginSculpt(state: GameState, tool: InfrastructureTool, vx: number, vz: number): SculptSession | { reason: string } {
  const reason = sculptToolRestriction(state, tool);
  if (reason) return { reason };
  return new SculptSession(state, tool, vx, vz, { locked: sculptTileLocks(state) });
}

export function affordableSculptTiles(state: GameState, tool: InfrastructureTool): number {
  if (!buildingCharges(state)) return Infinity;
  return Math.max(0, Math.floor(Math.floor(state.money) / sculptTileCost(tool)));
}

/** Extend the working preview only while the changed footprint fits the current treasury. */
export function dabSculpt(state: GameState, session: SculptSession, path: readonly VoxelCoord[], dt: number): SculptTile[] {
  return session.dab(path, dt, affordableSculptTiles(state, session.tool));
}

/** What a gesture has cost so far: a set price for each tile it has changed, nothing where building is free. */
export function sculptCost(state: GameState, session: SculptSession): number {
  return buildingCharges(state) ? Math.ceil(session.tileCount * sculptTileCost(session.tool)) : 0;
}

/**
 * Write a finished gesture into the city as one undo step.
 * Returns what it cost, or -1 when the gesture changed nothing.
 */
export function commitSculpt(state: GameState, session: SculptSession): number {
  if (!session.tileCount) return -1;
  const limit = affordableSculptTiles(state, session.tool);
  const restriction = sculptToolRestriction(state, session.tool);
  if (restriction || session.tileCount > limit || !session.canCommitTo(state)) {
    session.commitError = restriction ?? (session.tileCount > limit
      ? "Not enough money to finish sculpting"
      : "The ground changed while sculpting. Try again.");
    return -1;
  }
  session.settle(limit);
  const locked = sculptTileLocks(state);
  if ([...session.changedTiles].some((tile) => locked(tile.key))) {
    session.commitError = "Part of the ground is now occupied. Try again.";
    return -1;
  }
  const cost = sculptCost(state, session);
  const i = ensureInfrastructure(state);
  const edits: VoxelColumnEdit[] = [];
  const before = new Map<string, Change>();
  for (const t of session.changedTiles) {
    // A tile saved at tile resolution has no columns of its own yet: give it all of them.
    const whole = !i.voxels?.[t.key] && Boolean(i.cells[t.key]);
    const cols = session.columnsToWrite(t, whole);
    if (!cols.length) continue;
    before.set(t.key, capture(i, t.key));
    for (const { idx, col } of cols)
      edits.push({ vx: t.gx * VOXELS_PER_TILE + (idx % VOXELS_PER_TILE), vz: t.gz * VOXELS_PER_TILE + Math.floor(idx / VOXELS_PER_TILE), gx: t.gx, gz: t.gz, idx, tileKey: t.key, col });
  }
  if (!edits.length) return -1;
  const kind = session.kind;
  const base: Partial<Pick<TerrainCell, "form" | "source" | "flowDir" | "excavated">> = {};
  if (kind === "lower" || kind === "canyon" || kind === "valley") base.excavated = true;
  if (kind === "spring") base.source = session.tool.flow ?? 12;
  else if (kind === "river") base.source = session.tool.flow ?? 4;
  writeVoxelEditsToState(state, edits, (tk) => {
    const dir = session.course.get(tk);
    return dir === undefined ? base : { ...base, flowDir: dir };
  });
  accountCoastalWater(state, before);
  if (cost) transfer(state, "treasury", "outside", cost, "Public works");
  appendTerrainEdit(state, {
    before: [...before.values()],
    after: [...before.keys()].map((k) => capture(i, k)),
    removed: [],
    added: [],
    cost,
  }, "Sculpt terrain");
  changed(i, true);
  return cost;
}

/** Replay the exact accepted samples off the UI thread against a compatible committed surface. */
export function commitSculptReplay(state: GameState, replay: SculptReplay): { ok: boolean; cost?: number; reason?: string } {
  if (replay.islandId !== state.islandId || replay.terrainVersion !== state.terrainVersion || replay.mode !== state.mode ||
      replay.terrainStamp !== SculptSession.terrainStamp(state)) {
    return { ok: false, reason: "The ground changed while sculpting. Try again." };
  }
  const originalLocks = new Map(replay.locks);
  const currentLock = sculptTileLocks(state);
  const session = new SculptSession(state, replay.tool, replay.start.vx, replay.start.vz,
    { locked: key => originalLocks.get(key) ?? currentLock(key) });
  for (const { path, dt, limit } of replay.dabs) session.dab(path, dt, limit);
  const cost = commitSculpt(state, session);
  return cost >= 0 ? { ok: true, cost } : { ok: false, reason: session.commitError };
}

// ---------- Aqueduct runs ----------

/** Every conduit tile connected to (gx, gz), upstream first; null when the tile holds none. */
export function aqueductRunAt(
  state: GameState, gx: number, gz: number, scope: AqueductScope = "network",
): string[] | null {
  const ducts = state.infrastructure?.conduits;
  const anchor = tileKey(gx, gz);
  if (!ducts?.[anchor]) return null;
  if (scope === "segment") return [anchor];
  const links = (key: string) => {
    const [x, z] = conduitCoords(key);
    const mask = aqueductPorts(ducts, x, z);
    return DIRECTIONS.flatMap(([dx,dz], direction) => mask & (1 << direction) ? [tileKey(x + dx, z + dz)] : []);
  };
  const seen = new Set([anchor]);
  if (scope === "section" && links(anchor).length > 2) return [anchor];
  const queue = [anchor];
  for (let index = 0; index < queue.length; index++) {
    for (const key of links(queue[index])) {
      if (seen.has(key) || (scope === "section" && links(key).length > 2)) continue;
      seen.add(key);
      queue.push(key);
    }
  }
  return [...seen].sort((a, b) => ducts[b].height - ducts[a].height || a.localeCompare(b));
}

function isAqueductEndpoint(ducts: Readonly<Record<string,Conduit>>, gx: number, gz: number): boolean {
  const ports = aqueductPorts(ducts,gx,gz);
  return DIRECTIONS.filter((_, direction) => (ports & (1 << direction)) !== 0).length <= 1;
}

export function aqueductEndpoints(state: GameState, keys: readonly string[]): GridPoint[] {
  const ducts = state.infrastructure?.conduits;
  if (!ducts) return [];
  return keys.flatMap(key => {
    if (!ducts[key]) return [];
    const [gx,gz] = conduitCoords(key);
    return isAqueductEndpoint(ducts,gx,gz) ? [{gx,gz}] : [];
  });
}

export function aqueductSelectionFingerprint(state: GameState, keys: readonly string[]): string {
  const ducts = state.infrastructure?.conduits;
  const ordered = [...new Set(keys)].sort();
  const payload = JSON.stringify(ordered.map(key => {
    const duct = ducts?.[key];
    const payload = duct ? [key, duct.height, duct.style, duct.outlet, conduitLevel(duct), duct.ports] : [key];
    if (duct?.intake !== undefined || duct?.discharge !== undefined)
      payload.push(aqueductConnectionKey(duct.intake), aqueductConnectionKey(duct.discharge));
    return payload;
  }));
  let left = 2166136261, right = 0x85ebca77;
  for (let index = 0; index < payload.length; index++) {
    const code = payload.charCodeAt(index);
    left = Math.imul(left ^ code, 16777619);
    right = Math.imul(right ^ code, 0x9e3779b1);
  }
  return `${ordered.length}:${(left>>>0).toString(36)}:${(right>>>0).toString(36)}`;
}

export interface AqueductRunInfo {
  keys: string[];
  /** Channel height above the ground at the upstream end, metres. */
  rise: number;
  minRise: number;
  maxRise: number;
  style: number;
  styles: number[];
  upgradeLevel: AqueductLevel;
  levels: AqueductLevel[];
  outlet: Conduit["outlet"];
  flowing: boolean;
  flowingTiles: number;
  water: number;
  /** Plain-language status for the run's card. */
  status: string;
  tooHighBy: number;
}

export function aqueductRunInfo(state: GameState, keys: string[]): AqueductRunInfo {
  const ducts = state.infrastructure!.conduits;
  const top = keys[0];
  const hydro = hydraulics(state);
  let flowingTiles = 0, flow = 0, water = 0;
  let minRise = Infinity, maxRise = -Infinity, deficit = Infinity;
  let dryReason: string | undefined;
  let topRise = 0;
  for (const key of keys) {
    const [x,z] = conduitCoords(key);
    const rise = heightPrecision(ducts[key].height - Math.max(0, surfaceAt(state,x,z)));
    if (key === top) topRise = rise;
    minRise = Math.min(minRise, rise);
    maxRise = Math.max(maxRise, rise);
    const result = hydro.runs.get(key);
    if (result) {
      if (result.flow > 0) flowingTiles++;
      flow = Math.max(flow, result.flow);
      water += result.cityPotable ?? 0;
      deficit = Math.min(deficit, result.intakeShortfall ?? Infinity);
      dryReason ??= result.reason;
    }
  }
  const tooHighBy = !flowingTiles && Number.isFinite(deficit) ? Math.ceil(deficit * 4) / 4 : 0;
  const status = flowingTiles ? `Flowing · ${flow.toLocaleString(undefined, { maximumFractionDigits: 2 })}/s`
    : tooHighBy > 0 ? `Dry · too high for its source, lower it by ${tooHighBy} m`
    : `Dry · ${dryReason ?? "waiting for water"}`;
  return {
    keys,
    rise: topRise,
    minRise,
    maxRise,
    style: ducts[top].style,
    styles: [...new Set(keys.map(key=>ducts[key].style))].sort(),
    upgradeLevel: conduitLevel(ducts[top]),
    levels: [...new Set(keys.map(key=>conduitLevel(ducts[key])))].sort(),
    outlet: ducts[top].outlet,
    flowing: flowingTiles > 0,
    flowingTiles,
    water,
    status,
    tooHighBy,
  };
}

/** Lowest and highest channel rise above the ground the height controls allow. */
export const AQUEDUCT_RISE = { min: CONDUIT_CLEARANCE, max: 12 } as const;

export type AqueductEdit =
  | { kind: "shift"; delta: number }
  | { kind: "style"; style: number }
  | { kind: "level"; delta: -1 | 1 }
  | { kind: "outlet"; outlet: Conduit["outlet"] }
  | { kind: "connection"; role: AqueductConnectionRole; setting: AqueductConnectionSetting }
  | { kind: "fit" }
  | { kind: "remove" };

export interface AqueductEditPreview {
  valid: boolean;
  reason: string;
  cost: number;
  changes: ReadonlyMap<string, Conduit | undefined>;
}

function aqueductFit(state: GameState, keys: readonly string[]): { heights?: Map<string, number>; reason?: string } {
  const ducts = state.infrastructure!.conduits;
  const intakes = keys.filter(key => ducts[key].intake && typeof ducts[key].intake === "object");
  const outlets = keys.filter(key => ducts[key].discharge && typeof ducts[key].discharge === "object");
  if (intakes.length !== 1 || outlets.length !== 1) return {reason: "Set one intake and one outlet before fitting the grade."};
  const [start] = intakes, [end] = outlets;
  const queue = [start], from = new Map<string, string | undefined>([[start, undefined]]);
  const links = (key: string) => {
    const [gx, gz] = conduitCoords(key), mask = aqueductPorts(ducts, gx, gz);
    return DIRECTIONS.flatMap(([dx, dz], side) => mask & (1 << side) ? [tileKey(gx + dx, gz + dz)] : []);
  };
  for (let index = 0; index < queue.length && !from.has(end); index++) {
    const key = queue[index];
    if (ducts[key].outlet === "cap") continue;
    for (const neighbor of links(key)) {
      if (from.has(neighbor)) continue;
      from.set(neighbor, key);
      queue.push(neighbor);
    }
  }
  if (!from.has(end)) return {reason: "Connect the selected intake and outlet with an open channel."};
  const [gx, gz] = conduitCoords(start);
  const intake = ducts[start].intake as AqueductConnection, discharge = ducts[end].discharge as AqueductConnection;
  if (!validAqueductConnection("intake", intake) || !validAqueductConnection("discharge", discharge))
    return {reason: "Pick valid intake and outlet connections."};
  const options = aqueductIntakeReader(state)(gx, gz, intake);
  const active = options.find(option => option.rate > 0);
  if (!active) return {reason: options.find(option => option.reason)?.reason ?? "No water source at the selected intake."};
  const route: string[] = [];
  for (let key: string | undefined = end; key; key = from.get(key)) route.push(key);
  route.reverse();
  const path = new Set(route);
  const points = route.map(key => {
    const [gx, gz] = conduitCoords(key);
    return {gx, gz};
  });
  const destination = aqueductDestinationHeight(state, points.at(-1)!, discharge);
  const heights = gravityProfile(state, points, active.head, destination, ducts[start].height, ({gx, gz}) => {
    const key = tileKey(gx, gz), limit = aqueductClearance(state, gx, gz);
    for (const neighbor of links(key)) {
      if (path.has(neighbor)) continue;
      const gap = Math.max(AQUEDUCT_EDGE_GAP, Math.abs(ducts[key].height - ducts[neighbor].height));
      limit.minimum = Math.max(limit.minimum, ducts[neighbor].height - gap);
      limit.maximum = Math.min(limit.maximum, ducts[neighbor].height + gap);
    }
    return limit;
  });
  return heights ? {heights: new Map(route.map((key, index) => [key, heights[index]]))} :
    {reason: "This route cannot carry water downhill within its supports. Try a higher intake or lower outlet."};
}

export function aqueductConnectionKey(value: AqueductConnectionSetting | undefined): string {
  if (!value || typeof value !== "object") return value ?? "auto";
  return `${value.side}:${value.kind}:${value.kind === "facility" ? value.id : ""}`;
}

function sameConduit(a?: Conduit, b?: Conduit): boolean {
  return a === b || Boolean(a && b && a.height === b.height && a.style === b.style &&
    a.outlet === b.outlet && a.ports === b.ports && a.upgradeLevel === b.upgradeLevel &&
    aqueductConnectionKey(a.intake) === aqueductConnectionKey(b.intake) &&
    aqueductConnectionKey(a.discharge) === aqueductConnectionKey(b.discharge));
}

export function planAqueductEdit(state: GameState, keys: readonly string[], edit: AqueductEdit): AqueductEditPreview {
  const ducts = state.infrastructure?.conduits;
  const points = [...new Set(keys)];
  const fail = (reason: string, cost = 0): AqueductEditPreview => ({ valid: false, reason, cost, changes: new Map() });
  if (!ducts || !points.length || points.some(key => !ducts[key])) return fail("This aqueduct selection changed.");
  if (edit.kind === "style" && (!Number.isInteger(edit.style) || edit.style < 0 || edit.style > 3))
    return fail("Choose one of the four stone finishes.");
  if (edit.kind === "outlet" && !AQUEDUCT_OUTLETS.includes(edit.outlet)) return fail("Choose a valid outlet.");
  if (edit.kind === "connection" && (points.length !== 1 ||
      (edit.role !== "intake" && edit.role !== "discharge") || !validAqueductConnection(edit.role, edit.setting)))
    return fail("Choose a connection on one aqueduct segment.");
  if (edit.kind === "level" && edit.delta !== 1 && edit.delta !== -1) return fail("Choose a single level step.");
  if (edit.kind === "fit") {
    const [gx, gz] = conduitCoords(points[0]);
    const network = aqueductRunAt(state, gx, gz) ?? [];
    const selected = new Set(points);
    if (network.length !== points.length || network.some(key => !selected.has(key))) return fail("Select the full aqueduct network to fit its grade.");
    const fit = aqueductFit(state, network);
    if (!fit.heights) return fail(fit.reason ?? "The route has no downhill grade.");
    const changes = new Map<string, Conduit>();
    for (const [key, height] of fit.heights) {
      if (ducts[key].height !== height) changes.set(key, {...ducts[key], height});
    }
    return changes.size ? {valid: true, reason: "", cost: 0, changes} : fail("The aqueduct already has this grade.");
  }
  let shift = 0;
  if (edit.kind === "shift") {
    if (!Number.isFinite(edit.delta) || !edit.delta) return fail("Choose a nonzero height change.");
    let minimum = -Infinity, maximum = Infinity;
    for (const key of points) {
      const [x,z] = conduitCoords(key);
      const clearance = aqueductClearance(state,x,z);
      minimum = Math.max(minimum, clearance.minimum - ducts[key].height);
      maximum = Math.min(maximum, clearance.maximum - ducts[key].height);
    }
    if (minimum > maximum) return fail("This route cannot clear its crossings at a single height offset.");
    shift = clip(edit.delta, minimum, maximum);
    if (shift * edit.delta <= 0) return fail("The channel has reached its safe height limit.");
  }

  const changes = new Map<string, Conduit | undefined>();
  const selected = new Set(points);
  let cost = 0;
  for (const key of points) {
    const old = ducts[key];
    let next = { ...old };
    if (edit.kind === "shift") {
      const [x,z] = conduitCoords(key);
      next.height = heightPrecision(old.height + shift);
      const reason = aqueductHeightProblem(state,x,z,next.height);
      if (reason) return fail(reason);
    } else if (edit.kind === "style") next.style = edit.style;
    else if (edit.kind === "outlet") {
      next.outlet = edit.outlet;
      delete next.discharge;
    } else if (edit.kind === "connection") {
      next = withAqueductConnection(next, edit.role, edit.setting);
      const [gx, gz] = conduitCoords(key);
      const reason = aqueductConnectionProblem({gx, gz}, next);
      if (reason) return fail(reason);
    }
    else if (edit.kind === "level") {
      const level = conduitLevel(old);
      const target = clip(level + edit.delta, 1, 5) as AqueductLevel;
      if (target === level) continue;
      next.upgradeLevel = target;
      if (target > level && buildingCharges(state)) cost += AQUEDUCT_TILE_COST;
    } else {
      changes.set(key, undefined);
      const [x,z] = conduitCoords(key);
      DIRECTIONS.forEach(([dx,dz], direction) => {
        const neighborKey = tileKey(x + dx, z + dz);
        const neighbor = changes.get(neighborKey) ?? ducts[neighborKey];
        if (!selected.has(neighborKey) && neighbor?.ports !== undefined) {
          const ports = neighbor.ports & ~(1 << ((direction + 2) % 4));
          if (ports !== neighbor.ports) changes.set(neighborKey, { ...neighbor, ports });
        }
      });
      continue;
    }
    if (!sameConduit(old,next)) changes.set(key,next);
  }
  if (!changes.size) return fail("That aqueduct is already at the requested setting.");
  if (cost > state.money) return fail("Insufficient treasury to upgrade this aqueduct.", cost);
  return { valid: true, reason: "", cost, changes };
}

export function applyAqueductEdit(state: GameState, keys: readonly string[], edit: AqueductEdit): AqueductEditPreview {
  const plan = planAqueductEdit(state, keys, edit);
  if (!plan.valid) return plan;
  const ducts = state.infrastructure!.conduits;
  recordInfrastructureEdit(state, plan.changes.keys(), plan.cost, () => {
    for (const [key,duct] of plan.changes) {
      if (duct) ducts[key] = duct;
      else delete ducts[key];
    }
    if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Aqueduct upgrade");
  }, false, "Edit aqueduct");
  return plan;
}

export function shiftAqueductRun(state: GameState, keys: string[], delta: number): boolean {
  return applyAqueductEdit(state, keys, { kind: "shift", delta }).valid;
}

export function styleAqueductRun(state: GameState, keys: string[], style: number): boolean {
  return applyAqueductEdit(state, keys, { kind: "style", style }).valid;
}

export function removeAqueductRun(state: GameState, keys: string[]): boolean {
  return applyAqueductEdit(state, keys, { kind: "remove" }).valid;
}

const sourceIds = new Set([
  "wells",
  "water_pumping_station",
  "desalination_plant",
  "municipal_reservoir",
  "mountains",
  "rivers",
  "wide_rivers",
]);
const receiverIds = new Set([
  ...FARM_ANCHOR_IDS,...FARM_MODULE_IDS,...newCropSites,
  "data_centers",
  "factories",
  "water_treatment_plant",
  "water_towers",
  "municipal_reservoir",
  "farms",
  "farm_houses",
  "fields",
  "orchards",
  "gardens",
  "hydro_electric_power_plants",
  "terraced_glasshouses",
  "solar_canopy_orchard",
  "ocean_habitat_ring",
  "materials_foundry",
  "open_pit_mine",
  "freight_rail_terminal",
  "spaceport",
  "pumped_storage_station",
  "fire_department",
  "water_reuse_works",
  "rainwater_cathedral",
  "aqueduct",
]);
/** Sites that may share an aqueduct tile without blocking its channel or the ground crossing. */
export function aqueductAllowsSite(def?: CivElementDef): boolean {
  return !def || Boolean(def.isNetwork || def.passiveNature || sourceIds.has(def.id) || receiverIds.has(def.id));
}

const sourcePressure = (id: string) =>
  id === "water_pumping_station" || id === "desalination_plant" ? 20 : id === "mountains" ? 12 : 5;
function occupiedMap(state: GameState) {
  const m = new Map<string, PlacedElement>();
  for (const e of state.elements)
    for (let x = e.gx; x < e.gx + e.spanX; x++) for (let z = e.gz; z < e.gz + e.spanZ; z++) m.set(tileKey(x, z), e);
  return m;
}
export interface VesselEnvelope {
  draft: number;
  beam: number;
  height: number;
}
export interface NavigationCell {
  depth: number;
  width: number;
  clearance: number;
  waterLevel: number;
  ports: number;
  salt: boolean;
  opening: boolean;
  blockedBy?: string;
}
function liftChamber(state: GameState, e: PlacedElement, x: number, z: number) {
  const lateralIsZ = e.rotation % 2 !== 0;
  const crossWidth = (lateralIsZ ? e.spanZ : e.spanX) * TILE_SIZE;
  const relativeSide = lateralIsZ ? z - e.gz + 0.5 : x - e.gx + 0.5;
  const sideOffset = Math.abs(relativeSide * TILE_SIZE - crossWidth / 2);
  const longitudinal = lateralIsZ ? x - e.gx + 0.5 : z - e.gz + 0.5;
  const length = lateralIsZ ? e.spanX : e.spanZ;
  const first = getTerrainCell(state, lateralIsZ ? e.gx - 1 : x, lateralIsZ ? z : e.gz - 1);
  const last = getTerrainCell(state, lateralIsZ ? e.gx + e.spanX : x, lateralIsZ ? z : e.gz + e.spanZ);
  const usable =
    sideOffset <= crossWidth / 2 - 0.7 &&
    first.depth > 0.15 &&
    last.depth > 0.15 &&
    !e.onFire &&
    (!e.disrepair || e.level > 2) &&
    (state.mode === "god" || (state.metrics.powerSupply > 0 && state.metrics.powerSupply >= state.metrics.powerDemand));
  return {
    depth: usable ? Math.min(1.3 + 0.45 * e.level, first.depth, last.depth) : 0,
    width: crossWidth - 2.15,
    level: first.waterLevel + ((last.waterLevel - first.waterLevel) * longitudinal) / length,
    ports: lateralIsZ ? 10 : 5,
    clearance: 1.05 + 0.51 * e.level,
  };
}
function ringBerthPorts(e: PlacedElement, x: number, z: number) {
  const left = x === e.gx,
    right = x === e.gx + e.spanX - 1,
    top = z === e.gz,
    bottom = z === e.gz + e.spanZ - 1;
  return (left || right) && (top || bottom) ? (left ? 8 : 2) | (top ? 1 : 4) : 0;
}
export const LIFT_TRAVEL = 5;
function bridgeHeadroom(s: Crossing, water: number, open = false) {
  return s.deck - water - (s.railType==="timber"?.5:s.shape === "arch" ? 0.55 : 0.25) + (open && s.shape === "lift" ? LIFT_TRAVEL : 0);
}
export function buildWaterNavigation(state: GameState) {
  const spans = new Map<string, { min: number; max: number }>();
  for (const [k, s] of Object.entries(state.infrastructure?.spans ?? {})) {
    if (s.end || s.shape !== "arch") continue;
    const pos = Number(k.split(",")[s.axis === "x" ? 0 : 1]),
      r = spans.get(s.run) ?? { min: pos, max: pos };
    r.min = Math.min(r.min, pos);
    r.max = Math.max(r.max, pos);
    spans.set(s.run, r);
  }
  const occ = occupiedMap(state),
    cells = new Map<string, NavigationCell>(),
    wet = new Map<string, { depth: number; level: number; salt: boolean }>();
  let profiles: ReturnType<typeof bridgeRunProfiles> | undefined;
  const layouts = new Map<BridgeRunProfile, StoneBridgeSection[]>();
  const passages = new Map<string, { span: Crossing; run: BridgeRunProfile; arch: StoneBridgeSection; center: number }>();
  function water(x: number, z: number) {
    const k = tileKey(x, z),
      cached = wet.get(k);
    if (cached) return cached;
    const ground = getTerrainCell(state, x, z),
      e = occ.get(k),
      d = e && ELEMENT_BY_ID[e.defId],
      feature = e?.waterUnderlay ?? (d?.isWaterFeature ? e : undefined);
    let depth = inBounds(x, z) ? ground.depth : 0,
      level = ground.waterLevel;
    if (feature && !state.infrastructure?.cells[k]) {
      depth = Math.max(depth, feature.defId === "wide_rivers" || feature.defId === "lakes" ? 3.2 : 1.2);
      level = ground.depth ? level : ground.elevation + 0.03;
    }
    // A quay leaves an approach alongside its seaward face. Interior building lots stay closed.
    if (e && d && !feature && !d.isNetwork && !d.isWaterFeature) {
      if (d.domain === "land" && !d.passiveNature) depth = 0;
      else if (d.domain === "coast_or_water") {
        const u = (x + 0.5 - e.gx) / e.spanX,
          v = (z + 0.5 - e.gz) / e.spanZ;
        const front = [v, u, 1 - v, 1 - u][e.rotation % 4];
        const intake =
          d.id === "water_pumping_station" || d.id === "desalination_plant" || d.id === "hydro_electric_power_plants";
        if (intake ? front > 0.3 : front < 0.34) depth = 0;
      }
    }
    if (e?.defId === "canal_boat_lift") {
      const c = liftChamber(state, e, x, z);
      depth = c.depth;
      level = c.level;
    }
    if (e?.defId === "ocean_habitat_ring") depth = ringBerthPorts(e, x, z) ? ground.depth : 0;
    if (ground.gate === "closed") depth = 0;
    const result = { depth, level, salt: ground.water === "salt" };
    wet.set(k, result);
    return result;
  }
  function cell(x: number, z: number): NavigationCell {
    const k = tileKey(x, z),
      cached = cells.get(k);
    if (cached) return cached;
    const w = water(x, z),
      e = occ.get(k),
      span = state.infrastructure?.spans[k],
      duct = state.infrastructure?.conduits[k];
    let ports = 0;
    for (let d = 0; d < 4; d++)
      if (w.depth > 0.05 && water(x + DIRECTIONS[d][0], z + DIRECTIONS[d][1]).depth > 0.05) ports |= 1 << d;
    let wx = 1,
      wz = 1;
    if (w.depth > 0.05)
      for (const [dx, dz] of DIRECTIONS)
        for (let n = 1; n <= 4 && water(x + dx * n, z + dz * n).depth > 0.1; n++)
          if (dx) wx++;
          else wz++;
    // The short cross-section limits beam. At an elbow all four bank distances can be short.
    let width = w.depth ? TILE_SIZE * Math.min(wx, wz) - 0.55 : 0,
      clearance = Infinity;
    const opening = span?.shape === "lift" && !span.end && span.lift !== "closed";
    let blockedBy: string | undefined;
    if (span && !span.end) {
      clearance = bridgeHeadroom(span, w.level, opening);
      if(span.railType==="timber" || span.railType==="viaduct")width=Math.min(width,3.45);
      const arch = spans.get(span.run);
      if (span.catalog && e?.defId === "stone_bridges") {
        profiles ??= bridgeRunProfiles(state);
        const run = profiles.get(k);
        if (run?.family === "masonry") {
          let layout = layouts.get(run);
          if (!layout) {
            layout = stoneBridgeSections(run.length, run.variant, run.tier);
            layouts.set(run, layout);
          }
          const center = ((span.axis === "x" ? x : z) - run.lo) * 16 + 8;
          const opening = layout.find(part => center < part.high)!;
          passages.set(k, { span, run, arch: opening, center });
          width = Math.min(width, Math.max(0, opening.radius - Math.abs(center - opening.mid)) * 2 * VOXEL_SIZE);
          const bed = Math.min(-1, Math.floor((getTerrainCell(state, x, z).elevation - span.deck) / VOXEL_SIZE));
          clearance = Math.min(clearance, span.deck + stoneBridgeSoffit(opening, run.variant, center, bed) * VOXEL_SIZE - w.level);
        }
      }
      if (arch && !passages.has(k)) {
        const length = arch.max - arch.min + 1,
          center = (arch.min + arch.max) / 2;
        const ratio = Math.min(1, Math.abs((span.axis === "x" ? x : z) - center) / (length / 2));
        width = Math.min(width, length * TILE_SIZE - 0.6);
        clearance -= (span.deck - w.level - 0.4) * (1 - Math.sqrt(1 - ratio * ratio));
      }
      blockedBy = e?.id ?? span.run;
    } else if (e && !span && w.depth > 0) {
      const id = e.defId;
      if (["stone_bridges", "bridges", "suspension_bridges", "boardwalks", "train_tracks"].includes(id)) {
        clearance = id === "suspension_bridges" ? 2.55 : id === "stone_bridges" ? 1.15 : id === "bridges" ? 1.4 : 0.65;
        blockedBy = e.id;
      }
    }
    if (e?.defId === "canal_boat_lift") {
      const c = liftChamber(state, e, x, z);
      ports &= c.ports;
      width = Math.min(width, c.width);
      clearance = Math.min(clearance, c.clearance);
      blockedBy = e.id;
    }
    if (e?.defId === "ocean_habitat_ring") {
      ports &= ringBerthPorts(e, x, z);
      width = Math.min(width, 3 + e.level * 0.8);
    }
    if (duct && duct.height - 0.45 - w.level < clearance) {
      clearance = duct.height - 0.45 - w.level;
      blockedBy = "aqueduct:" + k;
    }
    const archClearance = w.depth > 0 ? voxelArchClearance(state, x, z, w.level) : Infinity;
    if (archClearance < clearance) {
      clearance = archClearance;
      blockedBy = "rock-arch:" + k;
    }
    const value = {
      ...w,
      depth: w.depth,
      width,
      clearance,
      waterLevel: w.level,
      ports,
      salt: w.salt,
      opening: Boolean(opening),
      blockedBy,
    };
    cells.set(k, value);
    return value;
  }
  function canPass(x: number, z: number, v: VesselEnvelope) {
    const c = cell(x, z);
    if (c.depth < v.draft || c.width < v.beam || c.clearance < v.height) return false;
    const passage = passages.get(tileKey(x, z));
    if (!passage) return true;
    const { span, run, arch, center } = passage;
    const half = v.beam / (2 * VOXEL_SIZE);
    // Face-connected arch stones bound the same hull envelope used by the route finder.
    for (let u = Math.floor(center - half); u < Math.ceil(center + half); u++) {
      const tile = run.lo + Math.floor(u / 16);
      const ground = span.axis === "x" ? getTerrainCell(state, tile, z) : getTerrainCell(state, x, tile);
      const bed = Math.min(-1, Math.floor((ground.elevation - span.deck) / VOXEL_SIZE));
      const soffit = span.deck + stoneBridgeSoffit(arch, run.variant, u, bed) * VOXEL_SIZE;
      if (soffit - c.waterLevel < v.height) return false;
    }
    return true;
  }
  return {
    cell,
    canPass,
    canStep(x: number, z: number, nx: number, nz: number, v: VesselEnvelope) {
      const d = DIRECTIONS.findIndex(([dx, dz]) => dx === nx - x && dz === nz - z);
      if (d < 0 || !canPass(x, z, v) || !canPass(nx, nz, v)) return false;
      const from = cell(x, z),
        to = cell(nx, nz);
      const fromArch = passages.get(tileKey(x, z)), toArch = passages.get(tileKey(nx, nz));
      if (fromArch && toArch && fromArch.run === toArch.run && fromArch.arch !== toArch.arch) return false;
      if (!(from.ports & (1 << d)) || !(to.ports & (1 << (d + 2) % 4))) return false;
      if (Math.abs(from.waterLevel - to.waterLevel) <= 0.7) return true;
      return (
        [occ.get(tileKey(x, z)), occ.get(tileKey(nx, nz))].some((e) => e?.defId === "canal_boat_lift") ||
        [getTerrainCell(state, x, z), getTerrainCell(state, nx, nz)].some(
          (c) => c.gateKind === "lock" && c.gate === "open",
        )
      );
    },
  };
}
export function liftProgress(state: GameState, s: Crossing): number {
  if (s.shape !== "lift" || s.end) return 0;
  if (s.lift === "open") return 1;
  if (s.lift === "closed" || s.requestedAt === undefined) return 0;
  const age = state.activePlaySec - s.requestedAt;
  const clear = s.clearDelay ?? 2;
  if (age < clear || age > clear + 14) return 0;
  return Math.max(0, Math.min(1, (age - clear) / 3, (clear + 14 - age) / 3));
}
export function requestVesselPassage(state: GameState, gx: number, gz: number, height: number): boolean {
  const k = tileKey(gx, gz),
    s = state.infrastructure?.spans[k];
  if (!s || s.end) {
    const lift = state.elements.find(
      (e) => e.defId === "canal_boat_lift" && gx >= e.gx && gx < e.gx + e.spanX && gz >= e.gz && gz < e.gz + e.spanZ,
    );
    if (!lift) return true;
    const c = liftChamber(state, lift, gx, gz);
    if (c.clearance < height || !c.depth) return false;
    if (lift.lockCycleAt === undefined || state.activePlaySec - lift.lockCycleAt > 14) {
      lift.lockCycleAt = state.activePlaySec;
      return false;
    }
    return state.activePlaySec - lift.lockCycleAt >= Math.max(2, 6 - lift.level);
  }
  const water = getTerrainCell(state, gx, gz).waterLevel;
  if (bridgeHeadroom(s, water) >= height) return true;
  if (bridgeHeadroom(s, water, true) < height) return false;
  if (s.shape !== "lift" || s.lift === "closed") return false;
  if (s.lift === "open") return true;
  const peers = Object.values(state.infrastructure!.spans).filter((p) => p.run === s.run && !p.end);
  if (s.requestedAt === undefined || state.activePlaySec - s.requestedAt > (s.clearDelay ?? 2) + 14) {
    for (const p of peers) {
      p.requestedAt = state.activePlaySec;
      p.clearDelay = 2 + (peers.length - 1) * 1.1;
    }
  }
  // Keep the deck up while a hull is passing, then allow traffic to clear.
  if (liftProgress(state, s) >= 0.98) {
    for (const p of peers) p.requestedAt = Math.max(p.requestedAt ?? 0, state.activePlaySec - (p.clearDelay ?? 2) - 7);
    return true;
  }
  return false;
}
function signalPlan(state: GameState, x: number, z: number, s: StreetControl) {
  const elapsed = state.activePlaySec + Math.abs(x * 3 + z * 5),
    period = Math.max(4, s.period),
    cycle = Math.floor(elapsed / period);
  if (!s.demand) s.demand = { cycle, north: 0, east: 0, fraction: 0.5 };
  if (s.demand.cycle !== cycle) {
    const { north, east } = s.demand;
    s.demand = { cycle, north: 0, east: 0, fraction: clip((north + 4) / (north + east + 8), 0.28, 0.72) };
  }
  return { plan: s.demand, phase: (elapsed % period) / period };
}
export function registerRoadDemand(state: GameState, gx: number, gz: number, dx: number, dz: number, weight = 1) {
  const s = state.infrastructure?.streets[tileKey(gx, gz)];
  if (!s || s.signal !== "auto" || !Number.isFinite(weight)) return;
  const { plan } = signalPlan(state, gx, gz, s);
  if (dx !== 0) plan.east += weight;
  else if (dz !== 0) plan.north += weight;
}
export function roadTravelOpen(state: GameState, gx: number, gz: number, dx: number, dz: number): boolean {
  if (Math.abs(dx) + Math.abs(dz) === 1 && !roadGradeSeamOpen(state, gx - dx, gz - dz, dx, dz)) return false;
  const i = state.infrastructure,
    k = tileKey(gx, gz),
    s = i?.spans[k],
    street = i?.streets[k];
  if (
    s?.shape === "lift" &&
    !s.end &&
    (s.lift === "open" ||
      (s.lift === "auto" &&
        s.requestedAt !== undefined &&
        state.activePlaySec - s.requestedAt < (s.clearDelay ?? 2) + 14))
  ) {
    const previous = i?.spans[tileKey(gx - dx, gz - dz)];
    return s.lift === "auto" && previous?.run === s.run && !previous.end && liftProgress(state, s) === 0;
  }
  if (!street || street.signal === "yield") return true;
  if (street.signal === "north") return dz !== 0;
  if (street.signal === "east") return dx !== 0;
  const { plan, phase } = signalPlan(state, gx, gz, street);
  return dz !== 0 ? phase < plan.fraction - 0.04 : phase >= plan.fraction && phase < 0.96;
}
const roadProfiles = new Map<string, ReturnType<typeof networkRoadProfile>>();
const committedRoadLookups = new WeakMap<ReadonlyMap<string, PlacedElement>, readonly PlacedElement[]>();

/** Mark an index for the exact current arrangement. Draft road queries can supply a different map. */
export function bindParcelRoadLookup(occupancy: ReadonlyMap<string, PlacedElement>, elements: readonly PlacedElement[]): void {
  committedRoadLookups.set(occupancy, elements);
}

const streetOccupancy = new WeakMap<
  PlacedElement[],
  {
    revision: number;
    length: number;
    map: Map<string, PlacedElement>;
    profiles: Map<string, ReturnType<typeof networkRoadProfile>>;
    grades: Map<string, RoadGrade | undefined>;
  }
>();
function streetSnapshot(state: GameState) {
  let cached = streetOccupancy.get(state.elements);
  if (!cached || cached.length !== state.elements.length || cached.revision !== (state.infrastructure?.revision ?? 0)) {
    cached = {
      revision: state.infrastructure?.revision ?? 0,
      length: state.elements.length,
      map: occupiedMap(state),
      profiles: new Map(),
      grades: new Map(),
    };
    streetOccupancy.set(state.elements, cached);
  }
  return cached;
}
function builtStreet(state: GameState, x: number, z: number, occupancy?: ReadonlyMap<string, PlacedElement>) {
  const cached = occupancy ? undefined : streetSnapshot(state);
  const occupied = occupancy ?? cached!.map;
  const key = tileKey(x, z);
  if (cached?.profiles.has(key)) return cached.profiles.get(key);
  const e = occupied.get(key);
  if (!e || !["bridges", "stone_bridges", "suspension_bridges", "over_passes", "underpasses"].includes(e.defId)) return;
  const mask = getNetworkConnMask(state.elements, e, occupied, state, false),
    variant = e.defId + ":" + mask;
  if (!roadProfiles.has(variant)) roadProfiles.set(variant, networkRoadProfile(e.defId, mask));
  const p = roadProfiles.get(variant);
  cached?.profiles.set(key, p);
  return p;
}
function roadSurfaceAt(
  state: GameState,
  gx: number,
  gz: number,
  localX: number,
  localZ: number,
  axis: "x" | "z",
  occupancy: ReadonlyMap<string, PlacedElement> | undefined,
  nativePavedTop: boolean,
): number {
  const key = tileKey(gx, gz), span = state.infrastructure?.spans[key];
  if (span && span.axis === axis && !span.run.startsWith("junction-")) {
    const fraction = axis === "x" ? localX : localZ;
    const progress = clip(span.direction < 0 ? 1 - fraction : fraction, 0, 1);
    return span.startHeight + (span.endHeight - span.startHeight) * progress + liftProgress(state, span) * LIFT_TRAVEL;
  }
  if (!span) {
    const cached = occupancy ? undefined : streetSnapshot(state);
    const occupied = occupancy ?? cached?.map;
    const road = occupied?.get(key);
    const reuse = cached && !road?.roadGrade;
    if (reuse && !cached.grades.has(key)) cached.grades.set(key, getRoadGrade(state, gx, gz, occupied));
    const grade = reuse ? cached.grades.get(key) : getRoadGrade(state, gx, gz, occupied);
    if (grade) {
      const corridor = road?.roadAxis && occupied ? corridorArt(road, occupied) : undefined;
      return sampleRoadMeshHeight(grade, (localX - 0.5) * TILE_SIZE, (localZ - 0.5) * TILE_SIZE, corridor);
    }
    if (nativePavedTop && road && isGradeRoad(state, road)) return roadNaturalPavementHeight(state, gx, gz);
  }
  const committed = occupancy && committedRoadLookups.get(occupancy) === state.elements ? occupancy : undefined;
  const cell = getTerrainCell(state, gx, gz), profile = builtStreet(state, gx, gz, committed);
  if (!profile) return cell.elevation;
  const x = clip(Math.floor(localX * 16), 0, 15), z = clip(Math.floor(localZ * 16), 0, 15);
  const offset = profile.elevatedAxis < 0 || profile.elevatedAxis === (axis === "x" ? 1 : 0)
    ? profile.heights[x * 16 + z] * VOXEL_SIZE : 0;
  return (cell.depth ? cell.waterLevel + 0.25 : cell.elevation + 0.025) + offset;
}

/** Road surface at normalized tile coordinates. Profiled ground roads return absolute pavement height. */
export function roadPavementAt(
  state: GameState, gx: number, gz: number, localX: number, localZ: number, axis: "x" | "z",
  occupancy?: ReadonlyMap<string, PlacedElement>,
): number {
  return roadSurfaceAt(state, gx, gz, localX, localZ, axis, occupancy, true);
}

export function surfaceTravelHeight(state: GameState, gx: number, gz: number, axis: "x" | "z", fraction: number): number {
  return roadSurfaceAt(state, gx, gz, axis === "x" ? fraction : 0.5, axis === "z" ? fraction : 0.5, axis, undefined, false);
}

function roadEdgeHeight(
  state: GameState, gx: number, gz: number, dx: number, dz: number,
  occupancy: ReadonlyMap<string, PlacedElement>, nativePavedTop: boolean,
): number {
  const span = state.infrastructure?.spans[tileKey(gx, gz)], axis = dx ? "x" : "z";
  // Evaluate the landing with a lift lowered. Signals and opening lifts manage queues separately.
  if (span && !span.run.startsWith("junction-") && span.axis === axis)
    return span.direction === (dx || dz) ? span.endHeight : span.startHeight;
  return roadSurfaceAt(state, gx, gz, (dx + 1) * 0.5, (dz + 1) * 0.5, axis, occupancy, nativePavedTop);
}

/** Static edge height for route planning, with any moving bridge deck in its lowered position. */
export function roadPavementEdge(
  state: GameState, gx: number, gz: number, dx: number, dz: number,
  occupancy: ReadonlyMap<string, PlacedElement>,
): number {
  return roadEdgeHeight(state, gx, gz, dx, dz, occupancy, true);
}

/** Physical continuity is required at any explicitly profiled road, with optional legacy car tolerance. */
export function roadGradeSeamOpen(
  state: GameState, gx: number, gz: number, dx: number, dz: number,
  occupancy = streetSnapshot(state).map as ReadonlyMap<string, PlacedElement>, legacyHeightTolerance?: number,
): boolean {
  const nx = gx + dx, nz = gz + dz;
  const explicitlyGraded = Boolean(occupancy.get(tileKey(gx, gz))?.roadGrade || occupancy.get(tileKey(nx, nz))?.roadGrade);
  const tolerance = explicitlyGraded ? 0.05 : legacyHeightTolerance;
  if (tolerance === undefined) return true;
  const from = roadEdgeHeight(state, gx, gz, dx, dz, occupancy, explicitlyGraded);
  const to = roadEdgeHeight(state, nx, nz, -dx, -dz, occupancy, explicitlyGraded);
  return Math.abs(from - to) <= tolerance;
}

/** Shared road adjacency. Parcel-facing openings still use roadPortOpen directly. */
export function roadConnectionOpen(
  state: GameState | undefined, gx: number, gz: number, dx: number, dz: number,
  occupancy?: ReadonlyMap<string, PlacedElement>, legacyHeightTolerance?: number,
): boolean {
  return roadPortOpen(state, gx, gz, dx, dz) &&
    (!state || roadGradeSeamOpen(state, gx, gz, dx, dz, occupancy, legacyHeightTolerance));
}
export interface WaterService {
  freshwater: number;
  potable: number;
  irrigation: number;
  stored: number;
}
export interface ConduitFlow {
  flow: number;
  head: number;
  ports: number;
  spill: boolean;
  capacity: number;
  filled: boolean;
  deliveredRaw: number;
  deliveredPotable: number;
  /** Potable flow that reaches connected city consumers from this segment. */
  cityPotable?: number;
  /** Vertical gap to the highest active nearby intake. */
  intakeShortfall?: number;
  reason?: string;
  inlet?: number;
  upstream?: number;
  downstream?: number;
  spillSide?: number;
  deliveries?: number;
  waterOutlets?: number;
  target?: string;
  source?: string;
}
export interface AqueductIntake {
  source: string;
  rate: number;
  head: number;
  kind: "spring" | "runoff" | "river" | "lake" | "well" | "pump" | "desalination" | "storage";
  side: number;
  reason?: string;
}
export interface Hydro {
  runs: Map<string, ConduitFlow>;
  services: Map<string, WaterService>;
  channels: Map<string, number>;
  channelDelivery: number;
  potableDelivery: number;
  withdrawals: Map<string, number>;
  powered: boolean;
}
const hydraulicCache = new WeakMap<Infrastructure | GameState, { key: string; values: Map<boolean, Hydro> }>();
const pumpPowered = (s: GameState) =>
  s.mode === "god" || (s.metrics.powerSupply > 0 && s.metrics.powerSupply >= s.metrics.powerDemand);
const hydraulicSides = [[0, 0], ...DIRECTIONS] as const;
const STORAGE_PER_FLOW_SECOND = 0.025;
const isStorage = (id: string) => id === "municipal_reservoir" || id === "water_towers";


type Basin = {
  keys: string[];
  source: string;
  rate: number;
  received: number;
  receivers: Set<string>;
};
function freshBasins(state: GameState, occ: ReturnType<typeof occupiedMap>) {
  const cells = state.infrastructure?.cells ?? {};
  const byCell = new Map<string, Basin>();
  const basins: Basin[] = [];
  for (const [start, cell] of Object.entries(cells)) {
    if (byCell.has(start) || cell.water !== "fresh" || !cell.depth || cell.gate === "closed") continue;
    const basin: Basin = { keys: [start], source: "water:" + start, rate: 0, received: 0, receivers: new Set() };
    basins.push(basin);
    byCell.set(start, basin);
    for (let j = 0; j < basin.keys.length; j++) {
      const key = basin.keys[j], here = cells[key], [x, z] = key.split(",").map(Number);
      if (here.source > basin.rate) {
        basin.rate = here.source;
        basin.source = "water:" + key;
      }
      for (const [dx, dz] of hydraulicSides) {
        const nkh = tileKey(x + dx, z + dz);
        const there = cells[nkh], site = occ.get(nkh), def = site && ELEMENT_BY_ID[site.defId];
        if (!byCell.has(nkh) && there?.water === "fresh" && there.depth && there.gate !== "closed" &&
            (Math.abs(there.waterLevel - here.waterLevel) <= 0.72 || there.gateKind === "lock" || here.gateKind === "lock" ||
              (here.flowDir !== undefined && there.form === "river") || (there.flowDir !== undefined && here.form === "river"))) {
          byCell.set(nkh, basin);
          basin.keys.push(nkh);
        }
        if (site && def && !site.onFire && !site.disrepair &&
            (def.category === "agriculture" || def.id === "water_treatment_plant" || isStorage(def.id) ||
             def.id === "terraced_glasshouses" || def.id === "solar_canopy_orchard")) basin.receivers.add(site.id);
      }
    }
  }
  return { byCell, basins };
}

function sourceIntakes(
  state: GameState, gx: number, gz: number, powered: boolean,
  occ: ReturnType<typeof occupiedMap>, basinAt: (key: string) => Basin | undefined,
  connection?: AqueductConnection,
) {
  const found = new Map<string, AqueductIntake>();
  for (const [n, [dx, dz]] of hydraulicSides.entries()) {
    const side = n - 1;
    if (connection && connection.side !== side) continue;
    const x = gx + dx, z = gz + dz, key = tileKey(x, z);
    const base = getTerrainCell(state, x, z), el = occ.get(key);
    const add = (source: string, kind: AqueductIntake["kind"], rate: number, head: number, reason?: string, facility?: string) => {
      if (connection?.kind === "facility" && facility !== connection.id) return;
      if (connection?.kind === "water" && facility) return;
      const before = found.get(source);
      if (!before || (rate > 0 && (!before.rate || head > before.head))) found.set(source, { source, kind, rate, head, side, reason });
    };
    const runoff = base.form === "bank" && (base.material === "rock" || base.material === "snow") && base.elevation >= 2.8;
    if (runoff) add("runoff:" + key, "runoff", Math.min(16, 1 + base.elevation * 0.9), base.elevation + 0.15);
    else if (base.water === "fresh" && base.depth > 0) {
      const basin = basinAt(key);
      const rate = base.gate === "closed" ? 0 : basin?.rate ?? base.source;
      const kind = base.form === "spring" ? "spring" : base.form === "river" || base.form === "canal" ? "river" : "lake";
      // A spring is a pressurised inlet, distinct from a gravity-fed pool or river.
      const head = base.waterLevel + (kind === "spring" ? 7 : 0);
      add(basin?.source ?? "water:" + key, kind, rate, head, rate ? undefined :
        base.gate === "closed" ? "Closed water gate" : "Standing water needs an active intake");
    }
    if (!el || (!sourceIds.has(el.defId) && !isStorage(el.defId))) continue;
    const kind = el.defId === "wells" ? "well" : el.defId === "water_pumping_station" ? "pump" :
      el.defId === "desalination_plant" ? "desalination" : isStorage(el.defId) ? "storage" :
      el.defId === "mountains" ? "runoff" : "river";
    let reason = el.onFire || el.disrepair ? "Source needs service" : undefined;
    if (!reason && (kind === "pump" || kind === "desalination")) {
      if (!powered) reason = "Intake has no power";
      else if (!hasWaterIntake(state, el, kind === "desalination")) reason = kind === "desalination" ? "No saltwater intake" : "No freshwater intake";
    }
    const stored = state.infrastructure?.storage[el.id] ?? 0;
    if (!reason && kind === "storage" && stored <= 0) reason = "Reservoir is empty";
    if (!reason && kind === "river" && (base.water !== "fresh" || base.gate === "closed" || !base.depth))
      reason = "No flowing freshwater at this inlet";
    const rate = kind === "storage" ? Math.min(12 * el.level, stored / STORAGE_PER_FLOW_SECOND) :
      kind === "river" ? Math.min(12 * el.level, basinAt(key)?.rate ?? base.source) : 12 * el.level;
    const pressure = kind === "river" ? base.waterLevel :
      base.elevation + (state.infrastructure?.facilities?.[el.id]?.pressure ?? sourcePressure(el.defId));
    const source = kind === "river" ? (basinAt(key)?.source ?? "water:" + key) : el.id;
    add(source, kind, reason ? 0 : rate, pressure, reason, el.id);
  }
  return [...found.values()].sort((a, b) => b.head - a.head || b.rate - a.rate || a.source.localeCompare(b.source));
}

function hasWaterIntake(state: GameState, e: PlacedElement, salt: boolean) {
  for (let x = e.gx - 1; x <= e.gx + e.spanX; x++) for (let z = e.gz - 1; z <= e.gz + e.spanZ; z++) {
    const cell = getTerrainCell(state, x, z);
    if (cell.depth > 0.1 && cell.gate !== "closed" && cell.water === (salt ? "salt" : "fresh")) return true;
  }
  return false;
}

/** Preview and committed runs share these intake rules, including failed sources and their reasons. */
export function aqueductIntakeReader(
  state: GameState, occupancy = occupiedMap(state),
): (gx: number, gz: number, connection?: AqueductConnection) => AqueductIntake[] {
  const powered = pumpPowered(state);
  let basins: Map<string, Basin> | undefined;
  const basinAt = (key: string) => (basins ??= freshBasins(state, occupancy).byCell).get(key);
  return (gx, gz, connection) => sourceIntakes(state, gx, gz, powered, occupancy, basinAt, connection);
}
export function aqueductIntakesAt(state: GameState, gx: number, gz: number): AqueductIntake[] {
  return aqueductIntakeReader(state)(gx, gz);
}

const flowReceiver = (el: PlacedElement) => {
  const def = ELEMENT_BY_ID[el.defId];
  return def && !def.isNetwork && !def.passiveNature && (receiverIds.has(def.id) || def.category === "agriculture" || def.category === "housing");
};
const EPS = 0.000001;
type Discharge = { id: string; side: number; basin?: Basin; building?: PlacedElement };

function selectedDischarge(
  state: GameState, point: GridPoint, height: number, connection: AqueductConnection,
  occ: ReturnType<typeof occupiedMap>, basinAt: (key: string) => Basin | undefined,
): { outlet?: Discharge; reason?: string } {
  const {gx, gz} = aqueductConnectionPoint(point, connection.side);
  if (!inBounds(gx, gz)) return {reason: "The outlet is outside the map"};
  const key = tileKey(gx, gz), cell = getTerrainCell(state, gx, gz);
  if (height + EPS < (cell.depth > 0.15 ? cell.waterLevel : cell.elevation))
    return {reason: "The outlet is below its destination"};
  if (connection.kind === "spill") return {outlet: {id: "spill:" + key, side: connection.side}};
  if (connection.kind === "facility") {
    const site = occ.get(key);
    if (!site || site.id !== connection.id || !flowReceiver(site)) return {reason: "The selected destination is no longer here"};
    if (site.onFire || site.disrepair) return {reason: "The selected destination needs service"};
    return {outlet: {id: site.id, side: connection.side, building: site}};
  }
  if (cell.gate === "closed") return {reason: "The outlet's water gate is closed"};
  const basin = basinAt(key);
  if (cell.depth <= 0.15 || (cell.water !== "salt" && !basin)) return {reason: "The selected outlet has no receiving water"};
  return {outlet: {id: basin ? "basin:" + basin.keys[0] : "ocean:" + key, side: connection.side, basin}};
}

const aqueductSideLabels = ["Below", "North", "East", "South", "West"] as const;

export function aqueductConnectionSideLabel(side: AqueductSide) {
  return aqueductSideLabels[side + 1];
}

export function aqueductConnectionOptions(state: GameState, point: GridPoint, role: AqueductConnectionRole) {
  const occ = occupiedMap(state);
  const read = role === "intake" ? aqueductIntakeReader(state, occ) : undefined;
  const options: {setting: AqueductConnection; point: GridPoint}[] = [];
  for (const side of [-1, 0, 1, 2, 3] as const) {
    const target = aqueductConnectionPoint(point, side);
    if (!inBounds(target.gx, target.gz)) continue;
    const key = tileKey(target.gx, target.gz), site = occ.get(key);
    const facility = site && {kind: "facility" as const, side, id: site.id};
    const water = {kind: "water" as const, side};
    if (read) {
      if (facility && read(point.gx, point.gz, facility).length) options.push({setting: facility, point: target});
      if (read(point.gx, point.gz, water).length) options.push({setting: water, point: target});
      if (!options.some(option => option.setting.side === side)) options.push({setting: {kind: "tile", side}, point: target});
    } else {
      const cell = getTerrainCell(state, target.gx, target.gz);
      if (facility && site && flowReceiver(site)) options.push({setting: facility, point: target});
      if (cell.depth > 0.15) options.push({setting: water, point: target});
      options.push({setting: {kind: "spill", side}, point: target});
    }
  }
  return options;
}

/** Manual terminals opt their connected run out of automatic connections of the same kind. */
function manualAqueductNetworks(state: GameState, ducts: Readonly<Record<string, Conduit>>) {
  const intake = new Set<string>(), discharge = new Set<string>(), seen = new Set<string>();
  const hasIntake = (duct: Conduit) => duct.intake && typeof duct.intake === "object" && validAqueductConnection("intake", duct.intake);
  const hasOutlet = (duct: Conduit) => duct.discharge && typeof duct.discharge === "object" && validAqueductConnection("discharge", duct.discharge);
  for (const [key, duct] of Object.entries(ducts)) {
    if (seen.has(key) || (!hasIntake(duct) && !hasOutlet(duct))) continue;
    const [gx, gz] = conduitCoords(key);
    const run = aqueductRunAt(state, gx, gz) ?? [];
    const manualIntake = run.some(tile => hasIntake(ducts[tile]));
    const manualOutlet = run.some(tile => hasOutlet(ducts[tile]));
    for (const tile of run) {
      seen.add(tile);
      if (manualIntake) intake.add(tile);
      if (manualOutlet) discharge.add(tile);
    }
  }
  return {intake, discharge};
}

type Pipe = {
  key: string;
  height: number;
  capacity: number;
  inlet: AqueductIntake[];
  edges: { to: Pipe; side: number }[];
  from: { pipe: Pipe; side: number }[];
  outlets: Discharge[];
  distance: number;
  incoming: number;
  clean: number;
  accepted: number;
  feed: { from: Pipe; side: number; sent: number }[];
  draws: { source: string; amount: number }[];
  result: ConduitFlow;
};

export function hydraulics(state: GameState, powered = pumpPowered(state)): Hydro {
  const i = state.infrastructure, weather = state.weather;
  const wetWeather = weather === "rain" || weather === "storm";
  const key = [i?.stamp ?? i?.revision ?? 0, state.islandId, state.terrainVersion, weather].join("|") + "|" +
    Object.entries(i?.storage ?? {}).map(([k, v]) => k + ":" + v).join(";") + "|" +
    state.elements.map(e => [e.id, e.defId, e.gx, e.gz, e.level, e.spanX, e.spanZ, Number(e.connected), Number(e.onFire), Number(e.disrepair)].join("/")).join(";");
  // Simulation snapshots replace the city object but keep sharing its unchanged works.
  const owner = i ?? state;
  let cache = hydraulicCache.get(owner);
  if (cache?.key !== key) {
    cache = { key, values: new Map() };
    hydraulicCache.set(owner, cache);
  }
  const cached = cache.values.get(powered);
  if (cached) return cached;
  const ducts = i?.conduits ?? {}, runs = new Map<string, ConduitFlow>(), services = new Map<string, WaterService>();
  const channels = new Map<string, number>(), withdrawals = new Map<string, number>();
  const value: Hydro = { runs, services, channels, channelDelivery: 0, potableDelivery: 0, withdrawals, powered };
  if (!Object.keys(ducts).length && !Object.keys(i?.cells ?? {}).length) {
    cache.values.set(powered, value);
    return value;
  }
  const occ = occupiedMap(state), byId = new Map(state.elements.map(e => [e.id, e]));
  const { byCell, basins } = freshBasins(state, occ);
  const basinAt = (key: string) => byCell.get(key);
  const pipes = new Map<string, Pipe>();
  const manual = manualAqueductNetworks(state, ducts);
  for (const [k, conduit] of Object.entries(ducts)) {
    const [gx, gz] = k.split(",").map(Number);
    const exactIntake = conduit.intake && typeof conduit.intake === "object" && validAqueductConnection("intake", conduit.intake)
      ? conduit.intake : undefined;
    const outletSide = conduit.discharge && typeof conduit.discharge === "object" ? conduit.discharge.side :
      conduit.outlet === "auto" || conduit.outlet === "cap" ? undefined : AQUEDUCT_OUTLETS.indexOf(conduit.outlet) - 1;
    const useAutomatic = conduit.intake !== "closed" && !manual.intake.has(k);
    const candidates = exactIntake || useAutomatic ? sourceIntakes(state, gx, gz, powered, occ, basinAt, exactIntake)
      .filter(intake => intake.side !== outletSide) : [];
    const inlet = candidates.filter(intake => intake.rate > 0 && intake.head + EPS >= conduit.height);
    const activeHead = candidates.find(candidate => candidate.rate > 0)?.head;
    const capacity = AQUEDUCT_LEVELS[conduitLevel(conduit) - 1].capacity;
    const result: ConduitFlow = {
      flow: 0, head: -Infinity, ports: 0, spill: false, capacity, filled: false, deliveredRaw: 0, deliveredPotable: 0,
      intakeShortfall: !inlet.length && activeHead !== undefined ? conduit.height - activeHead : undefined,
      reason: !inlet.length && activeHead !== undefined ? "Channel is above the source head" :
        candidates.find(candidate => candidate.reason)?.reason ?? (exactIntake ? "No source at the selected intake" : undefined),
    };
    runs.set(k, result);
    pipes.set(k, { key: k, height: conduit.height, capacity, inlet, edges: [], from: [], outlets: [],
      distance: Infinity, incoming: 0, clean: 0, accepted: 0, feed: [], draws: [], result });
  }
  for (const pipe of pipes.values()) {
    const [x, z] = pipe.key.split(",").map(Number);
    const conduit = ducts[pipe.key];
    const ports = aqueductPorts(ducts, x, z);
    pipe.result.ports = ports;
    let neighbors = 0;
    for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
      const other = pipes.get(tileKey(x + dx, z + dz));
      if (!other || (ports & (1 << side)) === 0) continue;
      neighbors++;
      if (pipe.height + EPS < other.height || conduit.outlet === "cap") continue;
      pipe.edges.push({ to: other, side });
      other.from.push({ pipe, side });
    }
    if (conduit.outlet === "cap" || conduit.discharge === "closed") continue;
    if (conduit.discharge && typeof conduit.discharge === "object" && validAqueductConnection("discharge", conduit.discharge)) {
      const {outlet, reason} = selectedDischarge(state, {gx: x, gz: z}, pipe.height, conduit.discharge, occ, basinAt);
      if (outlet) pipe.outlets.push(outlet);
      else pipe.result.reason = reason;
      continue;
    }
    if (manual.discharge.has(pipe.key)) continue;
    const direction = AQUEDUCT_OUTLETS.indexOf(conduit.outlet) - 1;
    const seen = new Set<string>();
    for (const [n, [dx, dz]] of hydraulicSides.entries()) {
      const side = n - 1;
      if (direction >= 0 && side !== direction) continue;
      const id = tileKey(x + dx, z + dz);
      const building = occ.get(id), cell = getTerrainCell(state, x + dx, z + dz);
      const surface = cell.depth > 0.15 ? cell.waterLevel : cell.elevation;
      if (pipe.height + EPS < surface) continue;
      if (building && !building.onFire && !building.disrepair && flowReceiver(building) &&
          !pipe.inlet.some(intake => intake.source === building.id) && !seen.has(building.id)) {
        seen.add(building.id);
        pipe.outlets.push({ id: building.id, side, building });
      }
      if (side < 0 || pipes.has(id) || cell.depth <= 0.15 || cell.gate === "closed" ||
          pipe.inlet.some(intake => intake.side === side) || (direction < 0 && neighbors > 1)) continue;
      const basin = byCell.get(id);
      if (cell.water === "fresh" && !basin) continue;
      const basinId = basin ? "basin:" + basin.keys[0] : "ocean:" + id;
      if (seen.has(basinId)) continue;
      seen.add(basinId);
      pipe.outlets.push({ id: basinId, side, basin });
    }
    if (!pipe.outlets.length && (direction >= 0 || (neighbors <= 1 && !pipe.inlet.length))) {
      const [dx, dz] = direction >= 0 ? DIRECTIONS[direction] : [0, 0];
      const target = getTerrainCell(state, x + dx, z + dz);
      const surface = target.depth > 0.15 ? target.waterLevel : target.elevation;
      if (pipe.height + EPS >= surface) pipe.outlets.push({ id: "spill:" + pipe.key, side: direction });
      else pipe.result.reason = "Outlet is below the receiving water";
    }
  }
  // Reachable outlets orient legacy level runs toward the outlet without allowing a level cycle.
  const queue = [...pipes.values()].filter(pipe => pipe.outlets.length);
  for (const pipe of queue) pipe.distance = 0;
  for (let n = 0; n < queue.length; n++) {
    const pipe = queue[n];
    for (const { pipe: upstream } of pipe.from) {
      if (upstream.distance !== Infinity) continue;
      upstream.distance = pipe.distance + 1;
      queue.push(upstream);
    }
  }
  const sourceRates = new Map<string, number>(), remainingInlets = new Map<string, number>();
  for (const pipe of pipes.values()) for (const intake of pipe.inlet) {
    const rate = intake.rate * (wetWeather && !byId.has(intake.source) ? 1.18 : 1);
    sourceRates.set(intake.source, Math.max(sourceRates.get(intake.source) ?? 0, rate));
    if (pipe.distance !== Infinity) remainingInlets.set(intake.source, (remainingInlets.get(intake.source) ?? 0) + 1);
  }
  const recordedDelivery = (site: PlacedElement, quantity: number, cleaned: number, run?: ConduitFlow) => {
    const previous = services.get(site.id);
    const service = previous ?? { freshwater: 0, potable: 0, irrigation: 0, stored: i?.storage[site.id] ?? 0 };
    // Treatment converts only the incoming quantity, and cannot exceed the installed treatment rate.
    const treatmentCap = site.defId === "water_treatment_plant" ? (ELEMENT_BY_ID[site.defId]?.water ?? 0) * (2 ** (site.level - 1)) * 0.5 : 0;
    const potable = treatmentCap > 0 ? Math.max(0, Math.min(quantity, treatmentCap - service.potable)) : cleaned;
    service.freshwater += quantity;
    service.potable += potable;
    service.irrigation += quantity;
    services.set(site.id, service);
    // Stored clean water is accounted when dispatched to potable users, rather than on both legs.
    if (site.connected && (site.defId === "water_treatment_plant" || ELEMENT_BY_ID[site.defId]?.category === "housing")) {
      value.potableDelivery += potable;
      if (run) run.cityPotable = (run.cityPotable ?? 0) + potable;
    }
    return potable;
  };
  queue.sort((a, b) => b.height - a.height || b.distance - a.distance || a.key.localeCompare(b.key));
  for (const pipe of queue) {
    const liveEdges = pipe.edges.filter(edge => edge.to.distance !== Infinity &&
      (pipe.height > edge.to.height + EPS || edge.to.distance < pipe.distance) && edge.to.incoming + EPS < edge.to.capacity);
    const result = pipe.result;
    const outletCount = liveEdges.length + pipe.outlets.length;
    const outletCapacity = pipe.outlets.length ? pipe.capacity :
      liveEdges.reduce((sum, edge) => sum + edge.to.capacity - edge.to.incoming, 0);
    let flow = pipe.incoming, clean = pipe.clean;
    for (const intake of pipe.inlet) {
      const left = remainingInlets.get(intake.source) ?? 1;
      remainingInlets.set(intake.source, left - 1);
      const accepted = Math.max(0, Math.min(Math.min(pipe.capacity, outletCapacity) - flow, (sourceRates.get(intake.source) ?? 0) / left));
      if (accepted <= EPS) continue;
      flow += accepted;
      if (intake.kind === "well" || intake.kind === "desalination" || byId.get(intake.source)?.defId === "water_towers") clean += accepted;
      sourceRates.set(intake.source, (sourceRates.get(intake.source) ?? 0) - accepted);
      pipe.draws.push({ source: intake.source, amount: accepted });
      if (result.inlet === undefined) {
        result.inlet = intake.side;
        result.head = intake.head;
        result.source = intake.source;
      }
    }
    if (!flow || !outletCount) continue;
    const quality = clean / flow;
    let share = flow / outletCount, remaining = flow;
    let receivers = outletCount;
    for (const { to, side } of liveEdges) {
      share = remaining / receivers--;
      const use = Math.min(share, to.capacity - to.incoming);
      to.incoming += use;
      to.clean += use * quality;
      if (use > EPS) to.feed.push({ from: pipe, side, sent: use });
      to.result.head = Math.max(to.result.head, Math.min(result.head, pipe.height));
      to.result.source ??= result.source;
      remaining -= use;
    }
    for (const outlet of pipe.outlets) {
      const use = remaining / receivers--;
      remaining -= use;
      if (use <= EPS) continue;
      pipe.accepted += use;
      if (outlet.building) {
        const potable = recordedDelivery(outlet.building, use, use * quality, result);
        result.deliveredPotable += potable;
        result.deliveredRaw += use - potable;
        if (outlet.side >= 0) result.deliveries = (result.deliveries ?? 0) | (1 << outlet.side);
        result.target ??= outlet.id;
      } else if (outlet.basin) {
        outlet.basin.received += use;
        result.deliveredRaw += use;
        if (outlet.side >= 0) result.waterOutlets = (result.waterOutlets ?? 0) | (1 << outlet.side);
        result.target ??= outlet.id;
      } else if (outlet.id.startsWith("ocean:")) {
        if (outlet.side >= 0) result.waterOutlets = (result.waterOutlets ?? 0) | (1 << outlet.side);
        result.target ??= outlet.id;
      } else {
        result.spill = true;
        result.spillSide = outlet.side >= 0 ? outlet.side : undefined;
        result.target ??= outlet.id;
      }
    }
  }
  // Count only water accepted at a terminal. A split can rejoin a smaller downstream
  // channel, so its preliminary allocations cannot all become reservoir withdrawals.
  for (let index = queue.length - 1; index >= 0; index--) {
    const pipe = queue[index], result = pipe.result;
    const total = pipe.incoming + pipe.draws.reduce((sum, draw) => sum + draw.amount, 0);
    if (!total) continue;
    const fraction = Math.min(1, pipe.accepted / total);
    for (const { source, amount } of pipe.draws) {
      const used = amount * fraction;
      sourceRates.set(source, (sourceRates.get(source) ?? 0) + (amount - used));
      if (used > EPS) withdrawals.set(source, (withdrawals.get(source) ?? 0) + used);
    }
    if (pipe.accepted <= EPS) continue;
    result.flow = pipe.accepted;
    result.filled = true;
    result.reason = undefined;
    for (const { from, side, sent } of pipe.feed) {
      const use = sent * fraction;
      if (use <= EPS) continue;
      from.accepted += use;
      from.result.downstream = (from.result.downstream ?? 0) | (1 << side);
      result.upstream ??= (side + 2) % 4;
    }
  }
  for (const pipe of pipes.values()) {
    if (pipe.result.flow) continue;
    pipe.result.filled = pipe.inlet.length > 0;
    pipe.result.reason ??= pipe.distance === Infinity ? "No downhill outlet is open" :
      pipe.incoming > EPS ? "Downstream outlet reached capacity" : "No water reaching this segment";
  }
  if (powered) {
    for (const pump of state.elements) {
      if (pump.defId !== "water_pumping_station" || pump.onFire || pump.disrepair) continue;
      const left = Math.max(0, 12 * pump.level - (withdrawals.get(pump.id) ?? 0));
      if (left <= EPS) continue;
      const nearby = new Set<Basin>();
      for (let x = pump.gx - 1; x <= pump.gx + pump.spanX; x++) {
        for (let z = pump.gz - 1; z <= pump.gz + pump.spanZ; z++) {
          const basin = byCell.get(tileKey(x, z));
          if (basin) nearby.add(basin);
        }
      }
      for (const basin of nearby) basin.received += left / nearby.size;
      if (nearby.size) withdrawals.set(pump.id, (withdrawals.get(pump.id) ?? 0) + left);
    }
  }
  for (const basin of basins) {
    const natural = sourceRates.get(basin.source) ?? (basin.rate * (wetWeather ? 1.18 : 1));
    const total = Math.max(0, natural) + basin.received;
    if (total <= EPS) continue;
    for (const k of basin.keys) channels.set(k, total);
    if (!basin.receivers.size) continue;
    const share = total / basin.receivers.size;
    for (const id of basin.receivers) {
      const site = byId.get(id);
      if (!site) continue;
      recordedDelivery(site, share, 0);
      value.channelDelivery += share;
    }
  }
  cache.values.set(powered, value);
  return value;
}

export function readWaterService(state: GameState, e: PlacedElement): WaterService {
  return hydraulics(state).services.get(e.id) ?? {
    freshwater: 0, potable: 0, irrigation: 0, stored: state.infrastructure?.storage[e.id] ?? 0,
  };
}

export function advanceReservoirs(state: GameState, dt: number) {
  if (!state.infrastructure || dt <= 0 || !state.elements.some(e => isStorage(e.defId))) return;
  const water = hydraulics(state), infra = state.infrastructure;
  for (const e of state.elements) {
    if (!isStorage(e.defId)) continue;
    const held = state.mode === "god" ? infra.facilities?.[e.id]?.heldStorage : undefined;
    if (held !== undefined) {
      infra.storage[e.id] = held;
      continue;
    }
    const service = water.services.get(e.id), output = water.withdrawals.get(e.id) ?? 0;
    const input = (e.defId === "water_towers" ? service?.potable : service?.freshwater) ?? 0;
    const current = infra.storage[e.id] ?? 0;
    infra.storage[e.id] = clip(current + dt * STORAGE_PER_FLOW_SECOND * (input - output), 0, 100 * e.level);
  }
}
export function applyLandformPlacement(state: GameState, e: PlacedElement,
  protectedGround?: (gx: number, gz: number) => boolean, options?: TerrainInteractionOptions) {
  const ground = new Map<string, { previous: ReturnType<typeof snapshotTerrainTile>; indices: Set<number> }>();
  const plan = applyElementTerrainInteraction(state, e, {
    ...options,
    protectedGround: protectedGround ?? (isLandformElement(e.defId) ? landformTileGuard(state, e) : undefined),
    beforeWrite(plan) {
      if (!plan.profile.sculptsTerrain || plan.datum === undefined) return;
      const i = ensureInfrastructure(state);
      for (const { tileKey: key, idx } of plan.edits.values()) {
        let tile = ground.get(key);
        if (!tile) {
          tile = { previous: snapshotTerrainTile(i, key), indices: new Set() };
          ground.set(key, tile);
        }
        tile.indices.add(idx);
      }
    },
  });
  if (!plan || plan.edits.size === 0) return plan;
  const i = ensureInfrastructure(state);
  const before = new Map<string, Change>();
  for (const k of plan.touchedTiles) before.set(k, capture(i, k));
  accountCoastalWater(state, before);
  if (ground.size && plan.datum !== undefined) {
    const { gx, gz, spanX, spanZ } = e;
    e.landformGround = { ...claimLandformGround(i, e.level, plan.datum, ground), origin: { gx, gz, spanX, spanZ } };
  }
  changed(i, true);
  return plan;
}

/** Build the new shape against the old feature's substrate before committing either change. */
export function fitLandformTerrain(state: GameState, old: PlacedElement, next: PlacedElement) {
  if (!isLandformElement(next.defId)) return false;
  const i = state.infrastructure;
  const draft: GameState = { ...state, infrastructure: i && { ...i, cells: { ...i.cells }, voxels: { ...i.voxels } } };
  const plot = { ...next, gx: Math.min(old.gx, next.gx), gz: Math.min(old.gz, next.gz) };
  plot.spanX = Math.max(old.gx + old.spanX, next.gx + next.spanX) - plot.gx;
  plot.spanZ = Math.max(old.gz + old.spanZ, next.gz + next.spanZ) - plot.gz;
  const guard = landformTileGuard(state, plot);
  const record = old.landformGround ?? historicLandformGround(state, old);
  const { later } = releaseLandformGround(draft, record, guard);
  const options: TerrainInteractionOptions = {
    preserveRotation: true,
    protectedGround: guard,
    baselineElevation: Number.isFinite(record?.datum) ? record?.datum : undefined,
    protectedColumn: (vx, vz) => changedLandformColumn(draft, record, later, vx, vz),
  };
  const preview = planElementTerrainInteraction(draft, ELEMENT_BY_ID[next.defId], next.gx, next.gz,
    next.spanX, next.spanZ, next.level, next.variant, next.rotation, options);
  if (!preview?.edits.size || ![...preview.edits.values()].some(({ gx, gz }) =>
    gx >= next.gx && gz >= next.gz && gx < next.gx + next.spanX && gz < next.gz + next.spanZ)) return false;
  const plan = applyLandformPlacement(draft, next, guard, options);
  if (!plan?.edits.size) return false;
  if (next.landformGround && record?.origin) next.landformGround.origin = record.origin;
  state.infrastructure = draft.infrastructure;
  return true;
}

export function previewLandformFit(state: GameState, site: PlacedElement) {
  if (site.landformGround || !isLandformElement(site.defId)) return;
  const draft = { ...state };
  const next = { ...site };
  if (!fitLandformTerrain(draft, site, next)) return;
  const old = state.infrastructure;
  const ground = draft.infrastructure!;
  const keys = new Set([...Object.keys(old?.voxels ?? {}), ...Object.keys(ground.voxels ?? {})]);
  const tiles: GridPoint[] = [];
  let fingerprint = 2166136261;
  for (const key of [...keys].sort()) {
    const before = old?.voxels?.[key], after = ground.voxels?.[key];
    if (before === after || JSON.stringify(before) === JSON.stringify(after)) continue;
    const [gx, gz] = key.split(",").map(Number);
    tiles.push({ gx, gz });
    const sample = JSON.stringify([site.id, site.level, site.rotation, key, before, after]);
    for (let n = 0; n < sample.length; n++) fingerprint = Math.imul(fingerprint ^ sample.charCodeAt(n), 16777619);
  }
  if (!tiles.length) return;
  return { draft, next, tiles, expected: (fingerprint >>> 0).toString(36) };
}

export function applyLandformFit(state: GameState, site: PlacedElement, expected: string) {
  const review = previewLandformFit(state, site);
  if (!review || review.expected !== expected) return false;
  state.infrastructure = review.draft.infrastructure;
  Object.assign(site, review.next);
  return true;
}

function damBanks(state: GameState, x: number, z: number): boolean {
  return [
    [0, 1],
    [1, 0],
  ].some(
    ([dx, dz]) =>
      [-1, 1].every((sign) => {
        for (let r = 1; r <= 3; r++)
          if (getTerrainCell(state, x + dx * r * sign, z + dz * r * sign).depth <= 0.1) return true;
        return false;
      }) &&
      [-1, 1].some((sign) =>
        [1, 0].some((dx) => getTerrainCell(state, x + sign * dx, z + sign * (1 - dx)).depth > 0.05),
      ),
  );
}
export function hydroHead(state: GameState, e: Pick<PlacedElement, "gx" | "gz" | "spanX" | "spanZ">): number {
  const cells = new Map<string, { x: number; z: number; water: TerrainCell }>();
  for (let x = e.gx - 1; x <= e.gx + e.spanX; x++) for (let z = e.gz - 1; z <= e.gz + e.spanZ; z++) {
    const water = getTerrainCell(state, x, z);
    if (water.depth > 0.1 && water.water === "fresh" && ["river", "canal", "spring"].includes(water.form ?? ""))
      cells.set(tileKey(x, z), { x, z, water });
  }
  if (!cells.size) return 0;
  let result = 0;
  const seen = new Set<string>();
  for (const [start, cell] of cells) {
    if (seen.has(start)) continue;
    const q = [cell];
    seen.add(start);
    let top = -Infinity, bottom = Infinity, gate = 0, moving = false, banks = false;
    for (const { x, z, water: c } of q) {
      top = Math.max(top, c.waterLevel);
      bottom = Math.min(bottom, c.waterLevel);
      moving ||= c.source > 0 || (c.form === "canal" && Boolean(hydraulics(state, false).channels.get(tileKey(x, z))));
      banks ||= damBanks(state, x, z);
      if (c.gateKind === "dam" && c.gate === "closed") {
        const [dx, dz] = DIRECTIONS[c.flowDir ?? 2];
        const upstream = cells.get(tileKey(x - dx, z - dz))?.water;
        const downstream = cells.get(tileKey(x + dx, z + dz))?.water;
        if (upstream && downstream) gate = Math.max(gate, upstream.waterLevel - downstream.waterLevel);
      }
      for (const [dx, dz] of DIRECTIONS) {
        const key = tileKey(x + dx, z + dz), next = cells.get(key);
        if (!next || seen.has(key)) continue;
        seen.add(key);
        q.push(next);
      }
    }
    if (moving && banks) result = Math.max(result, gate, top - bottom);
  }
  return result;
}
export function freshWaterFactor(state: GameState, e: PlacedElement, solved?: Hydro): number {
  const d = ELEMENT_BY_ID[e.defId];
  if (!d) return 1;
  const service = (solved ?? hydraulics(state)).services.get(e.id);
  if (d.id === "water_places") return 0;
  if (d.id === "aqueduct") return service?.freshwater ? 1 : 0;
  if (d.id === "water_treatment_plant") return service?.freshwater || !state.infrastructure ? 1 : 0.5;
  if (isStorage(d.id)) return service?.freshwater || (state.infrastructure?.storage[e.id] ?? 0) > 0 ? 1 : 0;
  if (d.id === "desalination_plant" || d.id === "water_pumping_station") {
    return (solved?.powered ?? pumpPowered(state)) && hasWaterIntake(state, e, d.id === "desalination_plant") ? 1 : 0;
  }
  if (d.isWaterFeature) {
    const c = getTerrainCell(state, e.gx, e.gz);
    return c.water === "fresh" && c.source > 0 ? 1 : 0;
  }
  return 1;
}
export function streetLaneFactor(state: GameState, e: PlacedElement): number {
  const control = state.infrastructure?.streets[tileKey(e.gx, e.gz)];
  if (!control) return 1;
  const defaultLanes = standardRoadLanes(e.defId,e.level);
  return Math.max(0.25, control.lanes / defaultLanes);
}

export { changed as markInfrastructureChanged };
