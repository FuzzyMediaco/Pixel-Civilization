import { GRID_SIZE } from "./mapBounds";
import type { PlacedElement } from "./simulation";

/** Older saves may lack newer gameplay fields, but geometry must be safe to traverse before migration. */
export function validSavedFootprints(elements: unknown): elements is PlacedElement[] {
  if (!Array.isArray(elements)) return false;
  return elements.every(site => site && typeof site.id === "string" && typeof site.defId === "string" &&
    Number.isSafeInteger(site.gx) && Number.isSafeInteger(site.gz) &&
    Number.isInteger(site.spanX) && site.spanX > 0 && site.spanX <= GRID_SIZE &&
    Number.isInteger(site.spanZ) && site.spanZ > 0 && site.spanZ <= GRID_SIZE &&
    Number.isSafeInteger(site.gx + site.spanX) && Number.isSafeInteger(site.gz + site.spanZ));
}
