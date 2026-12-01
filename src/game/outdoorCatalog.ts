import type { CivElementDef, PlacementDomain, VoxelArchetype } from "./catalog";

type PlantArchetype = "tree_broadleaf" | "tree_conifer" | "shrub_flora";
function plant(id: string, name: string, description: string, accentHex: string, spacing: number,
  stage = 8, archetype: PlantArchetype = "shrub_flora", domain: PlacementDomain = "land") {
  return {id, name, description, accentHex, spacing, stage, archetype, domain,
    category: "nature_terrain", cost: spacing >= 8 ? 16 : 6, passiveNature: true, recreation: 3} satisfies CivElementDef & {spacing: number};
}

const trees = [
  plant("weeping_willow", "Weeping Willow", "Drooping green curtains on a leaning waterside tree.", "#79a554", 12, 12, "tree_broadleaf"),
  plant("silver_birch", "Silver Birch", "White bark and a light crown of small leaves.", "#dde7b5", 9, 8, "tree_broadleaf"),
  plant("sugar_maple", "Sugar Maple", "Broad, lobed canopy with spring and autumn colors.", "#bf6540", 12, 9, "tree_broadleaf"),
  plant("japanese_maple", "Japanese Maple", "A low, spreading maple with finely cut foliage.", "#aa4840", 8, 10, "tree_broadleaf"),
  plant("coastal_palm", "Coastal Palm", "A bent trunk topped with long, segmented fronds.", "#63a76a", 10, 12, "tree_broadleaf"),
];
const groves = [
  plant("cherry_blossom", "Cherry Blossom", "Pink and white blossoms on a forked trunk.", "#e7a3b5", 10, 10, "tree_broadleaf"),
  plant("blue_spruce", "Blue Spruce", "A compact conifer with cool blue-green needles.", "#548d88", 9, 11, "tree_conifer"),
  plant("golden_aspen", "Golden Aspen", "Slender white stems with upright gold crowns.", "#e6b44b", 9, 11, "tree_broadleaf"),
  plant("joshua_tree", "Joshua Tree", "Forked desert branches tipped with spiky rosettes.", "#788650", 10, 13, "tree_broadleaf"),
  plant("bamboo_grove", "Bamboo", "Jointed green canes with sprays of narrow leaves.", "#83a457", 7, 9),
];
const groundPlants = [
  plant("saguaro_cactus", "Saguaro", "Upright desert cactus with rounded side arms.", "#669161", 8, 12),
  plant("prickly_pear", "Prickly Pear", "Overlapping cactus pads edged with bright fruit.", "#829857", 6, 11),
  plant("agave_rosette", "Agave", "A low, blue-green rosette of tapered leaves.", "#5e9a91", 6, 10),
  plant("sword_fern", "Sword Fern", "An arching fan of six pointed green fronds.", "#589347", 5, 8),
  plant("cattail_reeds", "Cattails", "Tall reeds with dark seed heads for the shallows.", "#948257", 5, 9, "shrub_flora", "any"),
];
const flowers = [
  plant("lavender", "Lavender", "Silvery bushes topped by lavender flower spikes.", "#9a85b9", 5, 7),
  plant("sunflowers", "Sunflowers", "Tall golden flowers on sturdy, leafy stems.", "#e6b744", 5, 7),
  plant("lupines", "Lupines", "Tall purple and pink flower spires above palmate leaves.", "#806caf", 5, 8),
  plant("alpine_wildflowers", "Alpine Wildflowers", "Low blue, white, and gold blooms for mountain slopes.", "#7b9bbd", 4, 8),
  plant("water_lilies", "Water Lilies", "Floating green pads with open pink and white flowers.", "#a3b87a", 6, 8, "shrub_flora", "water"),
];

export const OUTDOOR_PLANTS = [...trees, ...groves, ...groundPlants, ...flowers];

function outdoor(id: string, name: string, description: string, stage: number, cost: number, accentHex: string,
  archetype: VoxelArchetype = "park_green", domain: PlacementDomain = "land", baseSpan: [number, number] = [1, 1]) {
  return {id, name, description, stage, cost, accentHex, archetype, domain, baseSpan,
    category: "nature_terrain", passiveNature: true, recreation: 6} satisfies CivElementDef;
}

