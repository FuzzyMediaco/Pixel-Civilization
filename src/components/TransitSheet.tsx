import { Anchor, ArrowUpRight, BusFront, Route, Ship, TrainFront, Warehouse } from "lucide-react";
import { ELEMENT_BY_ID } from "../game/catalog";
import { lineKey } from "../game/mobility";
import { buildingLockReason } from "../game/simulation";
import { RAIL_SITES } from "./InspectorSheet";
import { MobilityPanel, type TransportProps } from "./MobilityPanel";
import { Button, ListRow, Tabs, type TabItem } from "./ui";

export type TransitTab = "lines" | "rail" | "harbor";
const tabs: TabItem<TransitTab>[] = [
  {id: "lines", label: "Lines", icon: <Route size={18} aria-hidden="true" />},
  {id: "rail", label: "Rail", icon: <TrainFront size={18} aria-hidden="true" />},
  {id: "harbor", label: "Harbor", icon: <Anchor size={18} aria-hidden="true" />},
];
const construction = {
  lines: [
    {id: "bus_depots", label: "Bus depot", Icon: Warehouse},
    {id: "bus_stops", label: "Bus stop", Icon: BusFront},
  ],
  rail: [
    {id: "train_tracks", label: "Tracks", Icon: Route},
    {id: "train_stops", label: "Station", Icon: TrainFront},
    {id: "train_depots", label: "Depot", Icon: Warehouse},
  ],
  harbor: [{id: "ferry_landings", label: "Ferry landing", Icon: Anchor}, {id:"venetian_waterbus",label:"Ferry boat",Icon:Ship}],
};

export function TransitContent({ tab, onTab, onBuild, ...transport }: Omit<TransportProps, "section"> & {
  tab: TransitTab;
  onTab: (tab: TransitTab) => void;
  onBuild?: (id: string) => void;
}) {
  const { state, onRailOps } = transport;
  const yards = tab === "rail" ? state.elements.filter(e => RAIL_SITES.includes(e.defId) && e.defId !== "train_stops") : [];
  const enabled = state.mobility?.lines.filter(line => line.enabled) ?? [];
  const lineCount = new Set(enabled.map(lineKey)).size;
  const obstructed = new Set(enabled.filter(line => line.blocked).map(lineKey)).size;
  const congestion = Math.round(state.metrics.congestion ?? 0);

  return <div className="ui-city-section">
    <Tabs label="Transit options" items={tabs} value={tab} onChange={onTab} idPrefix="transit" />
    <div className="ui-city-section" role="tabpanel" id={"transit-panel-" + tab} aria-labelledby={"transit-tab-" + tab}>
      {onBuild && <div className="ui-transit-build" role="group" aria-label="Transit construction">
        {construction[tab].map(({id, label, Icon}) => {
          const lock = buildingLockReason(ELEMENT_BY_ID[id], state);
          return <Button key={id} icon={<Icon size={16} aria-hidden="true" />} label={label} small
            aria-label={lock ? label + ", " + lock : label} title={lock} disabled={!!lock} onClick={() => onBuild(id)} />;
        })}
      </div>}
      {tab === "lines" && <div className="ui-kpi-strip" role="group" aria-label="Transit summary">
        <div className="ui-kpi-card">
          <span className="ui-kpi-label">Active lines</span>
          <strong className="ui-kpi-val">{lineCount}</strong>
          {obstructed > 0 && <small className="ui-kpi-sub is-bad">{obstructed} blocked</small>}
        </div>
        <div className="ui-kpi-card">
          <span className="ui-kpi-label">Transit share</span>
          <strong className="ui-kpi-val">{Math.round(state.metrics.transitShare ?? 0)}%</strong>
        </div>
        <div className="ui-kpi-card">
          <span className="ui-kpi-label">Road load</span>
          <strong className={"ui-kpi-val" + (congestion > 100 ? " is-bad" : congestion > 75 ? " is-warn" : "")}>{congestion}%</strong>
        </div>
      </div>}
      {!!yards.length && <details className="ui-fold">
        <summary>Rail yards <small>{yards.length}</small></summary>
        <div className="ui-fold-body ui-list">
          {yards.map(y => <ListRow key={y.id} icon={<TrainFront size={16} />}
            title={ELEMENT_BY_ID[y.defId].name} subtitle={y.gx + ", " + y.gz}
            trailing={<ArrowUpRight size={15} />} onClick={() => onRailOps(y.id)} />)}
        </div>
      </details>}
      <MobilityPanel key={tab} {...transport} section={tab} />
    </div>
  </div>;
}
