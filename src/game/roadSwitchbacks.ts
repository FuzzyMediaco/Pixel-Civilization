import { planRoadRoute } from "./roadConstruction";
import { canBenchRoad, getRoadGrade, roadEarthworkLimits, roadMaxHalfRise, roadNaturalPavementHeight } from "./roadGrades";
import { buildOccupancyMap, PEDESTRIAN_IDS, planConstruction, type GameState } from "./simulation";
import { ELEMENT_BY_ID } from "./catalog";
import { withinMap } from "./mapBounds";
import type { GridPoint } from "./terrain";

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const keyOf = ({ gx, gz }: GridPoint) => `${gx},${gz}`;
const distance = (a: GridPoint, b: GridPoint) => Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz);

interface RoadSite {
  height: number;
  low: number;
  high: number;
  halfRise: number;
}

interface Step extends RoadSite {
  point: GridPoint;
  cost: number;
  estimate: number;
  tiles: number;
  previous?: Step;
}

function arrivalKey(step: Step) {
  return `${keyOf(step.point)}|${Math.round(step.low * 2)},${Math.round(step.high * 2)}`;
}

function alreadyInRoute(point: GridPoint, step: Step, keepLegsApart: boolean): boolean {
  for (let earlier = step.previous; earlier; earlier = earlier.previous) {
    if (distance(point, earlier.point) <= (keepLegsApart ? 1 : 0)) return true;
  }
  return false;
}

