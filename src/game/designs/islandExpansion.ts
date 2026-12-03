import { harborLight } from "./harborLights";
import { expansionSpans } from "../islandExpansionCatalog";
import { boats, farms, faith, harbor, housing, lights, skyline, wonders } from "../islandExpansionData";
import { defineDesigns, type DesignEntry } from "./registry";
import type { Ctx } from "./kit";
import { ancientWonder, realBuilding } from "./islandExpansionLandmarks";
import { newBoat } from "./islandExpansionMaritime";
import { namedTemple, newHome, sacredSite } from "./islandExpansionSettlements";
import { newFarm } from "./islandExpansionFarms";

import { channelMarkerBuoyPair, mooringBuoy, safeWaterBuoy, shoalMarkerBuoy } from "./navigationBuoys";
import { sailLoft } from "./sailLoft";
import {
  floatingFingerDock, harborSalvageCrane, segmentedHarborBreakwater, tidalPontoonLanding, tideGaugeStation,
} from "./smallHarborWorks";
import { waterTaxiJetty } from "./waterTaxiJetty";
import {
  bargeLoadingRamp, communityBoathouse, coveredHarborTerminal, deepWaterFreightPier, fishAuctionHall,
  fishermensWharf, floatingRepairDock, sailingMarina, shorePowerPier,
} from "./workingHarbor";

