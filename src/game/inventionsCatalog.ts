import type { CivElementDef } from "./catalog";
import type { LevelSpanTuple } from "./levelSpans";

/** A catalog entry with art data. These elements offer five visual styles. */
export interface InventionElement extends CivElementDef {
  footprints: LevelSpanTuple;
  levelNames: [string, string, string, string, string];
  styleNames: [string, string, string, string, string];
  growth: string;
  /** The guide shows this neighbor beside it (a shared-boundary partner). */
  partner: string;
}

const small: LevelSpanTuple = [[1, 1], [1, 1], [2, 1], [2, 2], [2, 2]];
const mid: LevelSpanTuple = [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3]];
const wide: LevelSpanTuple = [[2, 1], [2, 2], [3, 2], [3, 3], [3, 3]];
const big: LevelSpanTuple = [[2, 2], [2, 2], [3, 2], [3, 3], [4, 3]];
const huge: LevelSpanTuple = [[2, 2], [3, 2], [3, 3], [4, 3], [4, 4]];

/** Nikola Tesla's inventions, built at city scale. */
export const TESLA_ELEMENTS: InventionElement[] = [
  {
    id: "tesla_coil_tower", name: "Tesla Coil Tower", category: "power_waste", domain: "land", archetype: "power_heavy",
    stage: 10, cost: 820, power: 330, jobs: 18, nuisanceRadius: 3, needsMaintenance: true, accentHex: "#c8743a", footprints: mid, partner: "roads",
    description: "A giant resonant coil generates power and throws crackling lightning into the ground rods around it.",
    searchAliases: ["tesla", "nikola tesla", "lightning", "coil", "electric", "spark"],
    levelNames: ["Bench Coil", "Resonance Shed", "Spark Yard", "Lightning Works", "Storm Crown"],
    styleNames: ["Copper Classic", "Midnight Brass", "Laboratory White", "Steampunk Rivets", "Neon Plasma"],
    growth: "A bench coil grows into a towering resonator ringed by ground rods, with more lightning arcs at every level.",
  } as InventionElement,
  {
    id: "wardenclyffe_tower", name: "Wardenclyffe Tower", category: "power_waste", domain: "land", archetype: "power_heavy",
    stage: 12, cost: 1180, power: 420, jobs: 22, education: 40, needsMaintenance: true, accentHex: "#9a6b3e", footprints: big, partner: "roads",
    description: "Tesla's wireless world-power tower: a timber lattice crowned by a copper dome beside a brick laboratory.",
    searchAliases: ["wardenclyffe", "wireless power", "tesla tower", "radio tower", "broadcast"],
    levelNames: ["Survey Mast", "Brick Laboratory", "Timber Lattice", "Copper Dome", "World Wireless Station"],
    styleNames: ["Long Island Timber", "Iron Lattice", "Art Nouveau", "Signal Red", "Aurora Glass"],
    growth: "A survey mast and brick lab raise a timber lattice that is crowned by a copper dome broadcasting power.",
  } as InventionElement,
  {
    id: "teleforce_battery", name: "Teleforce Ray Battery", category: "police_military", domain: "land", archetype: "military_compound",
    stage: 14, cost: 1350, military: 260, jobs: 40, power: -45, needsMaintenance: true, accentHex: "#3d4650", footprints: big, partner: "roads",
    description: "Tesla's particle-beam 'death ray': a vacuum-chamber cannon that guards the city and test-fires into the sky.",
    searchAliases: ["death ray", "teleforce", "ray gun", "beam cannon", "tesla weapon", "defense"],
    levelNames: ["Capacitor Pit", "Beam Bunker", "Turret Battery", "Twin Ray Fort", "Teleforce Citadel"],
    styleNames: ["Gunmetal", "Desert Fort", "Arctic Battery", "Copper Dreadnought", "Violet Ion"],
    growth: "Capacitor banks charge a domed turret whose barrel lengthens until twin cannons fire glowing beams.",
  } as InventionElement,
  {
    id: "niagara_ac_station", name: "Niagara AC Power House", category: "power_waste", domain: "land", archetype: "power_heavy",
    stage: 9, cost: 760, power: 300, jobs: 34, water: -4, needsMaintenance: true, accentHex: "#d7c9a6", footprints: huge, partner: "roads",
    description: "The power house that proved alternating current: a stone hall over a roaring flume, sending power out on tall towers.",
    searchAliases: ["niagara", "alternating current", "ac power", "hydro", "tesla", "power house"],
    levelNames: ["Water Wheel Shed", "Turbine Hall", "Romanesque Power House", "Three-Phase Works", "Niagara Grand Station"],
    styleNames: ["Limestone", "Red Brick", "Granite", "Beaux-Arts", "Copper Patina"],
    growth: "A wheel shed beside a cascade becomes a stone power hall with generators, a flume and transmission towers.",
  } as InventionElement,
  {
    id: "tesla_turbine_hall", name: "Bladeless Turbine Hall", category: "power_waste", domain: "land", archetype: "power_heavy",
    stage: 11, cost: 940, power: 380, jobs: 26, water: -6, needsMaintenance: true, accentHex: "#c9d1d6", footprints: big, partner: "roads",
    description: "Tesla's bladeless turbine scaled up: stacks of polished discs spin in steam inside an open hall.",
    searchAliases: ["tesla turbine", "bladeless", "disc turbine", "steam", "power plant"],
    levelNames: ["Test Rotor", "Disc Shed", "Turbine Hall", "Twin Disc Works", "Grand Rotor Hall"],
    styleNames: ["Steel Shed", "Victorian Iron", "Clean Room", "Rust Belt", "Chrome Future"],
    growth: "One spinning disc stack grows into a hall of twin rotors with steam pipes and a tall exhaust stack.",
  } as InventionElement,
  {
    id: "oscillator_lab", name: "Earthquake Oscillator Lab", category: "civic_parks", domain: "land", archetype: "school_campus",
    stage: 8, cost: 520, education: 150, jobs: 30, power: -8, nuisanceRadius: 2, accentHex: "#a8553a", footprints: small, partner: "roads",
    description: "Tesla claimed his steam oscillator could shake a building. This lab's rattling piston boosts research and the neighbors' patience.",
    searchAliases: ["oscillator", "earthquake machine", "tesla lab", "resonance", "research"],
    levelNames: ["Workbench", "Brick Lab", "Piston Lab", "Resonance Works", "Seismic Institute"],
    styleNames: ["Brick Lab", "Whitewash", "Ironworks", "Sandstone", "Lab Green"],
    growth: "A workbench oscillator grows into a brick lab whose roof piston gets bigger and louder each level.",
  } as InventionElement,
  {
    id: "teleautomaton_pond", name: "Radio Boat Pond", category: "civic_parks", domain: "land", archetype: "park_green",
    stage: 6, cost: 360, recreation: 120, education: 30, needsMaintenance: true, accentHex: "#2f4f7a", footprints: wide, partner: "paths",
    description: "Tesla's radio-controlled boat zips around a park pond while crowds watch from the pier.",
    searchAliases: ["radio boat", "teleautomaton", "rc boat", "pond", "park", "tesla"],
    levelNames: ["Model Pond", "Demo Basin", "Exhibition Pond", "Regatta Garden", "Wireless Marina"],
    styleNames: ["Victorian Park", "Garden Fair", "Modern Plaza", "Rose Garden", "Night Lights"],
    growth: "A small pond gains a control kiosk, radio mast, pier, crowds and a fleet of radio boats.",
  } as InventionElement,
  {
    id: "wireless_light_garden", name: "Wireless Light Garden", category: "civic_parks", domain: "land", archetype: "park_green",
    stage: 7, cost: 410, recreation: 140, power: -6, needsMaintenance: true, accentHex: "#7ff0ff", footprints: wide, partner: "paths",
    description: "Glass tube lamps glow with no wires around a fountain powered by a small coil.",
    searchAliases: ["wireless light", "neon garden", "glow garden", "tesla lamps", "fountain"],
    levelNames: ["Lamp Circle", "Fountain Court", "Neon Arches", "Glow Gardens", "Grand Light Garden"],
    styleNames: ["Aurora", "Sunset", "Mint", "Candy", "Violet"],
    growth: "A ring of glowing tubes gains a fountain coil, light arches and flower beds that shimmer at night.",
  } as InventionElement,
  {
    id: "colorado_springs_lab", name: "Colorado Springs Lab", category: "civic_parks", domain: "land", archetype: "school_campus",
    stage: 13, cost: 980, education: 280, jobs: 46, power: -20, accentHex: "#b88a5a", footprints: big, partner: "roads",
    description: "Tesla's mountain station: a timber barn with a tall mast and copper ball that makes man-made lightning.",
    searchAliases: ["colorado springs", "magnifying transmitter", "tesla lab", "lightning lab", "research"],
    levelNames: ["Field Hut", "Timber Barn", "Mast Station", "Magnifier Lab", "Storm Observatory"],
    styleNames: ["Pine Barn", "Red Barn", "Gray Weatherboard", "Stone Base", "Night Storm"],
    growth: "A field hut becomes a barn with a sliding roof, then a tall mast whose copper ball throws lightning.",
  } as InventionElement,
  {
    id: "flivver_aerodrome", name: "Flivver Aerodrome", category: "roads_transit", domain: "land", archetype: "airbase",
    stage: 12, cost: 880, jobs: 44, income: 70, recreation: 30, power: -10, needsMaintenance: true, accentHex: "#d9534f", footprints: big, partner: "roads",
    description: "Tesla's vertical-takeoff 'flivver' planes rise straight up from round pads, with no runway needed.",
    searchAliases: ["flivver", "vtol", "aerodrome", "tesla plane", "airport", "helipad"],
    levelNames: ["Single Pad", "Hangar Field", "Twin Pads", "Flivver Port", "Sky Harbor"],
    styleNames: ["Barnstormer Red", "Navy Blue", "Silver Streak", "Desert Tan", "Racing Green"],
    growth: "A single pad and windsock gain a curved hangar, more pads, a control tower and flivvers circling overhead.",
  } as InventionElement,
];

