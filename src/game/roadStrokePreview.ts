import * as THREE from "three";
import type { NetworkStrokePlan } from "./roadConstruction";
import type { GridPoint } from "./terrain";
import { TILE_SIZE } from "./voxelCore";

/** A winding or interrupted stroke still puts its checkmark on an accepted tile. */
export function networkStrokeRingBox(
  plan: NetworkStrokePlan, surface: (piece: NetworkStrokePlan["pieces"][number]) => number,
) {
  if (!plan.valid) return null;
  const piece = plan.pieces[Math.floor((plan.pieces.length - 1) / 2)];
  const baseY = plan.grades[piece.gx + "," + piece.gz]?.center ?? surface(piece);
  return {gx:piece.gx, gz:piece.gz, spanX:piece.spanX, spanZ:piece.spanZ, baseY, topY:1.5};
}

const markEdge = new THREE.Color(0x722d31), markFace = new THREE.Color(0xff7772);

/** A single overlay draw for all skipped cells. Each X follows the surface beneath its four tips. */
export function skippedRoadGeometry(cells: readonly GridPoint[], surface: (x: number, z: number) => number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const {gx, gz} of cells) {
    const cx = (gx + .5) * TILE_SIZE, cz = (gz + .5) * TILE_SIZE;
    const centerY = surface(cx, cz) + .15;
    for (const diagonal of [-1, 1]) {
      const reach = .84, dz = reach * diagonal;
      const heights = [surface(cx - reach, cz - dz) + .15, centerY, surface(cx + reach, cz + dz) + .15];
      for (const [width, color] of [[.21, markEdge], [.115, markFace]] as const) {
        const first = positions.length / 3;
        for (let i = 0; i < 3; i++) {
          const x = cx + (i - 1) * reach, z = cz + (i - 1) * dz, y = heights[i];
          positions.push(x - width * diagonal, y, z + width, x + width * diagonal, y, z - width);
          colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
        }
        for (const i of [first, first + 2]) indices.push(i,i+2,i+3,i,i+3,i+1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
