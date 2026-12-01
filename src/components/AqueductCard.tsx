import { useId, useState } from "react";
import { ArrowDown, ArrowUp, CopyCheck, Droplets, Flag, LocateFixed, Minus, Palette, Pencil, Plus, Trash2, Waypoints, Waves } from "lucide-react";
import { AQUEDUCT_HEIGHT_PRESETS, AQUEDUCT_SCOPES, aqueductLevelAction, aqueductLevelLabel, type AqueductEditControls } from "./AqueductQuickMenu";
import { AqueductFlowTag, AqueductHeader, AqueductStones, aqueductTiles } from "./AqueductPlacement";
import { Button, DialogHeader, IconButton, Tabs, type TabItem } from "./ui";
import { GameDialog } from "./GameDialog";

interface AqueductDiagnostics {
  source?: string;
  destination?: string;
  detail?: string;
}

type DetailTab = "flow" | "route" | "style";
const TABS: TabItem<DetailTab>[] = [
  { id: "flow", label: "Flow", icon: <Waves size={18} aria-hidden="true" /> },
  { id: "route", label: "Route", icon: <Waypoints size={18} aria-hidden="true" /> },
  { id: "style", label: "Style", icon: <Palette size={18} aria-hidden="true" /> },
];

export function AqueductCard({controls, diagnostics, onBack, onClose, onLocateSource, onLocateDestination}: {
  controls: AqueductEditControls;
  diagnostics?: AqueductDiagnostics;
  onBack: () => void;
  onClose: () => void;
  onLocateSource?: () => void;
  onLocateDestination?: () => void;
}) {
  const [tab, setTab] = useState<DetailTab>("flow");
  const id = useId();
  const {info, scope, editable, busy, shiftBlocked, levels} = controls;
  const total = info.keys.length;
  const flowing = info.flowingTiles;
  const disabled = !editable || busy;
  const scopeName = AQUEDUCT_SCOPES.find(item => item.id === scope)?.label;
  const heightNotice = [...new Set([shiftBlocked.lower, shiftBlocked.raise].filter(Boolean))];
  const hasHeightPreset = AQUEDUCT_HEIGHT_PRESETS.some(({metres}) => metres === info.rise);
  const connections = [
    {role: "intake", label: "Intake", Icon: Droplets, value: diagnostics?.source ?? "None detected", onLocate: onLocateSource},
    {role: "discharge", label: "Outlet", Icon: Flag, value: diagnostics?.destination ?? "None detected", onLocate: onLocateDestination},
  ] as const;

  return (
    <section className="ui-placebar ui-aqueduct ui-aqueduct-inspector" role="dialog" aria-label="Aqueduct details">
      <AqueductHeader title="Aqueduct" subtitle={`${scopeName} · ${aqueductTiles(total)}`}
        onBack={onBack} onClose={onClose} closeLabel="Close aqueduct"
        status={<AqueductFlowTag flowing={flowing} total={total} />} />
      <div className="ui-aq-surface ui-aq-inspect">
        <div className="ui-aq-inspect-nav">
          <div className="ui-aq-scopes" role="group" aria-label="Aqueduct selection scope">
            {AQUEDUCT_SCOPES.map(({ id, label, Icon }) => (
              <IconButton key={id} aria-label={label} icon={<Icon size={18} aria-hidden="true" />}
                variant={scope === id ? "primary" : "quiet"} aria-pressed={scope === id} onClick={() => controls.onScope(id)} />
            ))}
          </div>
          <Tabs label="Aqueduct settings" items={TABS} value={tab} onChange={setTab} idPrefix={id} iconOnly />
        </div>
        <div className="ui-aq-body" role="tabpanel" id={id + "-panel-" + tab} aria-labelledby={id + "-tab-" + tab}>
          {tab === "flow" && (
            <>
              <dl className="ui-aq-connection-rows">
                {connections.map(({role, label, Icon, value, onLocate}) => (
                  <div key={role}>
                    <dt><Icon size={16} aria-hidden="true" />{label}</dt>
                    <dd>{value}</dd>
                    <dd className="ui-aq-connection-buttons">
                      {onLocate && <IconButton variant="quiet" aria-label={`Locate ${label.toLowerCase()}`}
                        icon={<LocateFixed size={17} aria-hidden="true" />} onClick={onLocate} />}
                      {editable && <IconButton aria-label={`Set ${label.toLowerCase()}`} icon={<Pencil size={17} aria-hidden="true" />}
                        disabled={busy} onClick={() => controls.onSetConnection(role)} />}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="ui-aq-flow-footer">
                <p className="ui-aq-stats" role="status">
                  <span><strong>{flowing}</strong> flowing</span>
                  <span><strong>{total - flowing}</strong> dry</span>
                  <span><strong>+{info.water.toLocaleString()}</strong> city water</span>
                </p>
                {editable && controls.onFit && <IconButton aria-label="Fit to flow" title="Fit the network to flow"
                  icon={<Waypoints size={17} aria-hidden="true" />} disabled={busy} onClick={controls.onFit} />}
              </div>
              {(diagnostics?.detail || !flowing) && <p className={"ui-aq-message" + (!flowing ? " is-warn" : "")}>
                {diagnostics?.detail ?? info.status.replace(/^Dry · /, "")}
              </p>}
              {editable && !flowing && info.tooHighBy > 0 && <Button label={`Lower ${info.tooHighBy} m`}
                icon={<ArrowDown size={16} aria-hidden="true" />} disabled={busy || Boolean(shiftBlocked.lower)}
                onClick={() => controls.onShift(-info.tooHighBy)} />}
            </>
          )}
          {tab === "route" && (
            <>
              <div className="ui-aq-fields ui-aq-height-fields">
                <div className="ui-aq-height" role="group" aria-label="Aqueduct height">
                  <IconButton aria-label="Lower by half a metre" icon={<Minus size={16} aria-hidden="true" />}
                    disabled={disabled || Boolean(shiftBlocked.lower)} title={shiftBlocked.lower || undefined} onClick={() => controls.onShift(-0.5)} />
                  <output aria-live="polite" aria-label="Channel height">{info.rise.toLocaleString()} m</output>
                  <IconButton aria-label="Raise by half a metre" icon={<Plus size={16} aria-hidden="true" />}
                    disabled={disabled || Boolean(shiftBlocked.raise)} title={shiftBlocked.raise || undefined} onClick={() => controls.onShift(0.5)} />
                </div>
                <label className="ui-aq-preset">
                  <span className="sr-only">Height preset</span>
                  <select aria-label="Height preset" value={hasHeightPreset ? info.rise : ""} disabled={disabled}
                    onChange={event => controls.onShift(Number(event.currentTarget.value) - info.rise)}>
                    {!hasHeightPreset && <option value="" disabled>Height preset</option>}
                    {AQUEDUCT_HEIGHT_PRESETS.map(({label, metres}) => {
                      const blocked = metres < info.rise ? shiftBlocked.lower : metres > info.rise ? shiftBlocked.raise : "";
                      return <option key={metres} value={metres} disabled={Boolean(blocked)}>{label} · {metres} m</option>;
                    })}
                  </select>
                </label>
              </div>
              {editable && heightNotice.length > 0 && <p className="ui-aq-message">{heightNotice.join(" ")}</p>}
              {editable && <div className="ui-aq-actions">
                <Button label="Extend" icon={<Waypoints size={16} aria-hidden="true" />}
                  disabled={busy || !controls.onExtend} onClick={controls.onExtend} />
                {controls.onBulkSelect && <Button label="Bulk" aria-label="Bulk select aqueduct tiles" icon={<CopyCheck size={16} aria-hidden="true" />}
                  disabled={busy} onClick={controls.onBulkSelect} />}
                <Button label="Remove" icon={<Trash2 size={16} aria-hidden="true" />} variant="danger" disabled={busy} onClick={controls.onRemove} />
              </div>}
              {editable && !controls.onExtend && <p className="ui-aq-message">This network has no open endpoints.</p>}
            </>
          )}
          {tab === "style" && (
            <>
              <AqueductStones value={info.styles.length === 1 ? info.style : undefined} disabled={disabled} onChange={controls.onStyle} />
              {info.styles.length > 1 && <p className="ui-aq-message">Mixed stone finishes</p>}
              <div className="ui-aq-levels" role="group" aria-label="Aqueduct level">
                <IconButton aria-label={levels.lower.valid ? aqueductLevelAction(info, false, 0) : "Downgrade aqueduct"}
                  title={levels.lower.valid ? undefined : levels.lower.reason} icon={<ArrowDown size={18} aria-hidden="true" />}
                  disabled={disabled || !levels.lower.valid} onClick={() => controls.onLevel(-1)} />
                <output aria-live="polite" aria-label="Channel level">
                  {aqueductLevelLabel(info)}
                  {editable && levels.raise.cost > 0 && <small>Upgrade ${levels.raise.cost.toLocaleString()}</small>}
                </output>
                <IconButton aria-label={levels.raise.valid ? aqueductLevelAction(info, true, levels.raise.cost) : "Upgrade aqueduct"}
                  title={levels.raise.valid ? undefined : levels.raise.reason} icon={<ArrowUp size={18} aria-hidden="true" />}
                  disabled={disabled || !levels.raise.valid} onClick={() => controls.onLevel(1)} />
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function AqueductExtensionDialog({ends, preferred, busy, onExtend, onClose}: {
  ends: readonly {key: string; label: string}[];
  preferred: string;
  busy: boolean;
  onExtend: (key: string) => void;
  onClose: () => void;
}) {
  const [key, setKey] = useState(preferred);
  return <GameDialog label="Extend aqueduct" className="ui-dialog" onDismiss={onClose}>
    <DialogHeader icon={<Waypoints size={20} aria-hidden="true" />} title="Extend aqueduct"
      onClose={onClose} closeLabel="Cancel extension" />
    <div className="ui-dialog-body">
      <label className="ui-field">
        Start at
        <select aria-label="Extension endpoint" data-dialog-focus value={key} onChange={event => setKey(event.currentTarget.value)}>
          {ends.map(end => <option key={end.key} value={end.key}>{end.label}</option>)}
        </select>
      </label>
    </div>
    <footer className="ui-dialog-foot">
      <Button label="Extend" icon={<Waypoints size={16} aria-hidden="true" />} variant="primary"
        disabled={busy || !ends.some(end => end.key === key)} onClick={() => onExtend(key)} />
    </footer>
  </GameDialog>;
}
