import React from "react";
import { Minus, Plus, Trash2, Waypoints, X } from "lucide-react";
import { AQUEDUCT_RISE, type AqueductRunInfo } from "../game/terrain";

/** The four stone finishes an aqueduct can be built in, matching the conduit styles. */
export const AQUEDUCT_STONES = [
  { id: 0, label: "Limestone", hex: "#d9c292" },
  { id: 1, label: "Granite", hex: "#8a8a8d" },
  { id: 2, label: "Sandstone", hex: "#bb966e" },
  { id: 3, label: "Mossy stone", hex: "#8e9278" },
] as const;

const PRESETS = [
  { label: "Low", rise: 2 },
  { label: "Mid", rise: 5 },
  { label: "High", rise: 9 },
];

/** A card for a selected aqueduct run: height, stone, extend and remove. Editing an existing run is free. */
export function AqueductCard({
  info, onShift, onStyle, onExtend, onRemove, onClose,
}: {
  info: AqueductRunInfo;
  onShift: (delta: number) => void;
  onStyle: (style: number) => void;
  onExtend: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const rise = info.rise;
  return (
    <div className="ui-placebar ui-aqcard" role="dialog" aria-label="Aqueduct">
      <div className="ui-aq-head">
        <span className="ui-icard-body">
          <span className="ui-icard-title">Aqueduct · {info.keys.length} {info.keys.length === 1 ? "tile" : "tiles"}</span>
          <span className={"ui-icard-sub" + (info.flowing ? " is-good" : " is-bad")} role="status">{info.status}</span>
        </span>
        <button type="button" className="ui-sb-icon" aria-label="Close aqueduct" onClick={onClose}><X size={16} /></button>
      </div>
      <div className="ui-sb-row">
        <span className="ui-sb-label">Height</span>
        <span className="ui-level" role="group" aria-label="Aqueduct height">
          <button type="button" className="ui-sb-icon" aria-label="Lower by half a metre" disabled={rise <= AQUEDUCT_RISE.min + 0.01} onClick={() => onShift(-0.5)}><Minus size={15} /></button>
          <span className="ui-aq-rise">{rise.toFixed(1)} m</span>
          <button type="button" className="ui-sb-icon" aria-label="Raise by half a metre" disabled={rise >= AQUEDUCT_RISE.max - 0.01} onClick={() => onShift(0.5)}><Plus size={15} /></button>
        </span>
        <span className="ui-sb-seg" role="group" aria-label="Height presets">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => onShift(p.rise - rise)}>{p.label}</button>
          ))}
        </span>
      </div>
      {info.tooHighBy > 0 && (
        <button type="button" className="ui-aq-fix" onClick={() => onShift(-info.tooHighBy)}>Lower {info.tooHighBy} m so water can flow</button>
      )}
      <div className="ui-sb-row">
        <span className="ui-sb-label">Stone</span>
        <span className="ui-sb-swatches" role="group" aria-label="Stone">
          {AQUEDUCT_STONES.map((s) => (
            <button key={s.id} type="button" className={"ui-sb-swatch" + (info.style === s.id ? " is-on" : "")} aria-pressed={info.style === s.id}
              aria-label={s.label} title={s.label} onClick={() => onStyle(s.id)}>
              <i style={{ background: s.hex }} aria-hidden="true" />
            </button>
          ))}
        </span>
        <span className="ui-sb-grow" />
        <button type="button" className="ui-sb-pill" onClick={onExtend}><Waypoints size={15} aria-hidden="true" /> Extend</button>
        <button type="button" className="ui-sb-pill is-danger" onClick={onRemove}><Trash2 size={15} aria-hidden="true" /> Remove</button>
      </div>
    </div>
  );
}
