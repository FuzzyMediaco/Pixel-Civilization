import { linearBuild } from "./greatWall";
import { ELEMENT_BY_ID, STAGES, getElementFootprintLimit, getMaxElementLevel, styleCount } from "./catalog";
import { rememberBuildingEdit } from "./constructionHistory";
import { rememberCityEdit, undoIslandEdit, type IslandUndoScope } from "./islandHistory";
import { transfer } from "./cityEconomy";
import { addLine, autoStops, dispatchVessel, lineTrains, modeNames, replanRailStops, type TravelMode } from "./mobility";
import { withinMap } from "./mapBounds";
import {
  checkPlacementValid, createInitialGameState, maintainElement, maintenanceStatus, migrateCenteredHighways,
  planConstruction, randomVariant, recomputeConnectivityAndMetrics, relocateGroup, relocatePlacedElement,
  removePlacedElements, resizeCrossing, resizeElementForLevel, upgradeElementDirect, upgradeGroup, type GameState, type PlacedElement, type WeatherKind,
} from "./simulation";
import { settleStreetFacing } from "./streetFacing";
import { crossingPieces } from "./bridgeWorks";
import { applyRoadRegrade, convertLegacyWall, applyNetworkStroke, MAX_NETWORK_STROKE_POINTS, type RoadRegradeScope } from "./roadConstruction";
import { restyleGroup, type StyleChoice } from "./bulkStyle";
import { ERA_LABELS, normalizeEra } from "./eraStyles";
import {
  AQUEDUCT_LEVELS, applyAqueductEdit, applyInfrastructureStroke, applyLandformFit, applyLandformPlacement, aqueductRoutePoints, aqueductRunAt, aqueductSelectionFingerprint,
  beginSculpt, commitSculpt, dabSculpt, migrateLegacyAqueducts, redoInfrastructure,
  setFacilityControl, TOOL_STAGES, validAqueductConnection, validAqueductRouteConnection,
  type AqueductConnectionRole, type AqueductConnectionSetting, type AqueductEdit, type AqueductScope, type Conduit, type GridPoint, type InfrastructureTool,
} from "./terrain";
import { VOXELS_PER_TILE } from "./voxelCore";
import { isLandKind } from "./sculptTools";
import { isOutdoorTool, OutdoorStroke, outdoorStage } from "./outdoorBrush";
import { plantSpacing } from "./outdoorCatalog";
import { readWorldFile } from "./worldTransfer";
import type { SharedProjectCommand, SharedUndoKind } from "./sharedProtocol";

import { CARS, LOCOMOTIVES, changeFormation, type RailFormation } from "./railOperations";
import { vesselIds } from "./travelNetwork";

export const SHARED_MODES = ["god", "real", "survival"] as const;
export type SharedMode = typeof SHARED_MODES[number];
export type IslandRole = "owner" | "builder" | "visitor";
export const SCULPT_TOOLS = ["raise", "lower", "smooth", "flatten", "mountain", "valley", "canyon", "river", "bridge"] as const;
export type SharedTool = typeof SCULPT_TOOLS[number];
export type SharedWeather = Partial<Pick<GameState, "weather" | "weatherLocked" | "timeOfDay" | "timeLocked" | "weatherIntensity" | "windSpeed">>;
export type SharedSculptDab = { path: { vx: number; vz: number }[]; dt: number; tap?: boolean };
type SharedAqueductChange =
  | { action: "shift"; delta: number }
  | { action: "style"; style: number }
  | { action: "level"; delta: 1 | -1 }
  | { action: "outlet"; outlet: Conduit["outlet"] }
  | { action: "connection"; role: AqueductConnectionRole; setting: AqueductConnectionSetting }
  | { action: "fit" }
  | { action: "remove" };
export type SharedAqueductTarget = { gx: number; gz: number; scope: AqueductScope } | { keys: string[] };
export type SharedAqueductCommand = { kind: "aqueduct"; expected: string } & SharedAqueductTarget & SharedAqueductChange;
export type SharedFacilityCommand =
  | { kind: "facility"; id: string; key: "pressure" | "fill"; value: number }
  | { kind: "facility"; id: string; key: "heldStorage"; value?: number };

export type SharedCommand =
  | { kind: "place"; defId: string; points: GridPoint[]; rotation: number; level: number; variant?: number; faceManually?: boolean; reviewedRoute?: boolean; steps?: string; maxSpend?: number }
  | { kind: "regrade-road"; id: string; scope: RoadRegradeScope; expected: string }
  | { kind: "fit-landform" | "convert-wall"; id: string; expected: string }
  | { kind: "upgrade" | "demolish" | "rotate" | "maintain"; id: string }
  | { kind: "move"; id: string; gx: number; gz: number }
  | { kind: "level"; id: string; level: number }
  | { kind: "group-move"; ids: string[]; gx: number; gz: number }
  | { kind: "group-upgrade" | "group-demolish"; ids: string[] }
  | { kind: "style"; ids: string[]; choice: StyleChoice }
  | { kind: "sculpt"; tool: SharedTool; points: GridPoint[]; radius: number }
  | { kind: "works"; tool: InfrastructureTool; points: GridPoint[] }
  | { kind: "live-sculpt"; tool: InfrastructureTool; dabs: SharedSculptDab[] }
  | SharedAqueductCommand
  | SharedFacilityCommand
  | { kind: "transit"; mode: TravelMode; depot: string; stops: string[]; formation?: RailFormation; vesselId?: string; line?: string }
  | { kind: "rail-edit"; line: string; stops: string[]; formation: RailFormation }
  | { kind: "vessel"; id: string; action: "sail" | "recall" | "moor" | "auto"; destination?: [number, number] }
  | { kind: "speed"; value: number }
  | { kind: "era"; era: string }
  | { kind: "weather"; patch: SharedWeather }
  | { kind: "undo" | "redo"; scope?: IslandUndoScope }
  | SharedProjectCommand;

