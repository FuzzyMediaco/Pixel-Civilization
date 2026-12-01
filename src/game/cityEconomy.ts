import { SKYLINE_GOVERNMENT_IDS } from "./skylineCatalog";
import { railFreightBonus } from "./railOperations";
import { activeBlessing } from "./faith";
import { FARM_ANCHOR_IDS,FARM_MODULE_IDS } from "./expansionCatalog";
import { complexBoost,districtReport } from "./farmNetworks";
import {VEHICLE_ROADS} from "./roadStandards";
import type { getParcelEffectSummary } from "./parcelEdges";
import { ELEMENT_BY_ID, STAGES, getMaxElementLevel, getUpgradeCost, isRealModeChristmas, type CivElementDef } from "./catalog";
import type { CityMetrics, GameState, PlacedElement } from "./simulation";
import { hydraulics, type WaterService } from "./terrain";
import { CROP_SITE_IDS, elementOutput, isRetailFoodSite } from "./cityDynamics";
import { levelMultiplier } from "./levelScaling";
import { PROJECT_BY_ID } from "./wealthProjects";
import {
  CITY_MILESTONE, LEGACY_STAGE_COUNT, STAGE_COUNT, clampStage, legacyPopulationThreshold,
  legacyTierForPopulation, populationThreshold, stageForPopulation, stageForLegacyTier,
} from "./progression";

export type Account = "treasury" | "households" | "businesses";
export interface Entry {
  time: number;
  from: Account | "outside";
  to: Account | "outside";
  amount: number;
  label: string;
}
type Control = { label: string; min: number; max: number };
export const CONTROLS = {
  population: { label: "Residents", min: 0, max: 100_000_000 },
  happiness: { label: "Happiness (%)", min: 0, max: 100 },
  treasury: { label: "Treasury ($)", min: 0, max: 1_000_000_000 },
  households: { label: "Household savings ($)", min: 0, max: 1_000_000_000 },
  businesses: { label: "Business cash ($)", min: 0, max: 1_000_000_000 },
  tax: { label: "Local tax (%)", min: 0, max: 50 },
  upkeep: { label: "Operating cost (%)", min: 0, max: 300 },
  authority: { label: "Civic authority (0/1)", min: 0, max: 1 },
  stage: { label: "Population stage", min: 1, max: STAGE_COUNT },
  water: { label: "Drinking water supply", min: 0, max: 5_000_000 },
  power: { label: "Electric supply", min: 0, max: 5_000_000 },
  jobs: { label: "Reachable workplaces", min: 0, max: 5_000_000 },
  food: { label: "Food distribution capacity", min: 0, max: 5_000_000 },
  meals: { label: "Food stock at selected site", min: 0, max: 5_000_000 },
  activity: { label: "Upgrade work at selected site", min: 0, max: 1_000_000 },
  access: { label: "Ignore parcel access (0/1)", min: 0, max: 1 },
  workforce: { label: "Working residents", min: 0, max: 50_000_000 },
  waste: { label: "Waste collection capacity", min: 0, max: 5_000_000 },
  schools: { label: "School places", min: 0, max: 5_000_000 },
  parks: { label: "Park capacity", min: 0, max: 5_000_000 },
  harvest: { label: "Local harvest (%)", min: 0, max: 500 },
  crime: { label: "Crime pressure (%)", min: 0, max: 100 },
  defense: { label: "Defense readiness (%)", min: 0, max: 100 },
  staffing: { label: "Crew staffing (%)", min: 0, max: 200 },
  waterAtSite: { label: "Water available at site", min: 0, max: 1000 },
  stageRules: { label: "Apply stage requirements (0/1)", min: 0, max: 1 },
  upgradeRules: { label: "Require earned upgrades (0/1)", min: 0, max: 1 },
  charge: { label: "Charge construction (0/1)", min: 0, max: 1 },
  stageScale: { label: "Population thresholds (%)", min: 1, max: 300 },
  wealthScale: { label: "Wealth thresholds (%)", min: 1, max: 300 },
  banking: { label: "Banking access multiplier (%)", min: 0, max: 300 },
  demand: { label: "Service demand (%)", min: 0, max: 300 },
  turnaround: { label: "Project turnaround (seconds)", min: 1, max: 300 },
  risk: { label: "Fire risk (%)", min: 0, max: 100 },
  imports: { label: "Food import price (%)", min: 0, max: 500 },
} satisfies Record<string, Control>;
export type ControlKey = keyof typeof CONTROLS;
export const isLocalControl = (k: ControlKey) => ["activity", "meals", "waterAtSite", "turnaround"].includes(k);
type Setting = { key: ControlKey; value: number; site?: string; expires?: number };
export interface SiteAccount {
  work: number;
  food: number;
  cistern?: number;
  irrigationIn?: number;
  irrigationOut?: number;
  bulkStorage?: boolean;
  harvested: number;
  served: number;
  level: number;
  group: string;
  workers: number;
  yieldRate: number;
  retail: number;
  exportRate: number;
  /** Household spending this commerce site can absorb per second (income × level, staffed) */
  spending?: number;
  attendees: number;
  jobs: number;
  tripCounts?: Record<string, number>;
}
export interface Economy {
  households: number;
  businesses: number;
  peak: number;
  previousDay: number;
  day: number;
  clock: number;
  recovery: number;
  holds: Setting[];
  once: Setting[];
  raw: Record<string, number>;
  ledger: Entry[];
  sites: Record<string, SiteAccount>;
  report: {
    workers: number;
    occupied: number;
    capacity: number;
    skilled: number;
    jobs: number;
    reachable: number;
    meals: number;
    required: number;
    consumed: number;
    shortage: number;
    utilityStrain?: number;
    imports: number;
    harvest: number;
    spoiled: number;
    exports: number;
    wages: number;
    tax: number;
    reservePower: number;
    treasuryNet?: number;
    reserveOutput?: number;
    potable: number;
    farms: number;
    shopping: number;
    /** Household spending capacity of local commerce ($/s) */
    commerce?: number;
    /** Household spending at local commerce in the last period ($/s) */
    spending?: number;
    /** Residents the districts' shops and farm gates can serve (growth cap input) */
    foodResidents?: number;
  };
}
export function economyOf(s: GameState): Economy {
  if (s.economy) return s.economy;
  if (s.mode === "god" && s.money === 999999999) {
    s.money = 2800;
    s.highestStageReached = 1;
  }
  const value: Economy = {
    households: 0,
    businesses: 0,
    peak: s.money,
    previousDay: s.money,
    day: Math.floor(s.activePlaySec / 120),
    clock: 0,
    recovery: 0,
    holds: [],
    once: [],
    raw: {},
    ledger: [],
    sites: {},
    report: {
      workers: 0,
      occupied: 0,
      capacity: 0,
      skilled: 0,
      jobs: 0,
      reachable: 0,
      meals: 0,
      required: 0,
      consumed: 0,
      shortage: 0,
      imports: 0,
      harvest: 0,
      spoiled: 0,
      exports: 0,
      wages: 0,
      tax: 0,
      reservePower: 0,
      potable: 0,
      farms: 0,
      shopping: 0,
    },
  };
  return (s.economy = value);
}
export const cityWealth = (s: GameState) => {
  const e = economyOf(s);
  return s.money + e.households + e.businesses;
};
/** Wealth that counts toward project unlocks: the treasury plus business capital, not household savings. */
export const unlockWealth = (s: GameState) => s.money + economyOf(s).businesses;
export const siteOf = (s: GameState, e: PlacedElement): SiteAccount =>
  (economyOf(s).sites[e.id] ??= {
    work: 0,
    food: 0,
    harvested: 0,
    served: 0,
    level: e.level,
    group: "",
    workers: 0,
    yieldRate: 0,
    retail: 0,
    exportRate: 0,
    attendees: 0,
    jobs: 0,
  });
