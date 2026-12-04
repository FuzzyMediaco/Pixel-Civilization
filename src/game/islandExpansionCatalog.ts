import type { CivElementDef, ElementCategory, VoxelArchetype } from "./catalog";
import { boats, farms, faith, harbor, housing, lights, skyline, wonders } from "./islandExpansionData";
import { namedTowerDimensions } from "./namedTowerDimensions";

export const newVessels = new Map<string, typeof boats[number]>(boats.map(site => [site.id, site]));
export const newHarborSites = new Map<string, typeof harbor[number]>(harbor.map(site => [site.id, site]));
export const newHarborLights = new Map<string, typeof lights[number]>(lights.map(site => [site.id, site]));
export const newFaithSites = new Map<string, typeof faith[number]>(faith.map(site => [site.id, site]));
export const newCropSites: ReadonlySet<string> = new Set(farms.map(site => site.id));
export const newRealBuildings: ReadonlySet<string> = new Set(skyline.map(site => site.id));
export const newWonders: ReadonlySet<string> = new Set(wonders.map(site => site.id));

const colors = {
  passenger: "#497f7e", shore: "#8c7655", lighthouse: "#dfa270", worship: "#c7b68c",
  landmark: "#b2915b", home: "#ab845d", farm: "#8c9b59", office: "#6c8a9f",
};
type Site = Pick<CivElementDef, "id" | "name" | "stage" | "cost" | "description"> & {
  baseSpan: readonly [number, number];
};
function entry(site: Site, category: Exclude<ElementCategory, "starter">, archetype: VoxelArchetype,
  accentHex: string, extras: Partial<CivElementDef> = {}): CivElementDef {
  return {
    id: site.id, name: site.name, description: site.description, stage: site.stage, cost: site.cost,
    baseSpan: [...site.baseSpan], category, archetype, accentHex, domain: "domain" in site ? site.domain as CivElementDef["domain"] : "land",
    ...extras,
  };
}

export const ISLAND_EXPANSION: readonly CivElementDef[] = [
  ...boats.map(site => {
    const sailing = ["nile", "longship", "junk", "skipjack", "outrigger"].includes(site.model);
    return entry(site, "maritime", sailing ? "sailboat" : "boat_small", colors.passenger, {
      jobs: Math.max(2, Math.round((site.seats[0] || 16) / 8)),
      recreation: site.seats[0] ? 4 : 0,
      food: site.model === "trawler" ? 55 : undefined,
      needsMaintenance: true,
    });
  }),
  ...lights.map(site => entry(site, "maritime", "dock_pier", colors.lighthouse, {
    jobs: site.jobs, recreation: site.recreation, power: -2,
  })),
  ...harbor.map(site => entry(site, "maritime", "dock_pier", colors.shore, {
    jobs: site.jobs, recreation: site.recreation,
    food: site.model === "fishing" ? 24 : undefined,
    education: site.model === "gauge" ? 5 : undefined,
    power: site.jobs >= 20 ? -Math.ceil(site.jobs / 5) : undefined,
    needsMaintenance: site.jobs >= 8,
    passiveNature: !site.jobs,
  })),
  ...wonders.map(site => entry(site, "landmarks", "landmark_pyramids", colors.landmark, {
    jobs: site.jobs, recreation: site.recreation, education: Math.round(site.recreation * .3),
    searchAliases: site.aliases, needsMaintenance: true, power: -Math.round(site.jobs / 3),
  })),
  ...faith.map(site => entry(site, "faith", site.temple ? "lds_temple" : "temple_pagoda", colors.worship, {
    jobs: site.jobs, recreation: site.recreation, education: site.temple ? 4 : 8,
    power: -Math.max(1, Math.round(site.jobs / 6)), water: -Math.max(1, Math.round(site.jobs / 9)),
  })),
  ...skyline.map(site => {
    const attraction = ["pairedRibs", "roofShip", "shells", "exposed", "scales", "stackedHomes"].includes(site.model);
    const baseSpan = namedTowerDimensions(site.id)?.footprint ?? site.baseSpan;
    return entry({ ...site, baseSpan }, attraction ? "landmarks" : "commerce", attraction ? "landmark_whitehouse" : "skyscraper", colors.office, {
      jobs: site.jobs,
      popBase: "popBase" in site ? site.popBase : undefined,
      recreation: attraction ? Math.min(115, Math.round(site.jobs * .6)) : Math.round(site.jobs / 15),
      education: attraction ? Math.min(50, Math.round(site.jobs * .3)) : 0,
      power: -Math.max(5, Math.ceil(site.jobs * .096)), water: -Math.max(3, Math.ceil(site.jobs * .062)),
      income: Math.ceil(site.jobs * .12), needsMaintenance: true,
    });
  }),
  ...housing.map(site => entry(site, "housing", site.popBase < 40 ? "house_gable" : "midrise_residential", colors.home, {
    popBase: site.popBase, jobs: site.jobs, power: -Math.max(1, Math.ceil(site.popBase * .18)),
    water: -Math.max(1, Math.ceil(site.popBase * .30)),
  })),
  ...farms.map(site => entry(site, "agriculture", ["citrus", "figs", "cacao", "coffee", "pigs"].includes(site.model) ? "orchard_grove" : "farm_field", colors.farm, {
    jobs: site.jobs, food: site.food, water: -Math.round(site.food / 8),
    income: Math.round(site.jobs * (site.model === "alpaca" || site.model === "bamboo" ? .6 : .3)),
    power: ["aquaponics", "mushroom", "trout"].includes(site.model) ? -Math.round(site.jobs / 2) : -1,
  })),
];


