import { newHarborSites, newVessels } from "./islandExpansionCatalog";
import type { Run, Voyage } from "./mobility";
import type { GameState, PlacedElement } from "./simulation";
import { vesselHull, type Point, type TravelNetwork } from "./travelNetwork";

export const passengerPorts = new Set(["ferry_landings", "docks", "ferry_exchange", "ocean_habitat_ring",
  ...[...newHarborSites.values()].filter(site => site.model === "passenger").map(site => site.id)]);
const originalSeats: Record<string, readonly number[]> = {
  boats: [8,12,16,22,30], sail_boats: [6,9,14,20,28], speed_boats: [4,6,8,12,16],
};
export function ferrySeats(boat?: PlacedElement): number {
  if (!boat) return 0;
  return (newVessels.get(boat.defId)?.seats ?? originalSeats[boat.defId])?.[Math.max(0,Math.min(4,boat.level-1))] ?? 0;
}
const working = (site: PlacedElement) => !site.onFire && !site.disrepair;
export function usableFerryPorts(s: GameState) {
  return s.elements.filter(site => passengerPorts.has(site.defId) && working(site));
}

const startFor = (boat: PlacedElement, voyage?: Voyage): Point => voyage
  ? [Math.round(voyage.position[0]), Math.round(voyage.position[1])]
  : [Math.round(boat.gx+(boat.spanX-1)/2), Math.round(boat.gz+(boat.spanZ-1)/2)];

export function ferryRoute(
  nav: TravelNetwork, boat: PlacedElement, docks: PlacedElement[], voyage?: Voyage, ordered = false,
) {
  if (!ferrySeats(boat) || docks.length < 2 || !working(boat)) return;
  const hull = vesselHull(boat), position = startFor(boat, voyage);
  if (!nav.water.canPass(...position,hull)) return;
  const berths = new Map(docks.map(dock => [dock.id,nav.connectors(dock,"ferry",hull)]));
  const nearby = (pos: Point, stops: PlacedElement[]) => [...stops].sort((a,b) =>
    Math.abs(a.gx-pos[0])+Math.abs(a.gz-pos[1])-Math.abs(b.gx-pos[0])-Math.abs(b.gz-pos[1]) || a.id.localeCompare(b.id));
  const potential = ordered ? docks : nearby(position,docks);
  for (const start of ordered ? potential.slice(0,1) : potential) {
    for (const first of berths.get(start.id)??[]) {
      const approach = nav.path([position],[first],"ferry",hull);
      if (!approach) continue;
      const calls=[start.id];
      const legs: Point[][]=[];
      const remaining=potential.filter(dock=>dock!==start);
      let depart=first;
      let home: Point[] | null = null;
      while (remaining.length) {
        const search = ordered ? remaining.slice(0,1) : nearby(depart,remaining);
        let add=false;
        for (const dock of search) {
          const trip = nav.path([depart],berths.get(dock.id)??[],"ferry",hull);
          if (!trip || trip.length<2) continue;
          const arrival=trip.at(-1)!;
          const returnLeg = nav.path([arrival],[first],"ferry",hull);
          if (!returnLeg) continue;
          calls.push(dock.id);
          legs.push(trip);
          remaining.splice(remaining.indexOf(dock),1);
          depart=arrival;
          home=returnLeg;
          add=true;
          break;
        }
        if (!add) break;
      }
      if (!home || calls.length<2 || ordered && remaining.length) continue;
      return { calls, approach, legs:[...legs,home], minutes:(legs.reduce((n,leg)=>n+leg.length-1,0)+home.length-1)/60 };
    }
  }
}

const lastPlan = new WeakMap<TravelNetwork, string>();
type Itinerary = NonNullable<Run["pendingFerryCircuit"]>;

function setItinerary(run: Run, plan: Itinerary) {
  run.depot = plan.calls[0];
  run.stops = plan.calls;
  run.group = plan.group;
  run.shore = plan.shore;
  run.mode = plan.shore ? "gondola" : "ferry";
  run.riders = run.riders.filter(rider => plan.calls.includes(rider.destination));
}

/** Change the circuit at the end of a leg, while the real boat is alongside a landing. */
export function finishPassengerLeg(run: Run, landingId: string) {
  const itinerary = run.pendingFerryCircuit;
  if (!itinerary) return;
  delete run.pendingFerryCircuit;
  setItinerary(run, itinerary);
  run.next = (run.stops.indexOf(landingId) + 1) % run.stops.length;
}