export function allocateWealth(
  s: GameState,
  total: number,
  treasuryPct: number,
  householdPct: number,
  hold: boolean,
) {
  if (s.mode !== "god" || ![total, treasuryPct, householdPct].every(Number.isFinite)) return;
  const treasury = Math.max(0, Math.min(100, treasuryPct)),
    households = Math.max(0, Math.min(100 - treasury, householdPct));
  const peak = economyOf(s).peak;
  const amount = Math.max(0, Math.min(1e9, total));
  setEconomicControl(s, "treasury", (amount * treasury) / 100, hold);
  setEconomicControl(s, "households", (amount * households) / 100, hold);
  setEconomicControl(s, "businesses", (amount * (100 - households - treasury)) / 100, hold);
  economyOf(s).peak = Math.max(peak, cityWealth(s));
}
function progressionScale(s: GameState) {
  return s.mode === "god" ? effective(s, "stageScale", 100) : undefined;
}

export function stagePopulationThreshold(s: GameState, minPopulation: number) {
  return populationThreshold(minPopulation, s.mode, progressionScale(s));
}

export function migrateProgression(s: GameState) {
  if (s.progression?.version === 2) return;
  const tier = clampStage(s.highestStageReached, LEGACY_STAGE_COUNT);
  const peakPopulation = Math.max(s.population, legacyPopulationThreshold(tier, s.mode));
  const legacyWealthPeak = Math.max(s.economy?.peak ?? 0, s.money + (s.economy?.businesses ?? 0));
  s.progression = { version: 2, peakPopulation, legacyUnlockTier: tier, legacyWealthPeak };
  const scale = progressionScale(s);
  for (const control of [...s.economy?.holds ?? [], ...s.economy?.once ?? []]) {
    if (control.key === "stage") control.value = stageForLegacyTier(control.value, s.mode, scale);
  }
  s.currentStage = clampStage(effective(s, "stage", stageForPopulation(s.population, s.mode, scale)));
  s.highestStageReached = Math.max(s.currentStage, stageForPopulation(peakPopulation, s.mode, scale));
}

/** Refreshes displayed and earned progress and returns the previous earned stage for notifications. */
export function advanceProgression(s: GameState) {
  migrateProgression(s);
  const previous = s.highestStageReached;
  const scale = progressionScale(s);
  s.currentStage = clampStage(effective(s, "stage", stageForPopulation(s.population, s.mode, scale)));
  s.highestStageReached = Math.max(previous, s.currentStage);
  const save = s.progression!;
  save.peakPopulation = Math.max(save.peakPopulation, s.population);
  return previous;
}

/** City systems use the same population bands they did before the catalog ladder expanded. */
export function cityMilestoneTier(s: GameState, peak = true) {
  const population = peak ? Math.max(s.population, s.progression?.peakPopulation ?? 0) : s.population;
  // Explicit sandbox stage controls affect the simulation as well as the catalog.
  const experimentStage = s.mode === "god" ? activeControl(s, "stage") ?? 0 : 0;
  const experimentPopulation = experimentStage ? STAGES[clampStage(experimentStage) - 1].minPop : 0;
  return Math.max(
    legacyTierForPopulation(Math.max(population, experimentPopulation), s.mode),
    peak ? s.progression?.legacyUnlockTier ?? 1 : 1,
  );
}

/** Existing worlds keep capabilities they earned before the ladder expanded. */
export function stageForCityCapability(s: GameState, legacyTier: number) {
  const stage = stageForLegacyTier(legacyTier, s.mode, progressionScale(s));
  if (s.mode === "god" && !effective(s, "stageRules", 0)) return 0;
  return s.highestStageReached >= stage || (s.progression?.legacyUnlockTier ?? 1) >= legacyTier ? 0 : stage;
}

export const buildingCharges = (s: GameState) => s.mode !== "god" || effective(s, "charge", 0) > 0;
export const isFreeSurvivalBusiness = (s: GameState, def: CivElementDef) =>
  s.mode === "survival" && def.category === "commerce";

export function constructionCost(s: GameState, def: CivElementDef, level = 1): number {
  if (def.giftedDesign || !buildingCharges(s) || isFreeSurvivalBusiness(s, def)) return 0;
  let cost = def.cost;
  if (isRealModeChristmas(def, s.mode)) {
    const target = Math.min(Math.trunc(level), getMaxElementLevel(def.id));
    for (let current = 1; current < target; current++) cost += getUpgradeCost(def, current);
  }
  return cost;
}

export const treasuryUpkeepRate = (s: GameState) =>
  s.mode === "survival" ? 0 : s.metrics.upkeepPerTick * 0.06 * effective(s, "upkeep", 100) / 100;

export const SURVIVAL_RECOVERY_SEC = 720;
export const SURVIVAL_REBUILD_GRANT = 300;
export const canClaimSurvivalGrant = (s: GameState) =>
  s.mode === "survival" && !s.gameOver && !s.survivalGrantUsed && s.money < 100;

export function claimSurvivalGrant(s: GameState): boolean {
  if (!canClaimSurvivalGrant(s)) return false;
  transfer(s, "outside", "treasury", SURVIVAL_REBUILD_GRANT, "Emergency infrastructure grant");
  s.survivalGrantUsed = true;
  return true;
}