type SharedResult = { state: GameState; label: string; undoable: boolean; undoKind?: SharedUndoKind };
export const sharedMode = (value: unknown): value is SharedMode => SHARED_MODES.some(mode => mode === value);
export const MAX_SHARED_ELEMENTS = 8_000;
export const MAX_SHARED_ROUTE_LENGTH = 192;
const MAX_AQUEDUCT_SAMPLES = 12_000;
const MAX_EDIT_GROUP = 500;

function sitePoint(p: GridPoint) {
  return p && Number.isInteger(p.gx) && Number.isInteger(p.gz) && withinMap(p.gx, p.gz);
}

export function sharedWorld(mode: SharedMode, raw?: GameState, starter?: "blank" | "starter"): GameState {
  if (!sharedMode(mode)) throw Error("Choose God, Real or Survival mode.");
  const state = createInitialGameState(mode);
  if (!raw) {
    if (starter === "starter") {
      place(state, { kind: "place", defId: "roads", points: [{ gx: -1, gz: 0 }, { gx: 0, gz: 0 }, { gx: 1, gz: 0 }], rotation: 0, level: 1 }, () => crypto.randomUUID());
      place(state, { kind: "place", defId: "house", points: [{ gx: 0, gz: 1 }], rotation: 0, level: 1 }, () => crypto.randomUUID());
      place(state, { kind: "place", defId: "shops", points: [{ gx: 0, gz: -1 }], rotation: 0, level: 1 }, () => crypto.randomUUID());
      recomputeConnectivityAndMetrics(state);
    }
    return state;
  }
  if (raw.mode !== mode || !Array.isArray(raw.elements) || raw.elements.length > MAX_SHARED_ELEMENTS) throw Error("This copy has unsupported game data.");
  const [checked] = readWorldFile(JSON.stringify({ format: "pixel_civ_world_v1", state: raw }));
  if (!Number.isInteger(raw.currentStage) || !Number.isInteger(raw.highestStageReached) ||
    raw.highestStageReached < raw.currentStage || raw.highestStageReached > STAGES.length ||
    raw.population < 0 || raw.happiness < 0 || raw.happiness > 100 || raw.activePlaySec < 0) throw Error("This copy has unsupported progression data.");
  for (const el of checked.state.elements) {
    if (!el.id || el.id.length > 100 || el.defId.startsWith("custom_") ||
      el.spanX > getElementFootprintLimit(el.defId) || el.spanZ > getElementFootprintLimit(el.defId) ||
      el.level < 1 || el.level > getMaxElementLevel(el.defId) || el.variant < 0 || el.variant >= styleCount(el.defId) ||
      el.rotation < 0 || el.rotation > 3) throw Error("This copy contains unsupported elements or custom designs.");
  }

  // A room always has its own island identity, independent of gifts or history on the solo save.
  const copy = { ...state, ...checked.state, islandId: state.islandId, toasts: [], constructionHistory: [] };
  delete copy.cityHistory;
  delete copy.undoOrder;
  delete copy.islandGiftTotals;
  delete copy.exampleWorldId;
  delete copy.exampleViewpoint;
  delete copy.exampleReturnMode;
  delete copy.cameraView;
  if (copy.infrastructure) {
    copy.infrastructure = { ...copy.infrastructure, undo: [], redo: [] };
    migrateLegacyAqueducts(copy);
  }
  migrateCenteredHighways(copy);
  recomputeConnectivityAndMetrics(copy);
  return copy;
}

function commandPoints(points: GridPoint[], limit: number, voxel = false): GridPoint[] {
  if (!Array.isArray(points) || !points.length || points.length > limit || !points.every(sitePoint)) {
    throw Error("Choose a shorter stroke inside the island map.");
  }
  return points.map(({ gx, gz, vx, vz }) => {
    if (!voxel || (vx === undefined && vz === undefined)) return { gx, gz };
    if (!Number.isInteger(vx) || !Number.isInteger(vz) ||
        Math.floor(vx! / VOXELS_PER_TILE) !== gx || Math.floor(vz! / VOXELS_PER_TILE) !== gz) throw Error("Invalid sculpt point.");
    return { gx, gz, vx, vz };
  });
}