const rocks = [
  outdoor("mossy_boulder", "Mossy Boulder", "A rounded glacial boulder with a soft moss cap.", 7, 14, "#799565"),
  outdoor("granite_tor", "Granite Tor", "Flat slabs of weathered granite stacked into a low outcrop.", 9, 26, "#9c8d7e"),
  outdoor("basalt_columns", "Basalt Columns", "A stepped cluster of dark, six-sided basalt pillars.", 13, 35, "#666970"),
  outdoor("sea_stack", "Sea Stack", "A weathered rock spire for shoals and the open coast.", 13, 35, "#8a867c", "park_green", "any"),
  outdoor("alpine_scree", "Alpine Scree", "A loose fan of angular stones and little alpine plants.", 11, 16, "#afaaa4"),
];
const forestFloor = [
  outdoor("fallen_log", "Fallen Log", "A split woodland log with exposed rings and fungi.", 7, 12, "#886044"),
  outdoor("driftwood", "Driftwood", "Bleached branching wood for a beach or river bank.", 8, 12, "#b79b74"),
  outdoor("mushroom_ring", "Mushroom Ring", "Toadstools of several sizes in an open woodland ring.", 8, 16, "#af664a"),
  outdoor("butterfly_meadow", "Butterfly Meadow", "A flowering patch with small butterflies over the blooms.", 9, 22, "#ad86ad"),
  outdoor("rock_cairn", "Rock Cairn", "A stack of hand-sized stones to mark a trail junction.", 7, 9, "#91928b"),
];
const bridges = [
  outdoor("log_footbridge", "Log Footbridge", "Two peeled logs with a rough timber tread.", 8, 36, "#99724c", "bridge_span", "any"),
  outdoor("stone_footbridge", "Stone Footbridge", "A low, tiled stone span with a rounded arch.", 11, 65, "#a3a29a", "bridge_span", "any"),
  outdoor("rope_footbridge", "Rope Footbridge", "A suspended slat deck with rope handrails and timber posts.", 10, 54, "#a58250", "bridge_span", "any"),
  outdoor("plank_footbridge", "Plank Footbridge", "A narrow boardwalk crossing on driven timber piles.", 8, 42, "#a47f52", "bridge_span", "any"),
  outdoor("stepping_stone_bridge", "Stepping Stones", "A chain of flat stones with small gaps between them.", 7, 24, "#98958e", "bridge_span", "any"),
];
const cabins = [
  outdoor("log_cabin", "Log Cabin", "A notched-log cabin with a deep porch and chimney.", 9, 155, "#9d6544"),
  outdoor("a_frame_cabin", "A-Frame Cabin", "A steep timber A-frame with a tall glazed front.", 10, 175, "#668786"),
  outdoor("stone_bothy", "Stone Bothy", "A low mountain refuge with dry stone walls and a slate roof.", 10, 165, "#929183"),
  outdoor("garden_gazebo", "Gazebo", "An open-sided pavilion with a shaded seat and a tiered roof.", 8, 72, "#5d8b7e"),
  outdoor("stargazing_deck", "Stargazing Deck", "A timber viewing platform with a telescope and bench.", 12, 92, "#626b88"),
];
const camps = [
  outdoor("camp_tent", "Camping Tent", "A pitched tent with guy lines and a rolled-open entrance.", 6, 28, "#798d65"),
  outdoor("woodland_campsite", "Woodland Campsite", "Tents, a picnic table, and a central fire ring beneath the trees.", 9, 120, "#af8857", "park_green", "land", [2, 2]),
  outdoor("campfire", "Campfire", "A glowing hearth of split logs inside a stone ring.", 6, 18, "#ea8544"),
  outdoor("picnic_table", "Picnic Table", "A slatted timber table with two built-in benches.", 6, 22, "#ae845b"),
  outdoor("lean_to_shelter", "Lean-To Shelter", "An open trail shelter with a single sloping roof.", 7, 39, "#8c7553"),
  outdoor("hammock", "Hammock", "A low fabric sling between a pair of timber posts.", 7, 25, "#c38a70"),
];
const supplies = [
  outdoor("trailhead_kiosk", "Trailhead Kiosk", "A shingled noticeboard with a route map and waymarkers.", 7, 31, "#708f78"),
  outdoor("camp_cookstation", "Camp Cook Station", "A cast-iron grill and timber food preparation counter.", 8, 42, "#7a7e75"),
  outdoor("camp_water_pump", "Camp Water Pump", "A hand-operated pump on a small stone apron.", 8, 38, "#568780"),
  outdoor("camp_outhouse", "Camp Outhouse", "A compact cedar washroom with a vent and ridge roof.", 7, 38, "#a87e5a"),
  outdoor("bear_box", "Bear Box", "A steel food locker with latches, feet, and a timber shelf.", 8, 25, "#7e857d"),
  outdoor("firewood_rack", "Firewood Rack", "Stacked split logs beneath a small weather roof.", 6, 21, "#916845"),
];

export const OUTDOOR_ELEMENTS: readonly CivElementDef[] = [...OUTDOOR_PLANTS, ...rocks, ...forestFloor, ...bridges, ...cabins, ...camps, ...supplies];
export const OUTDOOR_IDS: ReadonlySet<string> = new Set(OUTDOOR_ELEMENTS.map(def => def.id));
export const FOOTBRIDGE_IDS: ReadonlySet<string> = new Set(bridges.map(def => def.id));
export const CAMPING_IDS: ReadonlySet<string> = new Set([...bridges, ...cabins, ...camps, ...supplies].map(def => def.id));

export const OUTDOOR_SHELVES = [
  ["Deciduous & Coastal Trees", trees],
  ["Grove Trees & Bamboo", groves],
  ["Ferns, Cacti & Reeds", groundPlants],
  ["Flowers & Lilies", flowers],
  ["Rocks & Coast", rocks],
  ["Forest Floor", forestFloor],
  ["Small Footbridges", bridges],
  ["Cabins & Pavilions", cabins],
  ["Camping", camps],
  ["Camp Facilities", supplies],
] as const;

/** Spacing is measured in quarter-metre columns. The brush also supports existing trees and plants. */
const BRUSH_SPACING = new Map<string, number>([
  ...OUTDOOR_PLANTS.map(({id, spacing}) => [id, spacing] as const),
  ["trees", 12], ["pine_trees", 10], ["redwood_trees", 14], ["plants", 5], ["shrubs", 7], ["bushes", 7], ["tubbleweeds", 5],
]);
export const BRUSH_PLANT_IDS = [...BRUSH_SPACING.keys()];
export const plantSpacing = (id: string) => BRUSH_SPACING.get(id);
