import type { GameMode } from "./catalog";
import type { NavSheet } from "../components/BottomNav";

export type TutorialEventKind =
  | "open_build"
  | "place_item"
  | "select_element"
  | "open_inspector"
  | "open_layers"
  | "pick_layer"
  | "open_city"
  | "open_transit"
  | "open_more"
  | "open_sculpt"
  | "place_road"
  | "place_home"
  | "place_job"
  | "place_utility";

export interface TutorialStep {
  id: string;
  title: string;
  body: string;
  demoHint: string;
  /** Which bottom navigation buttons are revealed at this step. */
  visibleNav: NavSheet[];
  /** Whether the top HUD status bar is revealed at this step. */
  showHud: boolean;
  /** Which menu button (if any) pulses with a focus ring until opened. */
  highlightNav?: NavSheet;
  /** Event kinds that satisfy this step's interactive demo. Empty = a read-and-continue step. */
  completeOn: TutorialEventKind[];
}

export const MODE_TUTORIAL_LABELS: Record<GameMode, string> = {
  god: "God Mode",
  real: "Real Mode",
  survival: "Survival Mode",
  idle: "Idle Mode",
  manager: "Manager Mode",
};

export const TUTORIAL_FLOWS: Record<GameMode, TutorialStep[]> = {
  god: [
    {
      id: "god-build",
      title: "Build freely at any level",
      body: "In God mode every stage, landmark, and level is unlocked for free. Tap Build below, pick an element, choose its level in the placement bar, and place it on the island.",
      demoHint: "Demo: Open Build and place any element on the island",
      visibleNav: ["build"],
      showHud: false,
      highlightNav: "build",
      completeOn: ["place_item"],
    },
    {
      id: "god-select",
      title: "Floating Selection Ring",
      body: "Tap any placed structure to bloom its circular ring right around it. Rotate, swap visual styles, upgrade, undo, or tap ••• for site overrides.",
      demoHint: "Demo: Tap a placed element on the island",
      visibleNav: ["build"],
      showHud: false,
      completeOn: ["select_element", "open_inspector"],
    },
    {
      id: "god-layers",
      title: "Inspect with Map Layers",
      body: "Open City → Layers to see power, water, land value, traffic, fire, or police coverage across your island.",
      demoHint: "Demo: Open City → Layers and pick any overlay",
      visibleNav: ["build", "city"],
      showHud: false,
      highlightNav: "city",
      completeOn: ["pick_layer"],
    },
    {
      id: "god-city",
      title: "City Dashboard & Sandbox Values",
      body: "Your top status bar is now visible. Open City to inspect People, Money, and Goals or hold economic values steady in God mode.",
      demoHint: "Demo: Open the City menu",
      visibleNav: ["build", "city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_city"],
    },
    {
      id: "god-transit",
      title: "Transit, Ferries & Railways",
      body: "Transit lives right inside City! Open City and tap the Transit tab to inspect bus lines, dispatch boats across water, or manage rail corridors.",
      demoHint: "Demo: Open City → Transit",
      visibleNav: ["build", "works", "city", "sculpt"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_transit"],
    },
    {
      id: "god-more",
      title: "Weather, Time, Crime & 3D Atlas",
      body: "Open More (…) for weather, time, and crime controls in View. Choose Tutorial → Handbook to explore the 3D Atlas, or open PixBuilder from More.",
      demoHint: "Demo: Open More (…) to finish the God mode tour",
      visibleNav: ["build", "works", "city", "sculpt", "more"],
      showHud: true,
      highlightNav: "more",
      completeOn: ["open_more"],
    },
  ],
  real: [
    {
      id: "real-welcome",
      title: "Welcome to your island",
      body: "You're the planner. Grow a village into a city by giving people homes, jobs, food and power. The bar up top shows people, happiness, treasury and power. We'll unlock each menu as you need it.",
      demoHint: "Tap Let's go to start building",
      visibleNav: [],
      showHud: true,
      completeOn: [],
    },
    {
      id: "real-open-build",
      title: "Open Build",
      body: "Build holds roads, buildings, and other elements. It just appeared at the bottom of the screen.",
      demoHint: "Tap Build",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["open_build"],
    },
    {
      id: "real-road",
      title: "Lay a road",
      body: "Everything needs a road to work. Pick Roads, then drag across the grass to draw a street.",
      demoHint: "Draw a road",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["place_road"],
    },
    {
      id: "real-home",
      title: "Add homes",
      body: "Tap × to leave road placement if it is still open. Then open Build, pick House, and tap the grass right beside the road. Residents move in once a home touches a road.",
      demoHint: "Place a house beside the road",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["place_home"],
    },
    {
      id: "real-jobs",
      title: "Give them jobs and food",
      body: "Open Build and place a Grocery Store, Shops, or a Farm on the road. Businesses give people jobs and pay taxes into your treasury.",
      demoHint: "Place a shop, grocery or farm",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["place_job"],
    },
    {
      id: "real-utility",
      title: "Turn on power and water",
      body: "Homes and shops need power. Open Build, choose the Power category, and place Solar Panels near your street. The power number up top turns on.",
      demoHint: "Build → ⚡ Power → Solar Panels",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["place_utility"],
    },
    {
      id: "real-select",
      title: "Tap a building",
      body: "Tap anything you built. Its ring lets you upgrade it, change its look, rotate it, move it or see what it needs.",
      demoHint: "Tap one of your buildings",
      visibleNav: ["build"],
      showHud: true,
      completeOn: ["select_element", "open_inspector"],
    },
    {
      id: "real-city",
      title: "City: your to-do list",
      body: "City just unlocked. Issues tells you what your people need next, Money sets taxes, and Goals shows how to reach the next stage.",
      demoHint: "Open City",
      visibleNav: ["build", "city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_city"],
    },
    {
      id: "real-layers",
      title: "See the invisible",
      body: "Open City → Layers to find overlays for power, water, traffic, and land value.",
      demoHint: "Open City → Layers and pick an overlay",
      visibleNav: ["build", "city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["pick_layer"],
    },
    {
      id: "real-sculpt",
      title: "Shape the land",
      body: "Hold Raise to build a hill. When Shapes unlock, tap Mountain for a peak or drag for a ridge. Use two fingers to move the camera without changing the ground. Use Works on the bottom bar for bridges and aqueducts.",
      demoHint: "Open Sculpt",
      visibleNav: ["build", "works", "city", "sculpt"],
      showHud: true,
      highlightNav: "sculpt",
      completeOn: ["open_sculpt"],
    },
    {
      id: "real-more",
      title: "Everything else lives in More",
      body: "Open More for Saves, PixBuilder, and the Island Store. Find time periods in Settings. Choose Tutorial to replay this tour or open the Handbook and Atlas.",
      demoHint: "Open More to finish",
      visibleNav: ["build", "works", "city", "sculpt", "more"],
      showHud: true,
      highlightNav: "more",
      completeOn: ["open_more"],
    },
  ],
  survival: [
    {
      id: "surv-build",
      title: "Build Resilient Essentials",
      body: "Track happiness and population. Roads, homes and public services use your construction budget. Businesses are free to open and create jobs and tax revenue. Place a road or home to begin.",
      demoHint: "Demo: Open Build and place an element on the island",
      visibleNav: ["build"],
      showHud: true,
      highlightNav: "build",
      completeOn: ["place_item"],
    },
    {
      id: "surv-select",
      title: "Direct Repair & Emergency Ring",
      body: "Tap a building marked for maintenance to service it for free. Fires need a fire crew, which you can dispatch from the Selection Ring.",
      demoHint: "Demo: Tap a placed building on the island",
      visibleNav: ["build"],
      showHud: true,
      completeOn: ["select_element", "open_inspector"],
    },
    {
      id: "surv-city",
      title: "Shortages, Auto-Maintain & Safety",
      body: "Open City to see what is limiting growth, check the next maintenance deadline and choose free auto-maintenance for essential utilities or all buildings.",
      demoHint: "Demo: Open the City menu",
      visibleNav: ["build", "city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_city"],
    },
    {
      id: "surv-layers",
      title: "Audit Fire & Utility Coverage",
      body: "Open City → Layers and switch on Fire or Power coverage to check for gaps.",
      demoHint: "Demo: Open City → Layers and pick a coverage layer",
      visibleNav: ["build", "city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["pick_layer"],
    },
    {
      id: "surv-transit",
      title: "Keep Emergency Corridors Open",
      body: "Fire crews, police, and food deliveries all travel connected routes. Open City → Transit to inspect active lines.",
      demoHint: "Demo: Open City → Transit",
      visibleNav: ["build", "works", "city", "sculpt"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_transit"],
    },
    {
      id: "surv-more",
      title: "Defense, Saves & Tutorial Controls",
      body: "Open More (…) to monitor Defense in View, back up your run in Saves, or replay this tour from Tutorial.",
      demoHint: "Demo: Open More (…) to complete the Survival tour",
      visibleNav: ["build", "works", "city", "sculpt", "more"],
      showHud: true,
      highlightNav: "more",
      completeOn: ["open_more"],
    },
  ],
  idle: [
    {
      id: "idle-watch",
      title: "Watch Your Island Grow Automatically",
      body: "In Idle mode, the algorithmic city planner lays connected roads, bridges, homes, utilities, shops, safety bases, and landmarks from Stage 1 to Stage 100 while you watch.",
      demoHint: "Demo: Tap any placed structure on the island to inspect its live stats",
      visibleNav: ["city"],
      showHud: true,
      completeOn: ["select_element", "open_inspector"],
    },
    {
      id: "idle-layers",
      title: "Inspect Live Overlays",
      body: "You stay completely hands-off while watching, panning, orbiting, and zooming. Open City → Layers to watch Power, Water, Traffic, and Safety coverage expand in real time.",
      demoHint: "Demo: Open City → Layers and choose any map overlay",
      visibleNav: ["city"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["pick_layer"],
    },
    {
      id: "idle-city",
      title: "Track Growth & Milestones",
      body: "Open City to track population, treasury, supply vs demand, and stage advancement as your autonomous civilization matures.",
      demoHint: "Demo: Open the City menu",
      visibleNav: ["city", "sculpt"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_city"],
    },
    {
      id: "idle-more",
      title: "Switch Modes, Atlas & Pix Advisor",
      body: "Open More (…) to switch to Manager or God mode, or ask Pix for live analysis. Choose Tutorial → Handbook for the 3D Atlas and Playbook.",
      demoHint: "Demo: Open More (…) to finish the Idle mode tour",
      visibleNav: ["city", "sculpt", "more"],
      showHud: true,
      highlightNav: "more",
      completeOn: ["open_more"],
    },
  ],
  manager: [
    {
      id: "mgr-decide",
      title: "Lead Through Executive Decisions",
      body: "In Manager mode, the algorithmic planner builds roads and districts automatically, then brings you Yes/No and multi-option briefs for key sites, shortages, and projects.",
      demoHint: "Demo: Tap any building on the island to inspect it or swap its visual style",
      visibleNav: ["city"],
      showHud: true,
      completeOn: ["select_element", "open_inspector"],
    },
    {
      id: "mgr-city",
      title: "Monitor Reserves Before You Say Yes",
      body: "Open City to inspect treasury, food, power, and safety needs so you can pick the smartest option on each briefing card.",
      demoHint: "Demo: Open the City menu",
      visibleNav: ["city", "sculpt"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["open_city"],
    },
    {
      id: "mgr-layers",
      title: "Audit Coverage Across Districts",
      body: "Open City → Layers to see where the planner should focus fire, police, water, or transit next.",
      demoHint: "Demo: Open City → Layers and pick an overlay",
      visibleNav: ["city", "sculpt"],
      showHud: true,
      highlightNav: "city",
      completeOn: ["pick_layer"],
    },
    {
      id: "mgr-more",
      title: "Playbook, Saves & PixBuilder",
      body: "Open More (…) to save your campaign or consult Pix for strategic advice. Choose Tutorial → Handbook for the Manager Playbook.",
      demoHint: "Demo: Open More (…) to finish the Manager mode tour",
      visibleNav: ["city", "sculpt", "more"],
      showHud: true,
      highlightNav: "more",
      completeOn: ["open_more"],
    },
  ],
};

/** Extra tutorial events a placed element satisfies (roads, homes, jobs, utilities). */
export function placementEvents(def: { isRoadNetwork?: boolean; popBase?: number; jobs?: number; food?: number; power?: number; water?: number } | null | undefined): TutorialEventKind[] {
  const out: TutorialEventKind[] = ["place_item"];
  if (!def) return out;
  if (def.isRoadNetwork) out.push("place_road");
  if ((def.popBase ?? 0) > 0) out.push("place_home");
  if (((def.jobs ?? 0) > 0 || (def.food ?? 0) > 0) && !((def.popBase ?? 0) > 0)) out.push("place_job");
  if ((def.power ?? 0) > 0 || (def.water ?? 0) > 0) out.push("place_utility");
  return out;
}
