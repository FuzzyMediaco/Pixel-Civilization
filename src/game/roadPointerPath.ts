import type { GridPoint } from "./terrain";

/** Walk between picked tile centres in boundary order, keeping a cardinal path for construction. */
export function roadPointerPath(
  from: GridPoint, to: GridPoint, occupied: (point: GridPoint) => boolean,
): GridPoint[] {
  let { gx, gz } = from;
  const dx = to.gx - gx, dz = to.gz - gz;
  const distanceX = Math.abs(dx), distanceZ = Math.abs(dz);
  const stepX = Math.sign(dx), stepZ = Math.sign(dz);
  const points: GridPoint[] = [];
  let crossedX = 0, crossedZ = 0;

  while (crossedX < distanceX || crossedZ < distanceZ) {
    // Compare boundary times by cross multiplication to preserve exact corner ties.
    const nextX = crossedX < distanceX ? (2 * crossedX + 1) * distanceZ : Infinity;
    const nextZ = crossedZ < distanceZ ? (2 * crossedZ + 1) * distanceX : Infinity;
    const xCorner = { gx: gx + stepX, gz };
    const zCorner = { gx, gz: gz + stepZ };
    if (nextX < nextZ || (nextX === nextZ && (!occupied(xCorner) || occupied(zCorner)))) {
      gx += stepX;
      crossedX++;
    } else {
      gz += stepZ;
      crossedZ++;
    }
    points.push({ gx, gz });
  }
  return points;
}