/** Works samples only need their tile coordinates for an aqueduct route. Keep deliberate backtracking. */
export function compactAqueductPoints(points: readonly GridPoint[]): GridPoint[] {
  const route: GridPoint[] = [];
  for (const { gx, gz } of points) {
    const previous = route.at(-1);
    if (previous?.gx !== gx || previous.gz !== gz) route.push({ gx, gz });
  }
  return route;
}

function sharedWorksPoints(tool: InfrastructureTool, samples: GridPoint[]): GridPoint[] {
  if (tool.kind !== "aqueduct") return commandPoints(samples, MAX_SHARED_ROUTE_LENGTH, tool.precision === "voxel");
  const points = compactAqueductPoints(commandPoints(samples, MAX_AQUEDUCT_SAMPLES));
  if (points.length > MAX_SHARED_ROUTE_LENGTH || aqueductRoutePoints(points, tool.aqueductAnchor).length > MAX_SHARED_ROUTE_LENGTH) {
    throw Error("Choose a shorter aqueduct route.");
  }
  return points;
}

const networkSteps = [[0,-1], [1,0], [0,1], [-1,0]] as const;

/** The full gesture stays in one edit, including turns, revisits and gaps that remain unbuilt. */
export function packNetworkStroke(points: GridPoint[]): Pick<Extract<SharedCommand, {kind:"place"}>, "points" | "steps"> {
  if (points.length < 2) return {points};
  const steps = points.slice(1).map(({gx,gz},i) =>
    networkSteps.findIndex(([dx,dz]) => gx - points[i].gx === dx && gz - points[i].gz === dz));
  return {points:[points[0]], steps:steps.join("")};
}

function sharedNetworkPoints(cmd: Extract<SharedCommand, {kind:"place"}>) {
  if (cmd.steps === undefined) return commandPoints(cmd.points, MAX_SHARED_ROUTE_LENGTH);
  const points = commandPoints(cmd.points,1);
  if (typeof cmd.steps !== "string" || cmd.steps.length >= MAX_NETWORK_STROKE_POINTS || !/^[0-3]+$/.test(cmd.steps)) {
    throw Error("Choose a continuous route inside the island.");
  }
  let {gx,gz} = points[0];
  for (const step of cmd.steps) {
    const [dx,dz] = networkSteps[Number(step)];
    gx += dx;
    gz += dz;
    if (!withinMap(gx,gz)) throw Error("Choose a continuous route inside the island.");
    points.push({gx,gz});
  }
  return points;
}

function place(state: GameState, cmd: Extract<SharedCommand, { kind: "place" }>, id: () => string) {
  if (!Object.hasOwn(ELEMENT_BY_ID, cmd.defId) || cmd.defId.startsWith("custom_")) throw Error("Choose a catalog element.");
  const def = ELEMENT_BY_ID[cmd.defId];
  const rotation = Number.isInteger(cmd.rotation) && cmd.rotation >= 0 && cmd.rotation <= 3 ? cmd.rotation : 0;
  const level = Number.isInteger(cmd.level) ? cmd.level : 1;
  const manual = cmd.faceManually === true;
  if (linearBuild(def)) {
    if (cmd.maxSpend !== undefined && (!Number.isFinite(cmd.maxSpend) || cmd.maxSpend < 0)) throw Error("Invalid construction budget.");
    const route = applyNetworkStroke(state, def.id, sharedNetworkPoints(cmd), level, rotation, manual, cmd.variant, id,
      {maxSpend:cmd.maxSpend, elementLimit:MAX_SHARED_ELEMENTS});
    if (route.reason) throw Error(route.reason);
    if (!route.placed.length) return;
    return "Built " + def.name + (route.placed.length > 1 ? " ×" + route.placed.length : "");
  }

  if (cmd.steps !== undefined) throw Error("Choose one lot for this element.");
  const [{gx,gz}] = commandPoints(cmd.points,1);
  const plan = planConstruction(state, def, gx, gz, level, rotation, manual);
  if (!plan.valid) throw Error(plan.reason || "This space is already occupied or unsuitable.");
  if (state.elements.length >= MAX_SHARED_ELEMENTS && !plan.replaceId) throw Error("This shared island has reached its element limit.");
  const variant = state.mode === "god" && Number.isInteger(cmd.variant) && cmd.variant! >= 0 && cmd.variant! < styleCount(plan.def.id)
    ? cmd.variant! : randomVariant(plan.def.id);
  const placed: PlacedElement = {
    id: id(), defId: plan.def.id, gx, gz, level: plan.level, rotation: plan.rotation,
    spanX: plan.spanX, spanZ: plan.spanZ, variant,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 1, animKind: "place",
    overWater: plan.overWater, roadAxis: plan.roadAxis, pedestrianDeck: plan.pedestrianDeck,
  };
  if (plan.replaceId) {
    placed.waterUnderlay = state.elements.find(e => e.id === plan.replaceId);
    state.elements = state.elements.filter(e => e.id !== plan.replaceId);
  }
  if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Construction");
  state.elements.push(placed);
  applyLandformPlacement(state, placed);
  settleStreetFacing(state, placed, manual);
  return "Built " + def.name;
}

