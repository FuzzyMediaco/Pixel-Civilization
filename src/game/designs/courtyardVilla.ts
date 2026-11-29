import { COURTYARD_VILLA_ID, VILLA_FOOTPRINTS, VILLA_LEVELS } from "../courtyardVilla";
import "../estates/index";
import { estateSite } from "../villaEstate";
import { makeKit, type Kit } from "./estateKit";
import { buildAegean } from "./estates/aegean";
import { buildBasalt } from "./estates/basalt";
import { buildCedar } from "./estates/cedar";
import { buildGamberaia } from "./estates/gamberaia";
import { buildLotus } from "./estates/lotus";
import { buildMarbella } from "./estates/marbella";
import { buildOrchard } from "./estates/orchard";
import { buildStarwater } from "./estates/starwater";
import { defineDesigns } from "./registry";

/** Order matches VILLA_STYLES. */
const builders: ((k: Kit) => void)[] = [buildGamberaia, buildAegean, buildStarwater, buildCedar, buildMarbella, buildOrchard, buildLotus, buildBasalt];

defineDesigns({
  [COURTYARD_VILLA_ID]: {
    footprints: VILLA_FOOTPRINTS,
    levels: VILLA_LEVELS,
    growth: "Each upgrade claims more land and sculpts the island's real ground into terraces, pools, ponds and groves. The final estate has its own organic shape, up to 16×18 tiles.",
    build: c => {
      const site = estateSite(c.variant, c.lv);
      if (!site || site.w !== c.spanX || site.d !== c.spanZ) return;
      builders[site.styleIndex](makeKit(c, site, true));
    },
  },
});
