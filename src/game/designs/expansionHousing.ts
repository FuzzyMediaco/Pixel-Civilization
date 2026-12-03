import type { housing } from "../islandExpansionData";
import { earthBermHouse } from "./earthBermHouse";
import { sideCourtWalkups } from "./sideCourtWalkups";
import {
  artistLiveWorkLofts, cliffSideTerraceHomes, coveredGalleryTenement, hillsideSplitLevelHome, railWarehouseConversion,
} from "./expansionAdaptiveHousing";
import { floatingHomeCluster, machiyaTownhouse, riadHomes, siheyuanCompound } from "./expansionCourtyardHousing";
import { coopAtriumBlock, microApartmentTower, skybridgeCoopTowers, steppedGardenApartments } from "./expansionDenseHousing";
import { adobeCasitaRow, riverStiltHouse, shotgunHouse, stoneCroftCluster, timberLonghouse } from "./expansionRegionalHousing";
import type { Ctx } from "./kit";

type Form = (typeof housing)[number]["model"];

const builders = {
  berm: earthBermHouse,
  adobe: adobeCasitaRow,
  shotgun: shotgunHouse,
  stilt: riverStiltHouse,
  croft: stoneCroftCluster,
  longhouse: timberLonghouse,
  sideCourt: sideCourtWalkups,
  siheyuan: siheyuanCompound,
  machiya: machiyaTownhouse,
  riad: riadHomes,
  floating: floatingHomeCluster,
  split: hillsideSplitLevelHome,
  ledges: cliffSideTerraceHomes,
  artist: artistLiveWorkLofts,
  warehouse: railWarehouseConversion,
  gallery: coveredGalleryTenement,
  terraces: steppedGardenApartments,
  microTower: microApartmentTower,
  atrium: coopAtriumBlock,
  skyBridge: skybridgeCoopTowers,
} satisfies Record<Form, (c: Ctx) => void>;

export function newHome(c: Ctx, form: Form) {
  builders[form](c);
}
