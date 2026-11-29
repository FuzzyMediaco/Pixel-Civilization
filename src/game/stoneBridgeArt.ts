import type { BridgeBay } from "./bridgeWorks";
import { stoneBridgeSections, stoneBridgeSoffit, stoneBridgeSpring, type StoneBridgeSection } from "./stoneBridgeProfile";

export const stoneBridgeMaterials = [
  { wall: "#BAA381", block: "#D4BD93", ring: "#EAD6AD", shade: "#8D7B62", accent: "#BBA17B", metal: "#666655" },
  { wall: "#A7644C", block: "#BD7757", ring: "#DFA782", shade: "#753F36", accent: "#9B5341", metal: "#543F37" },
  { wall: "#75818A", block: "#A0ABAE", ring: "#C5CBC5", shade: "#505C69", accent: "#879899", metal: "#435968" },
  { wall: "#87856C", block: "#A5A187", ring: "#C3B99A", shade: "#59624E", accent: "#748552", metal: "#4F5D4C" },
] as const;
type Stone = typeof stoneBridgeMaterials[number];

/** Carved arch volumes and the tower foundations use the same global voxel grid.
 * The opening's crown stays directly under the engineering deck. */
function masonry(b: BridgeBay, ink: Stone, arches: StoneBridgeSection[]) {
  const { fixed: v, bed, halfWidth: hw, variant, tier, index } = b;
  const spring = stoneBridgeSpring(bed);
  const courseOffset = variant * 3;
  for (let x = -8; x < 8; x++) {
    const u = index * 16 + x + 8;
    const arch = arches.find(section => u < section.high)!;
    const { low, high, pier } = arch;
    const bottom = stoneBridgeSoffit(arch, variant, u, bed);
    v.box(x, bottom, -hw, x + 1, -1, hw, ink.wall);
    for (const side of [-1, 1]) {
      const z = side < 0 ? -hw : hw - 1;
      for (let y = bottom; y < -1; y++) {
        const course = Math.floor(y / 2);
        const joint = (u + 2 * course + courseOffset) % 6 === 0;
        const fleck = (u * 13 + course * 19 + side * 15) & 7;
        v.put(x, y, z, joint ? ink.shade : fleck < 2 ? ink.accent : fleck === 4 ? ink.block : ink.wall);
      }
      if (tier >= 2 && bottom > bed) v.put(x, bottom, z, (u % 5 === 4) ? ink.block : ink.ring);
      if (tier >= 6 && u % 6 < 4) v.put(x, -2, z, ink.block);
      if (tier >= 7 && bottom < -5 && u % 7 === 3) v.put(x, -4, z, ink.shade);
      if (tier >= 10) v.put(x, -2, z + side, u % 5 < 3 ? ink.ring : ink.accent);
      const seam = Math.min(low > 0 ? u + .5 - low : Infinity, high < b.length * 16 ? high - u - .5 : Infinity);
      if (tier >= 3 && seam <= pier) {
        const nose = (seam < .9 ? 2 : 1) + Number(tier >= 6) + Number(tier >= 8 && variant !== 1);
        const top = Math.max(bed + 2, spring + (tier >= 6 ? 0 : -2));
        v.box(x, bed, Math.min(z, z + side * nose), x + 1, top, Math.max(z, z + side * nose) + 1, ink.shade);
        v.put(x, top, z + side * nose, ink.block);
      }
      if (variant === 3 && bottom < -4 && (u * 23 + 9 * side) % 13 < 4) {
        for (let y = -3; y >= Math.max(bottom, -7 - (u % 5)); y--)
          v.put(x, y, z + side, y % 3 === 0 ? "#829453" : "#58724A");
      }
    }
  }
}

function parapets(b: BridgeBay, ink: Stone) {
  const { fixed: v, variant, tier, halfWidth: hw, index, length } = b;
  for (const side of [-1, 1]) {
    const z = side < 0 ? -hw : hw - 1;
    for (let x = -8; x < 8; x++) {
      const u = index * 16 + x + 8;
      const post = u % [8, 6, 7, 9][variant] === 0;
      const crest = tier >= 4 ? 2 : 1;
      v.put(x, 0, z, ink.wall);
      if (variant !== 1 || post || tier >= 4) v.put(x, 1, z, post ? ink.block : ink.wall);
      if (tier >= 4) v.put(x, crest, z, post ? ink.ring : ink.block);
      if (tier >= 5 && u % (length <= 3 ? 16 : 24) === 7 && (side === 1 || u % 3 === 1)) {
        v.box(x, crest + 1, z, x + 1, crest + 3, z + 1, ink.metal);
        v.put(x, crest + 3, z, "#FFD593", .78);
        if (tier >= 7) v.put(x, crest + 4, z, ink.metal);
      }
      if (tier >= 11 && (u >= 3 && u < 6 || u >= length * 16 - 6 && u < length * 16 - 3)) {
        v.box(x, 2, z, x + 1, 6, z + 1, ink.block);
        v.put(x, 6, z, ink.ring);
        if (u === 4 || u === length * 16 - 5) v.put(x, 7, z, "#F3BE76", .62);
      }
    }
  }
}