/** Try a nearby, gentler alignment and let the normal route planner check the whole road. */
export function* searchRoadDetour(state: GameState, defId: string, points: GridPoint[], level: number, rotation: number, faceManually = false, maxTiles = Infinity, maxFittedCandidates = 220): Generator<void, GridPoint[] | undefined> {
  const def = ELEMENT_BY_ID[defId];
  const start = points[0], end = points.at(-1);
  if (!def?.isRoadNetwork || !start || !end || distance(start, end) < 1) return;
  const occupancy = buildOccupancyMap(state.elements);
  const previewState = { ...state, economy: state.economy && { ...state.economy, raw: { ...state.economy.raw } } };
  const startKey = keyOf(start);
  const endKey = keyOf(end);
  const samples = new Map<string, RoadSite | undefined>();
  const siteAt = (point: GridPoint) => {
    const key = keyOf(point);
    if (!samples.has(key)) {
      const occupied = occupancy.get(key);
      const reuse = occupied && ELEMENT_BY_ID[occupied.defId]?.isRoadNetwork && !occupied.overWater &&
        PEDESTRIAN_IDS.has(occupied.defId) === PEDESTRIAN_IDS.has(defId);
      const piece = reuse ? undefined : planConstruction(previewState, def, point.gx, point.gz, level, rotation, faceManually, undefined, occupancy, false);
      const allowed = reuse || (piece?.valid && !piece.overWater && piece.def.id === defId);
      if (!allowed) samples.set(key, undefined);
      else {
        const saved = reuse ? getRoadGrade(state, point.gx, point.gz, occupancy) : undefined;
        const bench = saved ?? (canBenchRoad(state, { ...point, defId }) ? { bench: true as const } : undefined);
        const { cut, fill } = roadEarthworkLimits(bench);
        const height = saved?.center ?? roadNaturalPavementHeight(state, point.gx, point.gz);
        samples.set(key, { height, low: height - (reuse ? 0 : cut), high: height + (reuse ? 0 : fill), halfRise: roadMaxHalfRise(defId, bench) });
      }
    }
    return samples.get(key);
  };
  const firstSite = siteAt(start), lastSite = siteAt(end);
  if (!firstSite || !lastSite) return;
  const xMin = Math.min(start.gx, end.gx) - 10, xMax = Math.max(start.gx, end.gx) + 10;
  const zMin = Math.min(start.gz, end.gz) - 10, zMax = Math.max(start.gz, end.gz) + 10;
  const rejected = new Map<string, number>();
  // Give sharp switchbacks room to turn without neighboring legs becoming a four-way junction.
  for (const [risePenalty, keepLegsApart] of [[2, false], [6, true], [10, false], [3, true]] as const) {
    const first = { ...firstSite, point: start, cost: 0, estimate: distance(start, end), tiles: 1 };
    const frontier: Step[] = [first];
    const best = new Map([[arrivalKey(first), 0]]);
    for (let visited = 0; frontier.length && visited < 850; visited++) {
      if (visited && visited % 80 === 0) yield;
      frontier.sort((a, b) => b.estimate - a.estimate);
      const step = frontier.pop()!;
      const key = keyOf(step.point);
      if (step.cost > best.get(arrivalKey(step))!) continue;
      if (key === endKey) {
        const route: GridPoint[] = [];
        for (let part: Step | undefined = step; part; part = part.previous) route.push(part.point);
        route.reverse();
        const plan = planRoadRoute(state, defId, route, level, rotation, faceManually, { requireComplete: true, occupancy });
        if (route.length <= maxTiles && plan.valid) return route;
        const blocked = plan.blocked && keyOf(plan.blocked);
        if (blocked && blocked !== startKey && blocked !== endKey) rejected.set(blocked, (rejected.get(blocked) ?? 0) + 1);
        break;
      }
      for (const [dx, dz] of directions) {
        const gx = step.point.gx + dx, gz = step.point.gz + dz;
        if (!withinMap(gx, gz) || gx < xMin || gx > xMax || gz < zMin || gz > zMax) continue;
        const point = { gx, gz }, nextKey = keyOf(point);
        const remaining = distance(point, end);
        if (alreadyInRoute(point, step, keepLegsApart) || step.tiles + 1 + remaining > maxTiles) continue;
        const site = siteAt(point);
        if (!site) continue;
        const rise = step.halfRise + site.halfRise;
        const low = Math.max(site.low, step.low - rise), high = Math.min(site.high, step.high + rise);
        if (low > high + 0.01) continue;
        const change = Math.abs(site.height - step.height);
        const cost = step.cost + 1 + risePenalty * (change / rise) ** 2 + 12 * (rejected.get(nextKey) ?? 0);
        const next = { ...site, low, high, point, cost, estimate: cost + remaining, previous: step, tiles: step.tiles + 1 };
        const arrival = arrivalKey(next);
        if (cost >= (best.get(arrival) ?? Infinity)) continue;
        best.set(arrival, cost);
        frontier.push(next);
      }
    }
  }

  if (![start, end].some(point => canBenchRoad(state, { ...point, defId }))) return;
  // On a sharp native slope, center heights alone miss the usable corners of a tile.
  // Check short, separated runs from the valley uphill so each turn is fitted before extending it.
  const uphill = firstSite.height <= lastSite.height;
  const origin = uphill ? start : end, target = uphill ? end : start;
  const targetHeight = uphill ? lastSite.height : firstSite.height;
  const frontier = [{ route: [origin], height: uphill ? firstSite.height : lastSite.height, score: 0 }];
  const arrivals = new Map<string, number>();
  const limit = Math.min(maxTiles, 30);
  let fitted = 0;
  while (frontier.length && fitted < maxFittedCandidates) {
    frontier.sort((a, b) => b.score - a.score);
    const {route, height} = frontier.pop()!;
    const last = route.at(-1)!;
    for (const [dx, dz] of directions) {
      const gx = last.gx + dx, gz = last.gz + dz;
      const point = { gx, gz }, remaining = distance(point, target);
      if (!withinMap(gx, gz) || gx < xMin || gx > xMax || gz < zMin || gz > zMax ||
          route.length + 1 + remaining > limit || route.slice(0, -1).some(earlier => distance(point, earlier) <= 1)) continue;
      const site = siteAt(point);
      if (!site || Math.abs(height - site.height) > 6.3) continue;
      const next = [...route, point];
      if (fitted && fitted % 8 === 0) yield;
      fitted++;
      const plan = planRoadRoute(state, defId, next, level, rotation, faceManually, { requireComplete: true, occupancy });
      if (!plan.valid) continue;
      if (!remaining) return uphill ? next : next.reverse();
      const nextHeight = plan.grades[keyOf(point)]?.center ?? site.height;
      const arrival = `${keyOf(point)}|${keyOf(last)}|${Math.round(nextHeight * 4)}|${Math.floor(next.length / 3)}`;
      const count = arrivals.get(arrival) ?? 0;
      if (count >= 4) continue;
      arrivals.set(arrival, count + 1);
      frontier.push({ route: next, height: nextHeight, score: next.length + 1.6 * remaining + 1.3 * Math.abs(targetHeight - nextHeight) });
    }
  }
}

export function suggestSwitchback(...args: Parameters<typeof searchRoadDetour>): GridPoint[] | undefined {
  const search = searchRoadDetour(...args);
  for (let result = search.next();; result = search.next()) {
    if (result.done) return result.value;
  }
}
