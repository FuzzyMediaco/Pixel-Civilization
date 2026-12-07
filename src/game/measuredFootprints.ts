import type { Footprint } from "./levelSpans";

// Smallest centered grid lots that fit the whole voxel model at its authored scale.
// Measured across all variants and eras, including furnished and decorated models.
// The design dimensions still drive the original voxel recipes.
const measuredFootprints: Readonly<Partial<Record<string, Readonly<Partial<Record<number, Footprint>>>>>> = {
  alpaca_fiber_ranch: { 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  aquaponics_greenhouse: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  ark_of_the_covenant: { 3: [1, 1] },
  artist_live_work_lofts: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  barge_loading_ramp: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  bean_trellis_farm: { 4: [1, 2], 5: [1, 2] },
  berry_patch_farm: { 4: [1, 2], 5: [1, 2] },
  boatyard_slipway: { 1: [1, 1] },
  cacao_agroforest: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  canal_cargo_barge: { 1: [1, 2], 2: [1, 2], 3: [1, 2] },
  canal_narrowboat: { 1: [1, 2], 2: [1, 2], 3: [1, 2] },
  casa_batllo: { 3: [1, 1], 4: [1, 2], 5: [1, 2] },
  centre_pompidou: { 3: [2, 2] },
  chinese_junk: { 1: [1, 2], 2: [1, 2], 3: [1, 2] },
  cliff_side_terrace_homes: { 4: [2, 3], 5: [2, 3] },
  coastal_corvette: { 4: [1, 3], 5: [1, 3] },
  colossus_lighthouse: { 2: [1, 1], 3: [2, 1], 4: [2, 1], 5: [2, 1] },
  colossus_rhodes: { 1: [1, 1], 2: [1, 1], 3: [1, 1], 4: [1, 1], 5: [1, 1] },
  covered_gallery_tenement: { 3: [1, 2] },
  covered_harbor_ferry_terminal: { 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  deep_water_freight_pier: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  double_ended_island_ferry: { 1: [1, 2], 2: [1, 2], 3: [1, 2], 4: [1, 2], 5: [1, 2] },
  duck_goose_pond_farm: { 4: [1, 2], 5: [1, 2] },
  expedition_research_cutter: { 1: [1, 2], 2: [2, 2], 3: [2, 2] },
  fig_pomegranate_court: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  fish_auction_hall: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  fishermens_wharf: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  floating_repair_dock: { 1: [1, 2], 2: [1, 2], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  flood_recession_farm: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  habitat_67: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  hanging_gardens_babylon: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [2, 2], 5: [3, 3] },
  harbor_catamaran_ferry: { 1: [2, 2], 2: [2, 2], 3: [2, 2] },
  harbor_salvage_crane: { 1: [1, 1], 3: [1, 2], 4: [1, 2], 5: [1, 2] },
  harbor_tugboat: { 5: [1, 3] },
  hillside_split_level_home: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  hydrofoil_express: { 1: [2, 2], 2: [2, 2], 3: [2, 2] },
  hydroponic_raft_farm: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  kelp_farm: { 3: [2, 2], 4: [2, 2], 5: [2, 3] },
  kirtland_temple: { 3: [1, 2] },
  laie_temple: { 3: [2, 2] },
  lighthouse_alexandria: { 1: [1, 2], 2: [1, 2], 3: [1, 2], 4: [1, 2], 5: [1, 2] },
  mausoleum_halicarnassus: { 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  mesa_temple: { 3: [2, 2] },
  micro_apartment_tower: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  mississippi_riverboat: { 1: [2, 2], 2: [2, 2], 3: [2, 2] },
  mooring_buoy: { 3: [1, 1], 4: [1, 1], 5: [1, 1] },
  mushroom_house: { 4: [1, 2], 5: [1, 2] },
  naval_frigate_ship: { 4: [1, 3], 5: [1, 4] },
  naval_minesweeper: { 5: [1, 3] },
  naval_patrol_cutter: { 5: [1, 3] },
  nephite_temple_bountiful: { 1: [2, 2], 2: [2, 2], 3: [2, 3] },
  nephite_temple_nephi: { 3: [2, 3] },
  north_atlantic_trawler: { 1: [2, 2], 2: [2, 2], 3: [2, 2] },
  oakland_temple: { 1: [2, 2], 2: [2, 2], 3: [2, 2] },
  orchard_pig_paddock: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  oyster_lease: { 1: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  party_boat: { 1: [1, 2], 2: [1, 2], 3: [1, 2], 4: [1, 2], 5: [1, 2] },
  rail_warehouse_conversion: { 3: [1, 2], 4: [2, 2] },
  riad_homes: { 3: [1, 2], 4: [2, 2] },
  sailing_marina: { 3: [2, 2], 4: [2, 2], 5: [3, 2] },
  san_diego_temple: { 1: [2, 2], 2: [2, 2], 3: [3, 2], 4: [3, 3], 5: [3, 3] },
  segmented_harbor_breakwater: { 3: [1, 2], 4: [1, 3], 5: [1, 3] },
  sheep_fold: { 4: [1, 2], 5: [1, 2] },
  shore_power_pier: { 1: [1, 1], 2: [1, 1], 3: [1, 2], 4: [1, 2], 5: [1, 2] },
  skybridge_coop_towers: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [3, 2], 5: [3, 2] },
  solomons_temple: { 3: [2, 3] },
  st_george_temple: { 3: [2, 2] },
  statue_zeus_olympia: { 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  stepped_garden_apartments: { 3: [2, 2], 4: [3, 2], 5: [3, 2] },
  sydney_opera_house: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [2, 2], 5: [2, 2] },
  temple_artemis_ephesus: { 1: [2, 2], 2: [2, 2], 3: [2, 2], 4: [2, 2], 5: [2, 3] },
  tide_gauge_station: { 3: [1, 1], 4: [1, 1], 5: [1, 1] },
  trout_hatchery: { 3: [1, 2], 4: [2, 2], 5: [2, 2] },
  water_taxi_jetty: { 4: [1, 2], 5: [1, 2] },
};

export function measuredFootprint(id: string, level: number): Footprint | undefined {
  return measuredFootprints[id]?.[level];
}

export function modelLotFit(id: string, level: number, spanX: number, spanZ: number, designX: number, designZ: number): number {
  const compact = measuredFootprint(id, level);
  if (compact && spanX >= compact[0] && spanZ >= compact[1]) return 1;
  return Math.min(1, spanX / designX, spanZ / designZ);
}

export function halfVoxelsOnLot(half: number, span: number, fit: number): number {
  return Math.min(half, Math.floor(span * 8 / fit + 1e-8));
}
