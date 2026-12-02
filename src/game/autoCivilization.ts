import { CITY_MILESTONE } from "./progression";
import { ELEMENT_BY_ID, ELEMENTS, getMaxElementLevel, getStandardFootprintForLevel, STAGES, type CivElementDef } from "./catalog";
import { OUTDOOR_IDS } from "./outdoorCatalog";
import { cityMilestoneTier, AUTHORITY_BUILDINGS, buildingCharges, economyOf, stagePopulationThreshold, transfer, upgradeReadiness } from "./cityEconomy";
import { basePollution } from "./cityDynamics";
import { cellFromIndex, cellIndex, GRID_MIN, GRID_MAX, GRID_SIZE, withinMap } from "./mapBounds";
import {
  buildingLockReason, buildOccupancyMap, makeElementId,
  getConnectedRoadCoordSet, hasCoastalLotAccess, maintainAllElements, placedUpgradeCost, planConstruction, recomputeConnectivityAndMetrics, upgradeElementDirect,
  type GameState, type PlacedElement,
} from "./simulation";
import { cellBeyondEdge, getParcelEdges, parcelAccessSteps, PARCEL_SIDES } from "./parcelEdges";
import { FARM_ANCHOR_IDS, FARM_MODULE_IDS } from "./expansionCatalog";
import { isFarmPiece } from "./farmNetworks";
import { firstCompatibleDrive, settleStreetFacing } from "./streetFacing";
import { standardRoadLanes, VEHICLE_ROADS } from "./roadStandards";
import { streetDemand } from "./streetDemand";
import { addLine, autoStops, eligibleDepots, eligibleStops, hasNavigableHarbor, type TravelMode } from "./mobility";
import { defaultFormation, formationPrice } from "./railOperations";
import { getTravelNetwork, perimeter, vesselIds, waterHull } from "./travelNetwork";
import {
  applyInfrastructureStroke, applyLandformPlacement, aqueductAllowsSite, aqueductIntakeReader, aqueductRunInfo,
  freshWaterFactor, getTerrainCell, planInfrastructureStroke, readWaterService, toolStageAccess,
  type AqueductSide, type GridPoint, type InfrastructureTool,
} from "./terrain";

export type LayoutStyle = "grid" | "ring" | "avenue" | "coastal_spine";
type DistrictStyle = "zoned" | "mixed" | "organic";
type LandUse = "homes" | "market" | "works" | "mixed";

export interface AutoCivProfile {
  seed: number;
  layoutStyle: LayoutStyle;
  districtStyle: DistrictStyle;
  blockW: number;
  blockH: number;
  originX: number;
  originZ: number;
  preferredVariant: number;
}

const directions = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as const;
type Direction = keyof typeof directions;
type Zone = Direction | "coast" | "center";
type Point = [number, number];
const neighbors = Object.values(directions);
const key = (x: number, z: number) => `${x},${z}`;
const waterSides = [[0,-1],[1,0],[0,1],[-1,0]] as const;
const gridPoints = (points: Point[]): GridPoint[] => points.map(([gx,gz]) => ({gx,gz}));

export interface ManagerChoice {
  id: string;
  label: string;
  detail: string;
  action:
    | { kind: "build"; defId: string; zoneHint?: Zone }
    | { kind: "upgrade_best" }
    | { kind: "expand_roads"; direction: Direction }
    | { kind: "continue" }
    | { kind: "skip" };
}

export interface ManagerDecision {
  id: string;
  kicker: string;
  question: string;
  context: string;
  choices: ManagerChoice[];
}

export interface AutoStepOutcome {
  didAct: boolean;
  summary: string;
  placedDefId?: string;
  focusGrid?: Point;
}

const idle = (summary: string): AutoStepOutcome => ({ didAct: false, summary });
const action = (summary: string, el: PlacedElement): AutoStepOutcome => ({
  didAct: true, summary, placedDefId: el.defId, focusGrid: [el.gx, el.gz],
});

