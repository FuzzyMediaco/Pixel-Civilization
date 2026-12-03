import { OUTDOOR_ELEMENTS, plantSpacing } from "../outdoorCatalog";
import { aFrameCabin } from "./aFrameCabin";
import { outdoorNatureDesigns } from "./outdoorNature";
import { defineDesigns, type DesignEntry } from "./registry";
import { gardenGazebo, logCabin, stargazingDeck, stoneBothy } from "./trailCabins";
import { campfireDesign, campTent, leanToShelter, picnicTable, trailHammock, woodlandCampsite } from "./trailCamps";
import { trailFootbridgeDesigns } from "./trailFootbridges";
import { bearBox, campCookstation, campOuthouse, campWaterPump, firewoodRack, trailheadKiosk } from "./trailSupplies";
import type { Ctx } from "./kit";

const shelterDesigns: Readonly<Record<string, (c: Ctx) => void>> = {
  log_cabin: logCabin,
  a_frame_cabin: aFrameCabin,
  stone_bothy: stoneBothy,
  garden_gazebo: gardenGazebo,
  stargazing_deck: stargazingDeck,
  camp_tent: campTent,
  woodland_campsite: woodlandCampsite,
  campfire: campfireDesign,
  picnic_table: picnicTable,
  lean_to_shelter: leanToShelter,
  hammock: trailHammock,
  trailhead_kiosk: trailheadKiosk,
  camp_cookstation: campCookstation,
  camp_water_pump: campWaterPump,
  camp_outhouse: campOuthouse,
  bear_box: bearBox,
  firewood_rack: firewoodRack,
};

const trailLevels: Readonly<Record<string, readonly string[]>> = {
  log_footbridge: ["Log Crossing", "Rough Treads", "Cross Ties", "Trail Rail", "Notched Span"],
  stone_footbridge: ["Masonry Span", "Dressed Arch", "Stone Parapet", "Buttressed Banks", "Finished Crossing"],
  rope_footbridge: ["Slat Crossing", "Hand Lines", "Cross Lashings", "Braced Anchors", "Finished Rigging"],
  plank_footbridge: ["Plank Deck", "Cross Braces", "Guardrail Span", "Pile Bents", "Finished Boardwalk"],
  stepping_stone_bridge: ["First Steps", "Staggered Stones", "Linked Crossing", "Broad Steps", "Weathered Stone Chain"],
  log_cabin: ["Log Room", "Covered Porch", "Hearth and Chimney", "Sleeping Loft", "Trail Lodge"],
  a_frame_cabin: ["Timber Frame", "Glazed Front", "Daylit Loft", "Trail Annex", "Mountain Retreat"],
  stone_bothy: ["Stone Refuge", "Hearth and Threshold", "Window Recess", "Windbreak", "Weathered Bothy"],
  garden_gazebo: ["Open Pavilion", "Shaded Seat", "Braced Eaves", "Crowned Pavilion", "Lantern Garden"],
  stargazing_deck: ["Telescope", "Observer's Seat", "Lookout", "Second Station", "Night Lookout"],
  camp_tent: ["Canvas Shelter", "Rolled Entrance", "Guy Lines", "Vestibule", "Outfitted Camp"],
  woodland_campsite: ["Shelter and Fire", "Picnic Clearing", "Two Shelters", "Woodland Camp", "Lamp-Lit Site"],
  campfire: ["First Embers", "Layered Flame", "Fitted Hearth", "Fireside Seats", "Night Hearth"],
  picnic_table: ["Small Table", "Braced Seating", "Group Table", "Picnic Spread", "Outfitted Table"],
  lean_to_shelter: ["Open Roof", "Braced Bench", "Windward Shelter", "Trail Porch", "Outfitted Shelter"],
  hammock: ["Hanging Sling", "Lashed Sling", "Wide Weave", "Braced Rest", "Outfitted Retreat"],
  trailhead_kiosk: ["Route Map", "Weather Cover", "Trail Signs", "Rest Bench", "Lit Trailhead"],
  camp_cookstation: ["Working Grill", "Grate and Tools", "Stove and Shelf", "Prep Bench", "Camp Kitchen"],
  camp_water_pump: ["Pump and Spout", "Working Lever", "Catch Basin", "Drained Approach", "Fitted Water Point"],
  camp_outhouse: ["Trail Washroom", "Vent Stack", "Trim and Threshold", "Private Approach", "Covered Entry"],
  bear_box: ["Food Locker", "Secure Handles", "Hinged Lid", "Loading Shelf", "Fitted Locker"],
  firewood_rack: ["Dry Stack", "Braced Stack", "Weather Cover", "Drying Bay", "Split-Log Store"],
};

const designs: Record<string, DesignEntry> = {};
for (const def of OUTDOOR_ELEMENTS) {
  const span = def.baseSpan ?? [1, 1];
  const natural = outdoorNatureDesigns[def.id];
  const build = natural?.build ?? trailFootbridgeDesigns[def.id] ?? shelterDesigns[def.id];
  const levels = natural?.levels ?? trailLevels[def.id];
  if (!build || !levels) throw new Error(`Missing outdoor art for ${def.id}`);
  designs[def.id] = {
    footprints: [span, span, span, span, span],
    levels,
    growth: plantSpacing(def.id) !== undefined ? "Grows into a fuller specimen with more shoots, foliage, or blooms." : def.description,
    build,
  };
}
defineDesigns(designs);