export function assignPassengerFleet(s: GameState, nav: TravelNetwork, vessels: PlacedElement[]) {
  const m=s.mobility!;
  const ports=usableFerryPorts(s);
  const fleet=vessels.filter(boat=>ferrySeats(boat)>0&&working(boat));
  const manual = new Set(m.lines.flatMap(line=>!line.automatic&&line.vesselId?[line.vesselId]:[]));
  const available=fleet.filter(boat=>!manual.has(boat.id)&&!m.voyages[boat.id]?.privateService);
  // Retry when an edit changes the map or an idle boat has entered more suitable water.
  const signature=JSON.stringify([ports.map(port=>port.id),available.map(boat=>[boat.id,boat.level]),[...manual]]);
  const needsRoute=available.some(boat => !m.lines.some(line=>line.vesselId===boat.id&&line.automatic));
  const stale=m.lines.some(line => line.automatic && !available.some(boat=>boat.id===line.vesselId));
  if (!stale && lastPlan.get(nav)===signature &&
      (!needsRoute || m.lastFerryPlan !== undefined && s.activePlaySec - m.lastFerryPlan < 12)) return;
  lastPlan.set(nav,signature);
  m.lastFerryPlan=s.activePlaySec;
  const rows=new Map(m.lines.flatMap(line=>line.automatic&&line.vesselId?[[line.vesselId,line] as const]:[]));
  const accepted=new Set<Run>();
  const anchors = [...nav.waterfront.banks.values()].sort((a,b)=>b.sites.size-a.sites.size||a.id.localeCompare(b.id));
  // Use the busiest representative bank of each small stretch to reduce needless stops.
  const banks: PlacedElement[]=[];
  for(const candidate of anchors) {
    if(banks.length>=24) break;
    if(banks.some(stop=>Math.abs(stop.gx-candidate.dry[0])+Math.abs(stop.gz-candidate.dry[1])<3))continue;
    banks.push(nav.stop(candidate.id)!);
  }
  for (const boat of available) {
    const existing=rows.get(boat.id);
    const voyage=m.voyages[boat.id];
    const plan = (ports.length >= 2 ? ferryRoute(nav,boat,ports,voyage) : undefined) ??
      (banks.length >= 2 ? ferryRoute(nav,boat,banks,voyage) : undefined);
    if (!plan) {
      if (existing) delete existing.pendingFerryCircuit;
      // Keep a boat at its last position while a player repairs a temporarily blocked route.
      if (existing?.stops.every(id => nav.stop(id))) accepted.add(existing);
      continue;
    }
    const shore = plan.calls[0].startsWith("bank:");
    const group = (shore ? "bank-service:" : "passenger-service:") + [...plan.calls].sort().join("/");
    if (existing) {
      accepted.add(existing);
      if (existing.group === group) {
        delete existing.pendingFerryCircuit;
        continue;
      }
      const invalid = !existing.stops.every(id => nav.stop(id) && working(nav.stop(id)!));
      if (!invalid && !existing.blocked && existing.path.length) {
        existing.pendingFerryCircuit = { calls: plan.calls, group, shore };
        continue;
      }
      delete existing.pendingFerryCircuit;
      const next=existing.stops[existing.next % existing.stops.length];
      setItinerary(existing, { calls: plan.calls, group, shore });
      existing.next=Math.max(0,plan.calls.indexOf(next));
      existing.version=-1; existing.path=[]; existing.blocked=false;
      continue;
    }
    const id="passenger-"+boat.id;
    const line:Run={
      id,group,mode:shore?"gondola":"ferry",vesselId:boat.id,automatic:true,shore,
      depot:plan.calls[0],stops:plan.calls,enabled:true,interval:5,schedule:"all",next:0,
      position:voyage?.position??startFor(boat),heading:voyage?.heading??boat.rotation*Math.PI/2,
      progress:0,path:[],dwell:1.2+accepted.size*2,riders:[],delivered:0,departures:0,
      status:"Waiting for a berth",blocked:false,demandScale:1,
    };
    accepted.add(line);
  }
  m.lines=m.lines.filter(line=>!line.automatic);
  m.lines.push(...accepted);
}
