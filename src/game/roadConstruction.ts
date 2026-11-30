import { ELEMENT_BY_ID, styleCount, type CivElementDef } from "./catalog";
import { transfer } from "./cityEconomy";
import { withinMap } from "./mapBounds";
import { strokeRoadAxis } from "./roadCorridors";
import { applyRoadEarthworks } from "./roadEarthworks";
import { roadSiteAccess } from "./parcelEdges";
import { isGradeRoad, planRoadGrades, type RoadGrade } from "./roadGrades";
import { buildOccupancyMap, getTileTerrainKind, PEDESTRIAN_IDS, planConstruction, type GameState, type PlacedElement } from "./simulation";
import { settleStreetFacing } from "./streetFacing";
import { DIRECTIONS, roadPortOpen, tileKey, type GridPoint } from "./terrain";

export type RoadConstructionPiece = ReturnType<typeof planConstruction> & GridPoint;

export interface RoadRoutePlan {
  valid: boolean;
  reason?: string;
  points: GridPoint[];
  pieces: RoadConstructionPiece[];
  reused: PlacedElement[];
  cost: number;
  grades: Record<string, RoadGrade>;
  gradeCritical: boolean;
  blocked?: GridPoint;
  detour?: "obstacle";
}

export type RoadConstructionResult = RoadRoutePlan & { placed: PlacedElement[] };

export function roadRouteReviewKey(plan: RoadRoutePlan): string {
  return JSON.stringify([plan.valid, plan.reason, plan.detour, plan.cost, plan.grades, plan.pieces.map(piece => [
    piece.gx, piece.gz, piece.def.id, piece.level, piece.rotation, piece.roadAxis, piece.replaceId,
  ])]);
}

interface RoadRouteOptions {
  requireComplete?: boolean;
  occupancy?: ReadonlyMap<string, PlacedElement>;
}

/** Copy the routed cells once, preserving a deliberate turn or revisit. */
function routePoints(samples: readonly GridPoint[]): GridPoint[] | undefined {
  const points: GridPoint[] = [];
  for (const {gx, gz} of samples) {
    if (!withinMap(gx, gz)) return;
    const previous = points.at(-1);
    if (previous?.gx === gx && previous.gz === gz) continue;
    if (previous && Math.abs(gx - previous.gx) + Math.abs(gz - previous.gz) !== 1) return;
    points.push({gx, gz});
  }
  return points;
}

function pendingRoad(id: string, piece: RoadConstructionPiece, variant: number, roadGrade?: RoadGrade): PlacedElement {
  const {gx, gz, def, spanX, spanZ, rotation, level, overWater, roadAxis, pedestrianDeck} = piece;
  return {
    id, gx, gz, defId: def.id, spanX, spanZ, rotation, level, variant,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 1, animKind: "place",
    ...(overWater && {overWater}), ...(roadAxis && {roadAxis}), ...(pedestrianDeck && {pedestrianDeck}),
    ...(roadGrade && {roadGrade}),
  };
}

function sameRoadUse(placed: PlacedElement | undefined, def: CivElementDef): boolean {
  return Boolean(placed && ELEMENT_BY_ID[placed.defId]?.isRoadNetwork &&
    (PEDESTRIAN_IDS.has(def.id) === (PEDESTRIAN_IDS.has(placed.defId) || placed.pedestrianDeck === true)));
}

/** A drag can start or finish on a building. Its adjoining open driveway is the route endpoint. */
function drivewayEndpoint(state: GameState, points: readonly GridPoint[], start: number, end: number, step: 1 | -1,
  defId: string, occupancy: ReadonlyMap<string, PlacedElement>): number {
  const ownerAt = (i: number) => occupancy.get(tileKey(points[i].gx, points[i].gz));
  const lot = ownerAt(start);
  if (!lot || ELEMENT_BY_ID[lot.defId]?.isNetwork || lot.sculptsTerrain) return start;
  let edge = start;
  while (edge !== end && ownerAt(edge) === lot) edge += step;
  if (ownerAt(edge) === lot) return start;
  // The grade solver checks the height separately. This check preserves the lot's actual gate and rotation.
  const point = points[edge];
  const access = roadSiteAccess({ ...point, defId }, occupancy);
  return access.some(port => port.site.id === lot.id && port.kind === "drive" &&
    roadPortOpen(state, point.gx, point.gz, port.dx, port.dz)) ? edge : start;
}