function noise(seed: number, x: number, z: number) {
  let a = seed ^ Math.imul(x, 0x45d9f3b) ^ Math.imul(z, 0x27d4eb2d);
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

export function createAutoCivProfile(seed = Date.now() ^ Math.floor(Math.random() * 0xfffffff)): AutoCivProfile {
  const layoutStyles: LayoutStyle[] = ["grid", "ring", "avenue", "coastal_spine"];
  const layoutStyle = layoutStyles[Math.floor(noise(seed, 2, 5) * layoutStyles.length)];
  const districts = noise(seed, 13, 29);
  return {
    seed, layoutStyle, districtStyle: districts < .45 ? "zoned" : districts < .82 ? "mixed" : "organic",
    blockW: layoutStyle === "avenue" ? 7 : 4 + Math.floor(noise(seed, 4, 5) * 3),
    blockH: layoutStyle === "avenue" ? 4 : 4 + Math.floor(noise(seed, 5, 5) * 3),
    originX: -5 + Math.floor(noise(seed, 6, 5) * 11),
    originZ: -5 + Math.floor(noise(seed, 7, 5) * 11),
    preferredVariant: Math.floor(noise(seed, 8, 5) * 4),
  };
}

function landUse(def: CivElementDef): LandUse {
  if (def.popBase) return "homes";
  if (def.category === "commerce") return "market";
  if ((def.power ?? 0) > 0 || (def.water ?? 0) > 0 || (def.waste ?? 0) > 0 ||
    basePollution(def) >= 2 || def.category === "police_military") return "works";
  return "mixed";
}

function districtPreference(profile: AutoCivProfile, def: CivElementDef, x: number, z: number) {
  const use = landUse(def);
  if (use === "mixed" || profile.districtStyle === "organic") return 0;
  const east = Math.floor((x-profile.originX+5)/12);
  const south = Math.floor((z-profile.originZ+5)/12);
  const block = noise(profile.seed,east,south);
  const nearCenter = Math.max(Math.abs(east),Math.abs(south)) <= 1;
  const edge = (profile.seed&1 ? east : south) * (profile.seed&2 ? 1 : -1);
  const district: LandUse = edge >= 2 || (!nearCenter && block < .22) ? "works"
    : profile.districtStyle === "mixed" && block < .76 ? "mixed"
    : nearCenter || block > .78 ? "market" : "homes";
  if (district === use) return -8;
  if (district === "mixed") return use === "works" && basePollution(def) >= 2 ? 6 : -3;
  return district === "works" || use === "works" ? 9 : 4;
}

type Survey = ReturnType<typeof survey>;
const vehicleRoad = (el?: PlacedElement) => !!el && VEHICLE_ROADS.has(el.defId);
const dry = (state: GameState, x: number, z: number) => {
  const cell = getTerrainCell(state, x, z);
  return cell.kind === "land" && cell.depth <= .15;
};

function survey(state: GameState, profile: AutoCivProfile) {
  const occupancy = buildOccupancyMap(state.elements);
  const roads = state.elements.filter(vehicleRoad);
  const counts = new Map<string, number>();
  const categories = new Map<string, number>();
  const homes = state.elements.filter(el => !!ELEMENT_BY_ID[el.defId]?.popBase);
  const emitters = state.elements.filter(el => ELEMENT_BY_ID[el.defId] && basePollution(ELEMENT_BY_ID[el.defId]) > 0);
  const districts = new Map<string, number>();
  const districtKey = (x: number, z: number) => key(Math.floor(x / 12), Math.floor(z / 12));
  for (const {defId,gx,gz} of state.elements) {
    counts.set(defId, (counts.get(defId) ?? 0) + 1);
    const category = ELEMENT_BY_ID[defId]?.category;
    if (category && !ELEMENT_BY_ID[defId]?.isNetwork) {
      categories.set(category, (categories.get(category) ?? 0) + 1);
      const district = districtKey(gx,gz);
      districts.set(district,(districts.get(district) ?? 0) + 1);
    }
  }
  const distance = (x: number, z: number) => {
    const dx = Math.abs(x - profile.originX);
    const dz = Math.abs(z - profile.originZ);
    if (profile.layoutStyle === "ring") return Math.max(dx, dz);
    if (profile.layoutStyle === "coastal_spine") return dx * .7 + dz * 1.15;
    return Math.hypot(dx, dz);
  };
  const roadLine = (x: number, z: number) =>
    (x - profile.originX) % profile.blockW === 0 || (z - profile.originZ) % profile.blockH === 0;
  return { occupancy, roads, homes, emitters, counts, categories, districts, districtKey, distance, roadLine };
}

type Construction = ReturnType<typeof planConstruction>;

function plannedElement(plan: Construction, x: number, z: number, variant: number, id: string): PlacedElement {
  return {
    id, defId: plan.def.id, gx: x, gz: z, spanX: plan.spanX, spanZ: plan.spanZ,
    level: plan.level, rotation: plan.rotation, variant,
    connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 1, animKind: "place",
    ...(plan.overWater ? { overWater: true } : {}),
    ...(plan.roadAxis ? { roadAxis: plan.roadAxis } : {}),
    ...(plan.pedestrianDeck ? { pedestrianDeck: true } : {}),
  };
}

function lotHasAccess(state: GameState, occupancy: Survey["occupancy"], el: PlacedElement) {
  const def = ELEMENT_BY_ID[el.defId];
  if (def.passiveNature || def.isNetwork || def.domain === "water" && el.defId !== "ocean_habitat_ring")
    return !vesselIds.has(el.defId) || hasNavigableHarbor(state, el);
  // Only the lot's perimeter is read by the curb and parcel rules.
  const adjacent = new Map<string, PlacedElement>();
  for (let x = el.gx - 1; x <= el.gx + el.spanX; x++) for (let z = el.gz - 1; z <= el.gz + el.spanZ; z++) {
    const coord = key(x,z);
    const known = x >= el.gx && x < el.gx + el.spanX && z >= el.gz && z < el.gz + el.spanZ ? el : occupancy.get(coord);
    if (known) adjacent.set(coord, known);
  }
  el.autoDrive = firstCompatibleDrive(el, adjacent, state);
  const edges = getParcelEdges(el,adjacent,state);
  if (FARM_MODULE_IDS.has(el.defId) && el.defId !== "fields") return edges.some(edge => {
    if (edge.kind !== "farm" && edge.kind !== "orchard") return false;
    const farm = adjacent.get(key(...cellBeyondEdge(el,edge.side,edge.slot)));
    return farm?.connected && isFarmPiece(farm.defId);
  });
  return parcelAccessSteps(el, adjacent, state, edges).some(({neighbor}) =>
    vehicleRoad(neighbor) || neighbor.connected && !ELEMENT_BY_ID[neighbor.defId]?.passiveNature);
}

function place(
  state: GameState, site: Survey, plan: Construction, x: number, z: number, variant: number,
): PlacedElement | undefined {
  if (!plan.valid || plan.cost > state.money) return;
  if (plan.cost) transfer(state, "treasury", "outside", plan.cost, "Auto-Construction");
  const el = plannedElement(plan, x, z, variant, makeElementId());
  if (plan.replaceId) {
    el.waterUnderlay = state.elements.find(e => e.id === plan.replaceId);
    state.elements = state.elements.filter(e => e.id !== plan.replaceId);
  }
  state.elements.push(el);
  if (plan.def.popBase) site.homes.push(el);
  if (basePollution(plan.def) > 0) site.emitters.push(el);
  applyLandformPlacement(state, el);
  for (let dx = 0; dx < el.spanX; dx++) {
    for (let dz = 0; dz < el.spanZ; dz++) site.occupancy.set(key(x + dx, z + dz), el);
  }
  settleStreetFacing(state, el, false, site.occupancy);
  return el;
}

function buildRoad(state: GameState, site: Survey, points: Point[], profile: AutoCivProfile, turn: number): AutoStepOutcome {
  let last: PlacedElement | undefined;
  let built = 0;
  for (const [x, z] of points) {
    if (!dry(state, x, z) || site.occupancy.has(key(x, z))) break;
    const arterial = (x - profile.originX) % (3 * profile.blockW) === 0 ||
      (z - profile.originZ) % (3 * profile.blockH) === 0;
    const previous = points[built - 1] ?? points[1];
    const axis = previous && previous[1] === z ? "x" : "z";
    const through = axis === "x"
      ? (z - profile.originZ) % (3 * profile.blockH) === 0
      : (x - profile.originX) % (3 * profile.blockW) === 0;
    const wide = through && arterial && points.length >= 5 && previous && state.metrics.congestion > 115 && cityMilestoneTier(state) >= 9;
    const preferred = wide && cityMilestoneTier(state) >= 15 && turn % 3 === 0 ? "freeways"
      : wide ? "highways" : arterial ? "two_lane_roads" : "pretty_roads";
    const options = (turn + profile.seed) % 4 === 0 ? ["roads"] : [preferred,"roads"];
    const plan = options.map(id => planConstruction(state,ELEMENT_BY_ID[id],x,z,1,0,false,axis,site.occupancy))
      .find(candidate => candidate.valid);
    if (!plan) break;
    const builtRoad = place(state, site, plan, x, z, profile.preferredVariant);
    if (!builtRoad) break;
    built++;
    last = builtRoad;
  }
  if (!last) return idle("Finding a new street route");
  recomputeConnectivityAndMetrics(state);
  return action(built === 1 ? "Connected a street tile" : `Opened a new street · ${built} tiles`, last);
}

function extendRoad(state: GameState, site: Survey, profile: AutoCivProfile, turn: number, direction?: Direction) {
  if (!site.roads.length) {
    const start: Point = [profile.originX, profile.originZ];
    const step = profile.seed % 2 === 0 ? directions.east : directions.south;
    const options: Point[] = [start];
    for (let r = 1; r <= 30; r++) for (const [dx, dz] of neighbors) options.push([start[0] + dx*r, start[1] + dz*r]);
    for (const [x, z] of options) {
      if (!dry(state, x, z) || site.occupancy.has(key(x, z))) continue;
      return buildRoad(state, site, Array.from({length: 6}, (_, i) => [x + step[0]*i, z + step[1]*i]), profile, turn);
    }
    return idle("No open starter street site");
  }
  const choices: {points: Point[]; score: number}[] = [];
  const extension = direction ? [directions[direction]] : neighbors;
  const spread = turn % 3 === 0;
  for (const {gx, gz} of site.roads) {
    for (const [dx, dz] of extension) {
      const x = gx + dx, z = gz + dz;
      if (!withinMap(x, z) || site.occupancy.has(key(x, z)) || !dry(state, x, z)) continue;
      const aligned = dx ? (gz - profile.originZ) % profile.blockH === 0 : (gx - profile.originX) % profile.blockW === 0;
      const points: Point[] = [];
      for (let i = 1; i <= 6; i++) {
        const px = gx + i*dx, pz = gz + i*dz;
        if (!withinMap(px, pz) || site.occupancy.has(key(px, pz)) || !dry(state, px, pz)) break;
        points.push([px, pz]);
      }
      const occupiedNeighbors = neighbors.filter(([a,b]) => site.occupancy.has(key(x+a,z+b))).length;
      if (!aligned && occupiedNeighbors >= 3) continue;
      const score = (aligned ? 32 : 0) + points.length*2 - occupiedNeighbors*4 +
        (spread ? .56 : -.34)*site.distance(gx, gz) + noise(profile.seed + turn, x, z)*11 -
        (site.districts.get(site.districtKey(x,z)) ?? 0) * (spread ? 1.1 : .2);
      choices.push({points, score});
    }
  }
  choices.sort((a,b) => b.score - a.score);
  for (const {points} of choices.slice(0, 8)) {
    const outcome = buildRoad(state, site, points, profile, turn);
    if (outcome.didAct) return outcome;
  }
  return idle("No open road extension in this direction");
}

/**
 * Survey dry land by connected component. A crossing must end on a different shore, not
 * grow an open-ended pier. Scan both axes for feasible spans and retain alternate approaches.
 */
function mapCrossings(state: GameState) {
  const land = new Int32Array(GRID_SIZE * GRID_SIZE);
  for (let z = GRID_MIN; z <= GRID_MAX; z++) for (let x = GRID_MIN; x <= GRID_MAX; x++) {
    if (dry(state, x, z)) land[cellIndex(x, z)] = -1;
  }
  const sizes = [0];
  for (let i = 0; i < land.length; i++) {
    if (land[i] !== -1) continue;
    const region = sizes.length;
    const queue = [i];
    land[i] = region;
    for (let j = 0; j < queue.length; j++) {
      const [x,z] = cellFromIndex(queue[j]);
      for (const [dx,dz] of neighbors) {
        if (!withinMap(x+dx,z+dz)) continue;
        const next = cellIndex(x+dx,z+dz);
        if (land[next] !== -1) continue;
        land[next] = region;
        queue.push(next);
      }
    }
    sizes.push(queue.length);
  }
  const crossings: {a: Point; b: Point; length: number; first: number; second: number}[] = [];
  for (const horizontal of [true, false]) for (let line = GRID_MIN; line <= GRID_MAX; line++) {
    let last: Point | undefined;
    let first = 0;
    for (let along = GRID_MIN; along <= GRID_MAX; along++) {
      const point: Point = horizontal ? [along, line] : [line, along];
      const second = land[cellIndex(...point)];
      if (!second) continue;
      if (last && first !== second && sizes[first] >= 25 && sizes[second] >= 25) {
        crossings.push({a: last, b: point, first, second, length: Math.abs(point[0]-last[0])+Math.abs(point[1]-last[1])+1});
      }
      last = point;
      first = second;
    }
  }
  return { land, crossings };
}

const baseCrossings = new Map<number, ReturnType<typeof mapCrossings>>();
function crossingSurvey(state: GameState) {
  if (Object.keys(state.infrastructure?.cells ?? {}).length) return mapCrossings(state);
  const version = state.terrainVersion ?? 1;
  let survey = baseCrossings.get(version);
  if (!survey) {
    survey = mapCrossings(state);
    baseCrossings.set(version, survey);
  }
  return survey;
}

/** Search dry, open streets outward from all existing roads. */
function approachNetwork(site: Survey, land: Int32Array) {
  const parent = new Int32Array(land.length).fill(-2);
  const steps = new Uint16Array(land.length);
  const queue: number[] = [];
  for (const road of site.roads) {
    const idx = cellIndex(road.gx, road.gz);
    if (!land[idx] || parent[idx] !== -2) continue;
    parent[idx] = -1;
    queue.push(idx);
  }
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    const [x,z] = cellFromIndex(from);
    for (const [dx,dz] of neighbors) {
      const nx = x+dx, nz = z+dz;
      if (!withinMap(nx,nz) || site.occupancy.has(key(nx,nz))) continue;
      const next = cellIndex(nx,nz);
      if (!land[next] || parent[next] !== -2) continue;
      parent[next] = from;
      steps[next] = steps[from] + 1;
      queue.push(next);
    }
  }
  return {parent,steps};
}

