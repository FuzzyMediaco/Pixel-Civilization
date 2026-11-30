// One shared description of the land and water brushes, their sizes and strengths, and the
// construction tools that live in Build → Works. Used by the sculpt bar, the quick ring and Build.
import type { InfrastructureTool, Material } from "./terrain";

export type LandKind = InfrastructureTool["kind"];

/** Brush sizes, in 0.25 m voxels of radius. S/M/L/XL are 1, 2, 4 and 8 tiles across; Fine is 1 m. */
export const BRUSH_SIZES = [
  { id: "fine", label: "Fine", radius: 2, metres: 1 },
  { id: "s", label: "S", radius: 8, metres: 4 },
  { id: "m", label: "M", radius: 16, metres: 8 },
  { id: "l", label: "L", radius: 32, metres: 16 },
  { id: "xl", label: "XL", radius: 64, metres: 32 },
] as const;
export type BrushSizeId = (typeof BRUSH_SIZES)[number]["id"];

export const BRUSH_STRENGTHS = [
  { id: 1, label: "Soft", value: 0.5 },
  { id: 2, label: "Medium", value: 1 },
  { id: 3, label: "Strong", value: 1.8 },
] as const;

export interface BrushSettings {
  size: BrushSizeId;
  strength: 1 | 2 | 3;
  material: Material;
  depth: "shallow" | "medium" | "deep";
}
export const DEFAULT_BRUSH: BrushSettings = { size: "m", strength: 2, material: "sand", depth: "medium" };

export const brushRadius = (b: Pick<BrushSettings, "size">) => (BRUSH_SIZES.find((s) => s.id === b.size) ?? BRUSH_SIZES[2]).radius;
export const brushMetres = (b: Pick<BrushSettings, "size">) => (BRUSH_SIZES.find((s) => s.id === b.size) ?? BRUSH_SIZES[2]).metres;
export const brushStrength = (b: Pick<BrushSettings, "strength">) => (BRUSH_STRENGTHS.find((s) => s.id === b.strength) ?? BRUSH_STRENGTHS[1]).value;
const DEPTH_M = { shallow: 0.75, medium: 1.5, deep: 3 } as const;

export interface LandTool {
  kind: LandKind;
  label: string;
  /** lucide icon name, resolved by the UI. */
  icon: string;
  hint: string;
  group: "main" | "shapes" | "water";
  /** Stamped once on a tap instead of painted (still paintable by dragging). */
  stamp?: boolean;
}

export const LAND_TOOLS: LandTool[] = [
  { kind: "raise", label: "Raise", icon: "ArrowUp", group: "main", hint: "Hold for a hill or drag to raise land" },
  { kind: "lower", label: "Lower", icon: "ArrowDown", group: "main", hint: "Hold or drag to dig land down" },
  { kind: "smooth", label: "Smooth", icon: "Waves", group: "main", hint: "Drag to soften slopes and ledges" },
  { kind: "flatten", label: "Flatten", icon: "Minus", group: "main", hint: "Drag to level the ground to where you started" },
  { kind: "paint", label: "Paint", icon: "Paintbrush", group: "main", hint: "Drag to paint the ground" },
  { kind: "mountain", label: "Mountain", icon: "MountainSnow", group: "shapes", stamp: true, hint: "Tap for a peak, drag for a ridge" },
  { kind: "hill", label: "Hill", icon: "CircleDot", group: "shapes", stamp: true, hint: "Tap for a hill, drag for rolling hills. Paint sand first for dunes." },
  { kind: "valley", label: "Valley", icon: "FoldVertical", group: "shapes", hint: "Drag to carve a green valley" },
  { kind: "canyon", label: "Canyon", icon: "Slash", group: "shapes", hint: "Drag to cut a rocky gorge" },
  { kind: "cliff", label: "Cliff", icon: "AlignVerticalJustifyEnd", group: "shapes", hint: "Drag to raise a crisp cliff" },
  { kind: "terrace", label: "Terrace", icon: "ChartNoAxesColumnIncreasing", group: "shapes", hint: "Drag across a slope to cut even steps" },
  { kind: "arch", label: "Arch", icon: "Rainbow", group: "shapes", stamp: true, hint: "Drag from one foot of the arch to the other" },
  { kind: "sharpen", label: "Roughen", icon: "Sparkles", group: "shapes", hint: "Drag to add rocky detail" },
  { kind: "peninsula", label: "Coast", icon: "LandPlot", group: "shapes", hint: "Drag from the shore to push land into the sea" },
  { kind: "pond", label: "Pond", icon: "Droplet", group: "water", stamp: true, hint: "Tap for a pond, drag to shape it" },
  { kind: "lake", label: "Lake", icon: "Droplets", group: "water", stamp: true, hint: "Tap for a lake, drag to shape it" },
  { kind: "river", label: "River", icon: "Spline", group: "water", hint: "Drag downhill to draw a river" },
  { kind: "canal", label: "Canal", icon: "Columns3", group: "water", hint: "Drag to cut a straight canal" },
  { kind: "bay", label: "Inlet", icon: "Waves", group: "water", hint: "Drag from the sea to open an inlet" },
  { kind: "spring", label: "Spring", icon: "Sparkle", group: "water", stamp: true, hint: "Tap a hillside to start a spring" },
];
export const landTool = (kind: LandKind) => LAND_TOOLS.find((t) => t.kind === kind);
export const isLandKind = (kind: LandKind) => LAND_TOOLS.some((t) => t.kind === kind);