function gatehouses(b: BridgeBay, ink: Stone, height: number, arches: StoneBridgeSection[]) {
  const { fixed: v, bed, variant, halfWidth: hw, tier } = b;
  const half = tier < 6 ? 2 : tier < 9 ? 3 : 4;
  for (const side of [-1, 1]) {
    const z = side < 0 ? -hw - 2 : hw + 1;
    if (tier < 6) {
      v.box(-half, -2, z - 1, half + 1, height, z + 2, ink.block);
      v.box(-half - 1, height, z - 1, half + 2, height + 1, z + 2, ink.ring);
      continue;
    }
    for (let x = -half - 1; x <= half + 1; x++) {
      const u = b.index * 16 + x + 8;
      const arch = arches.find(section => u < section.high)!;
      const footing = Math.max(stoneBridgeSoffit(arch, variant, u, bed), -7);
      v.box(x, footing, z - 1, x + 1, -1, z + 2, ink.shade);
    }
    const outer = z + 2 * side;
    v.box(-half, -1, z - 1, half + 1, height, z + 2, ink.wall);
    for (let y = 2; y < height; y += 4) v.box(-half, y, z - 1, half + 1, y + 1, z + 2, ink.block);
    if (tier >= 7) {
      for (const x of [-1, 1]) v.box(x, 3, outer, x + 1, height - 1, outer + 1, ink.shade);
    }
    v.box(-half - 1, height, z - 1, half + 2, height + 1, z + 2, ink.ring);
    if (tier >= 8) {
      if (variant === 1 || variant === 2) {
        for (const x of [-half, 0, half])
          v.box(x, height + 1, z - 1, x + 1, height + (variant === 2 ? 5 : 3), z + 2, ink.block);
      } else {
        const leaf = variant === 3 ? "#788E50" : ink.ring;
        v.box(-half, height + 1, outer, half + 1, height + 2, outer + 1, leaf);
        for (const x of [-half, half]) v.put(x, height + 2, outer, leaf);
      }
    }
    if (tier >= 9) {
      const edge = z + side * 3;
      v.box(-half - 2, 1, Math.min(z, edge), half + 3, 2, Math.max(z, edge) + 1, ink.block);
      v.box(-half - 2, 2, edge, half + 3, 3, edge + 1, ink.ring);
    }
    if (tier >= 10) {
      v.box(-half - 1, height - 2, outer, half + 2, height - 1, outer + 1, ink.ring);
      v.put(0, height + (variant === 2 ? 5 : 2), z, "#F1C680", .68);
    }
    if (variant === 3) {
      for (let y = 1; y < height; y++) v.put(Math.round(2 * Math.sin(y * .8)), y, outer, "#657B49");
    }
  }
  if (tier >= 8 && (variant === 2 || variant === 1 && b.length >= 6)) {
    for (let z = -hw - 1; z <= hw; z++) {
      const t = Math.abs((z + .5) / (hw + 1));
      const clear = variant === 2 ? Math.max(9, Math.round((height - 2) * (1 - .55 * t))) : height - 2;
      v.box(-1, clear, z, 2, height + 1, z + 1, ink.block);
      v.put(2, clear, z, ink.ring);
      if (variant === 1 && z % 3 === 0) v.put(0, height + 1, z, ink.block);
    }
  }
}

function graniteCables(b: BridgeBay, top: number, ink: Stone) {
  const anchors = b.towers.map(tile => tile * 16 + 8);
  const last = b.length * 16 - 1;
  const height = (u: number) => {
    const next = anchors.findIndex(a => a >= u);
    if (next === 0) return 2 + (top - 2) * (Math.max(0, u) / anchors[0]) ** 1.5;
    if (next < 0) return 2 + (top - 2) * ((last - u) / (last - anchors.at(-1)!)) ** 1.5;
    const t = (u - anchors[next - 1]) / (anchors[next] - anchors[next - 1]);
    return 3 + (top - 3) * (2 * t - 1) ** 2;
  };
  for (const side of [-1, 1]) {
    const z = side < 0 ? -b.halfWidth - 2 : b.halfWidth + 1;
    for (let x = -8; x < 8; x++) {
      const u = b.index * 16 + x + 8;
      const a = Math.round(height(u - 1)), h = Math.round(height(u));
      b.fixed.box(x, Math.min(a, h), z, x + 1, Math.max(a, h) + 1, z + 1, ink.metal);
      if (u % 8 === 4) b.fixed.box(x, 1, z, x + 1, h + 1, z + 1, ink.accent);
    }
  }
}

export function drawStoneBridge(b: BridgeBay) {
  const ink = stoneBridgeMaterials[b.variant];
  const arches = stoneBridgeSections(b.length, b.variant, b.tier);
  masonry(b, ink, arches);
  parapets(b, ink);
  const scale = [.48, .6, .9, .39][b.variant];
  const height = b.tier < 6 ? 1 + Math.round(b.towerHeight * .22)
    : Math.max(b.variant === 1 && b.tier >= 8 ? 12 : 5, Math.round(b.towerHeight * scale));
  if (b.towers.includes(b.index)) gatehouses(b, ink, height, arches);
  if (b.variant === 2 && b.tier >= 8 && b.length >= 9) graniteCables(b, height - 1, ink);
}