const scalar = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const tag = (value: unknown, allowed: readonly string[]) => typeof value === "string" && allowed.includes(value);

const worksOptions: Record<string, (value: unknown) => boolean> = {
  radius: v => scalar(v, 0, 8),
  voxelRadius: v => Number.isInteger(v) && scalar(v, 0, 64),
  precision: v => tag(v, ["tile", "voxel"]),
  strength: v => scalar(v, 0.25, 2),
  targetElevation: v => scalar(v, -12, 24),
  depth: v => scalar(v, 0.25, 12),
  height: v => scalar(v, -12, 24),
  material: v => tag(v, ["grass", "sand", "rock", "clay", "wetland", "snow"]),
  plant: v => typeof v === "string" && plantSpacing(v) !== undefined,
  style: v => Number.isInteger(v) && scalar(v, 0, 3),
  outlet: v => tag(v, ["auto", "north", "east", "south", "west", "cap"]),
  aqueductAnchor: v => v !== null && typeof v === "object" && sitePoint(v as GridPoint),
  aqueductIntake: v => validAqueductRouteConnection("intake", v),
  aqueductDischarge: v => validAqueductRouteConnection("discharge", v),
  upgradeLevel: v => Number.isInteger(v) && scalar(v, 1, AQUEDUCT_LEVELS.length),
  mode: v => tag(v, ["foot", "road", "rail", "highway", "freeway"]),
  shape: v => tag(v, ["arch", "truss", "suspension", "lift", "beam"]),
  railType: v => tag(v, ["timber", "viaduct", "steel", "elevated", "highlevel"]),
  lift: v => tag(v, ["auto", "open", "closed"]),
  lanes: v => [2, 4, 6, 8, 10, 12].includes(Number(v)) && typeof v === "number",
  signal: v => tag(v, ["yield", "auto", "north", "east"]),
  period: v => scalar(v, 2, 120),
  layout: v => tag(v, ["diamond", "trumpet", "directional"]),
  orientation: v => Number.isInteger(v) && scalar(v, 0, 3),
  flow: v => scalar(v, 0, 24),
  waterLevel: v => scalar(v, -12, 24),
  gate: v => tag(v, ["open", "closed"]),
  eraseLayer: v => tag(v, ["terrain", "deck", "aqueduct", "street", "works"]),
  level: v => typeof v === "boolean",
  live: v => typeof v === "boolean",
};

export function sharedWorksTool(tool: InfrastructureTool): InfrastructureTool {
  if (!tool || typeof tool.kind !== "string" || !Object.hasOwn(TOOL_STAGES, tool.kind)) throw Error("Choose a valid Public Works tool.");
  const effective: InfrastructureTool = { kind: tool.kind };
  for (const [key, value] of Object.entries(tool)) {
    if (key === "kind" || value === undefined) continue;
    if (!Object.hasOwn(worksOptions, key) || !worksOptions[key](value) ||
        ((key.startsWith("aqueduct") || key === "upgradeLevel") && tool.kind !== "aqueduct") ||
        (key === "plant" && tool.kind !== "plant_brush")) {
      throw Error("Invalid Public Works settings.");
    }
    Object.assign(effective, { [key]: value });
  }
  if ((tool.kind === "bridge" || tool.kind === "dam" || tool.kind === "aqueduct") && tool.height !== undefined && tool.height < 0) {
    throw Error("Choose a positive height.");
  }
  if (effective.aqueductAnchor) {
    const { gx, gz } = effective.aqueductAnchor;
    effective.aqueductAnchor = { gx, gz };
  }
  return effective;
}

function aqueductEdit(command: SharedAqueductCommand): AqueductEdit {
  switch (command.action) {
    case "shift":
      if (scalar(command.delta, -24, 24)) return { kind: "shift", delta: command.delta };
      break;
    case "style":
      if (Number.isSafeInteger(command.style) && scalar(command.style, 0, 3)) return { kind: "style", style: command.style };
      break;
    case "level":
      if (command.delta === 1 || command.delta === -1) return { kind: "level", delta: command.delta };
      break;
    case "outlet":
      if (worksOptions.outlet(command.outlet)) return { kind: "outlet", outlet: command.outlet };
      break;
    case "connection":
      if ((command.role === "intake" || command.role === "discharge") && validAqueductConnection(command.role, command.setting))
        return { kind: "connection", role: command.role, setting: command.setting };
      break;
    case "fit": return { kind: "fit" };
    case "remove": return { kind: "remove" };
  }
  throw Error("Choose a valid aqueduct action.");
}

