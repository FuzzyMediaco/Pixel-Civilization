import type { CivElementDef } from "../catalog";
import { newCropSites, newFaithSites, newRealBuildings, newVessels, newWonders } from "../islandExpansionCatalog";
import { FOOTBRIDGE_IDS, OUTDOOR_IDS } from "../outdoorCatalog";
import { packVoxKey } from "../voxelCore";
import { disc } from "./commerceKit";
import { addVesselEraFittings } from "./islandExpansionMaritime";
import type { Ctx, EraFeature } from "./kit";
import { trailBeam } from "./outdoorTrailKit";
import type { Ink } from "./periodArtCatalog";
import { periodFinish } from "./periodMaterials";
import { surfaceAt } from "./periodMasonry";

function retainsHistoricalArt(id: string) {
  return newWonders.has(id) || newRealBuildings.has(id) || newFaithSites.get(id)?.temple === true;
}

// Fallbacks are restricted to a part of the existing structure known to have an attachment edge.
// Natural specimens and operating gear keep their original geometry.
const fallbackAnchors: Readonly<Record<string, readonly [number, number, number]>> = {
  a_frame_cabin: [0, 3, 3],
  earth_berm_house: [0, 0, 3], side_court_walkups: [0, 6, 5],
  sail_loft: [0, -2, 4], water_taxi_jetty: [0, -3, 2],
  covered_harbor_ferry_terminal: [0, 4, 4], community_boathouse: [0, 0, 3],
  sailing_marina: [0, 3, 3], fish_auction_hall: [0, 1, 4],
};

function fallbackFeature(c: Ctx): EraFeature | undefined {
  const item = fallbackAnchors[c.id];
  if (!item) return;
  const [x, z, span] = item;
  // The pilot shells have floor profiles that vary substantially across saved slots.
  const y = surfaceAt(c.v, x, z, 64) - 1;
  if (y >= 2) return { kind: "eave", x, y, z, span };
}

function architecturalDetail(c: Ctx, p: Ink, feature: EraFeature) {
  const { v, hx, hz, variant, lv } = c;
  const x = Math.trunc(feature.x), hostZ = Math.trunc(feature.z);
  if (hostZ < -hz || hostZ >= hz - 1 || x < -hx || x >= hx) return;
  const span = Math.min(6, Math.max(1, Math.trunc(feature.span)));
  const left = Math.max(-hx + 1, x - span), right = Math.min(hx - 2, x + span);
  if (right <= left) return;

  // Snap to actual roof voxels near the authored anchor. Approaches remain clear.
  const max = Math.max(4, Math.min(80, Math.ceil(feature.y) + 3));
  const supports = new Map<number, number>();
  for (let a = left; a <= right; a++) {
    const y = surfaceAt(v, a, hostZ, max) - 1;
    if (y >= 2 && Math.abs(y - feature.y) <= 4) supports.set(a, y);
  }
  if (!supports.size) return;
  const front = hostZ + 1;
  const wide = feature.kind === "pavilion" || feature.kind === "eave";
  const faceDirections = [[-1,0,0], [1,0,0], [0,-1,0], [0,1,0], [0,0,-1], [0,0,1]];
  const put = (a: number, h: number, z: number, material: string, emit = 0) => {
    if (a < -hx || a >= hx || z < -hz || z >= hz || h < 1) return;
    if (v.v.has(packVoxKey(a, h, z))) return;
    if (faceDirections.some(([dx, dy, dz]) => v.v.has(packVoxKey(a + dx, h + dy, z + dz)))) {
      v.put(a, h, z, material, emit);
    }
  };

  for (const [a, y] of supports) {
    const end = a === left || a === right;
    const rib = (a - left) % 3 === 0;
    switch (p.era) {
      case "ancient-china":
        put(a, y, front, p.frame);
        if (wide) {
          put(a, y, front + 1, p.roof);
          if (end) put(a, y + 1, front + 1, p.sign);
        }
        if (end && lv >= 2) put(a, y + 1, front, p.sign);
        if (rib && !end) put(a, y - 1, front, p.sign, .12);
        break;
      case "ancient-egypt":
        if (wide || rib) put(a, y, front, p.cloth);
        if (end) {
          put(a, y - 1, front, p.frame);
          put(a, y - 2, front, p.wall);
        }
        break;
      case "rome-aqueduct":
        put(a, y, front, p.rim);
        if (rib && lv >= 2) put(a, y - 1, front, p.wall);
        if (end) put(a, y - 2, front, p.shade);
        break;
      case "ancient-greece":
        if (wide || end) put(a, y, front, p.roof);
        if (rib) put(a, y - 1, front, p.rim);
        if (feature.kind !== "trellis" && a === x) put(a, y + 1, front, p.sign);
        break;
      case "medieval-europe":
        if (!rib && !end) break;
        put(a, y, front, p.frame);
        if (v.v.has(packVoxKey(a, y - 2, hostZ))) {
          put(a, y - 1, front, p.frame);
          put(a, y - 2, front, p.shade);
        }
        if (wide) put(a, y + 1, front, p.roof);
        break;
      case "renaissance-italy":
        put(a, y, front, end ? p.wall : p.rim);
        if ((a - left) % 2 === 0) put(a, y - 1, front, p.shade);
        if (lv >= 3 && a === x) put(a, y + 1, front, p.sign);
        break;
      case "world-war-ii":
        put(a, y, front, (a - left) % 4 === 3 && wide ? p.glass : p.shade);
        if (end) put(a, y - 1, front, p.frame);
        if (a === x && lv >= 2) put(a, y - 1, front, p.lamp, .12);
        break;
      case "art-deco":
        if (end || rib || a === x) {
          put(a, y, front, p.rim);
          put(a, y + 1, front, a === x ? p.sign : p.rim);
          if (a === x && lv >= 4) put(a, y + 2, front, p.sign);
        }
        break;
      case "future-3027":
        if (end || !rib) put(a, y, front, p.glass, .14);
        if (end) put(a, y - 1, front, p.frame);
        if (rib && lv >= 2) put(a, y + 1, front, p.sign, .18);
        break;
      case "post-apocalyptic":
        if ((a - left + variant) % 3 === 0) put(a, y, front, p.cloth);
        if (end || rib) put(a, y - 1, front, p.frame);
        break;
    }
  }
}

