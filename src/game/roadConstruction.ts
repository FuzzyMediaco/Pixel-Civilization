import { ELEMENT_BY_ID, styleCount, type CivElementDef } from "./catalog";
import { transfer } from "./cityEconomy";
import { withinMap } from "./mapBounds";
import { strokeRoadAxis } from "./roadCorridors";
import { applyRoadEarthworks } from "./roadEarthworks";
import { roadSiteAccess } from "./parcelEdges";
import { isGradeRoad, planRoadGrades, type RoadGrade } from "./roadGrades";
import { buildOccupancyMap, PEDESTRIAN_IDS, planConstruction, type GameState, type PlacedElement } from "./simulation";
import { settleStreetFacing } from "./streetFacing";
import { DIRECTIONS, roadPortOpen, tileKey, type GridPoint } from "./terrain";

export type RoadConstructionPiece = ReturnType<typeof planConstruction> & GridPoint;

export type SkippedRoadTile = GridPoint & {reason: string};

export interface RoadRoutePlan {
  valid: boolean;
  reason?: string;
  points: GridPoint[];
  pieces: RoadConstructionPiece[];
  reused: PlacedElement[];
  skipped: SkippedRoadTile[];
  cost: number;
  grades: Record<string, RoadGrade>;
  gradeCritical: boolean;
  blocked?: GridPoint;
  detour?: "obstacle";
}

export type RoadConstructionResult = RoadRoutePlan & { placed: PlacedElement[] };

export function roadRouteReviewKey(plan: RoadRoutePlan): string {
  return JSON.stringify([plan.valid, plan.reason, plan.detour, plan.cost, plan.grades, plan.skipped, plan.pieces.map(piece => [
    piece.gx, piece.gz, piece.def.id, piece.level, piece.rotation, piece.roadAxis, piece.replaceId,
  ])]);
}

