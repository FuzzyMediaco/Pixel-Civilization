import { planRoadRoute } from "./roadConstruction";
import { getRoadGrade, roadMaxHalfRise, roadNaturalPavementHeight } from "./roadGrades";
import { buildOccupancyMap, planConstruction, type GameState } from "./simulation";
import { ELEMENT_BY_ID } from "./catalog";
import { withinMap } from "./mapBounds";
import type { GridPoint } from "./terrain";

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const keyOf = ({ gx, gz }: GridPoint) => `${gx},${gz}`;
const distance = (a: GridPoint, b: GridPoint) => Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz);

/** Try a nearby, gentler alignment and let the normal route planner check the whole road. */
export function suggestSwitchback(state: GameState, defId: string, points: GridPoint[], level: number, rotation: number, faceManually = false, maxTiles = Infinity) {
  const def = ELEMENT_BY_ID[defId];
  const start = points[0], end = points.at(-1);
  if (!def?.isRoadNetwork || !start || !end || distance(start, end) < 1) return;
  const occupancy = buildOccupancyMap(state.elements);
  const previewState = { ...state, economy: state.economy && { ...state.economy, raw: { ...state.economy.raw } } };
  const startKey = keyOf(start);
  const endKey = keyOf(end);
  const rise = roadMaxHalfRise(defId) * 2;
  const sample = new Map<string, number | undefined>();
  const heightAt = (point: GridPoint) => {
    const key = keyOf(point);
    if (!sample.has(key)) {
      const occupied = occupancy.get(key);
      const reuse = occupied && ELEMENT_BY_ID[occupied.defId]?.isRoadNetwork && !occupied.overWater;
      const piece = reuse ? undefined : planConstruction(previewState, def, point.gx, point.gz, level, rotation, faceManually, undefined, occupancy, false);
      const allowed = reuse || (piece?.valid && !piece.overWater && piece.def.id === defId);
      sample.set(key, allowed ? getRoadGrade(state, point.gx, point.gz, occupancy)?.center ?? roadNaturalPavementHeight(state, point.gx, point.gz) : undefined);
    }
    return sample.get(key);
  };
  const firstHeight = heightAt(start);
  if (firstHeight === undefined || heightAt(end) === undefined) return;
  const xMin = Math.min(start.gx, end.gx) - 10, xMax = Math.max(start.gx, end.gx) + 10;
  const zMin = Math.min(start.gz, end.gz) - 10, zMax = Math.max(start.gz, end.gz) + 10;
  const rejected = new Set<string>();
  type Step = { point: GridPoint; height: number; cost: number; estimate: number; previous?: Step };
  for (const risePenalty of [2, 6]) {
    const first = { point: start, height: firstHeight, cost: 0, estimate: distance(start, end) };
    const frontier: Step[] = [first];
    const best = new Map([[startKey, 0]]);
    for (let visited = 0; frontier.length && visited < 850; visited++) {
      frontier.sort((a, b) => b.estimate - a.estimate);
      const step = frontier.pop()!;
      const key = keyOf(step.point);
      if (step.cost > best.get(key)!) continue;
      if (key === endKey) {
        const route: GridPoint[] = [];
        for (let part: Step | undefined = step; part; part = part.previous) route.push(part.point);
        route.reverse();
        const plan = planRoadRoute(state, defId, route, level, rotation, faceManually, { requireComplete: true, occupancy });
        if (route.length <= maxTiles && plan.valid) return route;
        const blocked = plan.blocked && keyOf(plan.blocked);
        if (blocked && blocked !== startKey && blocked !== endKey) rejected.add(blocked);
        break;
      }
      for (const [dx, dz] of directions) {
        const gx = step.point.gx + dx, gz = step.point.gz + dz;
        if (!withinMap(gx, gz) || gx < xMin || gx > xMax || gz < zMin || gz > zMax) continue;
        const point = { gx, gz }, nextKey = keyOf(point);
        if (rejected.has(nextKey)) continue;
        const height = heightAt(point);
        if (height === undefined) continue;
        const change = Math.abs(height - step.height);
        if (change > rise + 0.45) continue;
        const cost = step.cost + 1 + risePenalty * (change / rise) ** 2;
        if (cost >= (best.get(nextKey) ?? Infinity)) continue;
        best.set(nextKey, cost);
        frontier.push({ point, height, cost, estimate: cost + distance(point, end), previous: step });
      }
    }
  }
}
