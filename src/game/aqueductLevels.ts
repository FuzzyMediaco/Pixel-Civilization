export type AqueductLevel = 1 | 2 | 3 | 4 | 5;
export const AQUEDUCT_TILE_COST = 28;
export const AQUEDUCT_UNLOCK_STAGE = 27;

export const AQUEDUCT_LEVELS = [
  { level: 1, name: "Stone Channel", capacity: 12 },
  { level: 2, name: "Covered Channel", capacity: 20 },
  { level: 3, name: "Reinforced Arcade", capacity: 32 },
  { level: 4, name: "Double Arcade", capacity: 48 },
  { level: 5, name: "Monumental Aqueduct", capacity: 64 },
] as const;