function approachPath(end:Point, parent:Int32Array) {
  const points:Point[]=[];
  let tile=cellIndex(...end);
  while(parent[tile]>=0) {
    points.push(cellFromIndex(tile));
    tile=parent[tile];
  }
  return points.reverse();
}

function openDistrict(state:GameState, site:Survey, profile:AutoCivProfile, turn:number) {
  const {land}=crossingSurvey(state);
  const {parent,steps}=approachNetwork(site,land);
  const ranked: {point:Point; score:number}[]=[];
  for(let z=GRID_MIN+6;z<GRID_MAX;z+=12) for(let x=GRID_MIN+6;x<GRID_MAX;x+=12) {
    if((site.districts.get(site.districtKey(x,z))??0)>=4) continue;
    const snapX=x-(x-profile.originX)%profile.blockW;
    const snapZ=z-(z-profile.originZ)%profile.blockH;
    const point:Point=[snapX,snapZ];
    const i=cellIndex(...point);
    if(steps[i]<5 || !neighbors.every(([dx,dz])=>dry(state,snapX+dx,snapZ+dz))) continue;
    const score=steps[i]+noise(profile.seed+turn,x,z)*12;
    ranked.push({point,score});
  }
  ranked.sort((a,b)=>a.score-b.score);
  const target=ranked[0];
  if(!target) return idle("Surveying open neighborhoods");
  return buildRoad(state,site,approachPath(target.point,parent).slice(0,10),profile,turn);
}

function connectIsland(state: GameState, site: Survey, profile: AutoCivProfile, turn: number): AutoStepOutcome {
  const arch = {kind: "bridge", shape: "arch", height: 2} as const;
  const suspension = {kind: "bridge", shape: "suspension", height: 2} as const;
  if (toolStageAccess(state, arch)) return idle("Bridge engineering is still locked");

  const {land, crossings} = crossingSurvey(state);
  const served = new Set(site.roads.map(r => land[cellIndex(r.gx, r.gz)]).filter(Boolean));
  const candidates = crossings.flatMap(({a,b,first,second,length}) => {
    if (served.has(first) === served.has(second)) return [];
    if (length > 24 && toolStageAccess(state, suspension)) return [];
    let start = a, end = b;
    if (served.has(second)) [start,end] = [b,a];
    const dx = Math.sign(end[0]-start[0]), dz = Math.sign(end[1]-start[1]);
    for (let i = 0; i < length; i++) {
      const x = start[0]+dx*i, z = start[1]+dz*i;
      const el = site.occupancy.get(key(x,z));
      if (state.infrastructure?.spans[key(x,z)] || el && !vehicleRoad(el)) return [];
    }
    return [{start,end,length}];
  });
  if (!candidates.length) return idle("Surveying the next island crossing");

  const {parent,steps} = approachNetwork(site,land);
  const ranked = candidates.filter(c => parent[cellIndex(...c.start)] !== -2)
    .map(c => ({...c, score: steps[cellIndex(...c.start)] + c.length*1.8 + noise(profile.seed,...c.start)*3}))
    .sort((a,b) => a.score-b.score);
  for (const {start,end,length} of ranked.slice(0, 8)) {
    const approach = approachPath(start,parent);
    if (approach.length) return buildRoad(state, site, approach.slice(0, 14), profile, turn);
    const tool = length > 24 ? suspension : arch;
    const input = [start,end].map(([gx,gz])=>({gx,gz}));
    const built = applyInfrastructureStroke(state, tool, input);
    if (!built.valid) continue;
    recomputeConnectivityAndMetrics(state);
    const bridge = state.elements.find(e => e.gx === end[0] && e.gz === end[1]);
    if (bridge) return action(`Opened a bridge to another island · ${length} tiles`, bridge);
  }
  return idle("Awaiting funds or a clear bridge approach");
}

type Need = { label: string; weight: number; output: (d: CivElementDef) => number };
const housing: Need = {label: "New homes", weight: 1, output: d => d.popBase ?? 0};
const displayCategories = new Set(["nature_terrain","landmarks","faith","maritime","wealth_projects","roads_transit","civic_parks","police_military"]);
const deficit = (supply: number, demand: number) => demand > 0 ? Math.max(0, 1 - supply/demand) : 0;

function dependableWater(d:CivElementDef) {
  if(d.category==="nature_terrain" || d.isWaterFeature) return 0;
  if(["municipal_reservoir","water_towers","water_pumping_station","aqueduct","water_places"].includes(d.id)) return 0;
  return d.water??0;
}

