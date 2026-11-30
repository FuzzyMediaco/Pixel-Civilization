import { useEffect, useRef, type RefObject } from "react";
import { Check, Droplets, Flag, X } from "lucide-react";
import { aqueductConnectionKey, type AqueductConnectionRole, type AqueductConnectionSetting, type GridPoint } from "../game/terrain";
import type { PixelWorldRenderer } from "../game/worldRenderer";
import { AqueductFlowTag, AqueductHeader } from "./AqueductPlacement";
import { Button, IconButton } from "./ui";

export interface AqueductConnectionChoice {
  setting: AqueductConnectionSetting;
  label: string;
  point?: GridPoint;
}

export function AqueductConnectionEditor({ role, options, setting, segment, segments, onSegment, onChange, onSave, onCancel,
  renderer, disabled, preview, error, changed }: {
  role: AqueductConnectionRole;
  options: readonly AqueductConnectionChoice[];
  setting: AqueductConnectionSetting;
  segment?: string;
  segments?: readonly { id: string; label: string }[];
  onSegment: (id: string) => void;
  onChange: (setting: AqueductConnectionSetting) => void;
  onSave: () => void;
  onCancel: () => void;
  renderer: RefObject<PixelWorldRenderer | null>;
  disabled?: boolean;
  preview?: { flowing: number; total: number; detail?: string };
  error?: string;
  changed: boolean;
}) {
  const intake = role === "intake";
  const Icon = intake ? Droplets : Flag;
  const title = intake ? "Set intake" : "Set outlet";
  const selected = aqueductConnectionKey(setting);
  const markers = new Map<string, AqueductConnectionChoice>();
  for (const option of options) {
    if (!option.point) continue;
    const key = `${option.point.gx},${option.point.gz}`;
    if (!markers.has(key) || aqueductConnectionKey(option.setting) === selected) markers.set(key, option);
  }
  const actualMarkers = [...markers.values()].some(option => typeof option.setting === "object" && option.setting.kind !== "tile");
  const buttons = [...markers.entries()].filter(([, option]) => !actualMarkers || typeof option.setting !== "object" ||
    option.setting.kind !== "tile" || aqueductConnectionKey(option.setting) === selected);
  const nodes = useRef(new Map<string, HTMLSpanElement>());
  const current = useRef(buttons);
  current.current = buttons;
  useEffect(() => {
    let frame = 0;
    const position = () => {
      for (const [key, option] of current.current) {
        const node = nodes.current.get(key);
        if (!node || !option.point) continue;
        const point = renderer.current?.projectSharedTile(option.point.gx, option.point.gz);
        node.hidden = !point;
        if (point) node.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -100%)`;
      }
      frame = requestAnimationFrame(position);
    };
    position();
    return () => cancelAnimationFrame(frame);
  }, [renderer]);

  return <>
    <div className="ui-aq-markers" role="group" aria-label={intake ? "Intake map targets" : "Outlet map targets"}>
      {buttons.map(([key, option]) => {
        const active = aqueductConnectionKey(option.setting) === selected;
        return <span key={key} className="ui-aq-marker" hidden ref={node => {
            if (node) nodes.current.set(key, node);
            else nodes.current.delete(key);
          }}>
          <IconButton aria-label={`Pick ${option.label}`} title={option.label} aria-pressed={active}
            variant={active ? "primary" : undefined} disabled={disabled} icon={<Icon size={18} aria-hidden="true" />}
            onClick={() => onChange(option.setting)} />
        </span>;
      })}
    </div>
    <section className="ui-placebar ui-aqueduct" role="dialog" aria-label={title}>
      <AqueductHeader title={title} subtitle={intake ? "Tap a water source or choose a side." : "Tap a destination or choose where water spills."}
        onClose={onCancel} closeLabel="Cancel connection" disabled={disabled}
        status={preview ? <AqueductFlowTag flowing={preview.flowing} total={preview.total} /> : undefined} />
      <div className="ui-aq-surface ui-aq-body">
        <div className="ui-aq-fields">
          {segments && segments.length > 1 && <label className="ui-field">
            Aqueduct segment
            <select aria-label="Aqueduct segment" value={segment} onChange={event => onSegment(event.currentTarget.value)} disabled={disabled}>
              {segments.map(segment => <option key={segment.id} value={segment.id}>{segment.label}</option>)}
            </select>
          </label>}
          <label className="ui-field">
            {intake ? "Intake source" : "Outlet destination"}
            <select aria-label={intake ? "Intake source" : "Outlet destination"} value={selected} onChange={event => {
              const choice = options.find(option => aqueductConnectionKey(option.setting) === event.currentTarget.value);
              if (choice) onChange(choice.setting);
            }} disabled={disabled}>
              {options.map(option => <option key={aqueductConnectionKey(option.setting)} value={aqueductConnectionKey(option.setting)}>{option.label}</option>)}
            </select>
          </label>
        </div>
        {(error || preview?.detail) && <p className={"ui-aq-message" + (error ? " is-bad" : "")}
          role={error ? "alert" : "status"}>{error || preview?.detail}</p>}
      </div>
      <footer className="ui-aq-actions">
        <Button label="Cancel" icon={<X size={16} aria-hidden="true" />} onClick={onCancel} disabled={disabled} />
        <Button label="Apply" icon={<Check size={16} aria-hidden="true" />} variant="primary" onClick={onSave} disabled={disabled || !changed} />
      </footer>
    </section>
  </>;
}