/** Stage, terrain, occupancy, bridge conversions and grades form a single preview. */
export function planRoadRoute(state: GameState, defId: string, samples: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, { requireComplete = false, occupancy = buildOccupancyMap(state.elements) }: RoadRouteOptions = {}): RoadRoutePlan {
  const def = ELEMENT_BY_ID[defId];
  const drawn = routePoints(samples);
  const empty: RoadRoutePlan = {valid: false, points: drawn ?? [], pieces: [], reused: [], cost: 0, grades: {}, gradeCritical: false};
  if (!def?.isRoadNetwork) return {...empty, reason: "Choose a road, path, or bridge."};
  if (!drawn?.length) return {...empty, reason: "Draw a continuous route inside the island."};
  if (state.gameOver) return {...empty, reason: "This island has reached the end of its Survival run."};
  const start = drawn.length > 1 ? drivewayEndpoint(state, drawn, 0, drawn.length - 1, 1, def.id, occupancy) : 0;
  const end = drawn.length > 1 ? drivewayEndpoint(state, drawn, drawn.length - 1, start, -1, def.id, occupancy) : 0;
  const points = drawn.slice(start, end + 1);

  const terrainPlan = {...state, economy: state.economy && {...state.economy, raw: {...state.economy.raw}}};
  const planned = new Map(occupancy);
  const seen = new Set<string>();
  const pieces: RoadConstructionPiece[] = [];
  const candidates: PlacedElement[] = [];
  const reused: PlacedElement[] = [];
  let obstruction: {reason: string; blocked: GridPoint; occupied?: boolean; detour?: RoadRoutePlan["detour"]} | undefined;
  for (const [index, point] of points.entries()) {
    const {gx, gz} = point, key = tileKey(gx, gz);
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = occupancy.get(key);
    if (existing && sameRoadUse(existing, def)) {
      reused.push(existing);
      continue;
    }
    const placement = planConstruction(terrainPlan, def, gx, gz, level, rotation, faceManually, strokeRoadAxis(points, index), planned, false);
    const piece = {...placement, gx, gz};
    const candidate = pendingRoad(`route-preview-${index}`, piece, 0);
    if (!piece.valid) {
      if (piece.reason === "Space already occupied" && existing) {
        const name = ELEMENT_BY_ID[existing.defId]?.name ?? "A placed element";
        const canDetour = index > 0 && index < points.length - 1;
        obstruction ??= { reason: `${name} blocks ${canDetour ? "this route. Try a detour." : "this endpoint. Draw beside its driveway or footprint."}`, blocked: point, occupied: true, detour: canDetour ? "obstacle" : undefined };
      } else {
        if (getTileTerrainKind(gx, gz, state) !== "water") candidates.push(candidate);
        obstruction ??= {reason: piece.reason || "A tile is unavailable.", blocked: point,
          detour: index > 0 && index < points.length - 1 ? "obstacle" : undefined};
      }
      continue;
    }
    candidates.push(candidate);
    planned.set(key, candidate);
    pieces.push(piece);
  }

  const grade = planRoadGrades(state, candidates, occupancy);
  const gradeCritical = !grade.valid || Object.keys(grade.profiles).length > 0;
  const cost = pieces.reduce((total, piece) => total + piece.cost, 0);
  const preview = {...empty, points, pieces, reused, cost, grades: grade.profiles, gradeCritical};
  if (obstruction && (requireComplete || gradeCritical || obstruction.occupied)) {
    return {...preview, reason: obstruction.reason, blocked: obstruction.blocked, detour: obstruction.detour};
  }
  if (!grade.valid) return {...preview, reason: grade.reason ?? "This road cannot follow the ground safely.", blocked: grade.blocked,
    detour: points.length <= 1 ? undefined : "obstacle"};
  if (!pieces.length) return {...preview, ...obstruction, reason: obstruction?.reason ?? "Extend the route to an empty tile."};
  if (cost <= state.money || cost === 0) return {...preview, valid: true};
  if (requireComplete || gradeCritical) return {...preview, reason: `Need $${cost.toLocaleString()} to build this route.`};

  // A flat solo stroke has always been able to paint only the tiles it can afford.
  let affordableCost = 0;
  const affordable = pieces.filter(piece => {
    if (piece.cost && affordableCost + piece.cost > state.money) return false;
    affordableCost += piece.cost;
    return true;
  });
  return {...preview, pieces: affordable, cost: affordableCost, valid: affordable.length > 0,
    reason: affordable.length ? undefined : `Need $${pieces[0].cost.toLocaleString()} to build ${pieces[0].def.name}.`};
}

