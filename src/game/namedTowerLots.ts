import { ELEMENT_BY_ID } from "./catalog";
import { remapBuildingEditLots } from "./constructionHistory";
import { withinMap } from "./mapBounds";
import { namedTowerDimensions } from "./namedTowerDimensions";
import { cellBeyondEdge, getParcelEdges, PARCEL_SIDES, type LocalSide } from "./parcelEdges";
import { buildOccupancyMap, type GameState, type PlacedElement } from "./simulation";

function compactDimensions(site: PlacedElement) {
  const profile = namedTowerDimensions(site.defId);
  if (!profile || ![site.gx, site.gz, site.spanX, site.spanZ, site.rotation].every(Number.isInteger) ||
      site.rotation < 0 || site.rotation > 3 || site.spanX > 4 || site.spanZ > 4 ||
      !withinMap(site.gx, site.gz) || !withinMap(site.gx + site.spanX - 1, site.gz + site.spanZ - 1)) return;
  const [x, z] = profile.footprint;
  const [spanX, spanZ] = site.rotation % 2 ? [z, x] : [x, z];
  if (spanX > site.spanX || spanZ > site.spanZ || (spanX === site.spanX && spanZ === site.spanZ)) return;
  return { spanX, spanZ };
}

function slots(site: PlacedElement, side: LocalSide) {
  const alongLocalX = side === "front" || side === "back";
  return (site.rotation % 2 === 0) === alongLocalX ? site.spanX : site.spanZ;
}

function compactLot(site: PlacedElement, dimensions: { spanX: number; spanZ: number },
  state: GameState, occupancy: ReadonlyMap<string, PlacedElement>): PlacedElement {
  const previousDrive = site.autoDrive;
  const previousDriveTile = previousDrive && PARCEL_SIDES.includes(previousDrive.side) &&
    Number.isInteger(previousDrive.slot) && previousDrive.slot >= 0 && previousDrive.slot < slots(site, previousDrive.side)
    ? cellBeyondEdge(site, previousDrive.side, previousDrive.slot).join(",") : undefined;
  const contacts = new Map(getParcelEdges(site, occupancy, state).map(edge => {
    const key = cellBeyondEdge(site, edge.side, edge.slot).join(",");
    const neighbor = occupancy.get(key);
    const road = neighbor && ELEMENT_BY_ID[neighbor.defId]?.isRoadNetwork;
    const roadAccess = road && (edge.kind === "drive" || edge.kind === "bus" || edge.kind === "freight");
    return [key, roadAccess ? 32 : road && edge.kind === "walk" ? 16 : 1] as const;
  }));

  const dx = site.spanX - dimensions.spanX, dz = site.spanZ - dimensions.spanZ;
  let best = site, bestScore = -Infinity, bestDistance = Infinity;
  for (let x = 0; x <= dx; x++) {
    for (let z = 0; z <= dz; z++) {
      const candidate: PlacedElement = { ...site, ...dimensions, gx: site.gx + x, gz: site.gz + z };
      delete candidate.autoDrive;
      let score = 0;
      for (const side of PARCEL_SIDES) {
        for (let slot = 0; slot < slots(candidate, side); slot++) {
          const tile = cellBeyondEdge(candidate, side, slot).join(",");
          score += contacts.get(tile) ?? 0;
          if (side === previousDrive?.side && tile === previousDriveTile) {
            candidate.autoDrive = { side, slot };
            if (contacts.get(tile) === 32) score += 1000;
          }
        }
      }
      const distance = Math.abs(2 * x - dx) + Math.abs(2 * z - dz);
      if (score > bestScore || (score === bestScore && distance < bestDistance)) {
        best = candidate;
        bestScore = score;
        bestDistance = distance;
      }
    }
  }
  return best;
}

/** Release only tiles from the previous lot. Preserve a real street gate or join
 * where possible, then keep the center as close to its original position as the grid allows. */
export function migrateNamedTowerLots(state: GameState): boolean {
  let occupancy: ReadonlyMap<string, PlacedElement> | undefined;
  let changed = false;
  const remap = (site: PlacedElement): PlacedElement => {
    if (!site || typeof site !== "object") return site;
    const dimensions = compactDimensions(site);
    if (!dimensions) return site;
    occupancy ??= buildOccupancyMap(state.elements);
    changed = true;
    return compactLot(site, dimensions, state, occupancy);
  };
  const moved = new Map<string, PlacedElement>();
  const elements = state.elements.map(site => {
    const compact = remap(site);
    if (compact !== site) moved.set(site.id, compact);
    return compact;
  });
  const history = Array.isArray(state.constructionHistory) ? state.constructionHistory.map(edit =>
    Array.isArray(edit?.sites) && edit.sites.every(site => site && typeof site === "object")
      ? remapBuildingEditLots(edit, remap) : edit) : undefined;
  for (const journal of [state.infrastructure?.undo, state.infrastructure?.redo]) {
    if (!Array.isArray(journal)) continue;
    for (const stroke of journal) {
      if (Array.isArray(stroke?.removed)) {
        const removed = stroke.removed.map(remap);
        if (removed.some((site, index) => site !== stroke.removed[index])) stroke.removed = removed;
      }
    }
  }
  if (moved.size) {
    state.elements = elements;
    if (Array.isArray(state.crimeIncidents)) for (const incident of state.crimeIncidents) {
      const site = moved.get(incident?.targetElementId);
      if (site) {
        incident.targetGx = site.gx;
        incident.targetGz = site.gz;
      }
    }
  }
  if (changed && history) state.constructionHistory = history;
  return changed;
}
