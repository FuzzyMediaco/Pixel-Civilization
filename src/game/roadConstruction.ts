import { PreviewOccupancy } from "./previewOccupancy";
import { linearBuild } from "./greatWall";
import { ELEMENT_BY_ID, styleCount, type CivElementDef } from "./catalog";
import { transfer } from "./cityEconomy";
import { withinMap } from "./mapBounds";
import { strokeRoadAxis } from "./roadCorridors";
import { applyRoadEarthworks } from "./roadEarthworks";
import { roadSiteAccess } from "./parcelEdges";
import { isGradeRoad, planRoadGrades, type RoadGrade } from "./roadGrades";
import { buildOccupancyMap, PEDESTRIAN_IDS, planConstruction, type GameState, type PlacedElement } from "./simulation";
import { settleStreetFacing } from "./streetFacing";
import { applyLandformPlacement, DIRECTIONS, roadPortOpen, tileKey, type GridPoint } from "./terrain";

// Shared rooms encode one character per step, within their socket message limit.
export const MAX_NETWORK_STROKE_POINTS = 80_000;

export type NetworkStrokePiece = ReturnType<typeof planConstruction> & GridPoint;

export type SkippedNetworkTile = GridPoint & {reason: string};

export interface NetworkStrokePlan {
  valid: boolean;
  reason?: string;
  points: GridPoint[];
  pieces: NetworkStrokePiece[];
  reused: PlacedElement[];
  skipped: SkippedNetworkTile[];
  cost: number;
  grades: Record<string, RoadGrade>;
  gradeCritical: boolean;
}

export type NetworkStrokeResult = NetworkStrokePlan & { placed: PlacedElement[] };