const variantDirections = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Revalidate immediately before any mutations. One charge and one set of earthworks cover the route. */
export function applyRoadRoute(state: GameState, defId: string, points: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, variant?: number, makeId: () => string = () => crypto.randomUUID(), requireComplete = false): RoadConstructionResult {
  const occupancy = buildOccupancyMap(state.elements);
  const plan = planRoadRoute(state, defId, points, level, rotation, faceManually, {requireComplete, occupancy});
  if (!plan.valid) return {...plan, placed: []};

  const replaced = new Set<string>();
  const placed = plan.pieces.map(piece => {
    const count = styleCount(piece.def.id);
    const selected = state.mode === "god" && Number.isInteger(variant) && variant! >= 0 && variant! < count;
    const inherited = variantDirections.map(([dx, dz]) => occupancy.get(tileKey(piece.gx + dx, piece.gz + dz)))
      .find(neighbor => neighbor && ELEMENT_BY_ID[neighbor.defId]?.isRoadNetwork)?.variant ?? 0;
    const key = tileKey(piece.gx, piece.gz);
    const road = pendingRoad(makeId(), piece, selected ? variant! : inherited % count, plan.grades[key]);
    if (piece.replaceId) {
      road.waterUnderlay = occupancy.get(key);
      replaced.add(piece.replaceId);
    }
    occupancy.set(key, road);
    return road;
  });

  state.elements = [...state.elements.filter(road => !replaced.has(road.id)), ...placed];
  if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Construction");
  if (plan.gradeCritical) applyRoadEarthworks(state, placed, plan.grades);
  for (const road of placed) settleStreetFacing(state, road, faceManually, occupancy);
  return {...plan, placed};
}

export type RoadRegradeScope = "segment" | "connected";

export interface RoadRegradePlan {
  valid: boolean;
  reason?: string;
  roads: PlacedElement[];
  grades: Record<string, RoadGrade>;
  expected: string;
  blocked?: GridPoint;
}

const ROAD_REGRADE_LIMIT = 192;

function surfaceRoad(state: GameState, road: PlacedElement | undefined): road is PlacedElement {
  return Boolean(road && isGradeRoad(state, road));
}

function roadSelectionFingerprint(roads: readonly PlacedElement[]) {
  let hash = 2166136261;
  const data = JSON.stringify(roads.map(road => [road.id, road.gx, road.gz, road.defId, road.roadAxis, road.roadGrade]));
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
  return `${roads.length}:${(hash >>> 0).toString(36)}`;
}

/** Regrade one segment or one connected surface route, keeping adjoining decks and other road grades fixed. */
export function planRoadRegrade(state: GameState, id: string, scope: RoadRegradeScope = "segment"): RoadRegradePlan {
  const empty: RoadRegradePlan = {valid: false, roads: [], grades: {}, expected: ""};
  if (state.gameOver) return {...empty, reason: "This island has reached the end of its Survival run."};
  const start = state.elements.find(road => road.id === id);
  if (!surfaceRoad(state, start)) return {...empty, reason: "Choose a surface road or path to regrade."};
  if (start.roadGrade) return {...empty, reason: "This road already has a fitted grade."};
  const occupancy = buildOccupancyMap(state.elements);
  const roads = [start];
  const seen = new Set([start.id]);
  if (scope === "connected") {
    for (const road of roads) {
      for (const [dx, dz] of DIRECTIONS) {
        const next = occupancy.get(tileKey(road.gx + dx, road.gz + dz));
        if (!surfaceRoad(state, next) || next.roadGrade || seen.has(next.id) || !sameRoadUse(next, ELEMENT_BY_ID[start.defId]) ||
            !roadPortOpen(state, road.gx, road.gz, dx, dz)) continue;
        if (roads.length === ROAD_REGRADE_LIMIT) return {...empty, reason: "Choose one segment for a network this large."};
        roads.push(next);
        seen.add(next.id);
      }
    }
  }
  roads.sort((a, b) => a.gx - b.gx || a.gz - b.gz);
  // Keep previously fitted pavement fixed. Its roadbed has already been cut or filled.
  const grade = planRoadGrades(state, roads, occupancy);
  const expected = roadSelectionFingerprint(roads);
  const result: RoadRegradePlan = {valid: grade.valid, reason: grade.reason, blocked: grade.blocked, roads, grades: grade.profiles, expected};
  if (!result.valid) return result;
  const changed = roads.some(road => {
    const profile = grade.profiles[tileKey(road.gx, road.gz)];
    return JSON.stringify(profile) !== JSON.stringify(road.roadGrade);
  });
  return changed ? result : {...result, valid: false, reason: "This road already fits the slope."};
}

export function applyRoadRegrade(state: GameState, id: string, scope: RoadRegradeScope = "segment", expected?: string): RoadRegradePlan {
  const plan = planRoadRegrade(state, id, scope);
  if (expected !== undefined && plan.expected !== expected) return {...plan, valid: false, reason: "This road selection changed. Select it again."};
  if (!plan.valid) return plan;
  const changed = plan.roads.filter(road => {
    const profile = plan.grades[tileKey(road.gx, road.gz)];
    if (profile) road.roadGrade = profile;
    else delete road.roadGrade;
    return Boolean(profile);
  });
  applyRoadEarthworks(state, changed, plan.grades);
  return plan;
}
