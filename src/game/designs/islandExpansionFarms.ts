import type { farms } from "../islandExpansionData";
import { aquaponicsGreenhouse, hydroponicRaftFarm, kelpFarm, mushroomHouse, oysterLease, troutHatchery } from "./farmAquaculture";
import { beanTrellisFarm, berryPatchFarm, potatoRidgeFarm, sunflowerSeedFarm } from "./farmFieldCrops";
import {
  bambooNursery, drylandBasinGarden, floodRecessionFarm, pollinatorSeedMeadow, spiceGarden, windbreakMarketGarden,
} from "./farmKitchenGardens";
import { alpacaFiberRanch, duckGoosePondFarm, goatDairy, orchardPigPaddock, sheepFold } from "./farmLivestock";
import { cacaoAgroforest, citrusGrove, coffeeShadeFarm, figPomegranateCourt } from "./farmOrchards";
import type { Ctx } from "./kit";
import { teaTerraceFarm } from "./teaTerraceFarm";

type FarmForm = (typeof farms)[number]["model"];

const builders: Record<FarmForm, (c: Ctx) => void> = {
  ridges: potatoRidgeFarm,
  trellis: beanTrellisFarm,
  sunflowers: sunflowerSeedFarm,
  berries: berryPatchFarm,
  citrus: citrusGrove,
  figs: figPomegranateCourt,
  cacao: cacaoAgroforest,
  coffee: coffeeShadeFarm,
  tea: teaTerraceFarm,
  spice: spiceGarden,
  bamboo: bambooNursery,
  mushroom: mushroomHouse,
  raft: hydroponicRaftFarm,
  aquaponics: aquaponicsGreenhouse,
  kelp: kelpFarm,
  oysters: oysterLease,
  trout: troutHatchery,
  sheep: sheepFold,
  goats: goatDairy,
  pigs: orchardPigPaddock,
  ducks: duckGoosePondFarm,
  alpaca: alpacaFiberRanch,
  pollinators: pollinatorSeedMeadow,
  flood: floodRecessionFarm,
  basin: drylandBasinGarden,
  windbreak: windbreakMarketGarden,
};

export function newFarm(c: Ctx, form: FarmForm) {
  builders[form](c);
}
