import type { Ctx } from "./kit";
import type { Ink } from "./periodArtCatalog";
import { VesselArt, type Livery, type Vessel } from "./vesselArtKit";
import { buildPeriodVesselFittings } from "./vesselEraFittings";
import {
  canalNarrowboat, chineseJunk, gondola, longship, nileBarge, outriggerCanoe, skipjack, sternwheelPacket,
} from "./heritageVessels";
import {
  canalWaterbus, harborCat, hydrofoil, islandShuttle, partyLaunch, pontoonCruiser, reefTour,
} from "./passengerVessels";
import { bayouSkiff, canalFreighter, harborPilot, northAtlanticTrawler, researchCutter } from "./workingVessels";

interface Plan {
  freeboard: number;
  paint: Livery;
  build: (art: VesselArt) => void;
}

const plans = {
  sternwheel: { freeboard: 3, build: sternwheelPacket,
    paint: { lower:"redDark", hull:"cream", trim:"brass", deck:"woodLight", wall:"cream", roof:"tealDark", glass:"glassDark" } },
  airboat: { freeboard: 1, build: bayouSkiff,
    paint: { lower:"iron", hull:"oliveDrab", trim:"steelLight", deck:"steelDark", wall:"cream", roof:"camoTan", glass:"glassDark" } },
  gondola: { freeboard: 1, build: gondola,
    paint: { lower:"charcoal", hull:"black", trim:"steelLight", deck:"woodDark", wall:"cream", roof:"indigo", glass:"glassDark" } },
  pontoon: { freeboard: 2, build: pontoonCruiser,
    paint: { lower:"steelDark", hull:"tealDark", trim:"steelLight", deck:"woodLight", wall:"cream", roof:"blue", glass:"glass" } },
  party: { freeboard: 2, build: partyLaunch,
    paint: { lower:"charcoal", hull:"indigo", trim:"pink", deck:"woodLight", wall:"cream", roof:"tealDark", glass:"glass" } },
  nile: { freeboard: 1, build: nileBarge,
    paint: { lower:"woodDark", hull:"wood", trim:"copper", deck:"oak", wall:"goldDark", roof:"cream", glass:"teal" } },
  longship: { freeboard: 2, build: longship,
    paint: { lower:"woodDark", hull:"woodDark", trim:"brick2", deck:"wood", wall:"oak", roof:"cream", glass:"steel" } },
  junk: { freeboard: 2, build: chineseJunk,
    paint: { lower:"brickDark", hull:"woodDark", trim:"woodDark", deck:"wood", wall:"woodLight", roof:"redDark", glass:"glassDark" } },
  waterbus: { freeboard: 1, build: canalWaterbus,
    paint: { lower:"tealDark", hull:"tealDark", trim:"steelLight", deck:"woodLight", wall:"cream", roof:"slate", glass:"glassDark" } },
  shuttle: { freeboard: 2, build: islandShuttle,
    paint: { lower:"blueDark", hull:"blueDark", trim:"steelLight", deck:"concreteDark", wall:"cream", roof:"tealDark", glass:"glassDark" } },
  catamaran: { freeboard: 3, build: harborCat,
    paint: { lower:"blueDark", hull:"white", trim:"blue", deck:"steelLight", wall:"cream", roof:"white", glass:"glassDark" } },
  skipjack: { freeboard: 1, build: skipjack,
    paint: { lower:"redDark", hull:"white", trim:"woodDark", deck:"woodLight", wall:"cream", roof:"cream", glass:"glass" } },
  trawler: { freeboard: 3, build: northAtlanticTrawler,
    paint: { lower:"redDark", hull:"tealDark", trim:"orange", deck:"steelDark", wall:"cream", roof:"steelLight", glass:"glassDark" } },
  narrowboat: { freeboard: 1, build: canalNarrowboat,
    paint: { lower:"charcoal", hull:"tealDark", trim:"brick", deck:"wood", wall:"tealDark", roof:"slate", glass:"glassDark" } },
  outrigger: { freeboard: 1, build: outriggerCanoe,
    paint: { lower:"woodDark", hull:"woodDark", trim:"oak", deck:"woodLight", wall:"wood", roof:"cream", glass:"glass" } },
  pilot: { freeboard: 2, build: harborPilot,
    paint: { lower:"charcoal", hull:"blueDark", trim:"orange", deck:"steelDark", wall:"orange", roof:"cream", glass:"glassDark" } },
  glassBottom: { freeboard: 2, build: reefTour,
    paint: { lower:"tealDark", hull:"teal", trim:"cream", deck:"woodLight", wall:"white", roof:"glassDark", glass:"glass" } },
  cargo: { freeboard: 1, build: canalFreighter,
    paint: { lower:"brickDark", hull:"iron", trim:"steelLight", deck:"woodDark", wall:"cream", roof:"tealDark", glass:"glassDark" } },
  hydrofoil: { freeboard: 3, build: hydrofoil,
    paint: { lower:"steelDark", hull:"white", trim:"brick", deck:"steelLight", wall:"white", roof:"white", glass:"glassDark" } },
  research: { freeboard: 3, build: researchCutter,
    paint: { lower:"blueDark", hull:"tealDark", trim:"amber", deck:"steel", wall:"cream", roof:"steelLight", glass:"glassDark" } },
} satisfies Record<Vessel["model"], Plan>;

function variantPaint(data: Vessel, slot: number): Partial<Livery> {
  if (data.model === "gondola" && slot === 2) return { hull: "cream", deck: "woodLight", trim: "brass" };
  if (data.model === "longship" && slot === 3) return { hull: "charcoal", trim: "woodDark" };
  if (data.model === "junk") return { roof: ["redDark", "terracotta", "woodLight", "crimson"][slot] };
  if (data.model === "narrowboat" && slot === 3) return { hull: "steelDark", wall: "white", roof: "glassDark", trim: "silver" };
  if (data.model === "pilot" && slot === 1) return { wall: "orange", hull: "tealDark", roof: "steelDark" };
  if (data.model === "pilot" && slot === 2) return { wall: "cream", hull: "orange" };
  return {};
}

export function newBoat(c: Ctx, data: Vessel) {
  const { freeboard, paint, build } = plans[data.model];
  const art = new VesselArt(c, data, { ...paint, ...variantPaint(data, c.variant) }, freeboard);
  build(art);
  if (data.model !== "hydrofoil") c.bob();
}

export function addVesselEraFittings(c: Ctx, period: Ink, data: Vessel) {
  const { freeboard, paint } = plans[data.model];
  buildPeriodVesselFittings(new VesselArt(c, data, paint, freeboard), period, data.model);
}
