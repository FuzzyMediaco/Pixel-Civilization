import React, { useRef, useState } from "react";
import {
  Briefcase,
  Car,
  Droplets,
  Ellipsis,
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
import { BottomSheet, Button, IconButton, ListRow } from "./ui";

type Readout = { value: string; status?: string; bad?: boolean };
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
  group: "main" | "services" | "networks";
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
  { id: "flow", label: "Flow", group: "networks", Icon: Waves, legend: ["dry", "flowing"], read: (s) => ({ value: Object.keys(s.infrastructure?.conduits ?? {}).length + " segments" }) },
  { id: "clearance", label: "Clearance", group: "networks", Icon: Droplets, legend: ["blocked", "ample room"], read: () => ({ value: "Bridge & ferry clearance" }) },
  { id: "neighbors", label: "Edges", group: "networks", Icon: Trees, legend: ["missing", "linked"], read: () => ({ value: "Shared parcel entrances" }) },
];

export function LayersSheet({
  state,
  active,
  onSelect,
  onClose,
  onFix,
}: {
  state: GameState;
  active: HeatmapKind;
  onSelect: (k: HeatmapKind) => void;
  onClose: () => void;
  onFix: (fix: IssueFix) => void;
}) {
  const groupControls = useRef<HTMLDivElement>(null);
  const moreLayers = useRef<HTMLButtonElement>(null);
  const [group, setGroup] = useState<"groups" | "services" | "networks" | null>(null);
  const layer = LAYERS.find((l) => l.id === active);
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
                onClick={() => onSelect(showLayer)}
              />
            ) : undefined}
          />
        );
      })}
    </div>
  );

  const selectMain = (id: HeatmapKind) => {
    setGroup(null);
    onSelect(id === active ? "none" : id);
  };

  return (
    <BottomSheet
      id="sheet-layers"
      title={layer ? layer.label : "Layers"}
      subtitle={read ? undefined : "Coverage overlays"}
      height={layer ? "fit" : "peek"}
      onClose={onClose}
      closeLabel="Close Layers"
      headerLead={layer && <button
        ref={moreLayers}
        type="button"
        className="ui-btn ui-iconbtn"
        aria-label="More layers"
        aria-expanded={group !== null}
        onClick={() => setGroup(group ? null : "groups")}
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>}
      headerTrail={layer && <Button label="Clear" className="ui-layer-action" aria-label="Clear active layer" onClick={() => selectMain("none")} />}
      scrollKey={active}
      dock={
        <div className="ui-sheet-dock">
          <div className="ui-layer-main" role="group" aria-label="Map layers">
            {LAYERS.filter((item) => item.group === "main").map((item) => (
              <button
                key={item.id}
                type="button"
                className={"ui-layer-pill" + (active === item.id ? " is-active" : "")}
                aria-pressed={active === item.id}
                onClick={() => selectMain(item.id)}
              >
                <item.Icon size={14} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="ui-layers-content">
        {layer && read && (
          <div className="ui-legend-card">
            <div className="ui-card-head">
              <strong>{layer.label}</strong>
              <span className={read.bad ? "ui-layer-readout is-bad" : "ui-layer-readout"}>
                {read.value}{read.status ? " · " + read.status : ""}
              </span>
            </div>
            <div className="ui-legend" aria-hidden="true" />
            <div className="ui-legend-labels">
              <span>{layer.legend[0]}</span>
              <span>{layer.legend[1]}</span>
            </div>
          </div>
        )}

        {(!layer || group) && <div ref={groupControls} className="ui-layers-groups" role="group" aria-label="Other layer groups">
          <Button icon={<Sparkles size={16} />} label="Services" aria-expanded={group === "services"}
            variant={group === "services" ? "primary" : undefined} className="ui-layer-action"
            onClick={() => setGroup(group === "services" ? (layer ? "groups" : null) : "services")} />
          <Button icon={<Network size={16} />} label="Networks" aria-expanded={group === "networks"}
            variant={group === "networks" ? "primary" : undefined} className="ui-layer-action"
            onClick={() => setGroup(group === "networks" ? (layer ? "groups" : null) : "networks")} />
        </div>}
        {(group === "services" || group === "networks") && (
          <div className="ui-layers-groups" role="group" aria-label={group === "services" ? "Service layers" : "Network layers"}>
            {LAYERS.filter((item) => item.group === group).map((item) => (
              <Button key={item.id} icon={<item.Icon size={16} />} label={item.label}
                variant={active === item.id ? "primary" : undefined} className="ui-layer-action"
                aria-pressed={active === item.id} onClick={() => {
                  if (active === item.id) {
                    groupControls.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
                  } else if (moreLayers.current) {
                    moreLayers.current.focus({ preventScroll: true });
                  }
                  selectMain(item.id);
                }} />
            ))}
          </div>
        )}
        {issues.length > 0 && (layer ? (
          <details key={layer.id}>
            <summary className="ui-btn ui-layer-action">Related issues ({issues.length})</summary>
            {issueRows}
          </details>
        ) : issueRows)}
      </div>
    </BottomSheet>
  );
}
