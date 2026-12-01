import {
  ArrowDown, ArrowLeft, ArrowLeftRight, ArrowUp, CopyCheck, Droplets, Flag, GitBranch, Layers3, Minus, MoreHorizontal,
  MoveVertical, Palette, Plus, SquareDashed, Trash2, Undo2, Waves, Waypoints,
} from "lucide-react";
import { AQUEDUCT_STONES } from "../game/aqueductArt";
import type { AqueductConnectionRole, AqueductRunInfo, AqueductScope } from "../game/terrain";
import { aqueductTiles } from "./AqueductPlacement";
import type { ContextualRingMenu, RingAction } from "./SelectionRing";

export const AQUEDUCT_SCOPES = [
  { id: "segment", label: "Segment", Icon: SquareDashed },
  { id: "section", label: "Section", Icon: GitBranch },
  { id: "network", label: "Network", Icon: Layers3 },
] as const;

export const AQUEDUCT_HEIGHT_PRESETS = [
  { label: "Low", metres: 2 }, { label: "Mid", metres: 5 }, { label: "High", metres: 9 },
] as const;

export type AqueductView = "quick" | "connections" | "height" | "style" | "details";

interface EditAvailability {
  valid: boolean;
  reason: string;
  cost: number;
}

export interface AqueductEditControls {
  info: AqueductRunInfo;
  scope: AqueductScope;
  editable: boolean;
  busy: boolean;
  shiftBlocked: { lower: string; raise: string };
  levels: { lower: EditAvailability; raise: EditAvailability };
  onScope: (scope: AqueductScope) => void;
  onShift: (delta: number) => void;
  onStyle: (style: number) => void;
  onLevel: (delta: -1 | 1) => void;
  onSetConnection: (role: AqueductConnectionRole) => void;
  canUndo: boolean;
  onUndo: () => void;
  onFit?: () => void;
  onExtend?: () => void;
  onRemove: () => void;
  onBulkSelect?: () => void;
}

export function aqueductLevelLabel(info: AqueductRunInfo) {
  const first = info.levels[0], last = info.levels.at(-1);
  return first === last ? `Lv ${first}` : `Lv ${first}–${last}`;
}

export function aqueductLevelAction(info: AqueductRunInfo, raise: boolean, cost: number) {
  const action = raise ? "Upgrade" : "Downgrade";
  const target = info.levels.length === 1 ? ` to level ${info.upgradeLevel + (raise ? 1 : -1)}` : " one level";
  return action + target + (cost > 0 ? ` · $${cost.toLocaleString()}` : "");
}

