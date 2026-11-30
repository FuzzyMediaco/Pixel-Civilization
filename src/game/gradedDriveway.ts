import type { CorridorArt } from "./roadCorridors";
import { sampleRoadMeshHeight, type RoadGrade } from "./roadGrades";
import { roadPortalWidth } from "./roadTopology";
import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";

export interface DrivewayApron {
  /** Road-side port, ordered north, east, south, west. */
  side: number;
  /** Absolute top of the driveway on the building's flat parcel. */
  height: number;
}

const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/** Let the driveway rise across the shoulder while the through lane keeps its original profile. */
export function sampleGradedPavement(
  grade: RoadGrade, x: number, z: number, corridor?: CorridorArt, aprons?: readonly DrivewayApron[],
): number {
  const pavement = sampleRoadMeshHeight(grade, x, z, corridor);
  if (!aprons?.length) return pavement;
  const boundary = TILE_SIZE / 2, lane = 3 * VOXEL_SIZE;
  const portalHalf = roadPortalWidth.drive * VOXEL_SIZE / 2;
  let shoulder = 0;
  for (const { side, height } of aprons) {
    const [dx, dz] = DIRECTIONS[side];
    const along = x * dx + z * dz;
    if (along <= lane) continue;
    const across = Math.abs(x * dz - z * dx);
    const widthWeight = Math.max(0, Math.min(1, (portalHalf + VOXEL_SIZE - across) / VOXEL_SIZE));
    const alongWeight = Math.min(1, (along - lane) / (boundary - lane));
    shoulder = Math.max(shoulder, (height - grade.edges[side]) * widthWeight * alongWeight);
  }
  return pavement + shoulder;
}
