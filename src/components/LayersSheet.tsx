import React, { useId, useRef, useState } from "react";
import {
  Briefcase,
  Car,
  Droplets,
  Eye,
  Factory,
  Flame,
  Gem,
  GraduationCap,
  Hammer,
  Network,
  Route,
  Shield,
  Siren,
  Sparkles,
  Trash2,
  Trees,
  Utensils,
  Waves,
  Zap,
} from "lucide-react";
import { cityIssues, type IssueFix } from "../game/cityIssues";
import { type GameState, type HeatmapKind } from "../game/simulation";
import { hydraulics } from "../game/terrain";
import { BottomSheet, Button, IconButton, ListRow } from "./ui";

type Readout = { value: string; status?: string; bad?: boolean };
type SecondaryGroup = "services" | "networks";
type LayerGroup = "main" | SecondaryGroup;

const SECONDARY_GROUPS = [
  { id: "services", label: "Services", Icon: Sparkles },
  { id: "networks", label: "Networks", Icon: Network },
] as const;

const secondaryGroup = (group?: LayerGroup) => group === "services" || group === "networks" ? group : null;
const ratio = (supply: number, demand: number, unit = ""): Readout => ({
  value: Math.round(supply).toLocaleString() + " / " + Math.round(demand).toLocaleString() + unit,
  status:
    demand <= 0
      ? "no demand yet"
      : supply >= demand
        ? "surplus " + Math.round(supply - demand).toLocaleString()
        : "short by " + Math.round(demand - supply).toLocaleString(),
  bad: demand > 0 && supply < demand,
});

export const LAYERS: {
  id: Exclude<HeatmapKind, "none">;
  label: string;
  group: LayerGroup;
  Icon: typeof Zap;
  legend: [string, string];
  read: (s: GameState) => Readout;
}[] = [
  { id: "power", label: "Power", group: "main", Icon: Zap, legend: ["unpowered", "powered"], read: (s) => ratio(s.metrics.powerSupply, s.metrics.powerDemand) },
  { id: "water", label: "Water", group: "main", Icon: Droplets, legend: ["dry", "supplied"], read: (s) => ratio(s.metrics.waterSupply, s.metrics.waterDemand) },
  { id: "traffic", label: "Traffic", group: "main", Icon: Car, legend: ["congested", "light"], read: (s) => ({ value: (s.metrics.congestion ?? 0) + "% capacity", status: (s.metrics.transitShare ?? 0) + "% transit", bad: (s.metrics.congestion ?? 0) > 100 }) },
  { id: "landvalue", label: "Value", group: "main", Icon: Gem, legend: ["low", "high"], read: (s) => ({ value: "Avg " + (s.metrics.landValueAvg ?? 0.5).toFixed(2), status: "parks & water boost it" }) },
  { id: "pollution", label: "Pollution", group: "main", Icon: Factory, legend: ["dirty", "clean"], read: (s) => ({ value: "Avg " + (s.metrics.pollutionAvg ?? 0).toFixed(1), status: "industry & traffic", bad: (s.metrics.pollutionAvg ?? 0) > 3 }) },
  { id: "food", label: "Food", group: "services", Icon: Utensils, legend: ["missing", "covered"], read: (s) => ratio(s.metrics.foodSupply, s.metrics.foodDemand, " meals") },
  { id: "education", label: "Schools", group: "services", Icon: GraduationCap, legend: ["missing", "covered"], read: (s) => ratio(s.metrics.educationSupply, s.metrics.educationDemand, " seats") },
  { id: "parks", label: "Parks", group: "services", Icon: Trees, legend: ["missing", "covered"], read: (s) => ratio(s.metrics.recreationSupply, s.metrics.recreationDemand) },
  { id: "jobs", label: "Jobs", group: "services", Icon: Briefcase, legend: ["missing", "covered"], read: (s) => ratio(s.metrics.jobsAvailable, s.metrics.jobsNeeded, " jobs") },
  { id: "waste", label: "Waste", group: "services", Icon: Trash2, legend: ["missing", "covered"], read: (s) => ratio(s.metrics.wasteCapacity, s.metrics.wasteDemand) },
  { id: "police", label: "Police", group: "services", Icon: Siren, legend: ["uncovered", "covered"], read: (s) => ({ value: s.metrics.crimeUnlocked ? "Crime " + s.metrics.crimeRate + "%" : s.mode === "god" ? "Crime off" : "Stage 5+", bad: s.metrics.crimeRate > 40 }) },
  { id: "fire", label: "Fire", group: "services", Icon: Flame, legend: ["uncovered", "covered"], read: (s) => ({ value: s.metrics.burningCount + " burning", bad: s.metrics.burningCount > 0 }) },
  { id: "defense", label: "Defense", group: "services", Icon: Shield, legend: ["exposed", "defended"], read: (s) => ({ value: "Readiness " + s.metrics.defenseRating + "%" }) },
  { id: "transit", label: "Routes", group: "networks", Icon: Route, legend: ["obstructed", "on route"], read: (s) => ({ value: (s.mobility?.lines.length ?? 0) + " lines" }) },
  { id: "lanes", label: "Lanes", group: "networks", Icon: Car, legend: ["2 lanes", "6–8 lanes"], read: () => ({ value: "Lane count per road" }) },
  { id: "flow", label: "Flow", group: "networks", Icon: Waves, legend: ["dry", "flowing"], read: (s) => {
    const conduits = Object.keys(s.infrastructure?.conduits ?? {});
    if (!conduits.length) return { value: "No aqueducts" };
    const { runs } = hydraulics(s);
    const wet = conduits.filter(key => (runs.get(key)?.flow ?? 0) > 0).length;
    return { value: wet.toLocaleString() + " flowing", status: (conduits.length - wet).toLocaleString() + " dry" };
  } },
  { id: "clearance", label: "Clearance", group: "networks", Icon: Droplets, legend: ["blocked", "ample room"], read: () => ({ value: "Bridge & ferry clearance" }) },
  { id: "neighbors", label: "Edges", group: "networks", Icon: Trees, legend: ["missing", "linked"], read: () => ({ value: "Shared parcel entrances" }) },
];

