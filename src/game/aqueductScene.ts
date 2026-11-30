import { aqueductEraPalette, type AqueductBay } from "./aqueductArt";
import type { EraKey } from "./eraStyles";
import type { GameState } from "./simulation";
import { aqueductPorts, conduitLevel, DIRECTIONS, getTerrainCell, tileKey } from "./terrain";

export function aqueductBayAt(state: GameState, gx: number, gz: number, era: EraKey = "original", wet = false): AqueductBay | undefined {
  const ducts = state.infrastructure?.conduits;
  const duct = ducts?.[tileKey(gx, gz)];
  if (!duct || !ducts) return undefined;
  const ports = aqueductPorts(ducts, gx, gz);
  const neighbors = DIRECTIONS.map(([dx, dz], index) => ports & (1 << index) ? ducts[tileKey(gx + dx, gz + dz)] : undefined);
  return {
    x: gx * 4 + 2, z: gz * 4 + 2, ground: getTerrainCell(state, gx, gz).elevation, height: duct.height,
    level: conduitLevel(duct), style: duct.style, palette: aqueductEraPalette(era, duct.style), wet, ports,
    heights: neighbors.map(n => n?.height), neighborLevels: neighbors.map(n => n && conduitLevel(n)),
  };
}
