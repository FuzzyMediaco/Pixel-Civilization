import type { EraKey } from "./eraStyles";
import { productionPeriod } from "./periods";

const finishes = [
  [0xd9c292, 0xad9270, 0xf2dbad], // travertine
  [0x91939b, 0x616670, 0xc5c7cc], // granite
  [0xc27d61, 0x984e41, 0xf6d9a6], // alternating brick and pale voussoirs
  [0x939781, 0x657660, 0x517447], // weathered stone and climbing moss
] as const;

export const AQUEDUCT_STONES = ["Limestone", "Granite", "Sandstone", "Mossy stone"].map((label, id) => ({
  id, label, hex: "#" + finishes[id][0].toString(16).padStart(6, "0"),
}));

function mixStone(a: number, b: number, weight: number) {
  let rgb = 0;
  for (const shift of [16, 8, 0]) {
    const x = (a >> shift) & 255, y = (b >> shift) & 255;
    rgb |= Math.round(x + (y - x) * weight) << shift;
  }
  return rgb;
}

export function aqueductPalette(style: number, materials?: readonly number[]) {
  const [stone, trim, accent] = finishes[style] ?? finishes[0];
  return materials?.length ? {
    stone: mixStone(stone, materials[0], 0.5), trim: mixStone(trim, materials[1], 0.55),
    accent: mixStone(accent, materials[2], 0.24),
  } : { stone, trim, accent };
}

const palettes = new Map<string, ReturnType<typeof aqueductPalette>>();
export function aqueductEraPalette(era: EraKey, style: number) {
  const key = `${era}/${style}`;
  let palette = palettes.get(key);
  if (!palette) {
    const materials = era === "rome-forum" ? [0xffedc9, 0xa47b57, 0xc67f56]
      : era === "original" ? undefined : productionPeriod(era).materials.map(hex => Number.parseInt(hex.slice(1), 16));
    palette = aqueductPalette(style, materials);
    palettes.set(key, palette);
  }
  return palette;
}

export interface AqueductBay {
  x: number;
  z: number;
  ground: number;
  height: number;
  ports: number;
  /** Absolute neighboring channel heights and levels in N/E/S/W order. */
  heights: readonly (number | undefined)[];
  neighborLevels?: readonly (number | undefined)[];
  level: number;
  style: number;
  palette: ReturnType<typeof aqueductPalette>;
  wet: boolean;
  /** Required underside height across road columns beneath the structural stone. */
  roadOpening?: (x: number, z: number, width: number, depth: number) => number;
  /** Transverse cap and outboard legs when the aqueduct runs along the street. */
  roadPortal?: { axis: "x" | "z"; low: number; high: number; lowGround: number; highGround: number; underside: number };
}
export interface AqueductBoxes {
  box(x: number, y: number, z: number, width: number, height: number, depth: number, color: number): void;
}

const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const breadths = [0.55, 0.70, 0.81, 0.94, 1.08]; // half-width of the water channel and rims, in world metres
const parapet = 0.16;

/** A four-metre bay shared by the placed route, picking, its ghost and the Atlas.
 * The saved waterline stays fixed. The arches adjust to the ground beneath it. */