/** Ten big new landmark-style elements. */
export const WONDER_ELEMENTS: InventionElement[] = [
  {
    id: "floating_sky_garden", name: "Floating Sky Garden", category: "civic_parks", domain: "land", archetype: "park_green",
    stage: 15, cost: 1500, recreation: 320, happinessBonus: 1, needsMaintenance: true, accentHex: "#9fe9ff", footprints: big, partner: "paths",
    description: "A meadow hovers above its lot, with a gazebo, trees and a waterfall pouring into the pond below.",
    searchAliases: ["floating island", "sky garden", "levitating park", "waterfall", "fantasy"],
    levelNames: ["Hovering Rock", "Meadow Isle", "Gazebo Isle", "Twin Isles", "Sky Archipelago"],
    styleNames: ["Spring Meadow", "Autumn Maple", "Crystal Cave", "Desert Mesa", "Cherry Blossom"],
    growth: "A hovering rock grows a meadow, gazebo and waterfall, then a second island joined by a rope bridge.",
  } as InventionElement,
  {
    id: "mech_assembly_yard", name: "Mech Assembly Yard", category: "police_military", domain: "land", archetype: "military_compound",
    stage: 16, cost: 1900, military: 320, jobs: 120, power: -30, needsMaintenance: true, accentHex: "#f2b632", footprints: big, partner: "roads",
    description: "A giant robot is built inside a scaffold gantry with welding sparks. It steps out to defend the city.",
    searchAliases: ["giant robot", "mech", "robot factory", "gantry", "defense"],
    levelNames: ["Parts Shop", "Leg Frame", "Torso Gantry", "Armed Mech", "Titan Hangar"],
    styleNames: ["Hazard Yellow", "Rescue Red", "Ocean Blue", "Jungle Green", "Stealth Black"],
    growth: "A parts shop assembles legs, then a torso and arms, and finally a full mech with a glowing visor.",
  } as InventionElement,
  {
    id: "corkscrew_coaster", name: "Corkscrew Coaster Park", category: "commerce", domain: "land", archetype: "mall_plaza",
    stage: 9, cost: 980, recreation: 260, income: 120, jobs: 60, power: -12, accentHex: "#d9443a", footprints: huge, partner: "paths",
    description: "A full roller coaster with a lift hill, a vertical loop, a station and a train that runs the track.",
    searchAliases: ["roller coaster", "theme park", "amusement park", "loop", "rides"],
    levelNames: ["Kiddie Coaster", "Wooden Hills", "Loop Coaster", "Corkscrew Park", "Thrill Kingdom"],
    styleNames: ["Classic Red", "Wooden Woodie", "Ocean Blue", "Jungle Green", "Midnight Purple"],
    growth: "A kiddie coaster grows lift hills, a loop and a corkscrew, with a bigger station and longer trains.",
  } as InventionElement,
  {
    id: "balloon_port", name: "Hot Air Balloon Port", category: "commerce", domain: "land", archetype: "mall_plaza",
    stage: 7, cost: 520, recreation: 140, income: 70, jobs: 22, accentHex: "#ff9a3c", footprints: wide, partner: "paths",
    description: "Striped hot-air balloons inflate and float above a launch meadow. Tourists come for the views.",
    searchAliases: ["hot air balloon", "balloon festival", "tourism", "sky ride"],
    levelNames: ["Single Balloon", "Launch Meadow", "Balloon Field", "Festival Grounds", "Balloon Fiesta"],
    styleNames: ["Sunrise Stripes", "Rainbow", "Ocean Waves", "Candy Swirl", "Royal Purple"],
    growth: "One balloon becomes a festival of drifting balloons, a ticket hut, crowds and a chase truck.",
  } as InventionElement,
  {
    id: "whale_aquarium", name: "Whale Aquarium", category: "landmarks", domain: "land", archetype: "landmark_smithsonian",
    stage: 12, cost: 1450, education: 220, recreation: 260, income: 90, jobs: 48, power: -10, water: -12, accentHex: "#2f6fb0", footprints: huge, partner: "paths",
    description: "An aquarium shaped like a giant whale, with portholes along its side, a door in its mouth and a spout fountain.",
    searchAliases: ["aquarium", "whale", "sea life", "giant whale", "museum"],
    levelNames: ["Fish House", "Baby Whale", "Blue Whale", "Spouting Whale", "Leviathan Aquarium"],
    styleNames: ["Blue Whale", "Orca", "Humpback Gray", "Coral Pink", "Golden Narwhal"],
    growth: "A small fish house grows into a full whale building whose spout gets bigger at every level.",
  } as InventionElement,
  {
    id: "treehouse_village", name: "Treehouse Village", category: "housing", domain: "land", archetype: "midrise_residential",
    stage: 6, cost: 520, popBase: 160, recreation: 40, power: -5, water: -5, accentHex: "#6b4a30", footprints: wide, partner: "roads",
    description: "Little homes perch on a giant tree's branches, joined by rope bridges and ladders.",
    searchAliases: ["treehouse", "tree village", "forest homes", "cabins", "ewok"],
    levelNames: ["Tree Fort", "Branch Cabins", "Rope Bridge Hamlet", "Canopy Village", "World Tree"],
    styleNames: ["Oak", "Autumn Maple", "Birch", "Cherry Blossom", "Redwood"],
    growth: "A tree fort gains cabins on new branches, rope bridges and finally a giant canopy with a lookout.",
  } as InventionElement,
  {
    id: "drive_in_theater", name: "Drive-In Theater", category: "commerce", domain: "land", archetype: "mall_plaza",
    stage: 6, cost: 420, recreation: 120, income: 75, jobs: 20, power: -5, accentHex: "#ffe066", footprints: big, partner: "roads",
    description: "A giant outdoor movie screen plays to rows of parked cars beside a retro snack bar.",
    searchAliases: ["drive in", "outdoor movie", "cinema", "retro", "movies"],
    levelNames: ["Projector Lot", "Single Screen", "Snack Bar Drive-In", "Twin Screens", "Starlight Drive-In"],
    styleNames: ["Fifties Red", "Desert Neon", "Teal Diner", "Sunset Orange", "Space Age"],
    growth: "A projector on a lot gains a big screen, rows of cars, a neon snack bar and a second screen.",
  } as InventionElement,
  {
    id: "dino_museum", name: "Dinosaur Museum", category: "landmarks", domain: "land", archetype: "landmark_smithsonian",
    stage: 10, cost: 1100, education: 260, recreation: 160, income: 60, jobs: 40, power: -8, accentHex: "#f1ead8", footprints: huge, partner: "paths",
    description: "A natural history museum with a giant long-necked dinosaur skeleton bursting up through its glass roof.",
    searchAliases: ["dinosaur", "museum", "fossils", "natural history", "skeleton"],
    levelNames: ["Fossil Shed", "Bone Gallery", "Natural History Hall", "Skeleton Atrium", "Hall of Giants"],
    styleNames: ["Limestone", "Red Sandstone", "Modern Glass", "Jungle Temple", "Ice Age"],
    growth: "A fossil shed becomes a columned museum, and the skeleton grows until its neck rises through the roof.",
  } as InventionElement,
  {
    id: "splash_water_park", name: "Splash Water Park", category: "civic_parks", domain: "land", archetype: "park_green",
    stage: 8, cost: 640, recreation: 210, water: -20, power: -6, jobs: 26, income: 40, needsMaintenance: true, accentHex: "#3fa9f5", footprints: big, partner: "paths",
    description: "Pools, a lazy river and a tower of twisting slides topped by a giant tipping splash bucket.",
    searchAliases: ["water park", "water slides", "pool", "splash", "lazy river"],
    levelNames: ["Splash Pad", "Pool Deck", "Slide Tower", "Lazy River Park", "Mega Splash Resort"],
    styleNames: ["Tropical", "Candy", "Ocean", "Jungle", "Sunset"],
    growth: "A splash pad grows pools, a slide tower, a lazy river and a giant tipping bucket.",
  } as InventionElement,
  {
    id: "weather_tower", name: "Weather Control Tower", category: "water_util", domain: "land", archetype: "water_tower",
    stage: 14, cost: 860, water: 180, power: -18, jobs: 14, needsMaintenance: true, accentHex: "#7ff0ff", footprints: small, partner: "roads",
    description: "A dish seeds clouds that rain gently on nearby farms, with a rainbow on sunny days.",
    searchAliases: ["weather", "rain maker", "cloud seeding", "rainbow", "climate"],
    levelNames: ["Weather Vane", "Radar Mast", "Cloud Seeder", "Rain Tower", "Climate Spire"],
    styleNames: ["Lab White", "Storm Gray", "Sunshine Yellow", "Sky Blue", "Aurora"],
    growth: "A weather vane becomes a radar mast, then a cloud-seeding spire with rain and a rainbow.",
  } as InventionElement,
];