export interface NetworkStrokeOptions {
  maxSpend?: number;
  elementLimit?: number;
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

export function networkStrokeSite(id: string, piece: NetworkStrokePiece, variant: number, roadGrade?: RoadGrade): PlacedElement {
  const {gx, gz, def, spanX, spanZ, rotation, level, overWater, roadAxis, pedestrianDeck} = piece;
  return {
    id, gx, gz, defId: def.id, spanX, spanZ, rotation, level, variant,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 1, animKind: "place",
    ...(overWater && {overWater}), ...(roadAxis && {roadAxis}), ...(pedestrianDeck && {pedestrianDeck}),
    ...(roadGrade && {roadGrade}), ...(def.id==="great_wall" && {wallSegment:true}),
  };
}

function reusesNetworkTile(placed: PlacedElement | undefined, def: CivElementDef): placed is PlacedElement {
  if (!placed) return false;
  if (!def.isRoadNetwork) return placed.defId === def.id;
  return Boolean(ELEMENT_BY_ID[placed.defId]?.isRoadNetwork &&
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
function fitRoadStroke(state: GameState, pieces: NetworkStrokePiece[], occupancy: ReadonlyMap<string,PlacedElement>, skipped: Map<string,SkippedNetworkTile>) {
  const pending = connectedRoadPieces(pieces.map((piece,index) => networkStrokeSite("route-preview-" + index,piece,0)));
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

/** Plan a catalog network stroke in draw order. Local placement failures leave gaps in the route. */
export function planNetworkStroke(state: GameState, defId: string, samples: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, {maxSpend = Infinity, elementLimit = Infinity, occupancy = buildOccupancyMap(state.elements)}: NetworkStrokeOptions = {}): NetworkStrokePlan {
  const item = ELEMENT_BY_ID[defId];
  const def = item?.id==="great_wall" ? {...item, isNetwork:true, cost:Math.ceil(item.cost/5)} : item;
  const drawn = routePoints(samples);
  const empty: NetworkStrokePlan = {valid:false, points:drawn ?? [], pieces:[], reused:[], skipped:[], cost:0, grades:{}, gradeCritical:false};
  if (!def || !linearBuild(def)) return {...empty, reason: "Choose a network element."};
  if (!drawn?.length) return {...empty, reason: "Draw a continuous route inside the island."};
  if (state.gameOver) return {...empty, reason: "This island has reached the end of its Survival run."};

  const meetDriveway = def.isRoadNetwork && drawn.length > 1;
  const start = meetDriveway ? drivewayEndpoint(state, drawn, 0, drawn.length - 1, 1, def.id, occupancy) : 0;
  const end = meetDriveway ? drivewayEndpoint(state, drawn, drawn.length - 1, start, -1, def.id, occupancy) : drawn.length - 1;
  const points = drawn.slice(start, end + 1);
  const terrain = {...state, economy: state.economy && {...state.economy, raw: {...state.economy.raw}}};
  const seen = new Set<string>();
  const reused: PlacedElement[] = [];
  const drawnPieces: {point:GridPoint; index:number; key:string}[] = [];
  for (const [index,point] of points.entries()) {
    const key = pointKey(point);
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = occupancy.get(key);
    if (reusesNetworkTile(existing,def)) reused.push(existing);
    else drawnPieces.push({point,index,key});
  }

  const gradeRejected = new Map<string,SkippedNetworkTile>();
  let skipped: Map<string,SkippedNetworkTile>, pieces: NetworkStrokePiece[], grades: Record<string,RoadGrade>;
  // If a rejected grade reserved a shoulder, budget or slot, try the later tiles again
  // using only the reservations that survived. Every retry eliminates at least one tile.
  for (;;) {
    const planned = new PreviewOccupancy(occupancy);
    const candidates: NetworkStrokePiece[] = [];
    let remaining = Math.min(maxSpend, state.money);
    let slots = elementLimit - state.elements.length;
    let checkReservations = false;
    skipped = new Map(gradeRejected);
    for (const {point,index,key} of drawnPieces) {
      if (gradeRejected.has(key)) continue;
      const {gx,gz} = point;
      const placement = planConstruction(terrain,def,gx,gz,level,rotation,faceManually,strokeRoadAxis(points,index),planned,false);
      if (!placement.valid) {
        const occupant = occupancy.get(key);
        const name = occupant && ELEMENT_BY_ID[occupant.defId]?.name;
        const reason = name && placement.reason === "Space already occupied" ? name + " occupies this tile." : placement.reason;
        skipped.set(key,{gx,gz,reason:reason ?? "This tile is unavailable."});
        checkReservations ||= !!placement.roadAxis && candidates.length > 0;
        continue;
      }
      if (placement.cost > 0 && placement.cost > remaining || slots <= 0 && !placement.replaceId) {
        skipped.set(key,{gx,gz,reason:slots <= 0 && !placement.replaceId ? "Island element limit" : "Outside the construction budget"});
        checkReservations = true;
        continue;
      }
      const piece = {...placement,gx,gz};
      candidates.push(piece);
      planned.set(key,networkStrokeSite("route-preview-" + index,piece,0));
      remaining -= piece.cost;
      if (!piece.replaceId) slots--;
    }
    if (!def.isRoadNetwork) {
      pieces = candidates;
      grades = {};
      break;
    }
    ({pieces,grades} = fitRoadStroke(state,candidates,occupancy,skipped));
    if (!checkReservations || pieces.length === candidates.length) break;
    for (const candidate of candidates) {
      const key = pointKey(candidate), blocked = skipped.get(key);
      if (blocked) gradeRejected.set(key,blocked);
    }
  }

  const orderedSkips = Array.from(seen,key => skipped.get(key)).filter((tile): tile is SkippedNetworkTile => tile !== undefined);
  const cost = pieces.reduce((total,piece) => total + piece.cost,0);
  return {...empty, valid:pieces.length > 0, points, pieces, grades, cost, reused, skipped:orderedSkips, gradeCritical:Object.keys(grades).length > 0};
}

const variantDirections = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function networkStrokeVariant(mode: GameState["mode"], piece: NetworkStrokePiece, variant: number | undefined,
  occupancy: ReadonlyMap<string, PlacedElement>): number {
  const count = styleCount(piece.def.id);
  if (mode === "god" && variant !== undefined && Number.isInteger(variant) && variant >= 0 && variant < count) return variant;
  for (const [dx,dz] of variantDirections) {
    const neighbor = occupancy.get(tileKey(piece.gx + dx, piece.gz + dz));
    if (neighbor && (neighbor.defId === piece.def.id || (piece.def.isRoadNetwork && ELEMENT_BY_ID[neighbor.defId]?.isRoadNetwork))) {
      return neighbor.variant % count;
    }
  }
  return 0;
}

/** Use a plan computed from this edit's current state. The entire stroke is one charge and one undo. */
export function placeNetworkStroke(state: GameState, plan: NetworkStrokePlan, variant: number | undefined,
  makeId: () => string, occupancy = buildOccupancyMap(state.elements)): PlacedElement[] {
  if (!plan.valid) return [];
  const replaced = new Set<string>();
  const placed = plan.pieces.map(piece => {
    const key = pointKey(piece);
    const site = networkStrokeSite(makeId(),piece,networkStrokeVariant(state.mode,piece,variant,occupancy),plan.grades[key]);
    if (piece.replaceId) {
      site.waterUnderlay = occupancy.get(key);
      replaced.add(piece.replaceId);
    }
    occupancy.set(key,site);
    return site;
  });

  state.elements = [...state.elements.filter(site => !replaced.has(site.id)), ...placed];
  if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Construction");
  if (plan.gradeCritical) applyRoadEarthworks(state, placed, plan.grades);
  for (const site of placed) {
    if (ELEMENT_BY_ID[site.defId].isWaterFeature) {
      applyLandformPlacement(state,site,(gx,gz) => {
        if (gx === site.gx && gz === site.gz) return false;
        const key = tileKey(gx,gz), neighbor = occupancy.get(key);
        return Boolean((neighbor && !ELEMENT_BY_ID[neighbor.defId]?.isWaterFeature) ||
          state.infrastructure?.conduits[key] || state.infrastructure?.spans[key]);
      });
    }
    settleStreetFacing(state,site,false,occupancy);
  }
  return placed;
}

export function applyNetworkStroke(state: GameState, defId: string, points: readonly GridPoint[], level: number, rotation: number,
  faceManually = false, variant?: number, makeId: () => string = () => crypto.randomUUID(), options: NetworkStrokeOptions = {}): NetworkStrokeResult {
  const occupancy = buildOccupancyMap(state.elements);
  const plan = planNetworkStroke(state, defId, points, level, rotation, faceManually, {...options, occupancy});
  return {...plan, placed:placeNetworkStroke(state,plan,variant,makeId,occupancy)};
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
        if (!surfaceRoad(state, next) || next.roadGrade || seen.has(next.id) || !reusesNetworkTile(next, ELEMENT_BY_ID[start.defId]) ||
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

/** A saved display parcel converts only when its entire proposed ridge line fits. */
export function previewWallConversion(state: GameState, id: string) {
  const site=state.elements.find(e=>e.id===id&&e.defId==="great_wall"&&!e.wallSegment);
  if(!site) return;
  const alongX=site.spanX>=site.spanZ;
  const points=Array.from({length:alongX?site.spanX:site.spanZ},(_,i)=>({
    gx:site.gx+(alongX?i:Math.floor(site.spanX/2)),
    gz:site.gz+(alongX?Math.floor(site.spanZ/2):i),
  }));
  const draft={...state,mode:"god" as const,elements:state.elements.filter(e=>e.id!==id)};
  const plan=planNetworkStroke(draft,site.defId,points,site.level,site.rotation);
  if(!plan.valid || plan.pieces.length!==points.length)return;
  const expected=JSON.stringify([id,site.level,site.variant,site.gx,site.gz,site.spanX,site.spanZ,site.rotation]);
  return {plan,expected,draft,site};
}
export function convertLegacyWall(state: GameState, id: string, expected: string, makeId:()=>string=()=>crypto.randomUUID()) {
  const review=previewWallConversion(state,id);
  if(!review||review.expected!==expected)return false;
  const {plan,draft,site}=review;
  let first=true;
  const built=placeNetworkStroke(draft,{...plan,cost:0},site.variant,()=> {
    if(!first)return makeId();
    first=false;
    return id;
  });
  if(!built.length)return false;
  for(const section of built) section.wallLegacyShare=1/built.length;
  state.elements=draft.elements;
  return true;
}