function needs(state: GameState, site: Survey, turn: number): Need[] {
  const m = state.metrics;
  const missing = (test: (d: CivElementDef) => boolean) =>
    !state.elements.some(e => { const d = ELEMENT_BY_ID[e.defId]; return !!d && test(d); });
  const urgency = Math.max(deficit(m.powerSupplySteady,m.powerDemand), deficit(m.waterSupply,m.waterDemand),
    deficit(m.wasteCapacity,m.wasteDemand), deficit(m.jobsAvailable,m.jobsNeeded));
  const limiter = m.populationLimiter.limitingNeed;
  const growingAtCap = state.population >= m.populationLimiter.cap * .91;
  const residents = Math.max(state.population, m.housingBase*.8);
  const nextStage = STAGES[state.highestStageReached];
  const nextPopulation = nextStage ? stagePopulationThreshold(state,nextStage.minPop) : state.population;
  const lookingAhead = Math.min(nextPopulation, Math.ceil(residents*1.18));
  const shortage = economyOf(state).report.shortage;
  const civicGap = Math.max(deficit(m.educationSupply,m.educationDemand), deficit(m.recreationSupply,m.recreationDemand),
    deficit(m.govSupply,m.govDemand));
  const catchUp = state.population >= 15_000 && state.happiness < 80 && Math.max(urgency, shortage, civicGap) >= .2;
  const canGrowHousing = !catchUp && m.housingBase < Math.max(50, state.population*1.25) && urgency < .18 && shortage < .18;
  const preparedness = cityMilestoneTier(state) >= CITY_MILESTONE.defense;
  const rows: Need[] = [
    {...housing, weight: !m.housingBase ? 35 : !catchUp && limiter === "housing" && growingAtCap && urgency < .25 ? 14
      : canGrowHousing ? 7 : 0},
    {label:"Power grid", weight: 20*deficit(m.powerSupplySteady, m.powerDemand*1.18) + (missing(d=>(d.power??0)>0) ? 6 : 0), output:d=>d.power??0},
    {label:"Drinking water", weight: 21*deficit(m.waterSupply, m.waterDemand*1.18) + (missing(d=>dependableWater(d)>0) ? 6 : 0), output:dependableWater},
    {label:"Waste collection", weight: 18*deficit(m.wasteCapacity, m.wasteDemand*1.15) + (m.housingBase > 0 && missing(d=>(d.waste??0)>0) ? 4 : 0), output:d=>d.waste??0},
    {label:"Local food supply", weight: 15*deficit(m.foodSupply,m.foodDemand*1.18) + shortage*18 +
      (limiter === "food" && growingAtCap ? 6 : 0) + (m.housingBase > 0 && missing(d=>(d.food??0)>0) ? 5 : 0),
      output:d=>(d.food??0)*(shortage>.1 && d.category==="agriculture" ? 1.45 : 1)},
    {label:"Local jobs", weight: 23*deficit(m.jobsAvailable, Math.max(m.jobsNeeded*1.18, lookingAhead*.55)) + (limiter === "jobs" && growingAtCap ? 9 : 0), output:d=>d.jobs??0},
    {label:"Schools", weight: 12*deficit(m.educationSupply,m.educationDemand*1.08), output:d=>d.education??0},
    {label:"Parks and culture", weight: 9*deficit(m.recreationSupply,m.recreationDemand*1.05), output:d=>d.recreation??0},
    {label:"Public services", weight: 14*deficit(m.govSupply,m.govDemand*1.07) + (cityMilestoneTier(state) >= CITY_MILESTONE.civicServices && missing(d=>AUTHORITY_BUILDINGS.has(d.id)) ? 8 : 0), output:d=>AUTHORITY_BUILDINGS.has(d.id) ? d.government??1 : 0},
    {label:"Fire and rescue", weight: state.elements.some(e => (ELEMENT_BY_ID[e.defId]?.fireRadius??0)>0) ? Math.min(5,m.burningCount*2) : cityMilestoneTier(state) >= CITY_MILESTONE.fireCalls ? 5 : 0, output:d=>d.fireRadius??0},
    {label:"Public safety", weight: Math.min(6, m.crimeDaily/4), output:d=>d.policeRadius??0},
    {label:"Civil defense", weight: preparedness ? 12*deficit(m.defenseRating,100) : 0, output:d=>d.military??0},
  ];
  if (site.roads.length >= 12) rows.push({
    label:"District feature", weight: turn % 7 === 5 && urgency < .25 ? 9 : 1.4,
    output: d => !d.isNetwork && (canGrowHousing || !d.popBase) && !site.counts.has(d.id) &&
      !["train_stops","train_depots","bus_stops","bus_depots","ferry_landings"].includes(d.id) ? (displayCategories.has(d.category) ? 14 : 7) : 0,
  });
  return rows.filter(r=>r.weight>0).sort((a,b)=>b.weight-a.weight);
}


function proposals(state: GameState, site: Survey, rows: Need[], profile: AutoCivProfile, turn: number) {
  const addingHousing = rows.some(need => need.label === housing.label);
  // Reserve city-building turns for service lots and established district features.
  const defs = ELEMENTS.filter(d => !OUTDOOR_IDS.has(d.id) && (addingHousing || !d.popBase) &&
    !buildingLockReason(d,state) && (!buildingCharges(state) || d.cost <= state.money));
  const seen = new Set<string>();
  const result: {label:string; def:CivElementDef}[] = [];
  // Keep alternates for each need. A big reservoir with no waterfront must not suppress wells,
  // homes, or the next service. Repeated buildings have to compete with the unlocked catalog.
  for (const need of rows) {
    const candidates = defs.flatMap((def,i) => {
      const output = need.output(def);
      if (!(output > 0) || seen.has(def.id)) return [];
      const count = site.counts.get(def.id) ?? 0;
      const [w,h] = getStandardFootprintForLevel(def,1);
      const repeated = need.label==="District feature" ? 2.3 : need.label===housing.label ? 1.8 : .95;
      const outputValue = need.label==="Power grid" && ["solar_panels","solar_farms"].includes(def.id) ? output*.58 : output;
      const score = 2.9*Math.log2(1+outputValue) - .7*Math.log2(w*h) - Math.max(0, basePollution(def))*.48 -
        repeated*Math.log2(1+count) - .35*Math.log2(1+(site.categories.get(def.category)??0)) +
        (count === 0 ? 2 : 0) + noise(profile.seed+turn,i,9)*2.6;
      return [{def,score}];
    }).sort((a,b)=>b.score-a.score);
    for (const {def} of candidates.slice(0, 4)) {
      seen.add(def.id);
      result.push({label:need.label,def});
    }
  }
  return result;
}