export function buildAqueductBay(out: AqueductBoxes, bay: AqueductBay) {
  const { x, z, height, ground, ports, style, palette, wet } = bay;
  const { stone, trim, accent } = palette;
  const level = Math.max(1, Math.min(5, Math.round(bay.level) || 1));
  const half = breadths[level - 1];
  const water = 0x54b6c8;
  const bed = 0.30;
  const curb = level === 1 ? 0.22 : 0.32;
  const rise = Math.max(0.25, height - bed - ground);
  // High runs have full rows of arcades. Low runs keep a clear opening under the channel.
  const rows = Math.min(level === 5 ? 3 : level >= 3 ? 2 : 1, 1 + Math.floor(Math.max(0, rise - 1.6) / 0.85));
  const lowerFraction = Math.min(1, Math.max(1 / rows, 1.6 / rise));
  const upperFraction = rows > 1 ? (1 - lowerFraction) / (rows - 1) : 0;
  const width = half * 2;
  const portCount = dirs.reduce((count, _, side) => count + Number(Boolean(ports & (1 << side))), 0);
  out.box(x - half, height - bed, z - half, width, bed, width, trim);
  out.box(x - half + parapet, height, z - half + parapet, width - 2 * parapet, 0.07, width - 2 * parapet, wet ? water : stone);
  const support: AqueductBoxes["box"] = (bx, by, bz, w, h, d, color) => {
    const bottom = Math.max(by, bay.roadOpening?.(bx, bz, w, d) ?? -Infinity);
    if (bottom < by + h) out.box(bx, bottom, bz, w, bottom === by ? h : by+h-bottom, d, color);
  };
  if (portCount < 2) {
    const foot = 0.58 + level * 0.07;
    support(x - foot / 2, ground, z - foot / 2, foot, rise, foot, stone);
    support(x - foot * 0.68, ground, z - foot * 0.68, foot * 1.36, 0.2, foot * 1.36, trim);
  }
  const portal = bay.roadPortal;
  if (portal) {
    const {axis, low, high, lowGround, highGround, underside} = portal;
    const crossbeam = (start: number, y: number, across: number, thick: number, along: number, color: number) => {
      if (axis === "x") out.box(x-along/2, y, start, along, thick, across, color);
      else out.box(start, y, z-along/2, across, thick, along, color);
    };
    for (const [at, base] of [[low,lowGround], [high,highGround]]) {
      if (base >= underside) continue;
      crossbeam(at-.15, base, .30, underside-base, .40, stone);
      crossbeam(at-.18, base, .36, Math.min(.18,underside-base), .45, trim);
    }
    const thickness = Math.min(.19, height-bed-underside);
    if (thickness > .001) crossbeam(low-.18, underside, high-low+.36, thickness, .42, trim);
    else {
      // On low channels the two cap ends join the existing channel bed at its sides.
      const middle = axis === "x" ? z : x;
      if (low-.18 < middle-half) crossbeam(low-.18, height-bed, middle-half-low+.18, .15, .42, trim);
      if (high+.18 > middle+half) crossbeam(middle+half, height-bed, high+.18-middle-half, .15, .42, trim);
    }
  }
  const channel = out.box.bind(out);
  for (let side = 0; side < 4; side++) {
    const [dx, dz] = dirs[side];
    // d runs towards the neighbor. cross always runs across the channel.
    const box = (d: number, cross: number, y: number, length: number, w: number, h: number, color: number, structural = false) => {
      const cx = x + dx * d + (dx ? 0 : cross), cz = z + dz * d + (dz ? 0 : cross);
      (structural ? support : channel)(cx - (dx ? length : w) / 2, y, cz - (dz ? length : w) / 2,
        dx ? length : w, h, dz ? length : w, color);
    };
    if (!(ports & (1 << side))) {
      box(half - parapet / 2, 0, height, parapet, width, curb, trim);
      if (portCount < 2 && level >= 2) {
        box(half - parapet / 2, 0, height - 0.20, 0.35, width + 0.18, 0.18, accent);
        if (level >= 3) {
          for (const corner of [-1, 1]) box(half - 0.12, corner * (half - 0.12), height, 0.25, 0.25, level >= 4 ? 0.66 : 0.42, stone);
          if (level >= 4) box(half - 0.12, 0, height + 0.66, 0.25, width, 0.18, trim);
          if (level === 5) box(half - 0.12, 0, height + 0.84, 0.36, 0.42, 0.35, accent);
        }
      }
      continue;
    }
    const slope = ((bay.heights[side] ?? height) - height) / 4;
    const yAt = (d: number) => height + slope * d;
    if (wet) box(half - parapet / 2, 0, height + 0.012, parapet + 0.01, width - 2 * parapet, 0.06, water);
    const pierWidth = (style === 1 ? 0.43 : 0.54) + level * 0.035;
    const pierAt = 2 - pierWidth / 2;
    const pierTop = yAt(pierAt) - bed;
    const pierRise = Math.max(0.12, pierTop - ground);
    box(pierAt, 0, ground, pierWidth, width - 0.23, pierRise, stone, true);
    box(pierAt, 0, ground, pierWidth, width + 0.03, 0.22, trim, true);
    for (let row = 0; row < rows; row++) {
      const topFraction = lowerFraction + row * upperFraction;
      const rowFraction = row === 0 ? lowerFraction : upperFraction;
      const archRise = Math.min(1.6, pierRise * rowFraction * 0.87);
      const archHalfWidth = Math.max(0.3, half - 0.13 - 0.05 * row);
      if (row > 0) {
        // Two smaller upper openings spring from the crown of the large arcade below.
        const sill = ground + rise * (topFraction - rowFraction);
        box(0.11, 0, sill, 0.22, archHalfWidth * 2, rise * rowFraction, stone, true);
      }
      for (let step = 0; step < 6; step++) {
        const dist = (step + 0.5) / 3;
        const top = ground + Math.max(0.1, yAt(dist) - bed - ground) * topFraction;
        const radius = row === 0 ? pierAt : Math.max(0.7, pierAt * 0.5);
        const offset = row === 0 ? dist : Math.abs(dist - radius);
        const u = Math.min(1, offset / radius);
        const arch = 0.16 + (1 - Math.sqrt(1 - u * u)) * archRise;
        box(dist, 0, top - arch, 1 / 3 + 0.002, archHalfWidth * 2, arch, stone, true);
        for (const outer of [-1, 1]) {
          box(dist, outer * archHalfWidth, top - arch - 0.045, 1 / 3 + 0.001, 0.13, 0.15,
            style === 2 && step % 2 === 0 ? accent : trim, true);
        }
      }
    }
    if (level >= 2) {
      box(pierAt, 0, pierTop - Math.min(0.56, pierRise * 0.4), pierWidth, width + 0.25, 0.21, trim, true);
      box(pierAt, 0, ground, pierWidth, width + 0.34, Math.min(pierRise * 0.45, 0.8), stone, true);
    }
    // Channel widths meet halfway to the next tile, including mixed-level junctions.
    const neighborHalf = breadths[(bay.neighborLevels?.[side] ?? level) - 1] ?? half;
    for (let part = 0; part < 4; part++) {
      const d = half + (2 - half) * (part + 0.5) / 4;
      const segment = (2 - half) / 4 + 0.006;
      const localHalf = half + (neighborHalf - half) * d / 4;
      const y = yAt(d);
      box(d, 0, y - bed, segment, localHalf * 2, bed, stone);
      if (wet) box(d, 0, y + 0.012, segment, 2 * (localHalf - parapet), 0.06, water);
      for (const edge of [-1, 1]) {
        box(d, edge * (localHalf - parapet / 2), y, segment, parapet, curb, trim);
        if (level >= 3) box(d, edge * (localHalf + 0.08), y - 0.21, segment, 0.34, 0.20, accent);
      }
    }
    if (level === 2) {
      // Removable stone covers leave a full inspection opening in the middle of every bay.
      box(1.72, 0, yAt(1.72) + curb, 0.54, width + 0.09, 0.14, stone);
    }
    if (level >= 3) {
      // Corbelled inspection walk; short posts leave the flow and middle of each arch visible.
      for (const edge of [-1, 1]) {
        box(pierAt, edge * (half + 0.10), pierTop - 0.08, pierWidth, 0.33, 0.45, trim, true);
        box(pierAt, edge * (half + 0.10), yAt(pierAt), 0.34, 0.28, level >= 4 ? 0.65 : 0.36, stone);
      }
    }
    if (level >= 4) {
      // Sluice gantries frame the open trough; water still passes below the crosshead.
      box(pierAt, 0, yAt(pierAt) + 0.65, 0.26, width + 0.53, 0.2, trim);
      box(pierAt, 0, yAt(pierAt) + 0.85, 0.28, 0.35, 0.24, accent);
    }
    if (level === 5) {
      for (const edge of [-1, 1]) {
        box(pierAt, edge * (half + 0.1), yAt(pierAt) + 0.84, pierWidth * 0.75, 0.39, 0.32, stone);
        box(pierAt, edge * (half + 0.1), yAt(pierAt) + 1.16, pierWidth * 0.83, 0.50, 0.17, accent);
        box(1.32, edge * (half + 0.13), yAt(1.32) - 0.42, 0.42, 0.44, 0.34, trim, true);
      }
    }
    if (style === 3) {
      for (const edge of [-1, 1]) box(1.65, edge * (half - 0.07), pierTop - Math.min(1, pierRise * 0.66),
        0.24, 0.17, Math.min(0.72, pierRise * 0.5), accent, true);
    }
  }
}
