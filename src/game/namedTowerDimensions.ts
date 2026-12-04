interface TowerDimensions {
  footprint: readonly [number, number];
  summit: number;
}

export const MEGA_STOREYS = [26, 31, 36, 41, 46] as const;
export const MEGA_FLOOR_PITCH = 6;

// Measured to the highest voxel of the Twisting Spire, including its terminal point.
const megaSummit = (level: number) => 8 + MEGA_STOREYS[level - 1] * MEGA_FLOOR_PITCH + 2 * level;

// Heights are in voxels. The tall towers follow the relative heights of their real
// silhouettes. Shorter office buildings keep enough height to read at city zoom.
export const NAMED_TOWERS = {
  empire_state_building: { footprint: [1, 2], summit: 157 },
  chrysler_building: { footprint: [1, 1], summit: 117 },
  original_wtc_twin_towers: { footprint: [2, 2], summit: 187 },
  one_world_trade_center: { footprint: [2, 2], summit: 192 },
  flatiron_building: { footprint: [1, 1], summit: 55 },
  rockefeller_plaza: { footprint: [1, 2], summit: 103 },
  hearst_tower: { footprint: [1, 1], summit: 80 },
  seagram_building: { footprint: [1, 1], summit: 82 },
  willis_tower: { footprint: [2, 2], summit: 187 },
  tribune_tower: { footprint: [1, 1], summit: 96 },
  wrigley_building: { footprint: [2, 1], summit: 78 },
  the_rookery: { footprint: [1, 1], summit: 41 },
  st_mary_axe: { footprint: [1, 1], summit: 85 },
  the_shard: { footprint: [1, 2], summit: 124 },
  lloyds_building: { footprint: [1, 1], summit: 69 },
  taipei_101: { footprint: [1, 1], summit: 180 },
  petronas_twin_towers: { footprint: [2, 1], summit: 161 },
  hsbc_hong_kong: { footprint: [2, 1], summit: 89 },
  marina_bay_sands: { footprint: [3, 1], summit: 79 },
  burj_khalifa: { footprint: [2, 2], summit: megaSummit(5) },
} as const satisfies Record<string, TowerDimensions>;

export function namedTowerDimensions(id: string): TowerDimensions | undefined {
  return Object.hasOwn(NAMED_TOWERS, id) ? NAMED_TOWERS[id as keyof typeof NAMED_TOWERS] : undefined;
}

const growth = [.59, .69, .79, .90, 1] as const;

export function namedTowerSummit(id: string, level: number): number {
  const profile = namedTowerDimensions(id);
  if (!profile) throw Error(`Missing tower dimensions for ${id}`);
  const tier = Math.max(1, Math.min(growth.length, level | 0));
  return id === "burj_khalifa" ? megaSummit(tier) : Math.round(profile.summit * growth[tier - 1]);
}
