import { GRID_MAX, GRID_MIN } from "./mapBounds";
import { VOXEL_PITCH, VOXELS_PER_TILE } from "./voxelTerrain";

type Point3 = { x: number; y: number; z: number };
export type SculptPointerHit = Point3 & { vx: number; vz: number };
/** Surface height, then the optional underside and roof of a rock overhang. */
export type SculptPointerColumn = [surface: number, underside: number, roof: number];

const MIN_COLUMN = GRID_MIN * VOXELS_PER_TILE;
const MAX_COLUMN = (GRID_MAX + 1) * VOXELS_PER_TILE;
const MIN_WORLD = MIN_COLUMN * VOXEL_PITCH;
const MAX_WORLD = MAX_COLUMN * VOXEL_PITCH;
const EPS = 1e-8;

/** Walk the crossed columns in ray order so each top and steep side is picked at its actual intersection. */
export function pickSculptPointer(
  origin: Point3,
  direction: Point3,
  read: (vx: number, vz: number, out: SculptPointerColumn) => void,
): SculptPointerHit | null {
  let enter = 0;
  let exit = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const low = axis === "y" ? -13 : MIN_WORLD;
    const high = axis === "y" ? 32 : MAX_WORLD;
    const start = origin[axis], step = direction[axis];
    if (Math.abs(step) < EPS) {
      if (start < low || start >= high) return null;
      continue;
    }
    const a = (low - start) / step, b = (high - start) / step;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  if (enter >= exit) return null;

  const stepX = Math.abs(direction.x) < EPS ? 0 : Math.sign(direction.x);
  const stepZ = Math.abs(direction.z) < EPS ? 0 : Math.sign(direction.z);
  let vx = Math.floor((origin.x + direction.x * (enter + EPS)) / VOXEL_PITCH);
  let vz = Math.floor((origin.z + direction.z * (enter + EPS)) / VOXEL_PITCH);
  let crossX = stepX ? ((vx + (stepX > 0 ? 1 : 0)) * VOXEL_PITCH - origin.x) / direction.x : Infinity;
  let crossZ = stepZ ? ((vz + (stepZ > 0 ? 1 : 0)) * VOXEL_PITCH - origin.z) / direction.z : Infinity;
  const intervalX = stepX ? VOXEL_PITCH / Math.abs(direction.x) : Infinity;
  const intervalZ = stepZ ? VOXEL_PITCH / Math.abs(direction.z) : Infinity;
  const column: SculptPointerColumn = [0, 0, 0];

  while (enter < exit && vx >= MIN_COLUMN && vx < MAX_COLUMN && vz >= MIN_COLUMN && vz < MAX_COLUMN) {
    read(vx, vz, column);
    const [surface, underside, roof] = column;
    const end = Math.min(crossX, crossZ, exit);
    const enteredY = origin.y + direction.y * enter;
    const endedY = origin.y + direction.y * end;
    let hit = enteredY <= surface ? enter : Infinity;
    if (hit === Infinity && endedY <= surface && direction.y < 0)
      hit = (surface - origin.y) / direction.y;
    if (roof > underside && Math.min(enteredY, endedY) <= roof && Math.max(enteredY, endedY) >= underside) {
      const span = enteredY >= underside && enteredY <= roof ? enter
        : ((direction.y < 0 ? roof : underside) - origin.y) / direction.y;
      hit = Math.min(hit, span);
    }
    if (hit <= end) {
      return { x: origin.x + direction.x * hit, y: origin.y + direction.y * hit, z: origin.z + direction.z * hit, vx, vz };
    }
    enter = end;
    const crossBoth = Math.abs(crossX - crossZ) < EPS;
    if (crossBoth || crossX < crossZ) { vx += stepX; crossX += intervalX; }
    if (crossBoth || crossZ <= end) { vz += stepZ; crossZ += intervalZ; }
  }
  return null;
}
