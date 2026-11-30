import { planRoadRoute } from "./roadConstruction";
import { roadNaturalPavementHeight } from "./roadGrades";
import { buildOccupancyMap, PEDESTRIAN_IDS, planConstruction, type GameState } from "./simulation";
import { ELEMENT_BY_ID } from "./catalog";
import { withinMap } from "./mapBounds";
import type { GridPoint } from "./terrain";

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const keyOf = ({ gx, gz }: GridPoint) => `${gx},${gz}`;
const distance = (a: GridPoint, b: GridPoint) => Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz);

interface Step {
  point: GridPoint;
  height: number;
  cost: number;
  estimate: number;
  tiles: number;
  previous?: Step;
}

/** Find a short route around a real obstruction. Grade affects route preference, not whether a tile is reachable. */
export function* searchRoadDetour(state: GameState, defId: string, points: GridPoint[], level: number, rotation: number,
  faceManually = false, maxTiles = Infinity): Generator<void, GridPoint[] | undefined> {
  const def = ELEMENT_BY_ID[defId];
  const start = points[0], end = points.at(-1);
  if (!def?.isRoadNetwork || !start || !end || distance(start, end) < 1) return;
  const occupancy = buildOccupancyMap(state.elements);
  const preview = {...state, economy: state.economy && {...state.economy, raw: {...state.economy.raw}}};
  const startKey = keyOf(start), endKey = keyOf(end);
  const xMin = Math.min(start.gx, end.gx) - 10, xMax = Math.max(start.gx, end.gx) + 10;
  const zMin = Math.min(start.gz, end.gz) - 10, zMax = Math.max(start.gz, end.gz) + 10;
  const visitedSites = new Map<string, number | undefined>();
  const heightAt = (point: GridPoint) => {
    const key = keyOf(point);
    if (!visitedSites.has(key)) {
      const occupied = occupancy.get(key);
      const reused = occupied && ELEMENT_BY_ID[occupied.defId]?.isRoadNetwork && !occupied.overWater &&
        PEDESTRIAN_IDS.has(occupied.defId) === PEDESTRIAN_IDS.has(defId);
      const piece = reused ? undefined : planConstruction(preview, def, point.gx, point.gz, level, rotation, faceManually, undefined, occupancy, false);
      const dry = reused || (piece?.valid && !piece.overWater && piece.def.id === defId);
      visitedSites.set(key, dry ? occupied?.roadGrade?.center ?? roadNaturalPavementHeight(state, point.gx, point.gz) : undefined);
    }
    return visitedSites.get(key);
  };
  const startHeight = heightAt(start);
  if (startHeight === undefined || heightAt(end) === undefined) return;
  const blocked = new Set<string>();
  for (let attempt = 0; attempt < 3; attempt++) {
    const frontier: Step[] = [{point:start,height:startHeight,cost:0,estimate:distance(start,end),tiles:1}];
    const best = new Map([[startKey, 0]]);
    for (let visited = 0; frontier.length && visited < 850; visited++) {
      if (visited && visited % 80 === 0) yield;
      frontier.sort((a, b) => b.estimate - a.estimate);
      const step = frontier.pop()!, key = keyOf(step.point);
      if (step.cost > best.get(key)!) continue;
      if (key === endKey) {
        const route: GridPoint[] = [];
        for (let part: Step | undefined = step; part; part = part.previous) route.push(part.point);
        route.reverse();
        const plan = planRoadRoute(state, defId, route, level, rotation, faceManually, {requireComplete:true, occupancy});
        if (plan.valid) return route;
        const obstruction = plan.blocked && keyOf(plan.blocked);
        if (!obstruction || obstruction === startKey || obstruction === endKey) return;
        blocked.add(obstruction);
        break;
      }
      for (const [dx, dz] of directions) {
        const gx = step.point.gx + dx, gz = step.point.gz + dz;
        if (!withinMap(gx, gz) || gx < xMin || gx > xMax || gz < zMin || gz > zMax) continue;
        const point = {gx,gz}, nextKey = keyOf(point), remaining = distance(point,end);
        if (blocked.has(nextKey) || step.tiles + 1 + remaining > maxTiles) continue;
        const height = heightAt(point);
        if (height === undefined) continue;
        const cost = step.cost + 1 + Math.abs(height - step.height) * .2;
        if (cost >= (best.get(nextKey) ?? Infinity)) continue;
        best.set(nextKey, cost);
        frontier.push({point,height,cost,estimate:cost+remaining,tiles:step.tiles+1,previous:step});
      }
    }
  }
}

export function suggestRoadDetour(...args: Parameters<typeof searchRoadDetour>): GridPoint[] | undefined {
  const search = searchRoadDetour(...args);
  for (let result = search.next();; result = search.next()) {
    if (result.done) return result.value;
  }
}