function balance(s: GameState, a: Account) {
  return a === "treasury" ? s.money : economyOf(s)[a];
}
function adjust(s: GameState, a: Account, amount: number) {
  if (a === "treasury") s.money += amount;
  else economyOf(s)[a] += amount;
}
export function transfer(s: GameState, from: Entry["from"], to: Entry["to"], value: number, label: string) {
  if (!Number.isFinite(value) || value <= 0 || from === to) return 0;
  const amount = from === "outside" ? value : Math.min(value, Math.max(0, balance(s, from)));
  if (amount <= 0) return 0;
  if (from !== "outside") adjust(s, from, -amount);
  if (to !== "outside") adjust(s, to, amount);
  const e = economyOf(s),
    time = Math.floor(s.activePlaySec / 10) * 10;
  const recent = e.ledger.find((x) => x.time === time && x.label === label && x.from === from && x.to === to);
  if (recent) recent.amount += amount;
  else e.ledger.push({ time, from, to, amount, label });
  if (e.ledger.length > 100) e.ledger.splice(0, e.ledger.length - 100);
  e.peak = Math.max(e.peak, unlockWealth(s));
  return amount;
}
const token = (k: ControlKey, site?: string) => (site ? k + "@" + site : k);
function activeControl(s: GameState, key: ControlKey, site?: string): number | undefined {
  const e = economyOf(s);
  return [...e.holds, ...e.once].find(
    setting => setting.key === key && setting.site === site && (setting.expires ?? Infinity) > s.activePlaySec,
  )?.value;
}

export function effective(s: GameState, key: ControlKey, raw: number, site?: string) {
  economyOf(s).raw[token(key, site)] = raw;
  return s.mode === "god" ? activeControl(s, key, site) ?? raw : raw;
}
export function setEconomicControl(s: GameState, k: ControlKey, value: number, hold: boolean, site?: string) {
  if (s.mode !== "god" || !Number.isFinite(value)) return;
  const e = economyOf(s),
    scoped = isLocalControl(k);
  if (scoped && !s.elements.some((el) => el.id === site)) return;
  if (!scoped) site = undefined;
  const val = Math.min(CONTROLS[k].max, Math.max(CONTROLS[k].min, value));
  releaseControl(s, k, site);
  const previous = controlValue(s, k, site);
  e.raw[token(k, site)] = previous;
  if (hold) e.holds.push({ key: k, value: val, site });
  else e.once.push({ key: k, value: val, site, expires: s.activePlaySec + 2 });
  if (k === "population") {
    s.growthPool += val - s.population;
    s.population = val;
  }
  if (k === "happiness") s.happiness = val;
  if (k === "treasury" || k === "households" || k === "businesses") adjust(s, k, val - balance(s, k));
  if (site && (k === "activity" || k === "meals")) {
    const a = siteOf(s, s.elements.find((el) => el.id === site)!);
    if (k === "activity") a.work = val;
    else a.food = val;
  }
  e.peak = Math.max(e.peak, unlockWealth(s));
}
export function releaseControl(s: GameState, k?: ControlKey, site?: string) {
  const e = economyOf(s),
    keep = (x: Setting) => !!k && (x.key !== k || x.site !== site);
  e.holds = e.holds.filter(keep);
  e.once = e.once.filter(keep);
}
export function controlValue(s: GameState, k: ControlKey, site?: string) {
  const e = economyOf(s);
  if (k === "treasury" || k === "households" || k === "businesses") return balance(s, k);
  if (k === "activity" || k === "meals")
    return site ? ((k === "activity" ? e.sites[site]?.work : e.sites[site]?.food) ?? 0) : 0;
  const defaults = {
    population: s.population,
    happiness: s.happiness,
    stage: s.currentStage,
    tax: 15,
    upkeep: 100,
    water: s.metrics.waterSupply,
    power: s.metrics.powerSupply,
    jobs: s.metrics.jobsAvailable,
    food: s.metrics.foodSupply,
    authority: Number(hasAuthority(s)),
    risk: s.mode === "god" ? 0 : s.mode === "survival" ? 12 : 4,
    imports: 100,
    access: 0,
    workforce: e.report.workers,
    waste: s.metrics.wasteCapacity,
    schools: s.metrics.educationSupply,
    parks: s.metrics.recreationSupply,
    harvest: 100,
    crime: s.metrics.crimeRate,
    defense: s.metrics.defenseRating,
    staffing: 100,
    waterAtSite: 0,
    stageRules: 0,
    upgradeRules: 0,
    charge: 0,
    stageScale: 100,
    wealthScale: 100,
    banking: 100,
    demand: 100,
    turnaround: 14,
  };
  return (
    [...e.holds, ...e.once].find(
      (x) => x.key === k && x.site === site && (x.expires ?? Infinity) > s.activePlaySec,
    )?.value ??
    e.raw[token(k, site)] ??
    defaults[k]
  );
}
export const AUTHORITY_BUILDINGS: ReadonlySet<string> = new Set(["city_offices", "government_buildings", "courthouses", "tax_collecting_office", ...SKYLINE_GOVERNMENT_IDS]);
export const operational = (e: PlacedElement) => e.connected && !e.onFire && !e.disrepair;
export function professionalStaff(s: GameState, el: PlacedElement) {
  return ((economyOf(s).sites[el.id]?.workers ?? 0) * effective(s, "staffing", 100)) / 100;
}
export function hasAuthority(s: GameState) {
  return !!effective(
    s,
    "authority",
    Number(s.elements.some((e) => AUTHORITY_BUILDINGS.has(e.defId) && operational(e) && professionalStaff(s, e) >= 1)),
  );
}
const crops = CROP_SITE_IDS;
const skilledIds = new Set([
  "regional_airport",
  "spaceport",
  "materials_foundry",
  "teleportation_depot",
  "flying_car_depot",
  "skybridge_university",
  "hospitals",
  "banks",
]);
const industry = (id: string) =>
  [
    "factories",
    "data_centers",
    "open_pit_mine",
    "materials_foundry",
    "freight_rail_terminal",
    "shipyards",
    "blacksmiths",
  ].includes(id);
const flightProject = (id: string) =>
  ["regional_airport", "flying_car_depot", "spaceport", "teleportation_depot"].includes(id);
