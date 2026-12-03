import type { Ctx } from "./kit";
import {
  brighamCity, cedarCity, coloniaJuarez, kansasCity, kirtland, logan, manti, nauvoo, palmyra, payson,
  provoCityCenter, stGeorge, vernal, winterQuarters,
} from "./namedTempleHeritage";
import {
  boise, bountiful, cardston, draper, gilbert, idahoFalls, mesa, mountTimpanogos, ogden, phoenix,
  redCliffs, rexburg, tucson, twinFalls,
} from "./namedTempleIntermountain";
import {
  apia, hamilton, laie, losAngeles, newportBeach, oakland, sacramento, suva,
} from "./namedTemplePacific";
import { sanDiegoTemple } from "./sanDiegoTemple";
import { TempleVoxels } from "./templeVoxelKit";

type NamedPlan = (a: TempleVoxels) => void;
type NamedSlots = readonly [NamedPlan, NamedPlan, NamedPlan, NamedPlan];

// Ordered by the established saved variant indices. The alternate slots are other named buildings.
const namedPlans: Readonly<Record<string, NamedSlots>> = {
  kirtland_temple: [kirtland, palmyra, winterQuarters, coloniaJuarez],
  nauvoo_temple: [nauvoo, brighamCity, payson, kansasCity],
  st_george_temple: [stGeorge, vernal, provoCityCenter, redCliffs],
  cedar_city_temple: [cedarCity, bountiful, draper, mountTimpanogos],
  manti_temple: [manti, cardston, idahoFalls, rexburg],
  logan_temple: [logan, ogden, boise, twinFalls],
  oakland_temple: [oakland, losAngeles, newportBeach, sacramento],
  mesa_temple: [mesa, gilbert, phoenix, tucson],
  laie_temple: [laie, hamilton, suva, apia],
};

export function namedTemple(c: Ctx) {
  if (c.id === "san_diego_temple") {
    sanDiegoTemple(c);
    return;
  }
  namedPlans[c.id][c.variant](new TempleVoxels(c));
}
