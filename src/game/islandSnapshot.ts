import { GRID_SIZE } from "./mapBounds";
import type { PlacedElement } from "./simulation";
import type { GameMode } from "./catalog";

export const modeSaveName = (mode: GameMode, exampleId?: string) => exampleId
  ? "example-" + (mode === "real" ? "real-" : "") + exampleId
  : mode;

/** Older saves may lack newer gameplay fields, but geometry must be safe to traverse before migration. */
export function validSavedFootprints(elements: unknown): elements is PlacedElement[] {
  if (!Array.isArray(elements)) return false;
  return elements.every(site => validFootprint(site) &&
    (site.waterUnderlay == null || validFootprint(site.waterUnderlay)));
}

function validFootprint(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const { id, defId, gx, gz, spanX, spanZ } = value as Partial<PlacedElement>;
  return typeof id === "string" && typeof defId === "string" &&
    typeof gx === "number" && Number.isSafeInteger(gx) &&
    typeof gz === "number" && Number.isSafeInteger(gz) &&
    typeof spanX === "number" && Number.isInteger(spanX) && spanX > 0 && spanX <= GRID_SIZE &&
    typeof spanZ === "number" && Number.isInteger(spanZ) && spanZ > 0 && spanZ <= GRID_SIZE &&
    Number.isSafeInteger(gx + spanX) && Number.isSafeInteger(gz + spanZ);
}