type Lot = {x:number; z:number; rotation:number; score:number};
function findLot(
  state: GameState, site: Survey, def: CivElementDef, profile: AutoCivProfile, turn: number, zone?: Zone, near?: Point,
  accept?: (lot: PlacedElement) => boolean,
) {
  const [w,h] = getStandardFootprintForLevel(def,1);
  const candidates: Lot[] = [];
  const seen = new Set<string>();
  const waterfront = def.domain === "coast_or_water" || def.domain === "water";
  const score = (x:number,z:number) => {
    const dist = site.distance(x,z);
    const directional = zone && zone in directions ? directions[zone as Direction] : null;
    const openingDistrict = cityMilestoneTier(state) >= 5 && turn%4>=2 && dist>10;
    const built = site.districts.get(site.districtKey(x,z)) ?? 0;
    const nearby = near ? Math.hypot(x-near[0],z-near[1]) : 0;
    return dist*(openingDistrict ? -.29 : .18) + (openingDistrict ? built*.7 : 0) + nearby*.55 +
      districtPreference(profile,def,x,z) + noise(profile.seed+turn,x,z)*(profile.districtStyle==="organic" ? 15 : 5) -
      (directional ? (directional[0]*x+directional[1]*z)*1.5 : 0) + (zone==="center" ? dist*.7 : 0);
  };
  const consider = (x:number,z:number,width:number,height:number,rotation:number) => {
    const id = key(x,z)+":"+rotation;
    if (seen.has(id) || !withinMap(x,z) || !withinMap(x+width-1,z+height-1)) return;
    seen.add(id);
    let wet = false, avoidsRoads = true;
    for (let dx=0; dx<width; dx++) for (let dz=0; dz<height; dz++) {
      const nx=x+dx,nz=z+dz;
      if (site.occupancy.has(key(nx,nz))) return;
      const isDry = dry(state,nx,nz);
      if (def.domain==="land" && !isDry || def.domain==="water" && isDry) return;
      wet ||= !isDry;
      if (isDry && site.roadLine(nx,nz)) avoidsRoads=false;
    }
    if (!avoidsRoads && w*h < 16) return;
    if (["desalination_plant","water_treatment_plant","water_pumping_station"].includes(def.id)) {
      let wetIntake = false;
      for(let dx=-1;dx<=width;dx++) for(let dz=-1;dz<=height;dz++) {
        const water = getTerrainCell(state,x+dx,z+dz);
        if(water.depth>.15 && water.gate!=="closed" && (def.id==="desalination_plant" ? water.water==="salt" :
          water.water==="fresh" && water.source>0)) wetIntake = true;
      }
      if(!wetIntake) return;
    }
    if ((waterfront || zone==="coast") && !wet && !neighbors.some(([dx,dz])=>!dry(state,x+dx*width,z+dz*height))) return;
    candidates.push({x,z,rotation,score:score(x,z) + (avoidsRoads ? 0 : 14)});
  };
  const frontage = FARM_MODULE_IDS.has(def.id) && def.id !== "fields" ? state.elements.filter(e => isFarmPiece(e.defId) && e.connected) : site.roads;
  for (const {gx,gz,spanX,spanZ} of frontage) {
    for (let rot = 0; rot < (w===h ? 1 : 2); rot++) {
      const [width,height]=rot ? [h,w] : [w,h];
      for (let i=0;i<width;i++) {
        consider(gx-i,gz+spanZ,width,height,rot);
        consider(gx-i,gz-height,width,height,rot);
      }
      for (let i=0;i<height;i++) {
        consider(gx+spanX,gz-i,width,height,rot);
        consider(gx-width,gz-i,width,height,rot);
      }
    }
  }
  // Vessels need room alongside harbors instead of sitting on the roadway, while coast
  // facilities with services still require frontage like any other city building.
  if (def.domain==="water" && def.id!=="ocean_habitat_ring") {
    for (const el of state.elements) {
      if (ELEMENT_BY_ID[el.defId]?.category !== "maritime" || !el.connected) continue;
      for (const [dx,dz] of neighbors) for (let dist=1;dist<=5;dist++) {
        consider(el.gx+dx*(dist+w),el.gz+dz*(dist+h),w,h,0);
        if(w!==h) consider(el.gx+dx*(dist+h),el.gz+dz*(dist+w),h,w,1);
      }
    }
  }
  candidates.sort((a,b)=>a.score-b.score);
  const pollution = basePollution(def);
  const candidatesByHealth = candidates.slice(0, 48).map(lot => {
    let conflict = 0;
    const local = def.popBase ? site.emitters : pollution > 0 ? site.homes : [];
    for (const el of local) {
      const distance = Math.hypot(lot.x+(w-1)/2-el.gx-(el.spanX-1)/2, lot.z+(h-1)/2-el.gz-(el.spanZ-1)/2);
      const strength = def.popBase ? basePollution(ELEMENT_BY_ID[el.defId])*Math.min(2, el.level) : pollution;
      if (distance < 10) conflict += strength*Math.max(0, 1-distance/10);
    }
    return {...lot, score:lot.score + conflict*9};
  }).sort((a,b)=>a.score-b.score);
  for (const {x,z,rotation} of candidatesByHealth) {
    const plan = planConstruction(state,def,x,z,1,rotation,w!==h && !waterfront,undefined,site.occupancy);
    if (!plan.valid) continue;
    const el = plannedElement(plan,x,z,0,`auto-site:${def.id}:${x},${z}:${plan.rotation}`);
    if (accept && !accept(el) || !lotHasAccess(state,site.occupancy,el)) continue;
    if (def.id === "ferry_landings" && !getTravelNetwork(state).connectors(el,"ferry",waterHull.ferry).length) continue;
    return {plan,x,z};
  }
}

function placeLot(
  state:GameState, site:Survey, def:CivElementDef, profile:AutoCivProfile, turn:number, zone?:Zone, near?:Point,
  accept?: (lot: PlacedElement) => boolean,
) {
  const lot = findLot(state,site,def,profile,turn,zone,near,accept);
  if (!lot) return;
  const {plan,x,z} = lot;
  // A shoreline parcel can border an isolated street beside the water. The frontage test alone
  // cannot tell whether residents can reach it from the rest of the city.
  if ((def.domain === "coast_or_water" || def.id === "ocean_habitat_ring") && !def.passiveNature && !def.isNetwork &&
      !hasCoastalLotAccess(state, plannedElement(plan, x, z, 0, `auto-site:${def.id}:${x},${z}:${plan.rotation}`))) return;
  const variant = noise(profile.seed,x,z) < .38 ? profile.preferredVariant : Math.floor(noise(profile.seed+turn,z,x)*4);
  return place(state,site,plan,x,z,variant);
}

function buildNeighborhood(
  state:GameState, site:Survey, profile:AutoCivProfile, turn:number, priorities:Need[],
) {
  const options = proposals(state,site,priorities,profile,turn);
  for(const {label,def} of options) {
    const first=placeLot(state,site,def,profile,turn);
    if(!first) continue;
    const progress=cityMilestoneTier(state);
    const capacity=progress>=15 ? 4 : progress>=8 ? 3 : progress>=5 ? 2 : 1;
    const built=[first];
    const usedLabels=new Set([label]);
    for(const next of options) {
      if(built.length>=capacity) break;
      if(usedLabels.has(next.label)) continue;
      const supplied=placeLot(state,site,next.def,profile,turn+1,undefined,[first.gx,first.gz]);
      if(!supplied) continue;
      usedLabels.add(next.label);
      built.push(supplied);
    }
    recomputeConnectivityAndMetrics(state);
    if(built.length===1) return action(`${label} · ${ELEMENT_BY_ID[first.defId].name}`,first);
    return action(`${label} · ${built.map(el=>ELEMENT_BY_ID[el.defId].name).join(", ")}`,first);
  }
}

function upgrade(state: GameState, profile: AutoCivProfile, turn: number, priorities: Need[]) {
  const options = state.elements.flatMap((el,i)=>{
    const d=ELEMENT_BY_ID[el.defId];
    if (!d || d.isNetwork || d.passiveNature || !el.connected || el.level >= getMaxElementLevel(el.defId)) return [];
    const cost = placedUpgradeCost(state,el);
    if (cost > state.money || !upgradeReadiness(state,el).ready) return [];
    let score = 0;
    for (const need of priorities) {
      const output=need.output(d);
      if(output<=0 || need.label==="Drinking water" && !freshWaterFactor(state,el)) continue;
      score=Math.max(score, need.weight + Math.log2(1+output));
    }
    return [{el,score:score*2 - el.level*2 - Math.log2(1+cost)*.5 - Math.max(0,basePollution(d))*1.5 +
      noise(profile.seed+turn,i,8)*4}];
  }).sort((a,b)=>b.score-a.score);
  for (const {el} of options.slice(0,32)) {
    const def = ELEMENT_BY_ID[el.defId];
    const footprint = getStandardFootprintForLevel(def,el.level+1);
    const expanding = footprint[0]*footprint[1] > el.spanX*el.spanZ;
    const next = expanding ? structuredClone(state) : state;
    if (!upgradeElementDirect(next,el.id).ok) continue;
    const updated = next.elements.find(e => e.id === el.id)!;
    if (expanding) {
      if (!updated.connected) continue;
      Object.assign(state,next);
    }
    return action(`Upgraded ${def.name} to level ${updated.level}`,updated);
  }
  return idle("Existing buildings are still developing");
}

const transitNames: Partial<Record<TravelMode, string>> = {
  rail: "Opened a passenger railway", bus: "Started neighborhood bus service",
  ferry: "Started a passenger ferry", taxi: "Started a taxi service", freight: "Opened a shipping service",
};
const unlocked = (state: GameState, id: string) => !buildingLockReason(ELEMENT_BY_ID[id], state);
const working = (el: PlacedElement) => !el.disrepair && !el.onFire;
function startTransit(state: GameState, mode: TravelMode, selected?: PlacedElement) {
  if (eligibleStops(state,mode).length < 2) return;
  const depots = selected ? [selected] : eligibleDepots(state,mode).filter(working).slice(0,6);
  for (const depot of depots) {
    if (state.mobility?.lines.some(run => run.mode === mode && run.depot === depot.id && !run.blocked)) continue;
    const stops = autoStops(state,mode,depot.id);
    if (stops.length < 2) continue;
    try {
      addLine(state,mode,depot.id,stops);
      for (const old of state.mobility?.lines ?? []) {
        if (old.mode !== mode || !old.blocked || !old.enabled) continue;
        old.enabled = false;
      }
      recomputeConnectivityAndMetrics(state);
      return action(transitNames[mode] ?? "Started a transit service",depot);
    } catch {
      // The travel network may be usable while this depot still lacks a working consist or funds.
    }
  }
}