/** The full tool a brush stroke uses for a land tool at the given settings. */
export function landToolFor(kind: LandKind, b: BrushSettings, extra: Partial<InfrastructureTool> = {}): InfrastructureTool {
  const radius = brushRadius(b);
  const strength = brushStrength(b);
  const base: InfrastructureTool = { kind, precision: "voxel", voxelRadius: radius, strength, live: true };
  switch (kind) {
    case "paint":
      return { ...base, material: b.material, ...extra };
    case "peninsula":
      return { ...base, material: "grass", height: 1, ...extra };
    case "pond": case "lake": case "river": case "canal": case "bay": case "spring":
      return { ...base, depth: DEPTH_M[b.depth], ...extra };
    case "mountain":
      return { ...base, height: 3, ...extra };
    case "hill":
      return { ...base, height: 1.5, ...extra };
    case "valley": case "canyon":
      return { ...base, height: 2, ...extra };
    case "cliff": case "terrace":
      return { ...base, height: 1.5, ...extra };
    default:
      return { ...base, height: 0.75, ...extra };
  }
}

export interface WorksTool {
  kind: LandKind;
  label: string;
  icon: string;
  desc: string;
}
/** Construction that used to live in Sculpt; now a category in Build. */
export const WORKS_TOOLS: WorksTool[] = [
  { kind: "bridge", label: "Bridge", icon: "Waypoints", desc: "Drag bank to bank" },
  { kind: "aqueduct", label: "Aqueduct", icon: "Landmark", desc: "Drag from a water source" },
  { kind: "street", label: "Road lanes", icon: "SlidersHorizontal", desc: "Drag along a road" },
  { kind: "interchange", label: "Junction", icon: "GitFork", desc: "Tap a highway" },
  { kind: "lock", label: "Canal lock", icon: "Lock", desc: "Tap a canal" },
  { kind: "dam", label: "Dam", icon: "Shield", desc: "Tap a river" },
  { kind: "erase", label: "Remove", icon: "Eraser", desc: "Drag over works" },
];
export const isWorksKind = (kind: LandKind) => WORKS_TOOLS.some((t) => t.kind === kind);

export function worksToolFor(kind: LandKind): InfrastructureTool {
  switch (kind) {
    case "bridge":
      return { kind, mode: "road", shape: "arch", height: 2, lift: "auto" };
    case "aqueduct":
      return { kind, style: 0, outlet: "auto", level: true };
    case "interchange":
      return { kind, layout: "diamond", orientation: 0, lanes: 2, signal: "auto", period: 12 };
    case "street":
      return { kind, lanes: 2, signal: "yield", period: 12 };
    case "lock":
      return { kind, gate: "open" };
    case "dam":
      return { kind, gate: "open", height: 1 };
    default:
      return { kind: "erase", eraseLayer: "works" };
  }
}

const KEY = "pixel_civ_brush_v1";
export function loadBrush(read: (k: string) => string | null): BrushSettings {
  try {
    const raw = JSON.parse(read(KEY) ?? "null");
    if (raw && BRUSH_SIZES.some((s) => s.id === raw.size)) return { ...DEFAULT_BRUSH, ...raw };
  } catch { /* first launch */ }
  return DEFAULT_BRUSH;
}
export const BRUSH_KEY = KEY;
