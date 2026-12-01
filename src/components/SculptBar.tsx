import React, { useState } from "react";
import {
  AlignVerticalJustifyEnd, ArrowDown, ArrowUp, ChartNoAxesColumnIncreasing, Check, ChevronUp, CircleDot, Columns3, Droplet,
  Droplets, Ellipsis, FoldVertical, LandPlot, Lock, Minus, Mountain, MountainSnow, Paintbrush, Redo2, Slash, Sparkle,
  Rainbow, Sparkles, Spline, Sprout, Undo2, Waves,
} from "lucide-react";
import { brushMetres, BRUSH_SIZES, LAND_TOOLS, landTool, landToolFor, type BrushSettings, type LandKind } from "../game/sculptTools";
import { toolStageAccess, type Material } from "../game/terrain";
import type { GameState } from "../game/simulation";

const ICONS: Record<string, typeof ArrowUp> = {
  ArrowUp, ArrowDown, Waves, Minus, Paintbrush, MountainSnow, CircleDot, FoldVertical, Slash, AlignVerticalJustifyEnd,
  ChartNoAxesColumnIncreasing, Sparkles, LandPlot, Droplet, Droplets, Spline, Columns3, Sparkle, Rainbow,
};
const SWATCHES: { id: Material; label: string; hex: string }[] = [
  { id: "grass", label: "Grass", hex: "#81b561" },
  { id: "sand", label: "Sand", hex: "#e1cb91" },
  { id: "clay", label: "Earth", hex: "#a47b60" },
  { id: "rock", label: "Rock", hex: "#908781" },
  { id: "wetland", label: "Marsh", hex: "#6e8d68" },
  { id: "snow", label: "Snow", hex: "#e2ece8" },
];
const DEPTHS: BrushSettings["depth"][] = ["shallow", "medium", "deep"];

export function sculptLockStage(state: GameState, kind: LandKind, brush: BrushSettings): number {
  return toolStageAccess(state, landToolFor(kind, brush));
}

