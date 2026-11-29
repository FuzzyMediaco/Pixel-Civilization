export const COURTYARD_VILLA_ID = "courtyard_villa";

export const VILLA_FOOTPRINTS: readonly [number, number][] = [
  [2, 1], [2, 2], [3, 2], [3, 3], [3, 3],
  [4, 4], [5, 5], [6, 6], [7, 7], [8, 8],
  [10, 10], [12, 12], [13, 14], [15, 16], [16, 18],
];

export const VILLA_LEVELS = [
  "Patio Casa", "Arcade Villa", "Fountain Courtyard", "Terraced Hacienda", "Grand Palazzo Villa",
  "Kitchen Garden Estate", "Grand Water Gardens", "Hillside Villa", "Terraced Landmark", "Grand Villa Estate",
  "Garden Rooms Estate", "Vineyard Terraces", "Olive Hill Estate", "Fattoria and Avenue", "Legendary Estate",
];

export const VILLA_STYLES = [
  "Villa Gamberaia", "Aegean Cloister", "Starwater Riad", "Cedar Courtyard",
  "Marbella Cascade", "Orchard Conservatory", "Lotus Ridge", "Basalt Sky Garden",
];

export const villaLevel = (level: number) => Math.max(1, Math.min(VILLA_LEVELS.length, Math.floor(level) || 1));

/** Retain the original housing curve up to Lv.5. Higher tiers grow as the estate takes more land. */
export function villaOutput(level: number): number {
  return [1, 2, 4, 8, 16, 22, 31, 43, 58, 76, 92, 110, 128, 148, 170][villaLevel(level) - 1];
}

export function villaCivicRelief(level: number): number {
  return [0, 0, 8, 18, 36, 72, 135, 225, 360, 540, 600, 660, 720, 780, 840][villaLevel(level) - 1];
}