function editFacility(state: GameState, command: SharedFacilityCommand): SharedResult {
  if (state.mode !== "god") throw Error("Water facility controls are available in God mode.");
  const facility = state.elements.find(item => item.id === command.id);
  if (!facility) throw Error("Choose an existing water facility.");
  if (command.key === "pressure") {
    if (!["wells", "water_pumping_station", "desalination_plant"].includes(facility.defId) ||
        !scalar(command.value, 0, 40)) throw Error("Choose a source pressure from 0 to 40 m.");
  } else if (command.key === "fill" || command.key === "heldStorage") {
    if (!["municipal_reservoir", "water_towers"].includes(facility.defId) ||
        ((command.value !== undefined || command.key === "fill") && !scalar(command.value, 0, 100 * facility.level))) {
      throw Error("Choose an available storage amount for this facility.");
    }
  } else {
    throw Error("Choose a valid water facility control.");
  }
  setFacilityControl(state, facility.id, command.key, command.value);
  recomputeConnectivityAndMetrics(state);
  return { state, label: "Adjusted " + ELEMENT_BY_ID[facility.defId].name, undoable: false };
}

/** Replay one locally previewed gesture through the same restrictions, terrain and charging as solo play. */
function applyLiveSculpt(state: GameState, command: Extract<SharedCommand, { kind: "live-sculpt" }>): SharedResult {
  const tool = sharedWorksTool(command.tool);
  if (!isLandKind(tool.kind) && !isOutdoorTool(tool)) throw Error("Choose a Sculpt or outdoor brush.");
  const dabs = command.dabs;
  if (!Array.isArray(dabs) || !dabs.length || dabs.length > 900) throw Error("Choose a shorter Sculpt gesture.");
  let points = 0, work = 0;
  for (const dab of dabs) {
    if (!dab || !scalar(dab.dt, 0, 0.6) || !Array.isArray(dab.path) || !dab.path.length || dab.path.length > 128) {
      throw Error("Invalid Sculpt gesture.");
    }
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const point of dab.path) {
      if (!point || !Number.isInteger(point.vx) || !Number.isInteger(point.vz) ||
        !withinMap(Math.floor(point.vx / VOXELS_PER_TILE), Math.floor(point.vz / VOXELS_PER_TILE))) {
        throw Error("Choose voxel columns inside the island map.");
      }
      minX = Math.min(minX, point.vx);
      minZ = Math.min(minZ, point.vz);
      maxX = Math.max(maxX, point.vx);
      maxZ = Math.max(maxZ, point.vz);
    }
    const margin = 2 * (tool.voxelRadius ?? 16) + 32;
    work += (maxX - minX + margin) * (maxZ - minZ + margin);
    points += dab.path.length;
    if (points > 4096 || work > 8_000_000 || maxX - minX > 512 || maxZ - minZ > 512) {
      throw Error("Choose a shorter Sculpt gesture.");
    }
  }
  if (isOutdoorTool(tool)) {
    const lock = outdoorStage(state,tool);
    if (lock) throw Error(lock);
    const stroke = new OutdoorStroke(state,tool);
    for (const dab of dabs) {
      stroke.dab(dab.path,state.money);
      if (stroke.stopped) break;
    }
    if (!stroke.commit(state)) throw Error(stroke.commitError ?? stroke.stopped ?? "The brush didn't place anything here.");
    recomputeConnectivityAndMetrics(state);
    return { state, label: stroke.label, undoable: true, undoKind: "terrain" };
  }
  const anchor = dabs[0].path[0];
  const session = beginSculpt(state, tool, anchor.vx, anchor.vz);
  if ("reason" in session) throw Error(session.reason);
  for (const { path, dt } of dabs) {
    dabSculpt(state, session, path, dt);
    if (session.stopped) break;
  }
  const cost = commitSculpt(state, session);
  if (cost < 0) throw Error(session.commitError ?? session.stopped ?? "The gesture did not change the ground.");
  recomputeConnectivityAndMetrics(state);
  return { state, label: "Sculpted " + tool.kind, undoable: true, undoKind: "terrain" };
}

function validateSharedFormation(formation: RailFormation) {
  if (!formation || !Object.hasOwn(LOCOMOTIVES, formation.engine) ||
      !Array.isArray(formation.cars) || formation.cars.length > 24 || !formation.cars.every(car => Object.hasOwn(CARS, car)) ||
      typeof formation.name !== "string" || formation.name.length > 80 ||
      !["passenger", "freight", "mixed"].includes(formation.service) || !scalar(formation.frequency, 1, 120) ||
      !["all", "day", "night"].includes(formation.schedule) || !["circuit", "shuttle"].includes(formation.pattern) ||
      !["normal", "express"].includes(formation.priority)) throw Error("Choose a valid train formation.");
}

function selection(state: GameState, ids: string[]) {
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_EDIT_GROUP ||
    !ids.every(id => typeof id === "string") || new Set(ids).size !== ids.length) throw Error("Choose a valid group.");
  const keys = new Set(ids);
  const elements = state.elements.filter(el => keys.has(el.id));
  if (elements.length !== ids.length) throw Error("Part of that group has moved or been removed.");
  return elements;
}

