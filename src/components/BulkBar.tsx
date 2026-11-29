import React, { useMemo, useState } from "react";
import { ArrowUp, Check, CopyCheck, Move, Palette, Route, Shuffle, SkipForward, Trash2, Undo2, X } from "lucide-react";
import { ELEMENT_BY_ID } from "../game/catalog";
import { selectionKinds, type StyleChoice } from "../game/bulkStyle";
import type { GameState } from "../game/simulation";
import type { BulkSelectFilter } from "../game/worldRenderer";
import { ElementFavicon } from "./ElementFavicon";

const FILTERS: { id: BulkSelectFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "roads", label: "Roads" },
  { id: "buildings", label: "Buildings" },
];

/**
 * One compact bar for working on many things at once: a header with the count, filter and Done,
 * an icon row of actions, and a Style drawer that restyles the whole selection or one kind at a time.
 */
export function BulkBar({
  state, selectedIds, filter, hasNetwork, canUndo,
  onFilter, onConnected, onSameKind, onStyle, onUpgrade, onMove, onDelete, onUndo, onClear, onDone,
}: {
  state: GameState;
  selectedIds: string[];
  filter: BulkSelectFilter;
  hasNetwork: boolean;
  canUndo: boolean;
  onFilter: (f: BulkSelectFilter) => void;
  onConnected: () => void;
  onSameKind: () => void;
  onStyle: (choice: StyleChoice) => void;
  onUpgrade: () => void;
  onMove: () => void;
  onDelete: () => void;
  onUndo: () => void;
  onClear: () => void;
  onDone: () => void;
}) {
  const [styleOpen, setStyleOpen] = useState(false);
  const [kindFocus, setKindFocus] = useState<string | null>(null);
  const kinds = useMemo(() => selectionKinds(state, selectedIds), [state.elements, selectedIds]);
  const n = selectedIds.length;
  const none = n === 0;
  const summary = none
    ? "Drag across the map or tap items to select"
    : kinds.length === 1
      ? kinds[0].count + " × " + kinds[0].name
      : kinds.slice(0, 2).map((k) => k.count + " " + k.name).join(" · ") + (kinds.length > 2 ? " · +" + (kinds.length - 2) + " more" : "");
  const focused = kinds.find((k) => k.defId === kindFocus) ?? (kinds.length === 1 ? kinds[0] : null);
  const tool = (label: string, icon: React.ReactNode, onClick: () => void, opts: { on?: boolean; danger?: boolean; disabled?: boolean; label?: string } = {}) => (
    <button type="button" className={"ui-sb-tool" + (opts.on ? " is-on" : "") + (opts.danger ? " is-danger" : "")} aria-pressed={opts.on}
      aria-label={opts.label} title={opts.label}
      disabled={opts.disabled} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <div className="ui-placebar ui-sculptbar ui-bulkbar2" role="toolbar" aria-label="Bulk actions">
      <p className="ui-sb-hint" role="status">{summary}</p>
      {styleOpen && !none && (
        <div className="ui-bulk-style" role="group" aria-label="Visual style">
          {kinds.length > 1 && (
            <div className="ui-bulk-kinds" role="tablist" aria-label="Which items to restyle">
              <button type="button" role="tab" aria-selected={!focused} className={"ui-bulk-kind" + (!focused ? " is-on" : "")} onClick={() => setKindFocus(null)}>
                All · {n}
              </button>
              {kinds.map((k) => (
                <button key={k.defId} type="button" role="tab" aria-selected={focused?.defId === k.defId}
                  className={"ui-bulk-kind" + (focused?.defId === k.defId ? " is-on" : "")} onClick={() => setKindFocus(k.defId)}>
                  {ELEMENT_BY_ID[k.defId] && <ElementFavicon def={ELEMENT_BY_ID[k.defId]} className="ui-bulk-fav" />}
                  <span>{k.name}</span><em>{k.count}</em>
                </button>
              ))}
            </div>
          )}
          <div className="ui-bulk-styles">
            {focused
              ? focused.styles.map((name, v) => (
                  <button key={name} type="button" className={"ui-bulk-stylechip" + (focused.shared === v ? " is-on" : "")} aria-pressed={focused.shared === v}
                    title={name} onClick={() => onStyle({ kind: "set", variant: v, defId: focused.defId })}>
                    <b>{v + 1}</b><span>{name}</span>
                  </button>
                ))
              : [0, 1, 2, 3].map((v) => (
                  <button key={v} type="button" className="ui-bulk-stylechip" title={"Style " + (v + 1) + " for every kind"}
                    onClick={() => onStyle({ kind: "set", variant: v })}>
                    <b>{v + 1}</b><span>Style {v + 1}</span>
                  </button>
                ))}
            <button type="button" className="ui-bulk-stylechip is-action" onClick={() => onStyle({ kind: "next", defId: focused?.defId })}>
              <SkipForward size={15} aria-hidden="true" /><span>Next</span>
            </button>
            <button type="button" className="ui-bulk-stylechip is-action" onClick={() => onStyle({ kind: "mix", defId: focused?.defId })}>
              <Shuffle size={15} aria-hidden="true" /><span>Mix</span>
            </button>
          </div>
        </div>
      )}
      <div className="ui-sb-row">
        <span className="ui-bulk-count" aria-live="polite"><b>{n}</b> selected</span>
        {!none && <button type="button" className="ui-sb-icon" aria-label="Clear selection" onClick={() => { setStyleOpen(false); onClear(); }}><X size={16} /></button>}
        <span className="ui-sb-seg" role="group" aria-label="Selection filter">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={filter === f.id ? "is-on" : ""} aria-pressed={filter === f.id} onClick={() => onFilter(f.id)}>{f.label}</button>
          ))}
        </span>
        <span className="ui-sb-grow" />
        {canUndo && <button type="button" className="ui-sb-icon" aria-label="Undo last bulk change" onClick={onUndo}><Undo2 size={16} /></button>}
        <button type="button" className="ui-sb-icon is-primary" aria-label="Done bulk selecting" onClick={onDone}><Check size={18} /></button>
      </div>
      <div className="ui-sb-tools">
        {tool("Style", <Palette size={19} aria-hidden="true" />, () => setStyleOpen((o) => !o), { on: styleOpen, disabled: none })}
        {tool("Upgrade", <ArrowUp size={19} aria-hidden="true" />, onUpgrade, { disabled: none })}
        {tool("Move", <Move size={19} aria-hidden="true" />, onMove, { disabled: none })}
        {tool("Same", <CopyCheck size={19} aria-hidden="true" />, onSameKind, { disabled: none, label: "Select every item of the same kind" })}
        {hasNetwork && tool("Linked", <Route size={19} aria-hidden="true" />, onConnected, { label: "Select connected roads" })}
        {tool("Delete", <Trash2 size={19} aria-hidden="true" />, onDelete, { danger: true, disabled: none })}
      </div>
    </div>
  );
}