interface RoadRouteOptions {
  /** Used for alternatives that must connect the two ends without a gap. */
  requireComplete?: boolean;
  requireBudget?: boolean;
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

const pointKey = ({gx,gz}: GridPoint) => tileKey(gx,gz);

function connectedRoadPieces(sites: PlacedElement[]): PlacedElement[][] {
  const remaining = new Map(sites.map(site => [pointKey(site),site]));
  const components: PlacedElement[][] = [];
  for (const [key,site] of remaining) {
    const component = [site];
    remaining.delete(key);
    for (const item of component) {
      for (const [dx,dz] of DIRECTIONS) {
        const neighbor = tileKey(item.gx + dx,item.gz + dz), next = remaining.get(neighbor);
        if (next) {
          remaining.delete(neighbor);
          component.push(next);
        }
      }
    }
    components.push(component);
  }
  return components;
}

/** Fit all selected neighbors together. Remove an actual obstruction before refitting either side's exposed mouths. */
function fitRoadStroke(state: GameState, pieces: RoadConstructionPiece[], occupancy: ReadonlyMap<string,PlacedElement>, skipped: Map<string,SkippedRoadTile>) {
  const pending = connectedRoadPieces(pieces.map((piece,index) => pendingRoad("route-preview-" + index,piece,0)));
  const grades: Record<string,RoadGrade> = {};
  while (pending.length) {
    const segment = pending.pop()!;
    if (!segment.length) continue;
    const grade = planRoadGrades(state,segment,occupancy);
    if (grade.valid) {
      Object.assign(grades,grade.profiles);
      continue;
    }
    const reason = grade.reason ?? "This road cannot follow the ground here.";
    const blocked = grade.blocked && pointKey(grade.blocked);
    const rest = segment.filter(site => pointKey(site) !== blocked);
    // All failures from the grade solver identify a tile. If a future check covers the
    // whole segment, keep the rejected segment out of construction and report its reason.
    if (rest.length === segment.length) {
      for (const {gx,gz} of segment) skipped.set(tileKey(gx,gz),{gx,gz,reason});
    } else {
      skipped.set(blocked!,{...grade.blocked!,reason});
      pending.push(...connectedRoadPieces(rest));
    }
  }
  return {grades,pieces:pieces.filter(piece => !skipped.has(pointKey(piece)))};
}

/** Stage, terrain, occupancy, bridge conversions and grades form a single preview. */
export function planRoadRoute(state: GameState, defId: string, samples: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, {requireComplete = false, requireBudget = false, occupancy = buildOccupancyMap(state.elements)}: RoadRouteOptions = {}): RoadRoutePlan {
  const def = ELEMENT_BY_ID[defId];
  const drawn = routePoints(samples);
  const empty: RoadRoutePlan = {valid:false, points:drawn ?? [], pieces:[], reused:[], skipped:[], cost:0, grades:{}, gradeCritical:false};
  if (!def?.isRoadNetwork) return {...empty, reason: "Choose a road, path, or bridge."};
  if (!drawn?.length) return {...empty, reason: "Draw a continuous route inside the island."};
  if (state.gameOver) return {...empty, reason: "This island has reached the end of its Survival run."};
  const start = drawn.length > 1 ? drivewayEndpoint(state, drawn, 0, drawn.length - 1, 1, def.id, occupancy) : 0;
  const end = drawn.length > 1 ? drivewayEndpoint(state, drawn, drawn.length - 1, start, -1, def.id, occupancy) : 0;
  const points = drawn.slice(start, end + 1);

  const terrainPlan = {...state, economy: state.economy && {...state.economy, raw: {...state.economy.raw}}};
  const seen = new Set<string>();
  const reused: PlacedElement[] = [];
  const drawnPieces: {point:GridPoint; index:number; key:string}[] = [];
  for (const [index,point] of points.entries()) {
    const key = pointKey(point);
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = occupancy.get(key);
    if (existing && sameRoadUse(existing,def)) reused.push(existing);
    else drawnPieces.push({point,index,key});
  }

  const gradeRejected = new Map<string,SkippedRoadTile>();
  let skipped: Map<string,SkippedRoadTile>, pieces: RoadConstructionPiece[], grades: Record<string,RoadGrade>;
  // A provisional highway can reserve a shoulder before the fitter discovers a blocked
  // aqueduct or rock bay. Recheck draw order after releasing such a reservation.
  for (;;) {
    const planned = new Map(occupancy);
    const candidates: RoadConstructionPiece[] = [];
    let provisionalShoulders = false;
    skipped = new Map(gradeRejected);
    for (const {point,index,key} of drawnPieces) {
      if (gradeRejected.has(key)) continue;
      const {gx,gz} = point;
      const placement = planConstruction(terrainPlan,def,gx,gz,level,rotation,faceManually,strokeRoadAxis(points,index),planned,false);
      if (!placement.valid) {
        const existing = occupancy.get(key);
        const name = existing && ELEMENT_BY_ID[existing.defId]?.name;
        const interior = index > 0 && index < points.length - 1;
        const reason = name && placement.reason === "Space already occupied"
          ? name + (interior ? " blocks this route." : " blocks this endpoint.")
          : placement.reason ?? "This tile is unavailable.";
        skipped.set(key,{gx,gz,reason});
        if (placement.roadAxis && candidates.length) provisionalShoulders = true;
        continue;
      }
      const piece = {...placement,gx,gz};
      candidates.push(piece);
      planned.set(key,pendingRoad("route-preview-"+index,piece,0));
    }
    ({pieces,grades} = fitRoadStroke(state,candidates,occupancy,skipped));
    if (!provisionalShoulders || pieces.length === candidates.length) break;
    for (const candidate of candidates) {
      const key = pointKey(candidate), blocked = skipped.get(key);
      if (blocked) gradeRejected.set(key,blocked);
    }
  }

  let cost = pieces.reduce((total,piece) => total + piece.cost,0);
  let budgetIssue: string | undefined;
  if (cost > 0 && cost > state.money) {
    if (requireBudget || requireComplete || Object.keys(grades).length) {
      budgetIssue = `Need $${cost.toLocaleString()} to build this route.`;
    } else {
      // Flat solo painting can still buy the affordable tiles in draw order. Grade exactly
      // those tiles because omitting a neighbor can change a road mouth or bridge landing.
      let remaining = state.money;
      const affordable = pieces.filter(piece => {
        if (!piece.cost || piece.cost <= remaining) {
          remaining -= piece.cost;
          return true;
        }
        skipped.set(pointKey(piece),{gx:piece.gx,gz:piece.gz,reason:`Need $${piece.cost.toLocaleString()} to build ${piece.def.name}.`});
        return false;
      });
      ({pieces,grades} = fitRoadStroke(state,affordable,occupancy,skipped));
      cost = pieces.reduce((total,piece) => total + piece.cost,0);
    }
  }
  const orderedSkips = Array.from(seen,key => skipped.get(key)).filter((tile): tile is SkippedRoadTile => tile !== undefined);
  const preview = {...empty, points, pieces, grades, cost, reused, skipped:orderedSkips, gradeCritical:Object.keys(grades).length > 0};
  const first = orderedSkips[0];
  if (first && (requireComplete || !pieces.length)) {
    const interior = points.slice(1,-1).some(point => pointKey(point) === pointKey(first));
    return {...preview,reason:first.reason,blocked:{gx:first.gx,gz:first.gz},detour:interior ? "obstacle" : undefined};
  }
  if (budgetIssue) return {...preview,reason:budgetIssue};
  if (!pieces.length) return {...preview,reason:"Extend the route to an empty tile."};
  return {...preview,valid:true};
}

const variantDirections = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Revalidate immediately before any mutations. One charge and one set of earthworks cover the route. */
export function applyRoadRoute(state: GameState, defId: string, points: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, variant?: number, makeId: () => string = () => crypto.randomUUID(), requireBudget = false): RoadConstructionResult {
  const occupancy = buildOccupancyMap(state.elements);
  const plan = planRoadRoute(state, defId, points, level, rotation, faceManually, {requireBudget, occupancy});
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