type Site = { id: string; name: string; description: string; baseSpan: readonly [number, number]; growth?: string };
const catalog: Record<string, DesignEntry> = {};
const newArtLevels: Readonly<Record<string, readonly string[]>> = {
  earth_berm_house: ["Daylight Burrow", "Retaining Court", "Glazed Walkout", "Terraced Wing", "Green Roof Estate"],
  side_court_walkups: ["First Walk-Ups", "Court Stair", "Second Wing", "Linked Gallery", "Terraced Court"],
  sail_loft: ["Sail Bench", "Hanging Canvas", "Drying Gantry", "Upper Loft", "Sailmaker Works"],
  water_taxi_jetty: ["Landing and Stop", "Covered Seat", "Twin Boarding", "Lit Approach", "Harbor Taxi Stop"],
  sydney_opera_house: ["Paired Halls", "Layered Shells", "Glazed End Halls", "Waterside Stairs", "Opera Complex"],
  san_diego_temple: ["Sanctuary", "Entry Canopy", "Crowned Halls", "Entry Garden", "Temple Grounds"],
  tea_terrace_farm: ["First Contours", "Picker Steps", "Drying Alcove", "Terraced Ribbons", "Tea Hillside"],
};
function register(site: Site, names: readonly string[], build: (c: Ctx) => void) {
  catalog[site.id] = {
    footprints: expansionSpans.get(site.id)!,
    levels: newArtLevels[site.id] ?? names,
    growth: site.growth ?? site.description,
    build,
  };
}
const stages = (draft: string) => draft.split(/\s*(?:→|, )\s*/);
const boatLevels: Record<string, string> = {
  sternwheel:"Open Packet → Wheelhouse → Covered Gallery → Double Gallery → Grand River Packet",
  airboat:"Marsh Punt → Raised Helm → Boardwalk Tour Launch → Two-Bench Airboat → Bayou Explorer",
  gondola:"Oar Skiff → Prow Comb → Cushioned Gondola → Felze Canopy → Grand Gondola",
  pontoon:"Angler Platform → Picnic Canopy → Fenced Pontoon → Swim Deck → Family Cruiser",
  party:"Festooned Launch → Dance Canopy → Activity Deck → Split Saloon → Party Terrace",
  nile:"Reed Skiff → Curved Barge → Sail and Oars → Procession Deck → Nile Procession Barge",
  longship:"Open Lapstrake → Shaped Stem → Square Sail → Heraldic Ends → Full Longship",
  junk:"Harbor Junk → Raised Rudder → Second Lug Sail → Stern Cabins → Tea Trader",
  waterbus:"Open Canal Launch → Covered Waterbus → Low Saloon → Side Gangways → City Vaporetto",
  shuttle:"Through Deck → Boarding Ramps → Pilothouse Deck → Enclosed Shuttle → Double-Ended Ferry",
  catamaran:"Twin-Hull Shuttle → Raised Wheelhouse → Catamaran Saloon → Viewing Wing → Harbor Catamaran",
  skipjack:"Shallow Skiff → Working Sail → Raked Mast → Raised Rig → Chesapeake Skipjack",
  trawler:"Working Launch → Net Trawler → Stern Frame → Protected Work Deck → Offshore Trawler",
  narrowboat:"Tiller Barge → Low Cabin → Stove and Hatch → Covered Cockpit → Canal Liveaboard",
  outrigger:"Paddle Canoe → Crossbeam Canoe → Crab-Claw Sail → Woven Shade → Voyaging Canoe",
  pilot:"Pilot Launch → Weather Bridge → Flared Bow → Response Deck → All-Weather Pilot",
  glassBottom:"Viewing Well → Reef Launch → Shaded Tour Deck → Twin Viewing Bays → Reef Saloon",
  cargo:"Open Cargo Hold → Wheelhouse → Covered Barge → Larger Cargo Deck → Canal Freighter",
  hydrofoil:"Small Foil Launch → Streamlined Cabin → Lift Foils → Viewing Windows → Express Ferry",
  research:"Survey Cockpit → Laboratory Cabin → Sample Winch → Instrument Gantry → Expedition Deck",
};
for (const site of boats) register(site,stages(boatLevels[site.model]),c=>newBoat(c,site));
for (const site of lights) register(site,stages("Working Lantern, Service Gallery, Approach Beacon, Mature Optics, Landmark Light"),c=>harborLight(c,site.model));
const harborArt = {
  floating_finger_dock: floatingFingerDock,
  tidal_pontoon_landing: tidalPontoonLanding,
  tide_gauge_station: tideGaugeStation,
  harbor_salvage_crane: harborSalvageCrane,
  covered_harbor_ferry_terminal: coveredHarborTerminal,
  deep_water_freight_pier: deepWaterFreightPier,
  barge_loading_ramp: bargeLoadingRamp,
  community_boathouse: communityBoathouse,
  water_taxi_jetty: waterTaxiJetty,
  sailing_marina: sailingMarina,
  fishermens_wharf: fishermensWharf,
  fish_auction_hall: fishAuctionHall,
  sail_loft: sailLoft,
  floating_repair_dock: floatingRepairDock,
  shore_power_pier: shorePowerPier,
  segmented_harbor_breakwater: segmentedHarborBreakwater,
  channel_marker_buoy_pair: channelMarkerBuoyPair,
  safe_water_buoy: safeWaterBuoy,
  shoal_marker_buoy: shoalMarkerBuoy,
  mooring_buoy: mooringBuoy,
} satisfies Record<(typeof harbor)[number]["id"], (c: Ctx) => void>;
for (const site of harbor) {
  const marker = site.berths === 0 && site.jobs === 0;
  const labels = marker ? "Floating Marker, Mooring Fittings, Day Sign, Night Signal, Harbor Station" :
    "Working Site, Fitted Approach, Service Deck, Extended Facility, Harbor Works";
  register(site, stages(labels), harborArt[site.id]);
}
for (const site of wonders) register(site,stages("First Court, Finished Approach, Main Monument, Public Grounds, Ancient Wonder"),c=>ancientWonder(c,site.model));
for (const site of faith) register(site,stages(site.temple?"First Sanctuary, Main Hall, Completed Crown, Framed Gardens, Temple Grounds":"Quiet Site, Arrival Walk, Gathering Place, Pilgrimage Court, Sacred Grounds"),
  c=>site.temple?namedTemple(c):sacredSite(c,site.model));
for (const site of skyline) register(site,stages("Street Level, Expanded Floors, Complete Facade, Crown and Public Space, Landmark Skyline"),c=>realBuilding(c,site.model));
for (const site of housing) register(site,stages("First Home, Lived-In House, Added Homes, Joined Grounds, Residential Community"),c=>newHome(c,site.model));
for (const site of farms) register(site,stages("Starter Plot, Working Beds, Processing Shed, Expanded Growers, Market Producer"),c=>newFarm(c,site.model));
defineDesigns(catalog);
