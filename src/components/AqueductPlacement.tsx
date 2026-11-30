import React, { useState } from "react";
import { Check, CircleHelp, Droplets, Flag, Landmark, LocateFixed, Settings2, Waves, X } from "lucide-react";
import type { InfrastructureTool } from "../game/terrain";
import { Button, IconButton, Tag } from "./ui";

export type AqueductLevel = 1 | 2 | 3 | 4 | 5;
export type AqueductOutlet = NonNullable<InfrastructureTool["outlet"]>;

export interface AqueductOptions {
  height?: number;
  style?: number;
  outlet?: AqueductOutlet;
  upgradeLevel?: number;
}

export interface AqueductDraftView {
  valid: boolean;
  reason?: string;
  note?: string;
  cost: number;
  total: number;
  newTiles: number;
  existingTiles: number;
  flowingTiles?: number;
  source?: string;
  destination?: string;
  levelCosts?: readonly number[];
}

export const AQUEDUCT_STONES = [
  { id: 0, label: "Limestone", hex: "#d9c292" },
  { id: 1, label: "Granite", hex: "#8a8a8d" },
  { id: 2, label: "Sandstone", hex: "#bb966e" },
  { id: 3, label: "Mossy stone", hex: "#8e9278" },
] as const;

const GRADES = [
  { label: "Auto grade", rise: undefined },
  { label: "Low · 2 m", rise: 2 },
  { label: "Mid · 5 m", rise: 5 },
  { label: "High · 9 m", rise: 9 },
] as const;

const LEVELS: readonly AqueductLevel[] = [1, 2, 3, 4, 5];
const OUTLETS: readonly AqueductOutlet[] = ["auto", "north", "east", "south", "west", "cap"];
const currency = (amount: number) => "$" + amount.toLocaleString();
export const aqueductTiles = (count: number) => count.toLocaleString() + (count === 1 ? " tile" : " tiles");

export function AqueductHeader({ title, subtitle, onClose, closeLabel, status, disabled }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeLabel: string;
  status?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <header className="ui-aq-header ui-aq-surface">
      <span className="ui-works-ico"><Landmark aria-hidden="true" size={20} /></span>
      <div className="ui-aq-title">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {status}
      <IconButton aria-label={closeLabel} disabled={disabled} icon={<X aria-hidden="true" size={19} />} onClick={onClose} />
    </header>
  );
}

export function AqueductFlowTag({ flowing, total }: { flowing: number; total: number }) {
  return (
    <Tag tone={flowing === 0 ? "warn" : flowing < total ? "info" : "good"}>
      <Waves size={14} aria-hidden="true" /> {flowing === 0 ? "Dry" : flowing < total ? "Partial" : "Flowing"}
    </Tag>
  );
}

export function AqueductEnds({ source, destination, onLocateSource, onLocateDestination }: {
  source: string;
  destination: string;
  onLocateSource?: () => void;
  onLocateDestination?: () => void;
}) {
  return (
    <dl className="ui-aq-ends">
      <div>
        <dt><Droplets size={16} aria-hidden="true" /> Intake</dt>
        <dd>{source}</dd>
        {onLocateSource && <IconButton aria-label="Locate intake" icon={<LocateFixed size={16} aria-hidden="true" />} onClick={onLocateSource} />}
      </div>
      <div>
        <dt><Flag size={16} aria-hidden="true" /> Destination</dt>
        <dd>{destination}</dd>
        {onLocateDestination && <IconButton aria-label="Locate destination" icon={<LocateFixed size={16} aria-hidden="true" />} onClick={onLocateDestination} />}
      </div>
    </dl>
  );
}

