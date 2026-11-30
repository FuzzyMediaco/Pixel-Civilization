import React, { useId, useState } from "react";
import { ArrowDown, ArrowUp, CopyCheck, GitBranch, Layers3, Minus, Palette, Plus, SquareDashed, Trash2, Waypoints, Waves } from "lucide-react";
import { AQUEDUCT_RISE, type AqueductConnectionRole, type AqueductRunInfo } from "../game/terrain";
import {
  AqueductConnectionActions, AqueductEnds, AqueductFlowTag, AqueductHeader, AqueductLevelField, AqueductStones, aqueductTiles,
  type AqueductLevel,
} from "./AqueductPlacement";
import { Button, ConfirmDialog, IconButton, Tabs, type TabItem } from "./ui";

export type AqueductScope = "segment" | "section" | "network";

export interface AqueductEndpoint {
  key: string;
  label: string;
}

export interface AqueductDiagnostics {
  flowingTiles?: number;
  source?: string;
  destination?: string;
  detail?: string;
  mixedStone?: boolean;
  upgradeLevel?: number | null;
  levelCosts?: readonly number[];
}

const HEIGHT_PRESETS = [2, 5, 9] as const;
const SCOPES = [
  { id: "segment", label: "Segment", Icon: SquareDashed },
  { id: "section", label: "Section", Icon: GitBranch },
  { id: "network", label: "Network", Icon: Layers3 },
] as const;

type DetailTab = "flow" | "route" | "style";
const TABS: TabItem<DetailTab>[] = [
  { id: "flow", label: "Flow", icon: <Waves size={17} aria-hidden="true" /> },
  { id: "route", label: "Route", icon: <Waypoints size={17} aria-hidden="true" /> },
  { id: "style", label: "Style", icon: <Palette size={17} aria-hidden="true" /> },
];