function buildRailway(state: GameState, site: Survey, profile: AutoCivProfile, turn: number) {
  const count = 9;
  const elements = ["train_depots", "train_stops", "train_tracks"];
  if (elements.some(id => !unlocked(state,id))) return;
  const cost = ELEMENT_BY_ID.train_depots.cost + ELEMENT_BY_ID.train_stops.cost*2 +
    ELEMENT_BY_ID.train_tracks.cost*count + formationPrice(defaultFormation());
  if (state.money < cost) return;

  // Fit a platform row between the street and the tracks, so every station gets both kinds of access.
  const roads = site.roads.filter(e => !["highways","freeways"].includes(e.defId));
  const origins = roads.map(e => ({e, score: site.distance(e.gx,e.gz) + noise(profile.seed+turn,e.gx,e.gz)*14}))
    .sort((a,b) => a.score-b.score).slice(0,160);
  for (const {e} of origins) for (const [dx,dz] of [[1,0],[0,1]] as const) for (const side of [-1,1]) {
    const rotation = dx ? (side === 1 ? 2 : 0) : side === 1 ? 3 : 1;
    const tile = (i: number, offset: number): Point => [e.gx + dx*i + dz*offset*side, e.gz + dz*i + dx*offset*side];
    if (![0,2,5,8].every(i => vehicleRoad(site.occupancy.get(key(...tile(i,0)))))) continue;
    const track = Array.from({length:count},(_,i)=>tile(i,2));
    if (track.some(p => !dry(state,...p) || site.occupancy.has(key(...p)))) continue;
    const stops = [0,5,8].map((i,index) => {
      const [x,z] = tile(i,1);
      const def = ELEMENT_BY_ID[index ? "train_stops" : "train_depots"];
      const plan = planConstruction(state,def,x,z,1,rotation,true,undefined,site.occupancy);
      return {x,z,plan};
    });
    if (!stops.every(({x,z,plan}) => plan.valid && lotHasAccess(state,site.occupancy,plannedElement(plan,x,z,0,"auto-preview")))) continue;
    const next = structuredClone(state);
    const draft = survey(next,profile);
    const depot = stops.map(({x,z,plan}) => place(next,draft,plan,x,z,profile.preferredVariant))[0]!;
    for (const [x,z] of track) {
      const plan = planConstruction(next,ELEMENT_BY_ID.train_tracks,x,z,1,0,false,undefined,draft.occupancy);
      if (!place(next,draft,plan,x,z,profile.preferredVariant)) break;
    }
    const opened = startTransit(next,"rail",depot);
    if (opened) {
      Object.assign(state,next);
      return opened;
    }
  }
}

function waterfrontLot(state: GameState, site: Survey, profile: AutoCivProfile, turn: number, id: string,
  mode: "ferry" | "freight", origin?: PlacedElement) {
  const def = ELEMENT_BY_ID[id];
  const net = getTravelNetwork(state);
  const hull = mode === "ferry" ? waterHull.gondola : waterHull.freight;
  const departure = origin ? net.connectors(origin,mode,hull) : undefined;
  const {land} = crossingSurvey(state);
  const {parent,steps} = approachNetwork(site,land);
  const choices: {berth: Point; curb: Point; score: number}[] = [];
  for (let i=0; i<land.length; i++) {
    if (parent[i] === -2 || steps[i] > 10) continue;
    const curb = cellFromIndex(i);
    for (const [dx,dz] of neighbors) {
      const berth: Point = [curb[0]+dx,curb[1]+dz];
      if (!withinMap(...berth) || site.occupancy.has(key(...berth)) || dry(state,...berth)) continue;
      const distance = origin ? Math.hypot(berth[0]-origin.gx,berth[1]-origin.gz) : 0;
      if (origin && distance < 5) continue;
      const score = steps[i]*3 + site.distance(...berth)*.12 + (origin ? Math.abs(18-distance)*.25 : 0) +
        noise(profile.seed+turn,...berth)*3;
      choices.push({berth,curb,score});
    }
  }
  choices.sort((a,b) => a.score-b.score);
  for (const {berth,curb} of choices.slice(0,128)) {
    const [x,z] = berth;
    const plan = planConstruction(state,def,x,z,1,0,false,undefined,site.occupancy);
    if (!plan.valid) continue;
    const sitePreview = plannedElement(plan,x,z,0,"auto-preview");
    const arrivals = net.connectors(sitePreview,mode,hull);
    if (!arrivals.length || departure && !net.path(departure,arrivals,mode,hull)) continue;
    const route = approachPath(curb,parent);
    const candidate = structuredClone(state);
    const draft = survey(candidate,profile);
    if (route.length) buildRoad(candidate,draft,route,profile,turn);
    if (!lotHasAccess(candidate,draft.occupancy,sitePreview)) continue;
    const built = place(candidate,draft,plan,x,z,profile.preferredVariant);
    if (!built) continue;
    recomputeConnectivityAndMetrics(candidate);
    if (!built.connected) continue;
    Object.assign(state,candidate);
    return built;
  }
}

function buildTransit(state: GameState, site: Survey, profile: AutoCivProfile, turn: number) {
  const lines = state.mobility?.lines ?? [];
  const options = ["rail", "bus", "ferry", "taxi", "freight"] as const;
  const mature = state.metrics.congestionDaily > 95;
  const existingCount = (mode: TravelMode) => lines.filter(line => line.mode === mode && line.enabled && !line.blocked).length;
  const planned = [...options].sort((a,b) => existingCount(a)-existingCount(b));
  for (const mode of planned) {
    const passenger = mode === "rail" || mode === "bus";
    const target = mature && passenger ? Math.min(4, 1+Math.floor(state.population/(mode==="rail" ? 30_000 : 16_000))) : 1;
    if (existingCount(mode) >= target) continue;
    const existing = startTransit(state,mode);
    if (existing) return existing;
    if (mode === "rail") {
      if (site.roads.length >= 22) {
        const opened = buildRailway(state,site,profile,turn);
        if (opened) return opened;
      }
      continue;
    }
    const ids = mode === "bus" ? ["bus_depots","bus_stops","bus_stops"] :
      mode === "taxi" ? ["taxi_depots"] : mode === "ferry" ? ["ferry_landings","ferry_landings"] : ["docks","docks"];
    if (!ids.every(id => unlocked(state,id))) continue;
    const next = structuredClone(state);
    let draft = survey(next,profile);
    const marine = mode === "ferry" || mode === "freight";
    const depot = eligibleDepots(next,mode).find(el => working(el) && !lines.some(line => line.mode === mode && line.depot === el.id && !line.blocked) &&
      (!marine || getTravelNetwork(next).connectors(el,mode,mode==="ferry"?waterHull.gondola:waterHull.freight).length)) ??
      (marine ? waterfrontLot(next,draft,profile,turn,ids[0],mode) : placeLot(next,draft,ELEMENT_BY_ID[ids[0]],profile,turn));
    if (!depot) continue;
    if (marine) draft = survey(next,profile);
    const needed = Math.max(0, 2 - autoStops(next,mode,depot.id).length);
    for (let i=0; i<Math.min(needed,ids.length-1); i++) {
      if (marine) waterfrontLot(next,draft,profile,turn+i+1,ids[i+1],mode,depot);
      else placeLot(next,draft,ELEMENT_BY_ID[ids[i+1]],profile,turn+i+1,undefined,[depot.gx,depot.gz]);
    }
    const opened = startTransit(next,mode,depot);
    if (opened) {
      Object.assign(state,next);
      return opened;
    }
  }
}

