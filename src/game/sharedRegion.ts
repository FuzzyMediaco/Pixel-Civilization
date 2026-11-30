import { ELEMENT_BY_ID } from "./catalog";
import { GRID_MAX, GRID_MIN } from "./mapBounds";
import { eligibleStops } from "./mobility";
import type { GameState, PlacedElement } from "./simulation";
import { getTravelNetwork, waterHull, type Point } from "./travelNetwork";

export interface RegionTerminal {
  id: string;
  name: string;
  gx: number;
  gz: number;
}

export type RegionRouteStatus = "inviting" | "pending" | "active" | "blocked";

export interface RegionRoute {
  id: string;
  status: RegionRouteStatus;
  local: { room: string; name: string; terminal: RegionTerminal };
  remote?: { room: string; name: string; terminal: RegionTerminal };
  approved: boolean;
  remoteApproved: boolean;
  expiresAt?: number;
  timetable?: { intervalMinutes: number; nextDeparture: number; nextArrival: number };
}

export interface RegionState {
  routes: RegionRoute[];
  terminals: RegionTerminal[];
}

/** Near-edge open water remains inside the hull clearance grid. */
const edgePoints: Point[] = [];
for (let n = GRID_MIN + 2; n <= GRID_MAX - 2; n++) {
  edgePoints.push([n, GRID_MIN + 2], [n, GRID_MAX - 2], [GRID_MIN + 2, n], [GRID_MAX - 2, n]);
}

export function regionalFerryTerminals(state: GameState, ids?: string[]): RegionTerminal[] {
  if (ids?.length === 0) return [];
  const terminals = eligibleStops(state, "ferry").filter(site =>
    !site.disrepair && !site.onFire && (!ids || ids.includes(site.id)));
  if (!terminals.length) return [];
  const network = getTravelNetwork(state);
  const hull = waterHull.ferry;
  const canSail = (site: PlacedElement) => {
    const berths = network.connectors(site, "ferry", hull);
    return berths.length > 0 && network.path(berths, edgePoints, "ferry", hull) !== null;
  };
  return terminals.filter(canSail).map(site => ({
    id: site.id, name: ELEMENT_BY_ID[site.defId].name, gx: site.gx, gz: site.gz,
  }));
}

const every = 10 * 60 * 1000;
const crossing = every / 2;

/** The same service departs from alternating endpoints and lands at the other. */
export function regionTimetable(activeAt: number, source: boolean, now: number) {
  const departure = activeAt + (source ? 0 : crossing);
  const arrival = activeAt + (source ? every : crossing);
  const next = (first: number) => first + Math.max(0, Math.ceil((now - first) / every)) * every;
  return { intervalMinutes: every / 60_000, nextDeparture: next(departure), nextArrival: next(arrival) };
}