export function AqueductStones({ value, onChange, disabled }: {
  value?: number;
  onChange: (style: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="ui-aq-stones" role="group" aria-label="Stone">
      {AQUEDUCT_STONES.map(stone => (
        <Button
          key={stone.id}
          aria-label={stone.label}
          aria-pressed={value === stone.id}
          title={stone.label}
          variant={value === stone.id ? "primary" : undefined}
          icon={<i style={{ backgroundColor: stone.hex }} aria-hidden="true" />}
          label={stone.label}
          onClick={() => onChange(stone.id)}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

export function AqueductOutletField({ value, onChange, disabled }: {
  value: AqueductOutlet | null | undefined;
  onChange: (outlet: AqueductOutlet) => void;
  disabled?: boolean;
}) {
  return (
    <label className="ui-field">
      Outlet
      <select
        value={value === null ? "" : value ?? "auto"}
        onChange={event => onChange(event.currentTarget.value as AqueductOutlet)}
        disabled={disabled}
      >
        {value === null && <option value="" disabled>Mixed</option>}
        {OUTLETS.map(outlet => (
          <option key={outlet} value={outlet}>
            {outlet === "auto" ? "Auto" : outlet === "cap" ? "Cap outlet" : outlet[0].toUpperCase() + outlet.slice(1)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AqueductLevelField({ value, onChange, costs, perTile, adjacentOnly, disabled }: {
  value: number | null;
  onChange: (level: AqueductLevel) => void;
  costs?: readonly number[];
  perTile?: boolean;
  adjacentOnly?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="ui-field">
      Level
      <select aria-label="Level" value={value ?? ""} onChange={event => {
        const level = LEVELS.find(option => option === Number(event.currentTarget.value));
        if (level !== undefined && (!adjacentOnly || value === null || Math.abs(value - level) <= 1)) onChange(level);
      }} disabled={disabled}>
        {value === null && <option value="" disabled>Mixed</option>}
        {LEVELS.map(level => {
          const locked = adjacentOnly && value !== null && Math.abs(value - level) > 1;
          const cost = costs?.[level - 1];
          const price = locked || cost === undefined || cost <= 0 || !Number.isFinite(cost) ? ""
            : " · " + currency(cost) + (perTile ? "/tile" : "");
          return <option key={level} value={level} disabled={locked}>Lv {level}{price}</option>;
        })}
      </select>
    </label>
  );
}

function AqueductGradeField({ height, onChange, disabled }: { height?: number; onChange: (height?: number) => void; disabled?: boolean }) {
  const isPreset = GRADES.some(grade => grade.rise === height);
  return (
    <label className="ui-field">
      Height
      <select aria-label="Height" value={height ?? ""} disabled={disabled} onChange={event => {
        const choice = event.currentTarget.value;
        onChange(choice === "" ? undefined : Number(choice));
      }}>
        {!isPreset && <option value={height}>{height} m</option>}
        {GRADES.map(grade => <option key={grade.label} value={grade.rise ?? ""}>{grade.label}</option>)}
      </select>
    </label>
  );
}

export function AqueductPlacement({ options, onOptions, onExit, onWorks, extending, levelCosts }: {
  options: AqueductOptions;
  onOptions: (patch: Partial<AqueductOptions>) => void;
  onExit: () => void;
  onWorks?: () => void;
  extending?: string;
  levelCosts?: readonly number[];
}) {
  const [showOptions, setShowOptions] = useState(false);
  return (
    <section className="ui-placebar ui-aqueduct" aria-label="Lay aqueduct">
      <AqueductHeader title={extending ? "Extend aqueduct" : "Lay aqueduct"}
        subtitle={extending ? "Tap a destination or drag from " + extending + "." : "Tap both ends or drag from intake to destination."}
        onClose={onExit} closeLabel="Stop placing aqueduct" />
      <div className="ui-aq-surface ui-aq-body">
        <div className="ui-aq-fields">
          <AqueductGradeField height={options.height} onChange={height => onOptions({ height })} />
          <AqueductLevelField value={options.upgradeLevel ?? 1} onChange={upgradeLevel => onOptions({ upgradeLevel })}
            costs={levelCosts} disabled={!levelCosts} perTile />
        </div>
        {showOptions && (
          <div className="ui-aq-stack" id="aq-placement-options">
            <AqueductStones value={options.style ?? 0} onChange={style => onOptions({ style })} />
            <AqueductOutletField value={options.outlet} onChange={outlet => onOptions({ outlet })} />
          </div>
        )}
        <div className="ui-aq-actions">
          <Button label="Stone & outlet" icon={<Settings2 size={16} aria-hidden="true" />}
            aria-expanded={showOptions} aria-controls={showOptions ? "aq-placement-options" : undefined}
            onClick={() => setShowOptions(previous => !previous)} />
          {onWorks && <Button label="Works" icon={<Landmark size={16} aria-hidden="true" />} onClick={onWorks} />}
        </div>
      </div>
    </section>
  );
}

export function AqueductConfirmation({ preview, onApply, onCancel, onOptions, options, passage, saving }: {
  preview: AqueductDraftView;
  onApply: () => void;
  onCancel: () => void;
  onOptions?: (patch: Partial<AqueductOptions>) => void;
  options?: AqueductOptions;
  passage?: readonly string[];
  saving?: boolean;
}) {
  const [showFinish, setShowFinish] = useState(false);
  const dry = preview.total > 0 && preview.flowingTiles === 0;
  const blocked = !preview.valid;
  const message = blocked ? preview.reason : preview.note || (dry ? "Water will flow once a source can feed this route." : undefined);
  return (
    <section className="ui-placebar ui-aqueduct" aria-label="Confirm aqueduct">
      <AqueductHeader title="Review aqueduct" subtitle={aqueductTiles(preview.total)} onClose={onCancel} closeLabel="Cancel aqueduct route" disabled={saving}
        status={blocked ? <Tag tone="bad"><CircleHelp size={14} aria-hidden="true" /> Blocked</Tag>
          : preview.flowingTiles === undefined ? undefined : <AqueductFlowTag flowing={preview.flowingTiles} total={preview.total} />} />
      <div className="ui-aq-surface ui-aq-body">
        <div className="ui-aq-metrics" aria-label="Route totals">
          <span><strong>{preview.newTiles}</strong> new</span>
          <span><strong>{preview.existingTiles}</strong> existing</span>
          <span><strong>{preview.cost ? currency(preview.cost) : "Free"}</strong> total</span>
        </div>
        <AqueductEnds source={preview.source ?? (dry ? "None detected" : "Unidentified")} destination={preview.destination ?? "Route end"} />
        {message && <p className={"ui-aq-message" + (blocked ? " is-bad" : dry ? " is-warn" : "")} role={blocked ? "alert" : "status"}>{message}</p>}
        {passage?.map((notice, index) => <p className="ui-aq-message" key={index}>{notice}</p>)}
        {options && onOptions && (
          <>
            <div className="ui-aq-fields">
              <AqueductGradeField height={options.height} onChange={height => onOptions({ height })} disabled={saving} />
              <AqueductLevelField value={options.upgradeLevel ?? 1} onChange={upgradeLevel => onOptions({ upgradeLevel })}
                costs={preview.levelCosts} disabled={saving || !preview.levelCosts} />
            </div>
            <Button label="Stone & outlet" icon={<Settings2 size={16} aria-hidden="true" />} disabled={saving}
              aria-expanded={showFinish} aria-controls={showFinish ? "aq-review-finish" : undefined}
              onClick={() => setShowFinish(value => !value)} />
            {showFinish && <div className="ui-aq-stack" id="aq-review-finish">
              <AqueductStones value={options.style ?? 0} onChange={style => onOptions({ style })} disabled={saving} />
              <AqueductOutletField value={options.outlet} onChange={outlet => onOptions({ outlet })} disabled={saving} />
            </div>}
          </>
        )}
      </div>
      <footer className="ui-aq-actions">
        <Button label="Cancel" icon={<X size={16} aria-hidden="true" />} onClick={onCancel} disabled={saving} />
        <Button label={dry ? "Build dry" : "Build route"} icon={<Check size={16} aria-hidden="true" />}
          variant="primary" disabled={blocked || saving} onClick={onApply} />
      </footer>
    </section>
  );
}