export function SculptBar({
  state, kind, brush, runningCost, perTile, canUndo, canRedo, notice,
  onKind, onBrush, onUndo, onRedo, onDone, onAdvanced, onOutdoors, onNotice,
}: {
  state: GameState;
  kind: LandKind;
  brush: BrushSettings;
  /** What the stroke in progress has cost so far; 0 between strokes. */
  runningCost: number;
  /** Price per tile outside God mode; 0 when sculpting is free. */
  perTile: number;
  canUndo: boolean;
  canRedo: boolean;
  notice?: { text: string; bad?: boolean };
  onKind: (k: LandKind) => void;
  onBrush: (b: Partial<BrushSettings>) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDone: () => void;
  onAdvanced?: () => void;
  onOutdoors?: () => void;
  onNotice: (text: string, bad?: boolean) => void;
}) {
  const [drawer, setDrawer] = useState<"shapes" | "water" | null>(null);
  const [lastShape, setLastShape] = useState<LandKind>(landTool(kind)?.group === "shapes" ? kind : "hill");
  const [lastWater, setLastWater] = useState<LandKind>(landTool(kind)?.group === "water" ? kind : "pond");
  const current = landTool(kind);
  const pick = (k: LandKind) => {
    const stage = sculptLockStage(state, k, brush);
    const t = landTool(k)!;
    if (stage) { onNotice(t.label + " unlocks at Stage " + stage, true); return; }
    if (t.group === "shapes") setLastShape(k);
    if (t.group === "water") setLastWater(k);
    setDrawer(null);
    onKind(k);
    onNotice(t.hint);
  };
  const toolBtn = (k: LandKind, label?: string, extra?: React.ReactNode, onClick?: () => void, on?: boolean) => {
    const t = landTool(k)!;
    const Icon = ICONS[t.icon] ?? Mountain;
    const locked = sculptLockStage(state, k, brush) > 0;
    return (
      <button key={k + (label ?? "")} type="button" className={"ui-sb-tool" + (on ?? kind === k ? " is-on" : "") + (locked ? " is-locked" : "")}
        aria-pressed={on ?? kind === k} aria-label={(label ?? t.label) + (locked ? ", locked" : "")} onClick={onClick ?? (() => pick(k))}>
        <Icon size={19} aria-hidden="true" />
        <span>{label ?? t.label}</span>
        {locked && <Lock className="ui-sb-lock" size={10} aria-hidden="true" />}
        {extra}
      </button>
    );
  };
  const main = LAND_TOOLS.filter((t) => t.group === "main");
  const drawerTools = drawer ? LAND_TOOLS.filter((t) => t.group === drawer) : [];
  return (
    <>
      <div className="ui-placebar ui-sculptbar" role="toolbar" aria-label="Sculpt">
        {notice && <p className={"ui-sb-hint" + (notice.bad ? " is-bad" : "")} role={notice.bad ? "alert" : "status"}>{notice.text}</p>}
        {drawer && (
          <div className="ui-sb-drawer" role="group" aria-label={drawer === "shapes" ? "Shapes" : "Water"}>
            {drawerTools.map((t) => toolBtn(t.kind))}
            {drawer==="shapes" && onOutdoors && (
              <button type="button" className="ui-sb-tool" onClick={onOutdoors}><Sprout size={19} aria-hidden="true"/><span>Outdoors</span></button>
            )}
          </div>
        )}
        {(kind === "paint") && (
          <div className="ui-sb-row ui-sb-swatches" role="group" aria-label="Ground material">
            {SWATCHES.map((sw) => (
              <button key={sw.id} type="button" className={"ui-sb-swatch" + (brush.material === sw.id ? " is-on" : "")} aria-pressed={brush.material === sw.id}
                aria-label={sw.label} title={sw.label} onClick={() => onBrush({ material: sw.id })}>
                <i style={{ background: sw.hex }} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {current?.group === "water" && (
          <div className="ui-sb-row" role="group" aria-label="Water depth">
            <span className="ui-sb-label">Depth</span>
            <span className="ui-sb-seg">
              {DEPTHS.map((d) => (
                <button key={d} type="button" className={brush.depth === d ? "is-on" : ""} aria-pressed={brush.depth === d} onClick={() => onBrush({ depth: d })}>
                  {d === "shallow" ? "Shallow" : d === "medium" ? "Medium" : "Deep"}
                </button>
              ))}
            </span>
          </div>
        )}
        <div className="ui-sb-tools">
          {main.map((t) => toolBtn(t.kind))}
          <span className="ui-sb-sep" aria-hidden="true" />
          {toolBtn(lastShape, "Shapes", <ChevronUp className="ui-sb-more" size={10} aria-hidden="true" />,
            () => setDrawer(drawer === "shapes" ? null : "shapes"), current?.group === "shapes" || drawer === "shapes")}
          {toolBtn(lastWater, "Water", <ChevronUp className="ui-sb-more" size={10} aria-hidden="true" />,
            () => setDrawer(drawer === "water" ? null : "water"), current?.group === "water" || drawer === "water")}
        </div>
        <div className="ui-sb-row ui-sculpt-controls">
          <div className="ui-sculpt-brush">
          <span className="ui-sb-seg" role="group" aria-label="Brush size">
            {BRUSH_SIZES.map((s) => (
              <button key={s.id} type="button" className={brush.size === s.id ? "is-on" : ""} aria-pressed={brush.size === s.id}
                aria-label={"Brush " + s.metres + " metres"} title={s.metres + " m"} onClick={() => {
                  const stage = sculptLockStage(state, kind, { ...brush, size: s.id });
                  if (stage) { onNotice("Larger brushes unlock at Stage " + stage, true); return; }
                  onBrush({ size: s.id });
                  if (s.id === "xl") onNotice("Zoom out to see the full 32 m brush.");
                }}>
                {s.id === "fine" ? "XS" : s.label}
              </button>
            ))}
          </span>
          <button type="button" className="ui-sb-dots" aria-label={"Strength " + ["soft", "medium", "strong"][brush.strength - 1]}
            title={["Soft", "Medium", "Strong"][brush.strength - 1]} onClick={() => onBrush({ strength: ((brush.strength % 3) + 1) as 1 | 2 | 3 })}>
            {[1, 2, 3].map((n) => <i key={n} className={n <= brush.strength ? "is-on" : ""} />)}
          </button>
          </div>
          <div className="ui-sculpt-actions">
          {perTile > 0 && (
            <span className={"ui-sb-cost" + (runningCost > 0 ? " is-live" : "")} title={"Sculpting costs $" + perTile + " per tile"} aria-live="polite">
              {runningCost > 0 ? "$" + runningCost.toLocaleString() : "$" + perTile + "/tile"}
            </span>
          )}
          <button type="button" className="ui-sb-icon" aria-label="Undo" disabled={!canUndo} onClick={onUndo}><Undo2 size={16} /></button>
          <button type="button" className="ui-sb-icon" aria-label="Redo" disabled={!canRedo} onClick={onRedo}><Redo2 size={16} /></button>
          {onAdvanced && <button type="button" className="ui-sb-icon" aria-label="Advanced tools" onClick={onAdvanced}><Ellipsis size={16} /></button>}
          <button type="button" className="ui-sb-icon is-primary" aria-label="Done sculpting" onClick={onDone}><Check size={18} /></button>
          </div>
        </div>
      </div>
    </>
  );
}

export const brushLabel = (b: BrushSettings) => brushMetres(b) + " m";