export const closeSites = (a: PlacedElement, b: PlacedElement, r: number) =>
  Math.max(0, a.gx - b.gx - b.spanX, b.gx - a.gx - a.spanX) +
    Math.max(0, a.gz - b.gz - b.spanZ, b.gz - a.gz - a.spanZ) <=
  r;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export function evaluateEconomy(
  s: GameState,
  m: CityMetrics,
  base: number,
  components: Map<string, Set<number>>,
  transit: Set<string>,
  joins?: ReadonlyMap<string, ReturnType<typeof getParcelEffectSummary>>,
  districts: ReadonlyMap<string, string> = new Map(),
  congested: ReadonlySet<string> = new Set(),
  freightRail: ReadonlySet<string> = new Set(),
  waterfront: ReadonlyMap<string, string> = new Map(),
  waterForPower: (powered: boolean) => ReadonlyMap<string, WaterService> = powered => hydraulics(s, powered).services,
) {
  const e = economyOf(s),
    r = e.report,
    live = s.elements.filter(operational);
  // Only a real shared service district joins disconnected street components.
  const parent = new Map<string, string>();
  const find = (node: string): string => {
    let root = node;
    while (parent.has(root) && parent.get(root) !== root) root = parent.get(root)!;
    while (parent.has(node) && parent.get(node) !== root) {
      const next = parent.get(node)!;
      parent.set(node, root);
      node = next;
    }
    return root;
  };
  const roadNodes = (el: PlacedElement) => Array.from(components.get(el.id) ?? []).map((id) => "road:" + id);
  const districtNode = (el: PlacedElement) =>
    transit.has(el.id) && districts.has(el.id) ? "line:" + districts.get(el.id) : undefined;
  for (const el of live) {
    const district = districtNode(el);
    if (!district) continue;
    for (const road of roadNodes(el)) {
      const root = find(road),
        joined = find(district);
      if (root !== joined) parent.set(root, joined);
    }
  }
  const ownGroup = (el: PlacedElement) => find(districtNode(el) ?? waterfront.get(el.id) ?? roadNodes(el).sort()[0] ?? "site:" + el.id);
  const farmDistrict = districtReport(s);
  const group = (el:PlacedElement)=>ownGroup(farmDistrict.farms.get(el.id)?.owner.get(el.id)??el);
  const homes = live.filter((el) => ELEMENT_BY_ID[el.defId]?.popBase),
    regions = new Map<string, number>();
  const weighted = sum(homes.map((x) => (ELEMENT_BY_ID[x.defId].popBase ?? 0) * elementOutput(x.defId, x.level)));
  for (const h of homes) {
    const key = group(h);
    regions.set(
      key,
      (regions.get(key) ?? 0) +
        (s.population * (ELEMENT_BY_ID[h.defId].popBase ?? 0) * elementOutput(h.defId, h.level)) / Math.max(1, weighted),
    );
  }
  const report = districtReport(s),
    reuse = live.filter((x) => x.defId === "water_reuse_works"),
    exchanges = live.filter((x) => x.defId === "growers_exchange");
  const factories = live.filter((x) => industry(x.defId));
  let powerSaved = 0;
  for (const site of live) {
    if (site.defId === "district_heat_works" && factories.some(factory => closeSites(factory, site, 3))) {
      powerSaved += homes.filter(home => closeSites(home, site, 4)).length * 2 * elementOutput(site.defId, site.level);
    }
  }
  m.powerDemand = Math.max(0, m.powerDemand - powerSaved);
  r.reserveOutput = Math.min(r.reservePower, Math.max(0, m.powerDemand - m.powerSupply));
  m.powerSupply = effective(s, "power", m.powerSupply + r.reserveOutput);
  const water = waterForPower(s.mode === "god" || (m.powerSupply > 0 && m.powerSupply >= m.powerDemand));
  const farms = live.filter((x) => crops.has(x.defId));
  const pondCoverage=new Map<string,number>(), bulkStorage=new Set<string>();
  for(const farm of new Set(report.farms.values())){
    if(!farm.live)continue;
    const growers=[...farm.anchors,...farm.modules].filter(el=>el.defId!=="irrigation_pond");
    if(farm.modules.some(el=>el.defId==="feed_silo"))for(const el of growers)bulkStorage.add(el.id);
    const ponds=farm.modules.filter(el=>el.defId==="irrigation_pond");
    if(!ponds.length)continue;
    const rain=s.weather==="rain"||s.weather==="storm";
    const dry=growers.filter(el=>!rain&&!water.get(el.id)?.irrigation&&!joins?.get(el.id)?.bankWater);
    const outlets=ponds.map(pond=>{
      const site=siteOf(s,pond),capacity=.8*levelMultiplier("output",pond.level);
      site.irrigationIn=Math.min(capacity,water.get(pond.id)?.irrigation??0)+(rain?.95*levelMultiplier("output",pond.level):0);
      return {site,rate:Math.min(capacity,Math.max(0,site.cistern??0)/4)};
    });
    // A bigger field drinks more: each dry grower wants water in proportion to its level.
    const supply=outlets.reduce((n,p)=>n+p.rate,0),wanted=dry.reduce((n,el)=>n+.18*levelMultiplier("output",el.level),0);
    const coverage=wanted?Math.min(1,supply/wanted):0;
    for(const el of dry)pondCoverage.set(el.id,coverage);
    for(const p of outlets)p.site.irrigationOut=supply?Math.min(supply,wanted)*p.rate/supply:0;
  }
  const banks = live.filter((x) => x.defId === "banks" || x.defId === "atms");
  let potable = 0;
  r.workers = Math.round(effective(s, "workforce", s.population * 0.5));
  r.capacity = Math.round(base * (s.mode==="god"?31:21));
  r.occupied = s.population;
  r.skilled = Math.round(
    r.workers * Math.min(0.72, 0.08 + (0.6 * m.educationSupply) / Math.max(1, m.educationDemand)),
  );
  r.jobs = 0;
  r.reachable = 0;
  r.meals = 0;
  r.harvest = 0;
  r.exports = 0;
  r.farms = farms.length;
  r.shopping = 0;
  const schools=new Map<string,Map<string,number>>();
  for(const site of live){
    if(!["trade_school","community_college","university","research_university"].includes(site.defId))continue;
    const district=group(site), local=schools.get(district)??new Map<string,number>();
    local.set(site.defId,(local.get(site.defId)??0)+(ELEMENT_BY_ID[site.defId].education??0)*levelMultiplier("output",site.level));
    schools.set(district,local);
  }
  const trained=(g:string,id:string)=>Math.min(1,(schools.get(g)?.get(id)??0)/Math.max(1,(regions.get(g)??0)*.35));
  const graduateShare=[...regions].reduce((n,[g,pop])=>n+pop*Math.max(trained(g,"university"),trained(g,"research_university")),0)/Math.max(1,s.population);
  r.skilled=Math.min(r.workers,Math.round(r.skilled+r.workers*.12*graduateShare));
  const jobsByGroup = new Map<string, number>();
  for (const el of s.elements) {
    const d = ELEMENT_BY_ID[el.defId];
    if (!d || d.isNetwork || (d.passiveNature && !crops.has(d.id))) continue;
    const a = siteOf(s, el),
      g = group(el),
      scale = elementOutput(el.defId, el.level);
    a.group = g;
    a.bulkStorage=bulkStorage.has(el.id);
    if(d.id==="irrigation_pond" && !report.farms.get(el.id)?.live){a.irrigationIn=0;a.irrigationOut=0;}
    a.jobs = 0;
    a.workers = 0;
    a.exportRate = 0;
    a.yieldRate = 0;
    a.retail = 0;
    a.attendees = 0;
    if (a.level !== el.level) {
      a.level = el.level;
      a.work = 0;
    }
    if (!operational(el)) continue;
    const residents = regions.get(g) ?? 0,
      irrigation = water.get(el.id)?.irrigation ?? 0,
      rain = s.weather === "rain" || s.weather === "storm";
    const edge = joins?.get(el.id);
    const cooled =
      effective(s, "waterAtSite", irrigation, el.id) > 0 ||
      reuse.some((x) => closeSites(x, el, 3)) ||
      edge?.bankWater;
    const capacity =
      (d.jobs ?? 0) *
      scale *
      (skilledIds.has(d.id) ? Math.min(1, 0.25 + (r.skilled / Math.max(1, r.workers)) * 1.7) : 1);
    const industrial=industry(d.id),commercial=d.category==="commerce",advanced=skilledIds.has(d.id)||["data_centers","research_institute","research_university","university"].includes(d.id);
    const employment=1+(industrial?.16*trained(g,"trade_school"):0)+(commercial?.12*trained(g,"community_college"):0)+(advanced?.12*Math.max(trained(g,"university"),trained(g,"research_university")):0);
    a.jobs = Math.round(capacity*Math.min(1.32,employment)*(report.bonuses.jobsMultiplier.get(el.id)??1));
    r.jobs += a.jobs;
    if (residents > 0) {
      r.reachable += a.jobs;
      jobsByGroup.set(g, (jobsByGroup.get(g) ?? 0) + a.jobs);
    }
    if (crops.has(d.id)) {
      a.yieldRate =
        (d.food ?? 8) *
        levelMultiplier("crop", el.level) *
        0.10 *
        (cooled ? 1.42 : rain ? 1.05 : .62+.8*(pondCoverage.get(el.id)??0)) *
        complexBoost(report.farms.get(el.id)?.count.get(el.id)??0) *
        (exchanges.some((x) => closeSites(x, el, 4)) ? 1.15 : 1);
      if (d.id === "terraced_glasshouses" && m.powerSupply < m.powerDemand) a.yieldRate *= 0.3;
    }
    if (d.id === "farm_houses") a.yieldRate = .55 * levelMultiplier("crop", el.level)*complexBoost(report.farms.get(el.id)?.count.get(el.id)??0);
    // Other food producers (fishing docks and boats, mills, monastery gardens…) land a catch or
    // harvest that grows with their level like every other output.
    else if (!crops.has(d.id) && !isRetailFoodSite(d) && (d.food ?? 0) > 0)
      a.yieldRate = d.food! * scale * 0.10;
    a.yieldRate *= report.bonuses.foodMultiplier.get(el.id)??1;
    if(a.yieldRate>0 && s.railYard?.benefits[el.id])a.yieldRate *= Math.max(railFreightBonus(s,el.id,"dairy"),railFreightBonus(s,el.id,"grain"),railFreightBonus(s,el.id,"livestock"));
    if (edge) {
      a.yieldRate *= 1 + edge.agriculture;
      if (d.category === "housing" || d.id === "orchards")
        a.yieldRate += edge.food * levelMultiplier("amenity", el.level) * 0.16 * (cooled || rain ? 1.35 : 1);
    }
    if (d.id === "floodplain_park" && rain) m.wasteCapacity += 2 * scale;
    if (d.id === "rainwater_cathedral") {
      // Early project saves used the food field to store rain in this building.
      if (a.cistern === undefined) {
        a.cistern = a.food;
        a.food = 0;
      }
      potable += Math.min(36 * scale, a.cistern);
    }
    const bank = banks.some((x) => group(x) === g && closeSites(x, el, 5))
      ? effective(s, "banking", 100) / 100
      : 0;
    if (isRetailFoodSite(d))
      a.retail = (d.food ?? 24) * 1.45 * levelMultiplier("retail", el.level) * (1 + bank * 0.15);
    if(a.retail>0 && s.railYard?.benefits[el.id]) a.retail *= Math.max(...(["goods","dairy","grain","livestock"] as const).map(c=>railFreightBonus(s,el.id,c)));
    if (edge) a.retail *= 1 + edge.commerce;
    if (residents > 0 && (d.id !== "grocery_store" || a.food > 0 || s.money + e.businesses > 0))
      r.shopping += a.retail;
    if (residents > 0 && (a.retail > 0 || a.yieldRate > 0)) r.meals += a.food;
    const railOK = d.id !== "freight_rail_terminal" || freightRail.has(el.id);
    if (
      railOK &&
      !(d.id === "materials_foundry" && m.wasteDemand === 0) &&
      !flightProject(d.id) &&
      (industry(d.id) ||
        (FARM_ANCHOR_IDS.has(d.id)&&!!d.income)||["university","research_university","research_institute","community_college","businesses", "shops", "plantations", "orchards", "growers_exchange", "bakery_coop"].includes(d.id))
    )
      a.exportRate =
        (d.income ?? 5) * scale * 0.24 * (industry(d.id) && !cooled ? 0.42 : 1) * (1 + bank * 0.15);
    // Landmarks, docks, depots and other non-commerce earners draw tourism and cargo from outside.
    // Commerce earns from household spending instead (see advanceEconomy).
    else if (railOK && !d.popBase && !flightProject(d.id) && (d.income ?? 0) > 0 && d.category !== "commerce")
      a.exportRate = d.income! * scale * 0.24 * (1 + bank * 0.15);
    a.spending =
      d.category === "commerce" && !d.popBase && (d.income ?? 0) > 0
        ? d.income! * scale * 0.24 * (1 + bank * 0.15) * (congested.has(el.id) ? 0.75 : 1) * (0.8 + Math.min(2, el.landValue ?? 0.5) * 0.3)
        : 0;
    if(a.exportRate>0 && s.railYard?.benefits[el.id]) a.exportRate *= Math.max(...(["goods","timber","fuel"] as const).map(c=>railFreightBonus(s,el.id,c)));
    a.exportRate *= (report.bonuses.incomeMultiplier.get(el.id)??1)*
      (1+(industrial?.18*trained(g,"trade_school"):0)+(commercial?.14*trained(g,"community_college"):0)+(advanced?.18*trained(g,"research_university"):0));
    const trafficFactor = congested.has(el.id) ? 0.75 : 1;
    a.exportRate *= trafficFactor * (0.8 + Math.min(2, el.landValue ?? 0.5) * 0.3);
    if (edge) a.exportRate *= 1 + edge.commerce;
  }
  let accessibleHarvest = 0;
  r.commerce = 0;
  const rawReachable = r.reachable;
  r.reachable = Math.round(effective(s, "jobs", rawReachable));
  const hiring = rawReachable ? r.reachable / rawReachable : 0;
  for (const el of live) {
    const a = e.sites[el.id];
    if (!a) continue;
    const residents = regions.get(a.group) ?? 0;
    if (residents > 0) a.jobs *= hiring;
    a.workers =
      a.jobs *
      Math.min(
        1,
        (residents * r.workers) /
          Math.max(1, s.population) /
          Math.max(1, (jobsByGroup.get(a.group) ?? 0) * hiring),
      );
    a.exportRate *= Math.min(1, a.workers / Math.max(1, a.jobs));
    a.spending = residents > 0 ? (a.spending ?? 0) * Math.min(1, a.workers / Math.max(1, a.jobs)) : 0;
    r.commerce = (r.commerce ?? 0) + a.spending;
    a.yieldRate *= (effective(s, "harvest", 100) / 100) * (activeBlessing(s) === "harvest" ? 1.2 : 1);
    a.yieldRate *= a.jobs ? 0.42 + (0.58 * a.workers) / Math.max(1, a.jobs) : 1;
    a.attendees = Math.min(
      residents,
      (ELEMENT_BY_ID[el.defId].education ?? ELEMENT_BY_ID[el.defId].recreation ?? 0) * elementOutput(el.defId, el.level),
    );
    r.harvest += a.yieldRate;
    if (residents > 0) accessibleHarvest += a.yieldRate;
    r.exports += a.exportRate;
  }
  m.jobsAvailable = r.reachable;
  m.jobsNeeded = r.workers;
  r.required = s.population / (s.mode==="survival"?103:115);
  // Connected food producers supply 100% of their yield directly to connected neighborhoods.
  // Convert those meals per second into the same resident supply units shown on the HUD.
  const foodCap = r.shopping + accessibleHarvest * (r.required > 0 ? m.foodDemand / r.required : 0);
  m.foodSupply = Math.round(effective(s, "food", foodCap));
  r.potable = potable;
  m.waterSupply = effective(
    s,
    "water",
    m.waterSupply + potable,
  );
  e.peak = Math.max(e.peak, unlockWealth(s));
}
/** Irrigation pond reservoir size (water units) at a level — use this for any UI readout. */
export const pondCisternCapacity = (level: number) => 36 * levelMultiplier("storage", level);
/** Retail price residents pay per meal; above the 0.8 import price so grocers break even. */
const MEAL_PRICE = 0.95;
/** Tax rate (%): the player's setting (5–25, default 12); god-mode economic controls can override it. */
export function taxRateOf(s: GameState) {
  const chosen = Math.max(5, Math.min(25, Number.isFinite(s.taxRate) ? s.taxRate! : 12));
  return effective(s, "tax", chosen);
}
export function activityRule(el: PlacedElement) {
  const d = ELEMENT_BY_ID[el.defId];
  if (crops.has(d.id)) return { label: "Harvested local food", goal: 12 * el.level };
  if (["grocery_store", "growers_exchange", "bakery_coop"].includes(d.id) || d.archetype === "restaurant_bar")
    return { label: "Customers served", goal: 4 * el.level };
  if (flightProject(d.id) || ["bus_depots", "taxi_depots", "train_depots", "ferry_exchange"].includes(d.id))
    return { label: "Completed journeys", goal: 2 * el.level };
  if (d.popBase) return { label: "Occupied, supplied home time", goal: 18 * el.level };
  if (d.education || d.recreation) return { label: "Attendance", goal: 12 * el.level };
  if (d.jobs) return { label: "Staffed operating time", goal: 16 * el.level };
  return { label: "Service time", goal: 12 * el.level };
}
export function upgradeReadiness(s: GameState, el: PlacedElement) {
  if (isRealModeChristmas(ELEMENT_BY_ID[el.defId], s.mode)) {
    const reasons = el.onFire || el.disrepair ? ["Restore this site to service."] : [];
    return { label: "Available at every stage", goal: 0, value: 0, ready: reasons.length === 0, reasons };
  }
  const rule = activityRule(el),
    a = siteOf(s, el),
    value = effective(s, "activity", a.work, el.id);
  const reasons: string[] = [];
  if (s.mode !== "god" || effective(s, "upgradeRules", 0) > 0) {
    if (!el.connected) reasons.push("Connect this site to its neighborhood.");
    if (el.onFire || el.disrepair) reasons.push("Restore this site to service.");
    if (!VEHICLE_ROADS.has(el.defId) && !s.infrastructure?.spans[el.gx+","+el.gz] && value < rule.goal) reasons.push(rule.label + " " + Math.floor(value) + " / " + rule.goal + ".");
  }
  return { ...rule, value, ready: reasons.length === 0, reasons };
}
/** One active-time accounting period. Inspection and save snapshots never make sales or pay wages. */
export function advanceEconomy(s: GameState, dt: number) {
  const e = economyOf(s);
  e.clock += dt;
  if (e.clock < 0.75) return false;
  const t = e.clock;
  e.clock = 0;
  const openingTreasury = s.money;
  const r = e.report,
    day = Math.floor(s.activePlaySec / 120);
  if (day !== e.day) {
    e.day = day;
    e.previousDay = cityWealth(s);
  }
  e.once = e.once.filter((x) => (x.expires ?? 0) > s.activePlaySec);
  for (const a of ["treasury", "households", "businesses"] as const) {
    const held = e.holds.find((x) => x.key === a);
    if (held) adjust(s, a, held.value - balance(s, a));
  }
  const present = new Set(s.elements.map((x) => x.id));
  for (const id of Object.keys(e.sites))
    if (!present.has(id)) {
      delete e.sites[id];
      for (const k of Object.keys(CONTROLS) as ControlKey[]) delete e.raw[token(k, id)];
    }
  e.holds = e.holds.filter((x) => !x.site || present.has(x.site));
  e.once = e.once.filter((x) => !x.site || present.has(x.site));
  const live = s.elements.filter(operational);
  const homes = live.filter((x) => ELEMENT_BY_ID[x.defId]?.popBase);
  const groups = new Map<string, { people: number; suppliers: PlacedElement[]; shops: PlacedElement[] }>();
  const homeWeight = sum(homes.map((x) => ELEMENT_BY_ID[x.defId].popBase! * elementOutput(x.defId, x.level)));
  const getGroup = (id: string) => {
    let g = groups.get(id);
    if (!g) {
      g = { people: 0, suppliers: [], shops: [] };
      groups.set(id, g);
    }
    return g;
  };
  let workers = 0,
    spoil = 0;
  for (const el of live) {
    const a = e.sites[el.id];
    if (!a) continue;
    const d = ELEMENT_BY_ID[el.defId],
      g = getGroup(a.group);
    workers += a.workers;
    if (d.popBase) g.people += (s.population * d.popBase * elementOutput(el.defId, el.level)) / Math.max(1, homeWeight);
    if(d.id==="irrigation_pond"){
      a.cistern=Math.max(0,Math.min(pondCisternCapacity(el.level),(a.cistern??0)+((a.irrigationIn??0)-(a.irrigationOut??0))*t));
    }
    if (d.id === "rainwater_cathedral") {
      a.cistern = Math.max(
        0,
        Math.min(
          180 * levelMultiplier("storage", el.level),
          (a.cistern ?? 0) + (s.weather === "storm" || s.weather === "rain" ? 3 : -0.08) * t,
        ),
      );
      continue;
    }
    if (a.retail > 0) g.shops.push(el);
    if (a.yieldRate > 0 || a.retail > 0) {
      g.suppliers.push(el);
      const production = a.yieldRate * t;
      a.food += production;
      a.harvested += production;
      const spoiled = Math.min(a.food, a.food * t * (a.retail ? 0.0008 : a.bulkStorage ? .0012 : 0.0018));
      a.food -= spoiled;
      spoil += spoiled;
    }
  }
  // Vacancies already reduce export capacity. Resident confidence and crime affect what outside buyers spend.
  const tradeIncome = r.exports * t * (activeBlessing(s) === "prosperity" ? 1.15 : 1) * (0.75 + 0.25 * s.happiness / 100) * (1 - 0.20 * s.metrics.crimeRate / 100);
  transfer(s, "outside", "businesses", tradeIncome, "Local exports");
  const taxFraction = taxRateOf(s) / 100;
  // Trade tax is collected on arrival, before wages drain the businesses' cash.
  let taxes = transfer(s, "businesses", "treasury", tradeIncome * taxFraction, "Trade tax");
  const importPrice = (0.8 * effective(s, "imports", 100)) / 100;
  let imported = 0,
    consumed = 0;
  const foodDistribution = activeBlessing(s) === "meal" ? 1.14 : 1;
  let remainingCapacity = s.metrics.foodSupply * t * foodDistribution;
  // Spending and grocer imports come before this period's payroll, so stores restock from their
  // takings before wages are paid out of what is left; both read last period's wage bill.
  const lastWages = (r.wages ?? 0) * t;
  // Households spend part of their wages and savings at local commerce (shops, malls, banks…),
  // limited by what the staffed stores can serve. Businesses pay sales tax on it.
  const spendable = Math.min(e.households, 0.012 * e.households * t + 0.25 * lastWages);
  const spent = transfer(s, "households", "businesses", Math.min(spendable, (r.commerce ?? 0) * t), "Household spending");
  r.spending = spent / t;
  taxes += transfer(s, "businesses", "treasury", spent * 0.08, "Sales tax");
  // The treasury can lend grocers a little working capital: at most a quarter of this period's payroll tax.
  let credit = s.mode === "survival" ? 0 : 0.25 * lastWages * taxFraction;
  for (const g of groups.values()) {
    if (!g.people) continue;
    const need = (g.people / (s.mode==="survival"?103:115)) * t;
    let stock = sum(g.suppliers.map((el) => e.sites[el.id].food));
    // Deliver the current harvest into nearby shops. Each district owns its own crop and store inventory.
    for (const supplier of g.suppliers.filter((el) => e.sites[el.id].yieldRate > 0)) {
      const farm = e.sites[supplier.id];
      for (const shop of g.shops) {
        const dest = e.sites[shop.id],
          qty = Math.min(farm.food, Math.max(0, dest.retail * 0.65 - dest.food), dest.retail * t * 0.12);
        farm.food -= qty;
        dest.food += qty;
        if (
          (shop.defId === "bakery_coop" || ELEMENT_BY_ID[shop.defId].archetype === "restaurant_bar") &&
          dest.workers >= 1 &&
          s.metrics.powerSupply >= s.metrics.powerDemand
        ) {
          const baked = qty * (shop.defId === "bakery_coop" ? .32 : .18);
          dest.food += baked;
          dest.harvested += baked;
          stock += baked;
        }
        if (farm.food <= 0) break;
      }
    }
    for (const importer of g.shops.filter((el) => el.defId === "grocery_store" || el.defId === "malls" || ELEMENT_BY_ID[el.defId].archetype==="restaurant_bar")) {
      const wanted = Math.min(Math.max(0, need * 4 + 3 - stock), e.sites[importer.id].retail * t * (importer.defId === "grocery_store" ? .36 : .14));
      if (wanted > 0) {
        const loan = Math.min(credit, Math.max(0, wanted * importPrice - e.businesses));
        credit -= transfer(s, "treasury", "businesses", loan, "Grocer working capital");
        const spent = transfer(s, "businesses", "outside", wanted * importPrice, "Imported groceries");
        const qty = importPrice ? spent / importPrice : wanted;
        e.sites[importer.id].food += qty;
        imported += qty;
        stock += qty;
      }
    }
    // Connected food producers supply neighborhoods directly; markets and restaurants add imports and variety.
    const retail = sum(g.shops.map((el) => e.sites[el.id].retail)) * t * 0.15;
    const gates = sum(g.suppliers.map((el) => e.sites[el.id].yieldRate)) * t;
    let portion = Math.min(stock, need, (retail + gates) * foodDistribution, remainingCapacity);
    const voucher = Math.max(0, portion * MEAL_PRICE - e.households);
    transfer(s, "treasury", "households", voucher, "Household food assistance");
    portion = Math.min(portion, e.households / MEAL_PRICE);
    let left = portion;
    for (const el of [...g.shops, ...g.suppliers.filter((el) => !g.shops.includes(el))]) {
      const a = e.sites[el.id],
        qty = Math.min(a.food, left);
      a.food -= qty;
      if (a.retail > 0) {
        a.served += qty;
        a.work += qty;
      }
      left -= qty;
      if (left <= 0) break;
    }
    consumed += portion;
    remainingCapacity -= portion;
    const sale = transfer(s, "households", "businesses", portion * MEAL_PRICE, "Household groceries");
    taxes += transfer(s, "businesses", "treasury", sale * 0.04, "Sales tax");
  }
  // Firms keep a tenth of their cash as working capital for the next period's restocking.
  const wages = transfer(s, "businesses", "households", Math.min(workers * 0.34 * t, 0.9 * e.businesses), "Local wages");
  taxes += transfer(s, "households", "treasury", wages * taxFraction, "Payroll tax");
  // How many residents the districts' shops and farm gates can serve, with new residents settling in
  // proportion to today's homes: a district's spare counter capacity cannot feed another district.
  {
    const perResident = 1 / (s.mode === "survival" ? 103 : 115);
    const lanes = [...groups.values()].filter((g) => g.people > 0).map((g) => ({
      share: g.people / Math.max(1, s.population),
      meals: sum(g.shops.map((el) => e.sites[el.id].retail)) * 0.15 + sum(g.suppliers.map((el) => e.sites[el.id].yieldRate)),
    }));
    const fed = (p: number) => lanes.reduce((n, l) => n + Math.min(l.share * p * perResident, l.meals), 0);
    let lo = 0, hi = Math.max(1000, s.population * 40);
    if (fed(hi) >= 0.98 * hi * perResident) lo = hi;
    else for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fed(mid) >= 0.98 * mid * perResident) lo = mid; else hi = mid; }
    r.foodResidents = lanes.length ? lo : undefined;
  }
  const m = s.metrics;
  const utilityDeficit = Math.max(0, m.waterDemand ? 1 - m.waterSupply / m.waterDemand : 0,
    m.powerDemand ? 1 - m.powerSupply / m.powerDemand : 0);
  const previousStrain = r.utilityStrain ?? 0;
  r.utilityStrain = previousStrain + (utilityDeficit - previousStrain) * (1 - Math.exp(-t / 24));
  r.spoiled = spoil / t;
  r.consumed = consumed / t;
  r.imports = imported / t;
  r.wages = wages / t;
  r.tax = taxes / t;
  r.shortage +=
    (Math.max(0, 1 - r.consumed / Math.max(0.001, r.required)) * (r.required > 0 ? 1 : 0) - r.shortage) *
    (1 - Math.exp(-t / 24));
  transfer(
    s,
    "treasury",
    "outside",
    treasuryUpkeepRate(s) * t,
    "Imported upkeep supplies",
  );
  s.metrics.grossIncomePerTick = r.tax;
  r.treasuryNet = (s.money - openingTreasury) / t;
  s.metrics.netIncomePerTick = r.treasuryNet;
  const lines = s.mobility?.lines ?? [];
  for (const el of live) {
    const a = siteOf(s, el),
      d = ELEMENT_BY_ID[el.defId];
    if (a.level !== el.level) {
      a.level = el.level;
      a.work = 0;
    }
    if (crops.has(d.id)) a.work += a.yieldRate * t;
    else if (["bus_depots", "taxi_depots", "train_depots", "ferry_exchange"].includes(d.id)) {
      const counters = (a.tripCounts ??= {});
      for (const line of lines.filter((l) => l.depot === el.id)) {
        a.work += Math.max(0, line.departures - (counters[line.id] ?? 0));
        counters[line.id] = line.departures;
      }
    } else if (!flightProject(d.id) && a.retail === 0) {
      if (d.popBase) {
        if (
          s.population > 0 &&
          s.metrics.waterSupply >= s.metrics.waterDemand &&
          s.metrics.powerSupply >= s.metrics.powerDemand
        )
          a.work += t * (1 - r.shortage);
      } else if (d.education || d.recreation) a.work += Math.min(3, a.attendees / 5) * t;
      else if (d.jobs) a.work += (a.workers / Math.max(1, a.jobs)) * t;
      else a.work += t;
    }
    a.work = effective(s, "activity", a.work, el.id);
    a.food = effective(s, "meals", a.food, el.id);
  }
  const storage = live
    .filter((el) => el.defId === "pumped_storage_station")
    .reduce((a, b) => a + 65 * levelMultiplier("output", b.level), 0);
  // Pumping speed grows with the station's level, as does its reservoir.
  const pumpRate = live
    .filter((el) => el.defId === "pumped_storage_station")
    .reduce((a, b) => a + 4 * levelMultiplier("output", b.level), 0);
  if (storage) {
    const surplus = s.metrics.powerSupply - (r.reserveOutput ?? 0) - s.metrics.powerDemand;
    r.reservePower = Math.max(
      0,
      Math.min(
        storage,
        r.reservePower + (surplus > 0 ? Math.min(pumpRate, surplus * 0.25) : -(r.reserveOutput ?? 0)) * t,
      ),
    );
  } else r.reservePower = 0;
  if (
    s.mode === "survival" &&
    cityMilestoneTier(s) >= CITY_MILESTONE.starterGraceEnds &&
    !s.faith?.sheltered &&
    s.happiness < 45 &&
    s.population < 0.65 * Math.max(
      legacyPopulationThreshold(cityMilestoneTier(s), s.mode),
      (s.progression?.peakPopulation ?? 0) >= 1_550_000 ? stagePopulationThreshold(s, STAGES[s.highestStageReached - 1].minPop) : 0,
    )
  ) {
    e.recovery += t;
    if (e.recovery >= SURVIVAL_RECOVERY_SEC) {
      s.gameOver = true;
      s.gameOverReason = "The city stayed below its recovery population with happiness under 45% for six island days.";
    }
  } else e.recovery = 0;
  enforceAccountHolds(s);
  e.peak = Math.max(e.peak, unlockWealth(s));
  return true;
}
export function wealthTiers() {
  return [...new Set(Object.values(PROJECT_BY_ID).map((p) => p.wealthThreshold))];
}

export function enforceAccountHolds(s: GameState) {
  if (s.mode !== "god") return;
  const e = economyOf(s);
  for (const h of e.holds)
    if (h.key === "treasury" || h.key === "businesses" || h.key === "households") {
      const calculated = balance(s, h.key);
      if (calculated !== h.value) e.raw[h.key] = calculated;
      adjust(s, h.key, h.value - calculated);
    }
}
