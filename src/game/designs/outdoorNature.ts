import type { Ctx } from "./kit";
import {
  bambooGrove, blueSpruce, cherryBlossom, coastalPalm, goldenAspen, japaneseMaple,
  joshuaTree, silverBirch, sugarMaple, weepingWillow,
} from "./outdoorNatureTrees";
import {
  agaveRosette, alpineWildflowers, cattailReeds, lavender, lupines, pricklyPear,
  saguaroCactus, sunflowers, swordFern, waterLilies,
} from "./outdoorNaturePlants";
import {
  alpineScree, basaltColumns, butterflyMeadow, driftwood, fallenLog, graniteTor,
  mossyBoulder, mushroomRing, rockCairn, seaStack,
} from "./outdoorNatureScenery";

interface OutdoorNatureDesign {
  build: (c: Ctx) => void;
  levels: readonly [string, string, string, string, string];
  variants: readonly [string, string, string, string];
}

export const outdoorNatureDesigns: Readonly<Record<string, OutdoorNatureDesign>> = {
  weeping_willow: {build: weepingWillow, levels: ["Young Weeper", "Cascading Crown", "Rooted Veil", "Sweeping Branches", "Mature Willow"],
    variants: ["River Lean", "Twin Weeper", "Umbrella Curtain", "Old Hollow"]},
  silver_birch: {build: silverBirch, levels: ["Pale Shoot", "Mottled Fork", "Open Sprays", "Airy Canopy", "Silver Specimen"],
    variants: ["Single Silver", "Twin Birch", "Grove Trio", "Windbent Birch"]},
  sugar_maple: {build: sugarMaple, levels: ["Young Crown", "Branch Forks", "Lobed Canopy", "Rooted Shade", "Mature Maple"],
    variants: ["Round Sugar Maple", "Forked Maple", "Autumn Fan", "Old Avenue Maple"]},
  japanese_maple: {build: japaneseMaple, levels: ["Fine Fork", "Layered Leaves", "Sculptural Form", "Laceleaf Crown", "Garden Specimen"],
    variants: ["Laceleaf Cascade", "Upright Red", "Multi-Stem Fan", "Twisted Bonsai"]},
  coastal_palm: {build: coastalPalm, levels: ["First Fronds", "Feathered Crown", "Coconut Crown", "Wind-Shaped Canopy", "Mature Palm"],
    variants: ["Leaning Palm", "Twin Palms", "Tall Coconut", "Windblown Palm"]},
  cherry_blossom: {build: cherryBlossom, levels: ["First Blossom", "Flowering Fork", "Bloom Canopy", "Petal Fall", "Full Flowering Tree"],
    variants: ["Single Vase", "Weeping Cherry", "Twin Blossom", "Old Park Cherry"]},
  blue_spruce: {build: blueSpruce, levels: ["Young Spire", "Layered Branches", "Conical Crown", "Mature Skirt", "Old Blue Spruce"],
    variants: ["Slim Spire", "Broad Spruce", "Twin Leader", "Wind-Sculpted Spruce"]},
  golden_aspen: {build: goldenAspen, levels: ["Pale Shoots", "Marked Bark", "Upright Crowns", "Quaking Leaves", "Mature Golden Aspen"],
    variants: ["Quaking Trio", "Single Column", "Leaning Grove", "Autumn Fan"]},
  joshua_tree: {build: joshuaTree, levels: ["Young Fork", "Sprouted Tips", "Spiked Rosettes", "Irregular Branches", "Ancient Joshua Tree"],
    variants: ["Y Fork", "Candelabra", "Wind Bent", "Multi-Stem"]},
  bamboo_grove: {build: bambooGrove, levels: ["Jointed Canes", "Side Sprays", "Young Shoots", "Arcing Canes", "Airy Grove"],
    variants: ["Golden Bamboo", "Dwarf Clump", "Black Bamboo", "Giant Culms"]},
  saguaro_cactus: {build: saguaroCactus, levels: ["Young Ribbed Stem", "Curved Arm", "Uneven Branches", "Branched Saguaro", "Old Giant"],
    variants: ["Classic Y", "Tall Sentinel", "Multi-Arm Candelabra", "Saguaro Cluster"]},
  prickly_pear: {build: pricklyPear, levels: ["First Pads", "Branching Paddles", "First Fruit", "Layered Cluster", "Fruiting Cactus"],
    variants: ["Low Mat", "Upright Paddle", "Round Bush", "Fruit-Heavy Cluster"]},
  agave_rosette: {build: agaveRosette, levels: ["Young Rosette", "Curving Tips", "Stiff Blades", "New Growth", "Mature Agave"],
    variants: ["Blue Agave", "Compact Rosette", "Curled Leaf", "Flowering Agave"]},
  sword_fern: {build: swordFern, levels: ["Small Fan", "Arching Fronds", "Layered Leaflets", "Feathered Crown", "Mature Fern"],
    variants: ["Upright Fan", "Cascade Fern", "Twin Crown", "Ground Spread"]},
  cattail_reeds: {build: cattailReeds, levels: ["Young Cattails", "Raised Seedheads", "Mixed Stalks", "Reed Pockets", "Mature Bank Stand"],
    variants: ["Tall Clump", "Low Fringe", "Twin Patches", "Windblown Reeds"]},
  lavender: {build: lavender, levels: ["First Flowers", "Raised Spikes", "Bloom Crown", "Offset Clump", "Fragrant Lavender"],
    variants: ["Rounded Mound", "Tall French Lavender", "Open Border", "Spreading Lavender"]},
  sunflowers: {build: sunflowers, levels: ["First Faces", "Angled Blooms", "Mature Flower Heads", "Staggered Group", "Tall Sunflowers"],
    variants: ["Single Giant", "Twin Tall", "Field Cluster", "Leaning Bouquet"]},
  lupines: {build: lupines, levels: ["First Spike", "Tapered Spires", "Mixed Bloom Stalks", "Dense Cluster", "Mature Garden Patch"],
    variants: ["Purple Towers", "Pink-Blue Cluster", "Low Wild Lupines", "Tall Border"]},
  alpine_wildflowers: {build: alpineWildflowers, levels: ["Natural Tufts", "Pebbles and Blooms", "Flower Pockets", "Alpine Mosaic", "Mature Meadow"],
    variants: ["Rock Crevice", "Cushion Plants", "Mixed Meadow", "Scree Fringe"]},
  water_lilies: {build: waterLilies, levels: ["First Floating Pads", "Varied Leaves", "Open Petals", "Spaced Blossoms", "Mature Lily Patch"],
    variants: ["Pink Pond", "White Star Lilies", "Small Pad Cluster", "Giant Lily"]},
  mossy_boulder: {build: mossyBoulder, levels: ["Young Erratic", "Layered Faces", "Mossed Cracks", "Companion Stones", "Sculpted Boulder"],
    variants: ["Round Glacial", "Split Boulder", "Half Buried", "Moss Ledge"]},
  granite_tor: {build: graniteTor, levels: ["Flat Slabs", "Offset Cap", "Weathered Crevices", "Uneven Outcrop", "Grand Granite Tor"],
    variants: ["Balanced Tor", "Split Tor", "Low Ledge", "Tall Weathered"]},
  basalt_columns: {build: basaltColumns, levels: ["Uneven Columns", "Hexagonal Caps", "Staggered Columns", "Jointed Ledges", "Dramatic Formation"],
    variants: ["Organ Pipes", "Stepped Fan", "Rift", "Low Causeway"]},
  sea_stack: {build: seaStack, levels: ["Coastal Spire", "Wave-Cut Base", "Eroded Face", "Weathered Companion", "Coastal Landmark"],
    variants: ["Needle Stack", "Split Stack", "Sea-Arch Fragment", "Broad Pillar"]},
  alpine_scree: {build: alpineScree, levels: ["Angular Rubble", "Graded Stones", "Irregular Fan", "Crevice Vegetation", "Layered Scree"],
    variants: ["Loose Fan", "Rockfall Strip", "Boulder Scree", "Moraine"]},
  fallen_log: {build: fallenLog, levels: ["Curved Trunk", "Exposed Rings", "Broken Limb", "Moss and Fungi", "Aged Fallen Tree"],
    variants: ["Fresh Break", "Moss Log", "Hollow Log", "Branching Log"]},
  driftwood: {build: driftwood, levels: ["Weathered Wood", "Bleached Grain", "Open Root Tangle", "Branch and Fragments", "Sculptural Driftwood"],
    variants: ["Twisted Root", "Long Branch", "Bleached Fork", "Tidal Tangle"]},
  mushroom_ring: {build: mushroomRing, levels: ["First Toadstools", "Curved Caps", "Open Ring", "Mixed Growth", "Fairy Ring"],
    variants: ["Red Toadstools", "Brown Forest Ring", "Chanterelle Cluster", "Mixed Miniatures"]},
  butterfly_meadow: {build: butterflyMeadow, levels: ["First Butterfly", "New Blooms", "Fluttering Paths", "Flower Islands", "Mature Meadow"],
    variants: ["Wildflower Ribbon", "Low Meadow", "Tall Pollinator Clump", "Open Glade"]},
  rock_cairn: {build: rockCairn, levels: ["First Three Stones", "Balancing Stone", "Trail Marker", "Tall Stack", "Sculptural Cairn"],
    variants: ["Flat Stack", "Rounded Cairn", "Twin Marker", "Tall Balancing"]},
};