function changeWeather(state: GameState, patch: SharedWeather) {
  if (state.mode !== "god" || !patch || typeof patch !== "object") throw Error("Weather editing is available in God mode.");
  for (const [key, value] of Object.entries(patch)) {
    switch (key) {
      case "weather":
        if (!tag(value, ["clear", "cloudy", "rain", "storm"])) throw Error("Invalid weather.");
        state.weather = value as WeatherKind;
        break;
      case "weatherLocked": case "timeLocked":
        if (typeof value !== "boolean") throw Error("Invalid lock setting.");
        state[key] = value;
        break;
      case "timeOfDay":
        if (!scalar(value, 0, 24)) throw Error("Invalid time setting.");
        state.timeOfDay = Number(value);
        break;
      case "weatherIntensity":
        if (!scalar(value, 0.3, 1.5)) throw Error("Invalid weather intensity.");
        state.weatherIntensity = Number(value);
        break;
      case "windSpeed":
        if (!scalar(value, 0.2, 2.5)) throw Error("Invalid wind speed.");
        state.windSpeed = Number(value);
        break;
      default: throw Error("Invalid weather setting.");
    }
  }
}

function editSingle(state: GameState, cmd: Extract<SharedCommand, { id: string }>) {
  if (typeof cmd.id !== "string") throw Error("Unknown edit.");
  const el = state.elements.find(item => item.id === cmd.id);
  if (!el) throw Error("That element has moved or been removed.");
  const def = ELEMENT_BY_ID[el.defId];
  if (cmd.kind==="convert-wall") {
    if (!convertLegacyWall(state,cmd.id,cmd.expected)) throw Error("The wall has changed. Preview the route again.");
    return "Fit the Great Wall to the ridge";
  }
  if (cmd.kind === "fit-landform") {
    if (!applyLandformFit(state, el, cmd.expected)) throw Error("The ground has changed. Review the terrain fit again.");
    return "Fit " + def.name + " terrain";
  }
  if (cmd.kind === "move") {
    if (!sitePoint(cmd) || !relocatePlacedElement(state, el, cmd.gx, cmd.gz)) throw Error("That element does not fit there.");
    settleStreetFacing(state, el, false);
    return "Moved " + def.name;
  }
  if (cmd.kind === "demolish") {
    removeSharedGroup(state, [el]);
    return "Removed " + def.name;
  }
  if (cmd.kind === "level") {
    if (state.mode !== "god" || !Number.isInteger(cmd.level) || cmd.level < 1) {
      throw Error("Direct level changes are available in God mode.");
    }
    const crossing = crossingPieces(state, el);
    if (crossing.length) {
      if (!resizeCrossing(state, el, cmd.level)) throw Error("The crossing cannot fit this level.");
    } else if (cmd.level > getMaxElementLevel(el.defId) || !resizeElementForLevel(state, el, cmd.level)) {
      throw Error("The building cannot fit this level.");
    }
    return "Changed " + def.name + " to level " + cmd.level;
  }
  if (cmd.kind === "upgrade") {
    const result = upgradeElementDirect(state, el.id, false);
    if (!result.ok) throw Error(result.reason || "This element cannot upgrade.");
    return "Upgraded " + def.name;
  }
  if (cmd.kind === "rotate") {
    if (def.isNetwork) throw Error("Select a building to rotate.");
    delete el.awaitingStreet;
    if (el.spanX !== el.spanZ && !checkPlacementValid(state, def, el.gx, el.gz, el.spanZ, el.spanX, new Set([el.id])).valid) {
      el.rotation = (el.rotation + 2) % 4;
    } else {
      [el.spanX, el.spanZ] = [el.spanZ, el.spanX];
      el.rotation = (el.rotation + 1) % 4;
    }
    return "Rotated " + def.name;
  }
  if (cmd.kind === "maintain") {
    const status = maintenanceStatus(state, el);
    if (status === "none" || status === "healthy") throw Error("This element does not need maintenance.");
    maintainElement(state, el.id);
    return "Maintained " + def.name;
  }
  throw Error("Unknown edit.");
}

function removeSharedGroup(state: GameState, elements: PlacedElement[]) {
  const selected = new Set(elements.map(el => el.id));
  const spans = state.infrastructure?.spans;
  const runs = new Set(elements.flatMap(el => {
    const run = spans?.[`${el.gx},${el.gz}`]?.run;
    return run && !run.startsWith("junction-") ? [run] : [];
  }));
  if (runs.size && state.elements.some(el => !selected.has(el.id) && runs.has(spans?.[`${el.gx},${el.gz}`]?.run ?? ""))) {
    throw Error("Select the entire crossing or remove it through Public Works.");
  }
  removePlacedElements(state, selected);
}

export function applySharedCommand(before: GameState, cmd: SharedCommand, id = () => crypto.randomUUID()): SharedResult {
  const result = applyCommand(before, cmd, id);
  if (result.state !== before && !result.undoable && cmd.kind !== "undo" && cmd.kind !== "redo" &&
    rememberCityEdit(before, result.state, result.label)) return { ...result, undoable: true, undoKind: "city" };
  return result;
}