export function expansionFootprints(base: readonly [number, number], grow: boolean): [number, number][] {
  const [x, z] = base;
  const larger = (n: number) => Math.min(4, n + Number(grow));
  return [[x,z],[x,z],[x,larger(z)],[larger(x),larger(z)],[larger(x),larger(z)]];
}
export const expansionSpans = new Map(ISLAND_EXPANSION.map(site => {
  const harbor = newHarborSites.get(site.id);
  const grow = !namedTowerDimensions(site.id) && !newVessels.has(site.id) && !newHarborLights.has(site.id) && !(harbor && !harbor.jobs && !harbor.berths);
  return [site.id, expansionFootprints(site.baseSpan!, grow)];
}));

export const islandExpansionIds: ReadonlySet<string> = new Set(ISLAND_EXPANSION.map(site => site.id));

export const islandExpansionStyles = new Map<string, readonly string[]>([
  ...boats.map(site => [site.id, site.styles] as const),
  ...faith.flatMap(site => site.temple ? [[site.id, site.styles] as const] : []),
]);

type CatalogGroup = "homes_retail" | "roads_harbor" | "farms_nature" | "civic_culture_faith" | "landmarks_projects";
type Shelf = { id: string; label: string; iconDefId: string; elementIds: string[] };
type Listed = { id: string };
function shelf(id: string, label: string, sites: readonly Listed[]): Shelf {
  return { id, label, iconDefId: sites[0].id, elementIds: sites.map(site => site.id) };
}
export const expansionShelves: Record<CatalogGroup, Shelf[]> = {
  homes_retail: [
    shelf("small_regional_homes", "Cottages & Regional Homes", housing.slice(0, 6)),
    shelf("courtyard_homes", "Courtyard & Waterfront Homes", housing.slice(6, 11)),
    shelf("adaptive_homes", "Hillside & Converted Homes", housing.slice(11, 16)),
    shelf("density_homes", "Apartments & Co-ops", housing.slice(16)),
  ],
  roads_harbor: [
    shelf("local_passenger_boats", "River Boats & Excursions", boats.slice(0, 5)),
    shelf("historic_sailing", "Historic Sailing Boats", boats.slice(5, 8)),
    shelf("passenger_ferry_boats", "Ferries & Waterbuses", [...boats.slice(8, 11), boats[18]]),
    shelf("working_vessels", "Fishing, Freight & Pilot Boats", [boats[11], boats[12], boats[15], boats[17], boats[19]]),
    shelf("canal_and_lake_boats", "Canal & Lake Boats", [boats[13], boats[14], boats[16]]),
    shelf("navigation_lights", "Lighthouses & Beacons", lights),
    shelf("passenger_harbor", "Passenger Docks & Terminals", [harbor[0], harbor[1], harbor[4], harbor[8], harbor[9]]),
    shelf("cargo_harbor", "Working Piers & Freight", [harbor[3], harbor[5], harbor[6], harbor[10], harbor[11]]),
    shelf("harbor_service", "Boathouses & Harbor Services", [harbor[2], harbor[7], harbor[12], harbor[13], harbor[14]]),
    shelf("navigation_buoys", "Buoys & Breakwaters", harbor.slice(15)),
  ],
  farms_nature: [
    shelf("pantry_crops", "Staples, Berries & Orchards", farms.slice(0, 6)),
    shelf("shade_crops", "Shade Crops & Nurseries", farms.slice(6, 11)),
    shelf("aquatic_farms", "Aquaculture & Indoor Crops", farms.slice(11, 17)),
    shelf("livestock_farms", "Pastures & Pond Farms", farms.slice(17, 22)),
    shelf("resilient_gardens", "Gardens & Seed Farms", farms.slice(22)),
  ],
  civic_culture_faith: [
    shelf("historic_temples", "Historic Latter-day Saint Temples", [faith[0], faith[1], faith[2], faith[5], faith[6]]),
    shelf("modern_temples", "Latter-day Saint Temple Grounds", [faith[3], faith[4], faith[7], faith[8], faith[9]]),
    shelf("old_testament_sites", "Exodus & Temple Sites", faith.slice(10, 14)),
    shelf("pilgrimage_sites", "Sacred Gardens & Gathering", faith.slice(14, 20)),
  ],
  landmarks_projects: [
    shelf("ancient_wonders", "Ancient Wonders", wonders),
    shelf("new_york_architecture", "New York Architecture", skyline.slice(0, 6)),
    shelf("american_architecture", "American Architecture", skyline.slice(6, 12)),
    shelf("global_skylines", "Global Skylines", skyline.slice(12, 18)),
    shelf("modern_landmarks", "Modern Architecture", skyline.slice(18)),
  ],
};