interface LayersContentProps {
  state: GameState;
  active: HeatmapKind;
  onSelect: (layer: HeatmapKind) => void;
  onFix: (fix: IssueFix) => void;
}

export function LayersContent({ state, active, onSelect, onFix }: LayersContentProps) {
  const mainTools = useRef<HTMLDivElement>(null);
  const groupId = useId();
  const layer = LAYERS.find((item) => item.id === active);
  const activeGroup = secondaryGroup(layer?.group);
  const [expanded, setExpanded] = useState({ layer: active, group: activeGroup });
  const group = expanded.layer === active ? expanded.group : activeGroup;
  const selectLayer = (next: HeatmapKind, nextGroup: SecondaryGroup | null) => {
    setExpanded({ layer: next, group: nextGroup });
    onSelect(next);
  };
  const read = layer?.read(state);
  const issues = cityIssues(state).filter(
    (i) => i.severity !== "good" && (!layer || ("layer" in (i.show ?? {}) && (i.show as { layer: HeatmapKind }).layer === layer.id)),
  );

  const issueRows = (
    <div className="ui-list">
      {issues.slice(0, 6).map((issue) => {
        const showLayer = issue.show && "layer" in issue.show ? issue.show.layer : undefined;
        return (
          <ListRow
            key={issue.id}
            icon="⚠"
            tone={issue.severity === "critical" ? "bad" : issue.severity === "warning" ? "warn" : undefined}
            title={issue.title}
            subtitle={(issue.deltaHappiness ? issue.deltaHappiness + "% · " : "") + issue.fixHint}
            trailing={issue.fix ? (
              <IconButton
                className="ui-layer-action"
                aria-label={issue.fix.label}
                icon={<Hammer size={16} />}
                onClick={() => onFix(issue.fix!)}
              />
            ) : showLayer && showLayer !== active ? (
              <IconButton
                className="ui-layer-action"
                aria-label={"Show " + (LAYERS.find(({ id }) => id === showLayer)?.label ?? "map") + " layer"}
                icon={<Eye size={16} />}
                onClick={() => {
                  selectLayer(showLayer, secondaryGroup(LAYERS.find(({ id }) => id === showLayer)?.group));
                }}
              />
            ) : undefined}
          />
        );
      })}
    </div>
  );

  const layerTool = (item: (typeof LAYERS)[number]) => (
    <IconButton
      key={item.id}
      className="ui-layer-tool"
      aria-label={item.label}
      aria-pressed={active === item.id}
      icon={<item.Icon size={16} aria-hidden="true" />}
      variant={active === item.id ? "primary" : undefined}
      onClick={() => selectLayer(active === item.id ? "none" : item.id, secondaryGroup(item.group))}
    />
  );

  const clearLayer = () => {
    const selector = activeGroup ? `[aria-controls="${groupId}-${activeGroup}"]` : '[aria-pressed="true"]';
    mainTools.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
    selectLayer("none", null);
  };

  return (
    <div className="ui-layers-content">
      <div ref={mainTools} className="ui-layer-tools" role="group" aria-label="Map layers">
        {LAYERS.filter((item) => item.group === "main").map(layerTool)}
        {SECONDARY_GROUPS.map(({ id, label, Icon }) => (
          <IconButton
            key={id}
            className="ui-layer-tool"
            aria-label={label}
            aria-expanded={group === id}
            aria-controls={`${groupId}-${id}`}
            icon={<Icon size={16} aria-hidden="true" />}
            variant={group === id || activeGroup === id ? "primary" : undefined}
            onClick={() => setExpanded({ layer: active, group: group === id ? null : id })}
          />
        ))}
      </div>
      {SECONDARY_GROUPS.map(({ id, label }) => (
        <div
          key={id}
          id={`${groupId}-${id}`}
          className="ui-layer-tools"
          data-layer-group={id}
          role="group"
          aria-label={label === "Services" ? "Service layers" : "Network layers"}
          hidden={group !== id}
        >
          {LAYERS.filter((item) => item.group === id).map(layerTool)}
        </div>
      ))}
      {layer && read && (
        <div className="ui-legend-card">
          <div className="ui-card-head">
            <strong>{layer.label}</strong>
            <span className={read.bad ? "ui-layer-readout is-bad" : "ui-layer-readout"}>
              {read.value}{read.status ? " · " + read.status : ""}
            </span>
            <Button label="Clear" className="ui-layer-action" aria-label="Clear active layer" onClick={clearLayer} />
          </div>
          <div className="ui-legend" aria-hidden="true" />
          <div className="ui-legend-labels">
            <span>{layer.legend[0]}</span>
            <span>{layer.legend[1]}</span>
          </div>
          {layer.id === "flow" && read.status && <p className="ui-aq-message">Close the menu, then tap an aqueduct to check its flow.</p>}
        </div>
      )}

      {issues.length > 0 && (layer ? (
        <details key={layer.id}>
          <summary className="ui-btn ui-layer-action">Related issues ({issues.length})</summary>
          {issueRows}
        </details>
      ) : issueRows)}
    </div>
  );
}

export function LayersSheet({ onClose, ...props }: LayersContentProps & { onClose: () => void }) {
  const layer = LAYERS.find((item) => item.id === props.active);
  return (
    <BottomSheet
      id="sheet-layers"
      title={layer ? layer.label : "Layers"}
      subtitle={layer ? undefined : "Coverage overlays"}
      height={layer ? "fit" : "peek"}
      onClose={onClose}
      closeLabel="Close Layers"
      scrollKey={props.active}
    >
      <LayersContent {...props} />
    </BottomSheet>
  );
}