function applyCommand(before: GameState, cmd: SharedCommand, id: () => string): SharedResult {
  const state = structuredClone(before);
  let label: string;
  if (cmd.kind === "speed") {
    if (![0, 1, 2, 4].includes(cmd.value)) throw Error("Invalid simulation speed.");
    state.playSpeed = cmd.value;
    return { state, label: cmd.value ? "Set speed to " + cmd.value + "×" : "Paused simulation", undoable: false };
  }
  if (cmd.kind === "era") {
    if (typeof cmd.era !== "string" || !Object.hasOwn(ERA_LABELS, cmd.era)) throw Error("Choose a valid time period.");
    const era = normalizeEra(cmd.era);
    state.appearanceEra = era;
    return { state, label: "Applied " + ERA_LABELS[era], undoable: false };
  }
  if (cmd.kind === "weather") {
    changeWeather(state, cmd.patch);
    return { state, label: "Changed weather or time", undoable: false };
  }
  if (cmd.kind === "redo") {
    if (cmd.scope !== undefined && cmd.scope !== "terrain") throw Error("That edit cannot be redone.");
    if (!redoInfrastructure(state)) throw Error("That terrain edit can no longer be restored.");
    recomputeConnectivityAndMetrics(state);
    return { state, label: "Redid terrain edit", undoable: true, undoKind: "terrain" };
  }
  if (cmd.kind === "undo") {
    const result = undoIslandEdit(state, cmd.scope);
    if (!result.ok) throw Error(result.reason || "There is no edit to undo.");
    return { state, label: "Undid " + (result.label ?? "an edit"), undoable: false };
  }
  if (state.gameOver) throw Error("This island has reached the end of its Survival run.");
  if (cmd.kind === "place") {
    const built = place(state, cmd, id);
    if (!built) return { state: before, label: "", undoable: false };
    label = built;
  } else if (cmd.kind === "regrade-road") {
    if (typeof cmd.id !== "string" || (cmd.scope !== "segment" && cmd.scope !== "connected") ||
        typeof cmd.expected !== "string" || !/^\d{1,3}:[a-z0-9]{1,8}$/.test(cmd.expected)) throw Error("Select the road again before regrading.");
    const route = applyRoadRegrade(state, cmd.id, cmd.scope, cmd.expected);
    if (!route.valid) throw Error(route.reason || "This route cannot be regraded.");
    label = route.roads.length > 1 ? "Regraded road route" : "Regraded road";
  }
  else if (cmd.kind === "live-sculpt") return applyLiveSculpt(state, cmd);
  else if (cmd.kind === "sculpt" || cmd.kind === "works") {
    let tool: InfrastructureTool;
    if (cmd.kind === "works") tool = sharedWorksTool(cmd.tool);
    else {
      if (!SCULPT_TOOLS.includes(cmd.tool)) throw Error("Choose a sculpting tool.");
      const voxel = ["raise", "lower", "smooth", "flatten"].includes(cmd.tool);
      const radius = Number.isInteger(cmd.radius) ? Math.max(0, Math.min(8, cmd.radius)) : 0;
      tool = { kind: cmd.tool, ...(voxel ? { precision: "voxel", voxelRadius: radius } : {}), radius: 1 };
    }
    if (isOutdoorTool(tool)) throw Error("Use the live brush for paths and planting.");
    const terrainUndo = state.infrastructure?.undo.at(-1);
    const points = sharedWorksPoints(tool, cmd.points);
    const plan = applyInfrastructureStroke(state, tool, points);
    if (!plan.valid) throw Error(plan.reason);
    recomputeConnectivityAndMetrics(state);
    return { state, label: "Edited " + tool.kind, undoable: state.infrastructure?.undo.at(-1) !== terrainUndo, undoKind: "terrain" };
  } else if (cmd.kind === "aqueduct") {
    if (typeof cmd.expected !== "string" || !cmd.expected) throw Error("Select the aqueduct again before editing.");
    let keys: string[] | null;
    if ("keys" in cmd) {
      if (!Array.isArray(cmd.keys) || !cmd.keys.length || !cmd.keys.every(key => {
        if (typeof key !== "string") return false;
        const [gx,gz] = key.split(",").map(Number);
        return withinMap(gx,gz) && key === gx + "," + gz;
      })) throw Error("Choose existing aqueduct tiles.");
      keys = [...new Set(cmd.keys)];
    } else {
      if (!sitePoint(cmd) || !["segment", "section", "network"].includes(cmd.scope)) throw Error("Select the aqueduct again before editing.");
      keys = aqueductRunAt(state, cmd.gx, cmd.gz, cmd.scope);
    }
    if (!keys || cmd.expected !== aqueductSelectionFingerprint(state, keys)) {
      throw Error("This aqueduct changed. Select it again before editing.");
    }
    const edit = aqueductEdit(cmd);
    const result = applyAqueductEdit(state, keys, edit);
    if (!result.valid) throw Error(result.reason);
    recomputeConnectivityAndMetrics(state);
    return { state, label: edit.kind === "remove" ? "Removed aqueduct" : "Edited aqueduct", undoable: true, undoKind: "terrain" };
  } else if (cmd.kind === "facility") {
    return editFacility(state, cmd);
  } else if (cmd.kind === "transit") {
    if (!Object.hasOwn(modeNames, cmd.mode) || typeof cmd.depot !== "string" || !Array.isArray(cmd.stops) ||
        cmd.stops.length > 24 || !cmd.stops.every(s => typeof s === "string")) throw Error("Choose a service and valid stops.");
    if (cmd.vesselId !== undefined && (cmd.mode !== "ferry" || typeof cmd.vesselId !== "string")) throw Error("Choose a passenger boat.");
    if (cmd.line !== undefined && (typeof cmd.line !== "string" || cmd.mode !== "ferry" ||
        !state.mobility?.lines.some(line=>line.id===cmd.line&&line.mode==="ferry"))) throw Error("Choose a ferry service.");
    const formation = cmd.formation;
    if (formation) {
      if (cmd.mode !== "rail") throw Error("Choose a railway service for this formation.");
      validateSharedFormation(formation);
    }
    const line = addLine(state, cmd.mode, cmd.depot, cmd.stops.length ? cmd.stops : autoStops(state, cmd.mode, cmd.depot).slice(0, 24), formation, cmd.vesselId, cmd.line);
    if (!line) throw Error("This service cannot be started.");
    recomputeConnectivityAndMetrics(state);
    const label=(cmd.line?"Updated ":"Started ")+modeNames[cmd.mode]+" service";
    const undoable=cmd.mode==="ferry"&&rememberCityEdit(before,state,label);
    return { state, label, undoable, undoKind: undoable?"city":undefined };
  } else if (cmd.kind === "rail-edit") {
    if (typeof cmd.line !== "string" || !Array.isArray(cmd.stops) ||
      cmd.stops.length > 24 || !cmd.stops.every(stop => typeof stop === "string")) throw Error("Choose a railway line and valid stops.");
    validateSharedFormation(cmd.formation);
    const trains = lineTrains(state, cmd.line);
    const lead = trains[0];
    if (!lead || lead.mode !== "rail") throw Error("Choose an existing railway line.");
    for (const train of trains) changeFormation(state, train.id, { ...cmd.formation, cars: [...cmd.formation.cars] });
    if (lead.stops.join() !== cmd.stops.join()) replanRailStops(state, lead, cmd.stops);
    recomputeConnectivityAndMetrics(state);
    return { state, label: "Updated railway service", undoable: false };
  } else if (cmd.kind === "vessel") {
    const boat = state.elements.find(el => el.id === cmd.id);
    if (!boat || !vesselIds.has(boat.defId) || !["sail", "recall", "moor", "auto"].includes(cmd.action) ||
      (cmd.destination && (!Array.isArray(cmd.destination) || cmd.destination.length !== 2 ||
        !sitePoint({ gx: cmd.destination[0], gz: cmd.destination[1] })))) throw Error("Choose a vessel and a valid destination.");
    dispatchVessel(state, boat.id, cmd.action, cmd.destination);
    const label=cmd.action==="auto"?"Released boat for ferry service":cmd.action==="recall"?"Recalled vessel":cmd.action==="moor"?"Moored vessel":"Dispatched vessel";
    const undoable=rememberCityEdit(before,state,label);
    return { state,label,undoable,undoKind:undoable?"city":undefined };
  } else if (cmd.kind === "group-move") {
    selection(state, cmd.ids);
    if (!sitePoint(cmd) || !relocateGroup(state, cmd.ids, cmd.gx, cmd.gz).valid) throw Error("That group does not fit there.");
    label = "Moved " + cmd.ids.length + " elements";
  } else if (cmd.kind === "group-upgrade") {
    selection(state, cmd.ids);
    if (!upgradeGroup(state, cmd.ids).upgraded) throw Error("This group cannot upgrade.");
    label = "Upgraded group";
  } else if (cmd.kind === "group-demolish") {
    removeSharedGroup(state, selection(state, cmd.ids));
    label = "Removed " + cmd.ids.length + " elements";
  } else if (cmd.kind === "style") {
    selection(state, cmd.ids);
    const choice = cmd.choice;
    if (!choice || !["set", "next", "mix"].includes(choice.kind) || (choice.defId !== undefined && !Object.hasOwn(ELEMENT_BY_ID, choice.defId)) ||
        (choice.kind === "set" && (!Number.isSafeInteger(choice.variant) || choice.variant < 0 || choice.variant > 64))) throw Error("Choose a valid style.");
    if (!restyleGroup(state, cmd.ids, choice)) throw Error("Those styles were already applied.");
    label = "Changed styles";
  } else if ("id" in cmd && ["move", "rotate", "demolish", "maintain", "upgrade", "level", "fit-landform", "convert-wall"].includes(cmd.kind)) {
    label = editSingle(state, cmd);
  } else {
    throw Error("This edit is unavailable on this shared island.");
  }
  recomputeConnectivityAndMetrics(state);
  if (cmd.kind === "maintain") return { state, label, undoable: false };
  const previousJournal = state.constructionHistory;
  rememberBuildingEdit(before, state, label);
  return { state, label, undoable: state.constructionHistory !== previousJournal, undoKind: "building" };
}
