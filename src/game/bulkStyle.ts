// Bulk changes to the look of a selection: pick one style for a whole kind, cycle, or mix them up.
import designStyles from "./designStyles.json";
import { ELEMENT_BY_ID, styleCount } from "./catalog";
import { restyleCatalogBridge } from "./catalogBridge";
import type { GameState, PlacedElement } from "./simulation";

const NAMES = designStyles as Record<string, string[]>;

/** The named looks an element offers, falling back to "Style N". */
export function styleNamesFor(defId: string): string[] {
  const n = styleCount(defId);
  const named = NAMES[defId] ?? [];
  return Array.from({ length: n }, (_, i) => named[i] ?? "Style " + (i + 1));
}

export interface SelectionKind {
  defId: string;
  name: string;
  count: number;
  styles: string[];
  /** The style every selected item of this kind shares, or null when they differ. */
  shared: number | null;
}

/** Group a selection by kind, most numerous first, so each kind can be restyled on its own. */
export function selectionKinds(state: GameState, ids: readonly string[]): SelectionKind[] {
  const set = new Set(ids);
  const groups = new Map<string, PlacedElement[]>();
  for (const el of state.elements) {
    if (!set.has(el.id)) continue;
    const list = groups.get(el.defId);
    if (list) list.push(el);
    else groups.set(el.defId, [el]);
  }
  return [...groups.entries()]
    .map(([defId, els]) => ({
      defId,
      name: ELEMENT_BY_ID[defId]?.name ?? defId,
      count: els.length,
      styles: styleNamesFor(defId),
      shared: els.every((e) => e.variant === els[0].variant) ? els[0].variant : null,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export type StyleChoice =
  | { kind: "set"; variant: number; defId?: string }
  | { kind: "next"; defId?: string }
  | { kind: "mix"; defId?: string };

/**
 * Restyle the selected items. A set style applies to one kind (or every kind, wrapped to the
 * number of styles each offers); "next" steps each item on; "mix" gives neighbours different looks.
 * Joined crossings change together. Returns how many items changed.
 */
export function restyleGroup(state: GameState, ids: readonly string[], choice: StyleChoice, random = Math.random): number {
  const set = new Set(ids);
  let changed = 0;
  for (const el of state.elements) {
    if (!set.has(el.id) || (choice.defId && el.defId !== choice.defId)) continue;
    const n = styleCount(el.defId);
    let next: number;
    if (choice.kind === "set") next = choice.variant % n;
    else if (choice.kind === "next") next = (el.variant + 1) % n;
    else {
      // A different look from the current one, so a mixed street always visibly changes.
      next = n > 1 ? (el.variant + 1 + Math.floor(random() * (n - 1))) % n : 0;
    }
    if (next === el.variant) continue;
    restyleCatalogBridge(state, el, next);
    el.animProgress = 0.75;
    el.animKind = "upgrade";
    changed++;
  }
  return changed;
}