export function AqueductCard({
  info, scope = "segment", onScope, endpoints, diagnostics, onShift, onStyle, onSetConnection, onFit, onLevel,
  onExtend, onRemove, onBulkSelect, selectionToken, onClose, onLocateSource, onLocateDestination, disabled, shiftBlocked,
}: {
  info: AqueductRunInfo;
  scope?: AqueductScope;
  onScope?: (scope: AqueductScope) => void;
  endpoints?: readonly AqueductEndpoint[];
  diagnostics?: AqueductDiagnostics;
  onShift: (delta: number) => void;
  onStyle: (style: number) => void;
  onSetConnection?: (role: AqueductConnectionRole) => void;
  onFit?: () => void;
  onLevel?: (level: AqueductLevel) => void;
  onExtend: (key?: string) => void;
  onRemove: (selectionToken?: string) => void;
  onBulkSelect?: () => void;
  selectionToken?: string;
  onClose: () => void;
  onLocateSource?: () => void;
  onLocateDestination?: () => void;
  disabled?: boolean;
  shiftBlocked?: { lower?: string; raise?: string };
}) {
  const [tab, setTab] = useState<DetailTab>("flow");
  const [choosingEnd, setChoosingEnd] = useState(false);
  const [selectedEnd, setSelectedEnd] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<{tiles:string;token?:string}>();
  const id = useId();
  const total = info.keys.length;
  const rise = info.rise;
  const flowing = Math.min(total, diagnostics?.flowingTiles ?? info.flowingTiles);
  const dry = total - flowing;
  const tileLabel = aqueductTiles(total);
  const heightNotice = [shiftBlocked?.lower, shiftBlocked?.raise].filter(Boolean);
  const currentEnd = endpoints?.find(endpoint => endpoint.key === selectedEnd) ?? endpoints?.[0];
  const hasHeightPreset = HEIGHT_PRESETS.some(height => height === rise);
  const chooseEndpoint = () => {
    if (!endpoints || endpoints.length === 1) onExtend(currentEnd?.key);
    else setChoosingEnd(previous => !previous);
  };

  return (
    <section className="ui-placebar ui-aqueduct ui-aqueduct-inspector" role="dialog" aria-label="Aqueduct">
      <AqueductHeader title="Aqueduct" subtitle={tileLabel} onClose={onClose} closeLabel="Close aqueduct"
        status={<AqueductFlowTag flowing={flowing} total={total} />} />
      {onScope && <div className="ui-aq-actions" role="group" aria-label="Aqueduct selection scope">
        {SCOPES.map(({ id, label, Icon }) => (
          <Button key={id} label={label} icon={<Icon size={16} aria-hidden="true" />}
            variant={scope === id ? "primary" : undefined} aria-pressed={scope === id} onClick={() => {
              setChoosingEnd(false);
              setSelectedEnd("");
              onScope(id);
            }} />
        ))}
        {onBulkSelect && <IconButton aria-label="Bulk select aqueduct tiles" icon={<CopyCheck size={16} aria-hidden="true" />} onClick={onBulkSelect} />}
      </div>}
      <Tabs label="Aqueduct details" items={TABS} value={tab} onChange={setTab} idPrefix={id} />
      <div className="ui-aq-surface ui-aq-body" role="tabpanel" id={id + "-panel-" + tab} aria-labelledby={id + "-tab-" + tab}>
        {tab === "flow" && (
          <>
            <AqueductEnds
              source={diagnostics?.source ?? (flowing ? "Unidentified" : "None detected")}
              destination={diagnostics?.destination ?? "Unidentified"}
              onLocateSource={onLocateSource}
              onLocateDestination={onLocateDestination}
            />
            {onSetConnection && <AqueductConnectionActions onSetConnection={onSetConnection} disabled={disabled} />}
            {onFit && <Button label="Fit to flow" icon={<Waypoints size={16} aria-hidden="true" />} disabled={disabled} onClick={onFit} />}
            <div className="ui-aq-metrics" aria-label="Flow summary" role="status">
              <span><strong>{flowing}</strong> flowing</span>
              <span><strong>{dry}</strong> dry</span>
              <span><strong>+{info.water.toLocaleString()}</strong> city water</span>
            </div>
            {(diagnostics?.detail || flowing === 0) && (
              <p className={"ui-aq-message" + (flowing === 0 ? " is-warn" : "")}>{diagnostics?.detail ?? info.status}</p>
            )}
            {flowing === 0 && info.tooHighBy > 0 && (
              <Button label={`Lower ${info.tooHighBy} m`} icon={<ArrowDown size={16} aria-hidden="true" />}
                disabled={disabled} onClick={() => onShift(-info.tooHighBy)} />
            )}
          </>
        )}
        {tab === "route" && (
          <>
            <div className="ui-aq-fields ui-aq-height-fields">
              <div className="ui-aq-height" role="group" aria-label="Aqueduct height">
                <IconButton aria-label="Lower by half a metre" icon={<Minus size={16} aria-hidden="true" />}
                  disabled={disabled || Boolean(shiftBlocked?.lower) || rise <= AQUEDUCT_RISE.min + 0.01}
                  title={shiftBlocked?.lower} onClick={() => onShift(-0.5)} />
                <output aria-live="polite" aria-label="Channel height">{rise.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} m</output>
                <IconButton aria-label="Raise by half a metre" icon={<Plus size={16} aria-hidden="true" />}
                  disabled={disabled || Boolean(shiftBlocked?.raise) || rise >= AQUEDUCT_RISE.max - 0.01}
                  title={shiftBlocked?.raise} onClick={() => onShift(0.5)} />
              </div>
              <label className="ui-aq-preset">
                <span className="sr-only">Height preset</span>
                <select value={hasHeightPreset ? rise : ""} disabled={disabled}
                  onChange={event => onShift(Number(event.currentTarget.value) - rise)}>
                  {!hasHeightPreset && <option value="" disabled>Height preset</option>}
                  {HEIGHT_PRESETS.map((height, index) => (
                    <option key={height} value={height}>{["Low", "Mid", "High"][index]} · {height} m</option>
                  ))}
                </select>
              </label>
            </div>
            {heightNotice.length > 0 && <p className="ui-aq-message">{[...new Set(heightNotice)].join(" ")}</p>}
            <div className="ui-aq-actions">
              <Button label="Extend" icon={<Waypoints size={16} aria-hidden="true" />} onClick={chooseEndpoint}
                disabled={disabled || endpoints?.length === 0} aria-expanded={endpoints && endpoints.length > 1 ? choosingEnd : undefined} />
              <Button label="Remove" icon={<Trash2 size={16} aria-hidden="true" />} variant="danger" disabled={disabled}
                onClick={() => setConfirmRemove({tiles:tileLabel,token:selectionToken})} />
            </div>
            {endpoints?.length === 0 && <p className="ui-aq-message">Select a section with an endpoint to extend.</p>}
            {choosingEnd && currentEnd && endpoints && (
              <div className="ui-aq-actions">
                <label className="ui-field">
                  <span className="sr-only">Extension endpoint</span>
                  <select value={currentEnd.key} disabled={disabled} onChange={event => setSelectedEnd(event.currentTarget.value)}>
                    {endpoints.map(endpoint => <option key={endpoint.key} value={endpoint.key}>{endpoint.label}</option>)}
                  </select>
                </label>
                <Button label="Use endpoint" icon={<ArrowUp size={16} aria-hidden="true" />} variant="primary"
                  onClick={() => onExtend(currentEnd.key)} disabled={disabled} />
              </div>
            )}
          </>
        )}
        {tab === "style" && (
          <>
            {diagnostics?.mixedStone && <p className="ui-aq-message">Mixed stone finishes</p>}
            <AqueductStones value={diagnostics?.mixedStone ? undefined : info.style} onChange={onStyle} disabled={disabled} />
            {onLevel && diagnostics?.upgradeLevel !== null && (
              <div className="ui-aq-fields">
                <AqueductLevelField value={diagnostics?.upgradeLevel ?? 1} onChange={onLevel}
                  costs={diagnostics?.levelCosts} adjacentOnly disabled={disabled} />
              </div>
            )}
            {onLevel && diagnostics?.upgradeLevel === null && <p className="ui-aq-message">Select a segment to change its level.</p>}
          </>
        )}
      </div>
      {confirmRemove && (
        <ConfirmDialog title="Remove aqueduct?" message={`Remove ${confirmRemove.tiles} from this aqueduct?`} confirmLabel="Remove"
          onConfirm={() => { setConfirmRemove(undefined); onRemove(confirmRemove.token); }} onCancel={() => setConfirmRemove(undefined)} />
      )}
    </section>
  );
}
