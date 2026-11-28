/**
 * Element design registry.
 *
 * Every civilization element registers a `DesignEntry` here (from one of the category files in
 * this folder). An entry carries:
 *  - `footprints`: the [spanX, spanZ] footprint in grid tiles for each playable level (local, unrotated).
 *  - `levels`: a short, element-specific name for each level (e.g. "Seedling Plot").
 *  - `growth`: one-line description of how this element grows when it levels up.
 *  - `build(ctx)`: the voxel builder.
 *
 * The shared footprint table is plain data, so the catalog and isolated gallery
 * can load individual builders without importing the renderer or simulation.
 */
import type { Ctx } from "./kit";
import type { Footprint } from "../levelSpans";

export type { Footprint } from "../levelSpans";

export interface DesignEntry {
  /** [spanX, spanZ] for each level (local axes, before rotation). */
  footprints: readonly Footprint[];
  /** Display names for each level */
  levels: readonly string[];
  /** Short description of how the element evolves as it levels */
  growth: string;
  build: (c: Ctx) => void;
}

export const DESIGNS: Record<string, DesignEntry> = {};

export function defineDesigns(entries: Record<string, DesignEntry>): void {
  for (const [id, entry] of Object.entries(entries)) {
    DESIGNS[id] = entry;
  }
}

export function getDesign(id: string): DesignEntry | undefined {
  return DESIGNS[id];
}

export function getLevelName(id: string, level: number): string | undefined {
  const d = DESIGNS[id];
  if (!d) return undefined;
  return d.levels[Math.max(0, Math.min(d.levels.length - 1, (level | 0) - 1))];
}