function searchRoutes(starts: Point[], limit: number, allowed: (from: Point, to: Point) => boolean) {
  const queue = starts.map(point => ({point, length: 1, parent: -1}));
  const seen = new Set(starts.map(point => key(...point)));
  return function* () {
    for (let i=0; i<queue.length; i++) {
      const from = queue[i];
      yield {point: from.point, length: from.length, route: () => {
        const route: Point[] = [];
        for (let cursor=i; cursor>=0; cursor=queue[cursor].parent) route.push(queue[cursor].point);
        return route;
      }};
      if (from.length >= limit) continue;
      for (const [dx,dz] of neighbors) {
        const to: Point = [from.point[0]+dx,from.point[1]+dz];
        if (!withinMap(...to) || seen.has(key(...to)) || !allowed(from.point,to)) continue;
        seen.add(key(...to));
        queue.push({point: to, length: from.length+1, parent: i});
      }
    }
  }();
}

function repairAccess(state: GameState, site: Survey, profile: AutoCivProfile, turn: number) {
  const disconnected = state.elements.filter(el => {
    const def = ELEMENT_BY_ID[el.defId];
    return def && !el.connected && !def.isNetwork && !def.passiveNature && def.domain !== "water";
  });
  if (!disconnected.length) return;
  const first = Math.floor(turn/5) % disconnected.length;
  const connected = getConnectedRoadCoordSet(state.elements,state);
  const free = (point: Point) => !site.occupancy.has(key(...point)) && dry(state,...point);
  for (const el of [...disconnected.slice(first), ...disconnected.slice(0,first)].slice(0,8)) {
    if (FARM_MODULE_IDS.has(el.defId) && el.defId !== "fields") {
      for (const id of ["farm_houses","farms","orchards"].filter(id => FARM_ANCHOR_IDS.has(id) && unlocked(state,id))) {
        const anchor = placeLot(state,site,ELEMENT_BY_ID[id],profile,turn,undefined,[el.gx,el.gz],lot =>
          getParcelEdges(lot,site.occupancy,state).some(edge =>
            (edge.kind === "farm" || edge.kind === "orchard") && site.occupancy.get(key(...cellBeyondEdge(lot,edge.side,edge.slot)))?.id === el.id));
        if (!anchor) continue;
        recomputeConnectivityAndMetrics(state);
        return action("Connected " + ELEMENT_BY_ID[el.defId].name + " to a working farm",anchor);
      }
      continue;
    }
    const front = PARCEL_SIDES.flatMap(side => {
      if (el.edgeOverrides?.[side] === "closed") return [];
      const across = side === "front" || side === "back";
      const length = across === (el.rotation%2 === 0) ? el.spanX : el.spanZ;
      return Array.from({length},(_,slot) => cellBeyondEdge(el,side,slot));
    });
    for (const candidate of searchRoutes(front.filter(p => withinMap(...p) && free(p)),8,(_from,to) => free(to))) {
      const [x,z] = candidate.point;
      if (!neighbors.some(([dx,dz]) => vehicleRoad(site.occupancy.get(key(x+dx,z+dz))) &&
          (!connected.size || connected.has(key(x+dx,z+dz))))) continue;
      const draft = structuredClone(state);
      const plan = survey(draft,profile);
      const target = draft.elements.find(e => e.id === el.id)!;
      target.awaitingStreet = true;
      buildRoad(draft,plan,candidate.route(),profile,turn);
      if (!target.connected) continue;
      Object.assign(state,draft);
      return action("Connected " + ELEMENT_BY_ID[el.defId].name + " to the street network",target);
    }
  }
}

function buildAqueduct(state: GameState, site: Survey, profile: AutoCivProfile) {
  const tool: InfrastructureTool = {kind: "aqueduct", style: profile.preferredVariant};
  if (toolStageAccess(state,tool)) return;
  const conduits = state.infrastructure?.conduits ?? {};
  const plants = state.elements.filter(el => el.defId === "water_treatment_plant" && el.connected && !readWaterService(state,el).freshwater);
  if (Object.keys(conduits).length && !plants.length && state.metrics.waterSupply > state.metrics.waterDemand*.9) return;
  const allowed = (point: Point) => !conduits[key(...point)] && aqueductAllowsSite(ELEMENT_BY_ID[site.occupancy.get(key(...point))?.defId ?? ""]);
  const intakeAt = aqueductIntakeReader(state,site.occupancy);
  const targets = [...plants, ...site.homes.filter(el => el.connected)].slice(0,24);
  for (const el of targets) {
    for (const target of perimeter(el).filter(p => withinMap(...p) && allowed(p)).slice(0,5)) {
      const outletSide = waterSides.findIndex(([dx,dz]) => site.occupancy.get(key(target[0]+dx,target[1]+dz))?.id === el.id);
      if (outletSide < 0) continue;
      let tried = 0;
      for (const candidate of searchRoutes([target],10,(_from,to) => allowed(to))) {
        if (candidate.length < 2) continue;
        const intake = intakeAt(...candidate.point).find(source => source.rate > 0 && source.source !== el.id);
        if (!intake) continue;
        if (++tried > 4) break;
        const source = state.elements.find(e => e.id === intake.source);
        const side = intake.side as AqueductSide;
        const works: InfrastructureTool = {...tool,
          aqueductIntake: {end: "start", setting: source ? {kind: "facility", side, id:source.id} : {kind: "tile",side}},
          aqueductDischarge: {end: "finish", setting: {kind: "facility", side:outletSide as AqueductSide, id:el.id}},
        };
        const points = gridPoints(candidate.route());
        if (!planInfrastructureStroke(state,works,points).valid) continue;
        const next = structuredClone(state);
        const built = applyInfrastructureStroke(next,works,points);
        if (!built.aqueduct || !aqueductRunInfo(next,[...built.aqueduct.changes.keys()]).flowing ||
          !readWaterService(next,el).freshwater) continue;
        recomputeConnectivityAndMetrics(next);
        Object.assign(state,next);
        return action("Brought fresh water to " + ELEMENT_BY_ID[el.defId].name, el);
      }
    }
  }
}

function improveWorks(state: GameState, site: Survey) {
  const m = state.metrics;
  if (m.congestion > 105) {
    const {load} = streetDemand(state);
    const candidates = site.roads.flatMap(road => {
      const utilization = load.get(key(road.gx,road.gz)) ?? 0;
      if (utilization < 1.12) return [];
      const base = standardRoadLanes(road.defId,1);
      const current = state.infrastructure?.streets?.[key(road.gx,road.gz)]?.lanes ?? standardRoadLanes(road.defId,road.level);
      if (current >= Math.min(12,Math.max(base+2,standardRoadLanes(road.defId,road.level)))) return [];
      return [{road, utilization, lanes:current+2}];
    }).sort((a,b) => b.utilization-a.utilization);
    for (const {road, lanes} of candidates.slice(0,8)) {
      const lane: InfrastructureTool = {kind:"street",lanes};
      if (!applyInfrastructureStroke(state,lane,[{gx:road.gx,gz:road.gz}]).valid) continue;
      recomputeConnectivityAndMetrics(state);
      return action("Added lanes on a busy street",road);
    }
  }
  for (const [coord, cell] of Object.entries(state.infrastructure?.cells ?? {})) {
    if (cell.gateKind || cell.water !== "fresh" || !cell.depth) continue;
    const [gx,gz] = coord.split(",").map(Number);
    const banks = neighbors.filter(([dx,dz]) => dry(state,gx+dx,gz+dz));
    if (banks.length !== 2 || banks[0][0]+banks[1][0] || banks[0][1]+banks[1][1]) continue;
    const downhill = neighbors.filter(([dx,dz]) => {
      const next = getTerrainCell(state,gx+dx,gz+dz);
      return next.depth > .15 && cell.waterLevel > next.waterLevel + .2;
    });
    const tool: InfrastructureTool | undefined = cell.form === "canal" && downhill.length && state.mobility?.lines.some(l => l.mode === "ferry")
      ? {kind:"lock",gate:"open"} : cell.form === "river" && m.powerSupplySteady < m.powerDemand && downhill.length
      ? {kind:"dam",gate:"closed",height:1} : undefined;
    if (!tool || !applyInfrastructureStroke(state,tool,[{gx,gz}]).valid) continue;
    recomputeConnectivityAndMetrics(state);
    return {didAct:true, summary: tool.kind === "lock" ? "Improved canal navigation with a lock" : "Built a dam on a flowing river", focusGrid:[gx,gz] as Point};
  }
}