export function aqueductQuickMenu(key: string, view: AqueductView, controls: AqueductEditControls,
  onView: (view: AqueductView) => void): ContextualRingMenu {
  const {info, scope, editable, busy, shiftBlocked, levels} = controls;
  const scopeIndex = AQUEDUCT_SCOPES.findIndex(item => item.id === scope);
  const current = AQUEDUCT_SCOPES[scopeIndex];
  const next = AQUEDUCT_SCOPES[(scopeIndex + 1) % AQUEDUCT_SCOPES.length];
  const back: RingAction = {id: "back", label: "Back to aqueduct quick menu",
    icon: <ArrowLeft size={19} aria-hidden="true" />, onClick: () => onView("quick")};
  const menuKey = `aqueduct:${key}:${view}`;

  if (view === "connections") return {
    key: menuKey, title: "Aqueduct connections", label: "Aqueduct connections", center: back,
    actions: [
      {id: "intake", label: "Set intake", icon: <Droplets size={18} aria-hidden="true" />,
        disabled: busy, onClick: () => controls.onSetConnection("intake")},
      {id: "outlet", label: "Set outlet", icon: <Flag size={18} aria-hidden="true" />,
        disabled: busy, onClick: () => controls.onSetConnection("discharge")},
    ],
  };

  if (view === "height") {
    const actions: RingAction[] = [
      {id: "raise", label: shiftBlocked.raise || "Raise by half a metre", icon: <Plus size={19} aria-hidden="true" />,
        disabled: busy || Boolean(shiftBlocked.raise), onClick: () => controls.onShift(0.5)},
      ...AQUEDUCT_HEIGHT_PRESETS.map(({label, metres}, index) => {
        const delta = metres - info.rise;
        const block = delta < 0 ? shiftBlocked.lower : shiftBlocked.raise;
        const Icon = index === 0 ? ArrowDown : index === 1 ? MoveVertical : ArrowUp;
        return {id: label, label: block || `${label} height · ${metres} m`,
          icon: <Icon size={18} aria-hidden="true" />, disabled: busy || !delta || Boolean(block), onClick: () => controls.onShift(delta)};
      }),
      {id: "lower", label: shiftBlocked.lower || "Lower by half a metre", icon: <Minus size={19} aria-hidden="true" />,
        disabled: busy || Boolean(shiftBlocked.lower), onClick: () => controls.onShift(-0.5)},
    ];
    return {key: menuKey, title: `${current.label} height · ${info.rise.toLocaleString()} m`, label: "Aqueduct height", center: back, actions};
  }

  if (view === "style") {
    const actions: RingAction[] = [
      {id: "upgrade", label: levels.raise.valid ? aqueductLevelAction(info, true, levels.raise.cost) : levels.raise.reason,
        icon: <ArrowUp size={19} aria-hidden="true" />,
        disabled: busy || !levels.raise.valid, onClick: () => controls.onLevel(1)},
      ...AQUEDUCT_STONES.map(stone => ({id: `stone-${stone.id}`, label: stone.label,
        icon: <i className="ui-aq-swatch" style={{ backgroundColor: stone.hex }} aria-hidden="true" />,
        tone: info.styles.length === 1 && info.style === stone.id ? "primary" as const : undefined,
        disabled: busy, onClick: () => controls.onStyle(stone.id)})),
      {id: "downgrade", label: levels.lower.valid ? aqueductLevelAction(info, false, 0) : levels.lower.reason,
        icon: <ArrowDown size={19} aria-hidden="true" />,
        disabled: busy || !levels.lower.valid, onClick: () => controls.onLevel(-1)},
    ];
    const price = levels.raise.cost > 0 ? ` · Upgrade $${levels.raise.cost.toLocaleString()}` : "";
    return {key: menuKey, title: `${current.label} · ${aqueductLevelLabel(info)}${price}`, label: "Aqueduct stone and level", center: back, actions};
  }

  const center: RingAction = {id: "scope", label: `${current.label} selected. Select ${next.label.toLowerCase()}`,
    icon: <current.Icon size={19} aria-hidden="true" />, tone: "primary", onClick: () => controls.onScope(next.id)};
  const actions: RingAction[] = editable ? [
    {id: "connections", label: "Aqueduct connections", icon: <ArrowLeftRight size={18} aria-hidden="true" />,
      onClick: () => onView("connections")},
    {id: "undo", label: "Undo last aqueduct edit", icon: <Undo2 size={18} aria-hidden="true" />,
      tone: "undo", disabled: busy || !controls.canUndo, onClick: controls.onUndo},
    {id: "height", label: "Change aqueduct height", icon: <MoveVertical size={19} aria-hidden="true" />,
      onClick: () => onView("height")},
    {id: "style", label: "Change aqueduct stone or level", icon: <Palette size={18} aria-hidden="true" />,
      onClick: () => onView("style")},
    ...(controls.onExtend ? [{id: "extend", label: "Extend aqueduct", icon: <Waypoints size={18} aria-hidden="true" />,
      disabled: busy, onClick: controls.onExtend}] : []),
    ...(controls.onFit ? [{id: "fit", label: "Fit network to flow", icon: <Waves size={18} aria-hidden="true" />,
      disabled: busy, onClick: controls.onFit}] : []),
    ...(controls.onBulkSelect ? [{id: "bulk", label: "Bulk select aqueduct tiles", icon: <CopyCheck size={18} aria-hidden="true" />,
      disabled: busy, onClick: controls.onBulkSelect}] : []),
    {id: "remove", label: "Remove aqueduct", icon: <Trash2 size={18} aria-hidden="true" />,
      tone: "danger", disabled: busy, onClick: controls.onRemove},
  ] : [];
  actions.push({id: "more", label: "Aqueduct details", icon: <MoreHorizontal size={20} aria-hidden="true" />,
    onClick: () => onView("details")});
  return {key: menuKey, title: `Aqueduct · ${aqueductTiles(info.keys.length)}`, label: "Aqueduct quick menu", center, actions};
}