/** Ten big waste-management elements. */
export const WASTE_ELEMENTS: InventionElement[] = [
  {
    id: "ocean_trash_barge", name: "Ocean Dump Barge", category: "power_waste", domain: "coast_or_water", archetype: "waste_plant",
    stage: 7, cost: 360, waste: 240, jobs: 14, nuisanceRadius: 5, needsMaintenance: true, accentHex: "#7a6a4f", footprints: wide, partner: "roads",
    description: "Cheap and dirty: a barge pier tips trash into the sea. It handles a lot of waste but upsets everyone nearby.",
    searchAliases: ["ocean dumping", "trash barge", "garbage barge", "sea dump", "waste"],
    levelNames: ["Dump Chute", "Trash Pier", "Barge Dock", "Conveyor Barge", "Garbage Armada"],
    styleNames: ["Rusty Red", "Industrial Gray", "Sun-Faded Blue", "Hazard Yellow", "Grimy Green"],
    growth: "A chute on a pier becomes a conveyor-fed barge, then a fleet tipping trash into the waves.",
  } as InventionElement,
  {
    id: "orbital_trash_launcher", name: "Orbital Trash Launcher", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 17, cost: 2600, waste: 900, power: -80, jobs: 60, needsMaintenance: true, accentHex: "#ff7a3c", footprints: big, partner: "roads",
    description: "A mass-driver rail fires sealed trash capsules into space every few seconds. Out of sight, out of mind.",
    searchAliases: ["space trash", "mass driver", "trash cannon", "rocket", "launcher"],
    levelNames: ["Test Rail", "Capsule Ramp", "Mass Driver", "Orbital Cannon", "Star Dump"],
    styleNames: ["Mission White", "Hazard Orange", "Lunar Gray", "Retro Rocket", "Nebula Violet"],
    growth: "A short test rail becomes a tall mass driver with a capsule loader, flame trench and launch tower.",
  } as InventionElement,
  {
    id: "mega_landfill", name: "Mega Landfill Mountain", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 5, cost: 260, waste: 220, jobs: 20, nuisanceRadius: 6, needsMaintenance: true, accentHex: "#7d6b4f", footprints: huge, partner: "roads",
    description: "Terraced trash hills with bulldozers, dump trucks, circling gulls and a methane flare.",
    searchAliases: ["landfill", "dump", "garbage mountain", "trash hill", "waste"],
    levelNames: ["Dump Pit", "Trash Mound", "Terraced Landfill", "Trash Mesa", "Garbage Mountain"],
    styleNames: ["Brown Heap", "Capped Green", "Desert Dump", "Rainy Muck", "Rainbow Junk"],
    growth: "A pit becomes a terraced mountain of trash with roads, bulldozers, gulls and a methane flare.",
  } as InventionElement,
  {
    id: "waste_energy_plant", name: "Waste-to-Energy Plant", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 12, cost: 1300, waste: 420, power: 220, jobs: 50, nuisanceRadius: 3, needsMaintenance: true, accentHex: "#e85d3c", footprints: big, partner: "roads",
    description: "Trash burns in a glowing furnace hall, turning garbage into power under a tall stack.",
    searchAliases: ["incinerator", "waste to energy", "trash burning", "furnace", "power"],
    levelNames: ["Burn Barrel Shed", "Furnace House", "Incinerator Hall", "Twin Furnace Works", "Energy From Waste Campus"],
    styleNames: ["Brick Works", "Modern Steel", "Ski Slope Roof", "Rust Industrial", "Clean Glass"],
    growth: "A furnace shed grows into a hall with a glowing kiln, tall stack, trash bunker and conveyor.",
  } as InventionElement,
  {
    id: "plasma_gasifier", name: "Plasma Arc Gasifier", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 16, cost: 2100, waste: 620, power: 160, jobs: 44, needsMaintenance: true, accentHex: "#c69bff", footprints: big, partner: "roads",
    description: "Plasma torches hotter than the sun turn trash into gas and glassy slag.",
    searchAliases: ["plasma", "gasifier", "plasma arc", "futuristic", "waste"],
    levelNames: ["Torch Rig", "Plasma Cell", "Gasifier Tower", "Twin Arc Plant", "Plasma Citadel"],
    styleNames: ["Violet Plasma", "Cyan Plasma", "Solar Gold", "Emerald Arc", "Crimson Core"],
    growth: "A test torch becomes a tower of glowing plasma chambers, gas tanks and slag glass piles.",
  } as InventionElement,
  {
    id: "recycling_megafactory", name: "Recycling Megafactory", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 10, cost: 980, waste: 360, jobs: 90, income: 70, power: -14, needsMaintenance: true, accentHex: "#3fb26b", footprints: huge, partner: "roads",
    description: "Conveyors carry colorful recyclables past sorting stations into towering bale stacks.",
    searchAliases: ["recycling", "sorting", "materials recovery", "bales", "conveyor"],
    levelNames: ["Drop-Off Bins", "Sorting Shed", "Conveyor Hall", "Bale Yard", "Circular Economy Plant"],
    styleNames: ["Recycle Green", "Ocean Blue", "Sunny Yellow", "Warehouse Gray", "Rainbow"],
    growth: "Drop-off bins become a sorting hall with long conveyors, bale stacks, trucks and a rooftop garden.",
  } as InventionElement,
  {
    id: "biogas_digesters", name: "Biogas Digester Domes", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 9, cost: 640, waste: 200, power: 120, jobs: 24, needsMaintenance: true, accentHex: "#8fbf6a", footprints: wide, partner: "roads",
    description: "Egg-shaped digesters turn food scraps and manure into gas, with a flare burning off the extra.",
    searchAliases: ["biogas", "anaerobic digester", "compost", "methane", "eggs"],
    levelNames: ["Compost Tank", "Twin Digesters", "Egg Farm", "Gas Works", "Digester Park"],
    styleNames: ["Silver Eggs", "Green Domes", "Terracotta", "White Tanks", "Copper Eggs"],
    growth: "A compost tank becomes a row of egg-shaped digesters with gas domes, pipes and a flare.",
  } as InventionElement,
  {
    id: "trash_cube_press", name: "Trash Cube Press", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 8, cost: 520, waste: 260, jobs: 28, power: -10, nuisanceRadius: 2, needsMaintenance: true, accentHex: "#c9a33a", footprints: wide, partner: "roads",
    description: "A giant hydraulic press slams trash into neat cubes that are stacked in colorful towers.",
    searchAliases: ["compactor", "trash cube", "hydraulic press", "baler", "crusher"],
    levelNames: ["Can Crusher", "Cube Press", "Twin Press", "Cube Yard", "Cube Skyline"],
    styleNames: ["Hazard Yellow", "Machine Red", "Steel Blue", "Olive Drab", "Chrome"],
    growth: "A can crusher becomes a giant press whose cubes stack into a skyline of compacted trash.",
  } as InventionElement,
  {
    id: "pneumatic_trash_hub", name: "Pneumatic Trash Tube Hub", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 14, cost: 1250, waste: 380, jobs: 30, power: -22, needsMaintenance: true, accentHex: "#5ab6d6", footprints: mid, partner: "roads",
    description: "Glass vacuum tubes whisk trash capsules from across the city into a central collection hub.",
    searchAliases: ["vacuum tube", "pneumatic", "trash tube", "futurama", "collection"],
    levelNames: ["Inlet Kiosk", "Tube Station", "Suction Hall", "Tube Junction", "Vacuum Central"],
    styleNames: ["Glass and Steel", "Retro Copper", "White Future", "Industrial Orange", "Night Blue"],
    growth: "A tube inlet grows into a hub where more and more glass tubes loop in with capsules zooming through.",
  } as InventionElement,
  {
    id: "junkyard_crusher", name: "Junkyard Car Crusher", category: "power_waste", domain: "land", archetype: "waste_plant",
    stage: 6, cost: 340, waste: 160, jobs: 22, income: 30, nuisanceRadius: 3, accentHex: "#8a5a3c", footprints: wide, partner: "roads",
    description: "A magnet crane swings old cars into a crusher beside towering scrap piles.",
    searchAliases: ["junkyard", "scrapyard", "car crusher", "magnet crane", "scrap"],
    levelNames: ["Scrap Lot", "Wrecking Yard", "Crusher Yard", "Magnet Crane Yard", "Scrap Metal Empire"],
    styleNames: ["Rust", "Oil Black", "Tow Truck Yellow", "Faded Teal", "Chrome Junk"],
    growth: "A scrap lot gains a crusher, a magnet crane swinging cars and taller piles of flattened wrecks.",
  } as InventionElement,
];

export const INVENTION_ELEMENTS: InventionElement[] = [...TESLA_ELEMENTS, ...WONDER_ELEMENTS, ...WASTE_ELEMENTS];
export const INVENTION_IDS = INVENTION_ELEMENTS.map((def) => def.id);
/** Era art keeps these models and restyles their materials, like the skyline landmarks. */
export const INVENTION_STYLES = new Map<string, readonly string[]>(INVENTION_ELEMENTS.map((d) => [d.id, d.styleNames]));
/** Name of the Spaceport's fifth style. */
export const SPACEPORT_CATCH_STYLE = "Chopstick Catch Tower";