function periodBridgeTrim(c: Ctx, p: Ink) {
  if (c.id === "stepping_stone_bridge" || c.lv < 3) return;
  for (const z of [-c.hz + 1, c.hz - 2]) for (const side of [-1, 1]) {
    const x = Math.min(c.hx - 2, c.variant === 2 && c.id === "plank_footbridge" ? 4 : 3) * side;
    const height = surfaceAt(c.v, x, z, 12);
    if (height < 4) continue; // The deck is clear here. Keep it open.
    const tall = p.era === "future-3027" || p.era === "ancient-china";
    c.v.put(x, height, z, tall ? p.lamp : p.rim, tall ? .15 : 0);
    if (c.lv >= 5 && p.era === "medieval-europe") trailBeam(c.v, [x, height, z], [x, height + 1, z - Math.sign(z)], p.frame);
  }
}

/** Region-specific elements keep the recognizable working model and all existing anchors. */
export function finishElementEra(c: Ctx, p: Ink, def: CivElementDef) {
  if (retainsHistoricalArt(def.id)) return;
  periodFinish(c.v, p, def.category === "housing" || newCropSites.has(def.id));
  for (const rotor of c.rotors) periodFinish(rotor.vox, p);
  if (FOOTBRIDGE_IDS.has(def.id)) {
    periodBridgeTrim(c, p);
    return;
  }
  const vessel = newVessels.get(def.id);
  if (vessel) {
    addVesselEraFittings(c, p, vessel);
    return;
  }

  const features = c.eraFeatures?.length ? c.eraFeatures : [fallbackFeature(c)];
  for (const feature of features) {
    if (feature) architecturalDetail(c, p, feature);
  }
  if (features.some(Boolean) || OUTDOOR_IDS.has(def.id)) return;
  // Fitted agricultural parapets belong on actual built trellises or containers.
  // Open fields intentionally take their era character from the crop and working materials.
  if (newCropSites.has(def.id) && c.lv === 5 && p.era === "renaissance-italy") {
    const x = -Math.floor(c.hx * .5), z = Math.floor(c.hz * .5);
    const height = surfaceAt(c.v, x, z, 12);
    if (height >= 4 && c.v.v.has(packVoxKey(x + 1, height - 1, z))) {
      disc(c.v, x + .5, z + .5, height, height + 1, .9, p.rim);
    }
  }
}
