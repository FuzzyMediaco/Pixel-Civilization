import { ferryRoute, ferrySeats, passengerPorts, usableFerryPorts } from "../game/ferryFleet";
import { Button } from "./ui";
import { trainFor } from "../game/railOperations";
import { GRID_MIN, GRID_MAX } from "../game/mapBounds";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ELEMENT_BY_ID } from "../game/catalog";
import type { GameState, PlacedElement } from "../game/simulation";
import {
  addLine,
  addTrainToLine,
  autoStops,
  dispatchVessel,
  eligibleDepots,
  eligibleStops,
  lineKey,
  lineTrains,
  modeNames,
  transitReadout,
  type Point,
  type TravelMode,
} from "../game/mobility";
import type { SharedCommand } from "../game/sharedIsland";
import { getTravelNetwork, vesselHull, vesselIds } from "../game/travelNetwork";

export type FerryDraft = { depot: string; stops: string[]; boat: string; line?: string };
export type ChangeCity = (fn: (s: GameState) => void) => void;
export type SharedTransportEdit = (command: Extract<SharedCommand, {kind: "transit" | "rail-edit" | "vessel"}>) => boolean;
export interface TransportProps {
  section: "lines" | "rail" | "harbor";
  state: GameState;
  mutate: ChangeCity;
  sharedEdit?: SharedTransportEdit;
  selected?: PlacedElement;
  onFocus: (id: string) => void;
  focusLine?: string;
  following?: string;
  onGrid: (x: number, z: number, line: string) => void;
  onFollow: (id?: string) => void;
  onPickDestination: (id: string) => void;
  onRailOps: (depot: string) => void;
  ferryDraft?: FerryDraft;
  onPickLanding?: (draft: FerryDraft, role: "departure" | "stop") => void;
  onShowFerryRoute?: (route: Point[] | null, blocker?: Point) => void;
  onCloseFerryPlan?: () => void;
}
const placeName = (e: PlacedElement) => ELEMENT_BY_ID[e.defId].name + " · " + e.gx + ", " + e.gz;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function MobilityPanel({
  section,
  state,
  mutate,
  sharedEdit,
  selected,
  onFollow,
  following,
  onFocus,
  onGrid,
  onPickDestination,
  onRailOps,
  focusLine,
  ferryDraft, onPickLanding, onShowFerryRoute, onCloseFerryPlan,
}: TransportProps) {
  const [mode, setMode] = useState<TravelMode>(section === "rail" ? "rail" : section === "harbor" ? "ferry" : "bus"),
    [depot, setDepot] = useState(ferryDraft?.depot??""),
    [stops, setStops] = useState<string[]>(ferryDraft?.stops??[]),
    [message, setMessage] = useState("");
  const [plannedBoat, setPlannedBoat]=useState(ferryDraft?.boat??"");
  const [editing, setEditing] = useState(ferryDraft?.line??""),
    [showBuilder, setShowBuilder] = useState(!!ferryDraft);
  const editorRef = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (focusLine) document.getElementById("service-" + focusLine)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [focusLine]);
  useEffect(() => {
    if (showBuilder) editorRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [showBuilder, editing]);
  const [waypoint, setWaypoint] = useState<Point>([0, 0]);
  const depots = eligibleDepots(state, mode),
    available = eligibleStops(state, mode),
    chosen = depots.some((d) => d.id === depot) ? depot : (depots[0]?.id ?? "");
  const readout = transitReadout(state),
    fleet = state.elements.filter((e) => vesselIds.has(e.defId));
  const [shipId, setShipId] = useState(selected && vesselIds.has(selected.defId) ? selected.id : "");
  useEffect(() => {
    if (selected && vesselIds.has(selected.defId)) setShipId(selected.id);
  }, [selected?.id]);
  const ship = fleet.find((e) => e.id === shipId) ?? fleet[0],
    voyage = ship && state.mobility?.voyages[ship.id];
  const ferry = mode==="ferry";
  const ports=usableFerryPorts(state);
  const passengerFleet=fleet.filter(boat=>ferrySeats(boat)>0);
  const chosenBoat=passengerFleet.find(boat=>boat.id===plannedBoat)??passengerFleet[0];
  const selectedStops=stops.filter(id=>id!==chosen);
  const canPreview=showBuilder&&ferry&&chosenBoat&&chosen&&selectedStops.length>0;
  const nav = canPreview ? getTravelNetwork(state) : undefined;
  const previewKey=selectedStops.join("|");
  const ferryPreview=useMemo(()=>{
    if(!nav||!chosenBoat||!chosen) return;
    const route=[chosen,...selectedStops].map(id=>nav.byId.get(id)).filter((x): x is PlacedElement=>Boolean(x));
    return ferryRoute(nav,chosenBoat,route,state.mobility?.voyages[chosenBoat.id],true);
  },[nav,chosenBoat?.id,chosen,previewKey]);
  const routeBlocker=useMemo(()=>{
    if(!nav || !chosenBoat || ferryPreview)return;
    const start=nav.byId.get(chosen), end=nav.byId.get(selectedStops[0]);
    if(!start||!end)return;
    return nav.diagnose(nav.connectors(start,"ferry",vesselHull(chosenBoat)),nav.connectors(end,"ferry",vesselHull(chosenBoat)),"ferry",vesselHull(chosenBoat));
  },[nav,chosenBoat?.id,chosen,previewKey,ferryPreview]);
  useEffect(()=>{
    onShowFerryRoute?.(showBuilder&&ferryPreview?ferryPreview.legs.flat():null,routeBlocker?.blocker);
    return ()=>onShowFerryRoute?.(null);
  },[showBuilder,ferryPreview,routeBlocker]);
  const draft = { depot:chosen,stops:selectedStops,boat:chosenBoat?.id??"",line:editing||undefined };
  const follow = (id: string) => {
    const next = following === id ? "" : id;
    onFollow(next || undefined);
  };
  const suggest = () => {
    const list = autoStops(state, mode, chosen);
    setStops(list);
    setMessage(
      list.length < 2
        ? "This depot needs two reachable stops. Connect their curb, track or berth first."
        : "Suggested stops are in travel order. Select a stop again to remove it.",
    );
  };
  const create = () => {
    if (ferry && !ferryPreview) return;
    if ((!editing || ferry) && sharedEdit?.({ kind: "transit", mode, depot: chosen, stops,
      ...(ferry ? {vesselId:chosenBoat!.id, line:editing||undefined} : {}) })) {
      setShowBuilder(false);
      onCloseFerryPlan?.();
      return;
    }
    mutate((s) => {
      try {
        const id = addLine(s, mode, chosen, stops, undefined, ferry?chosenBoat?.id:undefined, ferry?editing||undefined:undefined);
        if (editing && !ferry) {
          const prior = s.mobility!.lines.find((l) => l.id === editing),
            replacement = s.mobility!.lines.find((l) => l.id === id)!;
          if (prior) {
            replacement.id = editing;
            replacement.delivered = prior.delivered;
            replacement.departures = prior.departures;
            replacement.enabled = prior.enabled;
            if (prior.mode === mode && prior.depot === chosen) {
              replacement.riders = prior.riders.filter((r) => stops.includes(r.destination));
              replacement.position = prior.position ?? replacement.position;
              replacement.at = prior.at && [chosen, ...stops].includes(prior.at) ? prior.at : undefined;
              replacement.waiting = prior.waiting;
              replacement.lastBoarding = prior.lastBoarding;
              const calls = [chosen, ...stops.filter((x) => x !== chosen)];
              const previous = [prior.depot, ...prior.stops.filter((x) => x !== prior.depot)];
              const next = calls.indexOf(previous[prior.next]);
              replacement.next = next >= 0 ? next : 1;
            }
            replacement.schedule = prior.schedule;
            replacement.interval = prior.interval;
            replacement.demandScale = prior.demandScale;
          }
          s.mobility!.lines = s.mobility!.lines.filter((l) => l !== prior);
        }
        setEditing("");
        setShowBuilder(false);
        onCloseFerryPlan?.();
        setMessage(editing ? "Route updated." : "Service started. Follow the vehicle to see its first trip.");
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "This line could not start.");
      }
    });
  };
  const dispatch = (id: string, action: "sail" | "recall" | "moor" | "auto", destination?: Point) => {
    if (!sharedEdit?.({ kind: "vessel", id, action, destination })) mutate(state => dispatchVessel(state, id, action, destination));
  };
  const lines = (state.mobility?.lines ?? []).filter(line => section==="lines" || (section==="rail"?line.mode==="rail":
    line.mode==="ferry"||line.mode==="gondola"||line.mode==="freight"));
  const active=lines.filter(line=>line.enabled&&!line.blocked);
  const hasPorts=ports.length>=2;
  const crew=fleet.some(boat=>ferrySeats(boat)>0 && !state.mobility?.voyages[boat.id]?.privateService);
  const harborState=active.length?"Passenger and harbor services":!hasPorts?"Waiting for a second landing":
    !crew?"Ready for a passenger boat":"Waiting for a navigable route or available berth";

  return (
    <div className="ui-transit-content ui-city-section">
      {section==="harbor" && <section className="ui-panel-card">
        <div className="ui-card-head ui-transit-heading">
          <strong>Ferry service</strong>
          <Button small variant="primary" label={showBuilder?"Close ferry plan":"Plan ferry"} onClick={()=>{
            setEditing("");setMode("ferry");setShowBuilder(!showBuilder);setStops([]);setMessage("");
            if(showBuilder)onCloseFerryPlan?.();
            if(selected&&passengerPorts.has(selected.defId))setDepot(selected.id);
          }} />
        </div>
        <p className="ui-card-meta">{harborState} · {ports.length} landings · {passengerFleet.length} ferry-capable boats</p>
        <dl className="ui-transit-stats">
          <div><dt>Ferry seats</dt><dd>{active.reduce((n,line)=>n+ferrySeats(fleet.find(boat=>boat.id===line.vesselId)),0)}</dd></div>
          <div><dt>Fare income</dt><dd>${Math.round(lines.reduce((n,line)=>n+(line.fareRevenue??0),0)).toLocaleString()}</dd></div>
          <div><dt>Operating cost</dt><dd>${Math.round(lines.reduce((n,line)=>n+(line.operatingCost??0),0)).toLocaleString()}</dd></div>
        </dl>
      </section>}
      {section !== "harbor" && <section className="ui-panel-card">
        <div className="ui-card-head ui-transit-heading">
          <strong>{section === "rail" ? "Rail services" : "Public transit"}</strong>
          <button
            type="button"
            className="ui-transit-primary"
            aria-expanded={showBuilder}
            aria-controls="transit-line-editor"
            onClick={() => {
              setEditing("");
              setStops([]);
              setShowBuilder(!showBuilder);
              setMessage("");
            }}
          >
            {showBuilder ? "Close line editor" : section === "rail" ? "Plan train" : "Plan a line"}
          </button>
        </div>
        <dl className="ui-transit-stats">
          <div><dt>Transit score</dt><dd>{readout.pressure ? readout.score + " / 100" : "—"}</dd></div>
          <div><dt>Trips in 2 min</dt><dd>{readout.served}</dd></div>
          <div><dt>Walkable access</dt><dd>{readout.coverage}%</dd></div>
        </dl>
        <p className="ui-card-meta">{readout.pressure || state.mobility?.lines.length
          ? `Demand ${readout.pressure} · ${readout.reliability}% reliable · ${readout.wait.toFixed(1)}s average wait · ${readout.freight} freight delivered`
          : "Transit demand appears once residents have places to go."}</p>
      </section>}
      {showBuilder && (
        <fieldset id="transit-line-editor" className="ui-transit-fields" ref={editorRef}>
          <legend>{editing ? "Edit service" : "New service"}</legend>
          {section === "lines" && <label>
            Service
            <select
              aria-label="Service"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as TravelMode);
                setDepot("");
                setStops([]);
              }}
            >
              {Object.entries(modeNames).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>}
          <label>
            {section === "rail" ? "Train depot" : "Departure depot or landing"}
            <select
              value={chosen}
              onChange={(e) => {
                setDepot(e.target.value);
                setStops([]);
              }}
            >
              {!depots.length && <option value="">Place a compatible depot or landing</option>}
              {depots.map((e) => (
                <option key={e.id} value={e.id}>
                  {placeName(e)}
                </option>
              ))}
            </select>
          </label>
          {ferry && <label>Passenger boat
            <select value={chosenBoat?.id??""} onChange={e=>setPlannedBoat(e.target.value)}>
              {!passengerFleet.length && <option value="">Place a ferry-capable boat</option>}
              {passengerFleet.map(boat=><option key={boat.id} value={boat.id}>{placeName(boat)} · {ferrySeats(boat)} seats</option>)}
            </select>
          </label>}
          {canPreview && <p className="ui-card-meta">{ferryPreview
            ? `${ferryPreview.calls.length} landings · ${ferrySeats(chosenBoat)} seats · about ${Math.round(ferryPreview.minutes*60)}s round trip`
            : routeBlocker?.reason??"This boat cannot complete the route. Check its water approach and turning room."}</p>}
          <p className="ui-card-meta">{!chosen
            ? "Place a compatible depot or landing for this service."
            : available.length < 2
              ? "Place two reachable landings to start ferry service."
              : `Select stops in travel order · ${stops.length} selected`}</p>
          {ferry && onPickLanding && <div className="ui-transit-actions">
            <Button small label="Pick departure" onClick={()=>onPickLanding(draft,"departure")} />
            <Button small label="Pick stop" onClick={()=>onPickLanding(draft,"stop")} />
          </div>}
          <div className="ui-transit-stops">
            {available.filter(e=>!ferry||e.id!==chosen).map((e) => (
              <button
                key={e.id}
                aria-pressed={stops.includes(e.id)}
                onClick={() =>
                  setStops((ids) => (ids.includes(e.id) ? ids.filter((x) => x !== e.id) : [...ids, e.id]))
                }
              >
                {stops.includes(e.id) ? stops.indexOf(e.id) + 1 + ". " : ""}
                {placeName(e)}
              </button>
            ))}
          </div>
          <div className="ui-transit-actions">
            <button disabled={!chosen} onClick={suggest}>
              Suggest reachable stops
            </button>
            <button className="ui-transit-primary" disabled={!chosen || (ferry ? !ferryPreview : stops.length < 2)} onClick={create}>
              {editing ? "Apply route" : "Start service"}
            </button>
          </div>
        </fieldset>
      )}
      {message && <p className="ui-panel-card ui-card-copy" role="status">{message}</p>}
      {section!=="harbor" && !lines.length && !showBuilder && <p className="ui-panel-card ui-card-copy">{section === "rail"
        ? "Connect the back of a depot and two stops with track, then plan a train."
        : "Plan a line to connect a depot or landing to two stops."}</p>}
      {lines.map((l) => (
        <details className="ui-fold" key={l.id} id={"service-" + l.id} open={focusLine === l.id || undefined}>
          <summary>
            <span>{l.shore?"Riverbank service":l.mode==="rail"?(l.rail?.name??"Rail line")+" · Train":modeNames[l.mode]}{l.automatic?" · Auto":""}</span>
            <small>{l.enabled ? l.status : "Paused"}</small>
          </summary>
          <div className="ui-fold-body ui-transit-fields">
          <p className="ui-card-meta">
            {l.delivered} delivered · {l.riders.reduce((sum, r) => sum + r.count, 0)} aboard
          </p>
          <ol>
            {l.stops.map((id) => {
              const e = state.elements.find((el) => el.id === id);
              return (
                <li key={id}>
                  <button disabled={!e} onClick={() => onFocus(id)}>
                    {e ? placeName(e) : id.startsWith("bank:") ? "Natural boarding bank" : "Stop removed"}
                  </button>
                </li>
              );
            })}
          </ol>
          <label>
            {l.mode === "rail" ? "Line layover (seconds)" : "Depot layover (seconds)"}
            <input
              type="number"
              min={1}
              max={120}
              value={l.interval}
              onChange={(e) =>
                mutate((s) => {
                  const interval = clamp(Number(e.target.value), 1, 120);
                  for (const vehicle of lineTrains(s, lineKey(l))) {
                    vehicle.interval = interval;
                    if (vehicle.mode === "rail") trainFor(vehicle).frequency = interval;
                  }
                })
              }
            />
          </label>
          <label>
            Service hours
            <select
              value={l.schedule}
              onChange={(e) =>
                mutate((s) => {
                  const schedule = e.target.value as typeof l.schedule;
                  for (const vehicle of lineTrains(s, lineKey(l))) {
                    vehicle.schedule = schedule;
                    if (vehicle.mode === "rail") trainFor(vehicle).schedule = schedule;
                  }
                })
              }
            >
              <option value="all">All day</option>
              <option value="day">Day shift</option>
              <option value="night">Night service</option>
            </select>
          </label>
          {state.mode === "god" && (
            <label>
              Passenger demand ×
              <input
                type="number"
                min="0"
                max="20"
                step=".25"
                value={l.demandScale}
                onChange={(e) =>
                  mutate((s) => {
                    s.mobility!.lines.find((a) => a.id === l.id)!.demandScale = clamp(
                      Number(e.target.value),
                      0,
                      20,
                    );
                  })
                }
              />
            </label>
          )}
          <div className="ui-transit-actions">
            <button disabled={!l.enabled} onClick={() => follow(l.vesselId??l.id)}>
              {following === (l.vesselId??l.id) ? "Stop following" : "Follow vehicle"}
            </button>
            <button
              onClick={() =>
                mutate((s) => {
                  const enabled = !l.enabled;
                  for (const vehicle of lineTrains(s, lineKey(l))) vehicle.enabled = enabled;
                })
              }
            >
              {l.enabled ? "Pause service" : "Resume service"}
            </button>
            {!l.vesselId && <button
              onClick={() =>
                mutate((s) => {
                  try {
                    if (l.mode === "rail") {
                      addTrainToLine(s, lineKey(l));
                      setMessage("Another train joins " + (l.rail?.name ?? "the line") + ".");
                      return;
                    }
                    const id = addLine(s, l.mode, l.depot, l.stops);
                    const extra = s.mobility!.lines.find((line) => line.id === id)!;
                    extra.interval = l.interval;
                    extra.schedule = l.schedule;
                    extra.demandScale = l.demandScale;
                    extra.dwell = l.interval / 2 + 3;
                    setMessage("An extra vehicle will leave the depot after a staggered start.");
                  } catch (e) {
                    setMessage(e instanceof Error ? e.message : "Depot unavailable.");
                  }
                })
              }
            >
              Add vehicle from depot
            </button>}
            {!l.shore && <button
              onClick={() => {
                if (l.mode === "rail") {
                  onRailOps(l.depot);
                  return;
                }
                setMode(l.mode);
                setDepot(l.depot);
                setStops([...l.stops]);
                setPlannedBoat(l.vesselId??"");
                setEditing(l.id);
                setShowBuilder(true);
              }}
            >
              {l.mode === "rail" ? "Rail Operations" : "Edit route"}
            </button>}
            {l.blocker && (
              <button onClick={() => onGrid(l.blocker![0], l.blocker![1], l.id)}>Show obstruction</button>
            )}
            <button
              onClick={() =>
                mutate((s) => {
                  s.mobility!.lines = s.mobility!.lines.filter((a) => lineKey(a) !== lineKey(l));
                })
              }
            >
              Remove line
            </button>
          </div>
          </div>
        </details>
      ))}
      {section === "harbor" && !fleet.length && <p className="ui-panel-card ui-card-copy">Place a vessel to manage it here.</p>}
      {section === "harbor" && !!fleet.length && (
        <fieldset className="ui-transit-fields">
          <legend>Harbor master</legend>
          <label>
            Vessel
            <select value={ship?.id} onChange={(e) => setShipId(e.target.value)}>
              {fleet.map((e) => (
                <option key={e.id} value={e.id}>
                  {placeName(e)}
                </option>
              ))}
            </select>
          </label>
          {ship && (
            <>
              <p>
                {voyage?.status ?? "At berth"}{ferrySeats(ship)>0 ? ` · Ferry-capable · ${ferrySeats(ship)} seats` : ""} · Beam {vesselHull(ship).beam.toFixed(1)} m · Draft{" "}
                {vesselHull(ship).draft.toFixed(1)} m · Headroom {vesselHull(ship).height.toFixed(1)} m
                {vesselHull(ship).turningWidth &&
                  " · Turning basin " + vesselHull(ship).turningWidth!.toFixed(1) + " m"}
              </p>
              <div className="ui-transit-actions">
                {(["sail", "recall", "moor"] as const).map((a) => (
                  <button key={a} onClick={() => dispatch(ship.id, a)}>
                    {a === "sail" ? "Patrol" : a === "recall" ? "Return to berth" : "Hold position"}
                  </button>
                ))}
                {!!ferrySeats(ship) && <button onClick={()=>dispatch(ship.id,"auto")}>Auto ferry</button>}
                <button onClick={() => follow(ship.id)}>
                  {following === ship.id ? "Stop following" : "Follow ship"}
                </button>
              </div>
              <button onClick={() => onPickDestination(ship.id)}>Choose destination on map</button>
              <details className="ui-fold">
                <summary>Enter coordinates</summary>
              <div className="ui-fold-body ui-transit-fields">
              <div className="ui-transit-actions">
                {["East", "South"].map((name, i) => (
                  <label key={name}>
                    {name}
                    <input
                      aria-label={"Destination " + name}
                      type="number"
                      min={GRID_MIN}
                      max={GRID_MAX}
                      value={waypoint[i]}
                      onChange={(e) => {
                        const p: Point = [...waypoint];
                        p[i] = clamp(Math.round(Number(e.target.value)), GRID_MIN, GRID_MAX);
                        setWaypoint(p);
                      }}
                    />
                  </label>
                ))}
              </div>
              <button onClick={() => dispatch(ship.id, "sail", waypoint)}>Sail to coordinates</button>
              </div>
              </details>
            </>
          )}
        </fieldset>
      )}
    </div>
  );
}
