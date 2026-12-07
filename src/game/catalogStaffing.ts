import type { CivElementDef } from "./catalog";

/** Level-one positions at staffed sites that previously had no workplace capacity. */
const staffedSiteJobs: Readonly<Partial<Record<string, number>>> = {
  atms: 2,
  solar_panels: 2,
  windmills: 2,
  wind_turbines: 3,
  water_treatment_plant: 8,
  wells: 1,
  water_towers: 2,
  water_places: 4,
  water_pumping_station: 6,
  municipal_reservoir: 8,
  spring_house: 2,

  apartments: 5,
  apartment_buildings: 12,
  condos: 18,
  micro_apartment_tower: 6,
  coop_atrium_block: 6,
  skybridge_coop_towers: 9,
  side_court_walkups: 2,
  covered_gallery_tenement: 3,
  stepped_garden_apartments: 6,

  park: 2,
  little_parks: 1,
  gardens: 2,
  italian_gardens: 8,
  large_parks: 18,
  teleautomaton_pond: 4,
  wireless_light_garden: 5,
  floating_sky_garden: 14,
  shoreline_overlook: 2,
  tidal_pool_walk: 2,

  churches: 5,
  graveyards: 3,
  christian_churches: 6,
  monasteries: 14,
  mosques: 8,
  synagogues: 6,
  temples: 8,
  lds_temples: 18,
  bell_tower_chapel: 3,
  zen_shrine: 3,
  meditation_pavilion: 2,
  santas_house: 3,
  nativity_stable: 2,

  large_landmarks: 32,
  washington_monument: 20,
  white_house: 125,
  smithsonian: 140,
  eiffel_tower: 60,
  the_london_eye: 64,
  the_great_pyramids: 48,
  stonehenge: 16,
  moai_statues: 12,
  parthenon: 24,
  chichen_itza: 36,
  angkor_wat: 42,
  machu_picchu: 36,

  boats: 2,
  sail_boats: 2,
  speed_boats: 2,
  naval_vessels: 24,
  submarines: 26,
  aircraft_carriers: 72,
};

export function catalogJobs(def: CivElementDef) {
  if (def.category === "commerce" && def.jobs) return Math.ceil(def.jobs * 1.5);
  return def.jobs || staffedSiteJobs[def.id] || def.jobs;
}