function cleanAir(state: GameState, site: Survey, profile: AutoCivProfile, turn: number) {
  if (!state.metrics.nuisanceAffectedHomes) return;
  const targets = site.homes.filter(el => el.connected && el.nuisancePenalty > 0).sort((a,b) => b.nuisancePenalty-a.nuisancePenalty);
  const distance = (a: PlacedElement, b: PlacedElement) =>
    Math.hypot(a.gx+a.spanX*.5-b.gx-b.spanX*.5, a.gz+a.spanZ*.5-b.gz-b.spanZ*.5);
  for (const target of targets.slice(0,4)) for (const id of ["large_parks","park"]) {
    if (!unlocked(state,id)) continue;
    const buffer = placeLot(state,site,ELEMENT_BY_ID[id],profile,turn,undefined,[target.gx,target.gz], lot =>
      distance(lot,target) < 4.5);
    if (!buffer) continue;
    recomputeConnectivityAndMetrics(state);
    return action("Planted a buffer near polluted homes",buffer);
  }
  if (!unlocked(state,"trees")) return;
  const positions = new Map<string, Point>();
  for (const {gx,gz,spanX,spanZ} of targets.slice(0,8)) {
    for (let x=gx-3; x<gx+spanX+3; x++) for (let z=gz-3; z<gz+spanZ+3; z++) {
      if (!withinMap(x,z) || !dry(state,x,z) || site.occupancy.has(key(x,z)) || site.roadLine(x,z)) continue;
      positions.set(key(x,z), [x,z]);
    }
  }
  const def = ELEMENT_BY_ID.trees;
  const trees = [...positions.values()].map(([x,z]) => {
    const plot = {gx:x,gz:z,spanX:1,spanZ:1} as PlacedElement;
    const score = targets.reduce((total,site) => total+Math.max(0, 3.4-distance(plot,site)),0);
    return {x,z,score};
  }).sort((a,b) => b.score-a.score);
  for (const {x,z,score} of trees.slice(0,12)) {
    if (score <= .4) break;
    const plan = planConstruction(state,def,x,z,1,0,false,undefined,site.occupancy);
    const placed = place(state,site,plan,x,z,profile.preferredVariant);
    if (!placed) continue;
    recomputeConnectivityAndMetrics(state);
    return action("Planted trees near polluted homes",placed);
  }
}

function capitalBudget(state: GameState) {
  // A predictable construction reserve keeps an unattended project moving. Operations,
  // unlocks, siting and upkeep still use the same simulation rules as the other modes.
  const reserve = 1500 + cityMilestoneTier(state)*750;
  if (state.money < reserve) transfer(state,"outside","treasury",reserve-state.money,"City development grant");
}

function getProfile(state:GameState, fallback:AutoCivProfile) {
  const seed=state.autoCiv?.seed;
  return typeof seed==="number" && Number.isSafeInteger(seed) && seed!==fallback.seed ? createAutoCivProfile(seed) : fallback;
}

function grow(state:GameState, profile:AutoCivProfile, turn:number):AutoStepOutcome {
  capitalBudget(state);
  const site=survey(state,profile);
  if (!site.roads.length) return extendRoad(state,site,profile,turn);
  const priorities = needs(state,site,turn);

  if (turn%5===3) {
    const repaired = repairAccess(state,site,profile,turn);
    if (repaired) return repaired;
    if (state.elements.some(e => e.disrepair && !e.onFire) && maintainAllElements(state))
      return {didAct:true, summary:"Returned buildings to service"};
  }
  if (turn%9===4 && state.metrics.housingBase > 0) {
    const transport = buildTransit(state,site,profile,turn);
    if (transport) return transport;
  }
  if (turn%11===6) {
    const project = buildAqueduct(state,site,profile) ?? improveWorks(state,site);
    if (project) return project;
  }
  if (turn%6===1 && state.metrics.nuisanceAffectedHomes > 0) {
    const garden = cleanAir(state,site,profile,turn);
    if (garden) return garden;
  }
  if (turn%4===2 && state.metrics.housingBase>0) {
    const updated=upgrade(state,profile,turn,priorities);
    if(updated.didAct) return updated;
  }
  if (turn%7===0) {
    const crossing=connectIsland(state,site,profile,turn);
    if(crossing.didAct) return crossing;
  }
  if (turn%5===0 || site.roads.length < 12 && turn%3===1 && state.metrics.housingBase>0) {
    if (turn%15===0) {
      const district=openDistrict(state,site,profile,turn);
      if(district.didAct) return district;
    }
    const streets=extendRoad(state,site,profile,turn);
    if(streets.didAct) return streets;
  }
  const projects=buildNeighborhood(state,site,profile,turn,priorities);
  if(projects) return projects;
  const streets=extendRoad(state,site,profile,turn);
  if(streets.didAct) return streets;
  return upgrade(state,profile,turn,priorities);
}

function nextTurn(state:GameState, fallback:AutoCivProfile, hint:number) {
  const profile=getProfile(state,fallback);
  const previous = state.autoCiv?.turn;
  const turn=(typeof previous === "number" && Number.isSafeInteger(previous) && previous >= 0 ? previous : Math.max(0,hint-1))+1;
  state.autoCiv={seed:profile.seed,turn};
  return {profile,turn};
}

export function runAutoCivStep(state:GameState, fallback:AutoCivProfile, stepIndex:number):AutoStepOutcome {
  if (state.gameOver) return idle("Island collapsed");
  const {profile,turn}=nextTurn(state,fallback,stepIndex);
  return grow(state,profile,turn);
}

export function generateManagerDecision(state:GameState, fallback:AutoCivProfile, turnIndex:number):ManagerDecision {
  const profile=getProfile(state,fallback);
  const turn=(state.autoCiv?.turn??turnIndex)+1;
  const site=survey(state,profile);
  const stage=STAGES[Math.max(0,Math.min(STAGES.length-1,state.currentStage-1))];
  const choices:ManagerChoice[]=[];
  const options=proposals(state,site,needs(state,site,turn),profile,turn);
  for(const {label,def} of options.slice(0,10)){
    if(!findLot(state,site,def,profile,turn)) continue;
    choices.push({id:def.id,label:`Build ${def.name}`,detail:label,action:{kind:"build",defId:def.id}});
    if(choices.length>=2) break;
  }
  choices.push(
    {id:"delegate",label:"Let city planners decide",detail:"Use the same growth plan as Idle Mode",action:{kind:"continue"}},
    {id:"streets",label:"Open another street",detail:"Connect the next block or island",action:{kind:"expand_roads",direction:turn%2===0?"east":"south"}},
  );
  return {
    id:`mgr-${turn}`, kicker:`Stage ${stage.stage} · ${stage.name}`,
    question:"What should the city build next?",
    context:`${state.population.toLocaleString()} residents · ${site.roads.length} road tiles`,
    choices,
  };
}

export function applyManagerChoice(state:GameState, fallback:AutoCivProfile, choice:ManagerChoice, turnIndex:number):AutoStepOutcome {
  if (state.gameOver) return idle("Island collapsed");
  if (choice.action.kind==="skip") return idle("Held decision");
  const {profile,turn}=nextTurn(state,fallback,turnIndex);
  capitalBudget(state);
  const site=survey(state,profile);
  if(choice.action.kind==="build"){
    const def=ELEMENT_BY_ID[choice.action.defId];
    const placed=def && placeLot(state,site,def,profile,turn,choice.action.zoneHint);
    if(placed) {
      recomputeConnectivityAndMetrics(state);
      return action(`Approved by Manager · ${def.name}`,placed);
    }
    return idle("That site is no longer available");
  }
  if(choice.action.kind==="expand_roads"){
    const crossing=connectIsland(state,site,profile,turn);
    if(crossing.didAct) return crossing;
    const extended=extendRoad(state,site,profile,turn,choice.action.direction);
    if(extended.didAct) return extended;
    return extendRoad(state,site,profile,turn);
  }
  if(choice.action.kind==="upgrade_best") return upgrade(state,profile,turn,needs(state,site,turn));
  return grow(state,profile,turn);
}
