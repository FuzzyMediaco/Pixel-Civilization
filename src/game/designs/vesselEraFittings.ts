import { packVoxKey } from "../voxelCore";
import type { Ink } from "./periodArtCatalog";
import type { Vessel, VesselArt } from "./vesselArtKit";

type Side = -1 | 1;
type Bracket = { x: number; y: number; z: number };

const fittingStation = {
  sternwheel: .65, airboat: .51, gondola: .44, pontoon: .56, party: .61,
  nile: .55, longship: -.55, junk: .59, waterbus: -.51, shuttle: .57,
  catamaran: -.57, skipjack: -.58, trawler: -.52, narrowboat: -.63,
  outrigger: -.61, pilot: -.6, glassBottom: .51, cargo: .59, hydrofoil: -.53, research: -.61,
} satisfies Record<Vessel["model"], number>;

const exposedRig = new Set<Vessel["model"]>(["gondola", "nile", "longship", "junk", "skipjack", "outrigger"]);

/** Use only real rail or deck cells as attachment points. A fitted part cannot bridge the hulls. */
function anchorOnHull(art: VesselArt, side: Side, z: number): Bracket | undefined {
  const voxels = art.c.v.v;
  const x = side === -1 ? art.left : art.right - 1;
  const middle = Math.floor((art.left + art.right - 1) / 2);
  const checks = Math.min(4, Math.abs(x - middle) + 1);
  for (let n = 0; n < checks; n++) {
    const at = x - n * side;
    const high = Math.min(art.top - 2, art.deck + 2);
    for (let y = high; y >= Math.max(0, art.deck - 1); y--) {
      if (voxels.has(packVoxKey(at, y, z)) && !voxels.has(packVoxKey(at, y + 1, z))) return { x: at, y, z };
    }
  }
  return undefined;
}

function openPart(art: VesselArt, x: number, y: number, z: number, color: string, glow = 0) {
  if (!art.c.v.v.has(packVoxKey(x, y, z))) art.dot(x, y, z, color, glow);
}

function fitRail(art: VesselArt, period: Ink, rigged: boolean, station: number, length: number) {
  const { slot, stern, bow } = art;
  for (const side of [-1, 1] as const) {
    for (let offset = -length; offset <= length; offset++) {
      const z = Math.max(stern + 2, Math.min(bow - 2, station + offset));
      const anchor = anchorOnHull(art, side, z);
      if (!anchor) continue;
      const { x, y } = anchor;
      const h = y + 1;
      const center = offset === 0;
      const end = Math.abs(offset) === length;
      const alt = offset % 2 === 0;

      switch (period.era) {
        case "ancient-china":
          // Bamboo gunwale with lifted terminal blocks leaves its ship's rig untouched.
          openPart(art, x, h, z, period.frame);
          if (end) openPart(art, x, h + 1, z, period.rim);
          if (center && !rigged) openPart(art, x - side, h, z, period.cloth);
          break;
        case "ancient-egypt":
          // Short reed fender rolls sit in cradles on either rail, outside the working center.
          openPart(art, x, h, z, alt ? period.cloth : period.shade);
          if (center || end) openPart(art, x - side, h, z, period.frame);
          break;
        case "rome-aqueduct":
          if (!alt) break;
          openPart(art, x, h, z, period.wall);
          if (end) openPart(art, x - side, h, z, period.frame);
          break;
        case "ancient-greece":
          // Carved wooden standards at the ends of a short boarding rail.
          if (end || center) openPart(art, x, h, z, period.frame);
          if (!rigged && end) openPart(art, x, h + 1, z, period.rim);
          if (center) openPart(art, x - side, h, z, period.floor);
          break;
        case "medieval-europe":
          // Individual oak knees grip the planks without boxing in rowers or deck lanes.
          if (!alt) break;
          openPart(art, x, h, z, period.frame);
          openPart(art, x + side, h - 1, z, period.shade);
          if (end) openPart(art, x - side, h, z, period.wall);
          break;
        case "renaissance-italy":
          if (side < 0 && !center) break;
          openPart(art, x, h, z, end ? period.rim : period.frame);
          if (!rigged && center) openPart(art, x, h + 1, z, period.lamp, .1);
          break;
        case "world-war-ii":
          if (Math.abs(offset) > 1 || rigged && side > 0) break;
          openPart(art, x, h, z, period.shade);
          if (center) openPart(art, x - side, h, z, period.frame);
          break;
        case "art-deco":
          openPart(art, x, h, z, center ? period.sign : period.rim);
          if (Math.abs(offset) <= 1 && !rigged) openPart(art, x - side, h, z, period.frame);
          if (center && !rigged) openPart(art, x, h + 1, z, period.sign);
          break;
        case "future-3027":
          // Recessed rail lights follow the last exposed bearing point.
          if (end || center) {
            openPart(art, x, h, z, period.frame);
            openPart(art, x - side, h, z, period.glass, .18);
          }
          if (!end && !center) openPart(art, x, h, z, period.sign, .18);
          break;
        case "post-apocalyptic":
          if ((offset + slot + side) % 3 === 0) break;
          openPart(art, x, h, z, alt ? period.cloth : period.frame);
          if (side + offset === 1) openPart(art, x + side, h - 1, z, period.shade);
          break;
      }
    }
  }
}

export function buildPeriodVesselFittings(art: VesselArt, period: Ink, model: Vessel["model"]) {
  const { level, slot, bow } = art;
  const station = Math.round((fittingStation[model] + (slot % 2 ? -.05 : .03)) * bow);
  const rigged = exposedRig.has(model);
  const length = rigged || model === "airboat" || model === "narrowboat" ? 2 : Math.min(4, 2 + Math.floor(level / 2));
  const originalSize = art.c.v.size;
  // Highly swept hulls and covered variants may have little rail at their usual station.
  for (const at of [station, -station, 0]) {
    fitRail(art, period, rigged, at, length);
    if (art.c.v.size > originalSize) break;
  }
}
