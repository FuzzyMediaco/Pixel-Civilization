import * as THREE from "three";
import { VOXEL_EARTH, VOXEL_EARTH_SIDE } from "./engineeringView";
import { GRID_HALF } from "./mapBounds";
import { islandMargin, elevationFromMargin } from "./terrain";
import { TILE_SIZE } from "./voxelCore";
import { VOXELS_PER_TILE, VOXEL_PITCH } from "./voxelTerrain";

const tilesPerChunk = 16;

/** Build the fixed island surface. Its axis-aligned normals fit exactly in signed bytes. */
function buildTerrainSection(version: number, minX: number, minZ: number, maxX: number, maxZ: number): THREE.BufferGeometry {
  const posArr: number[] = [];
  const normArr: number[] = [];
  const colArr: number[] = [];

  const topColors = [
    new THREE.Color(0x000000),
    new THREE.Color(VOXEL_EARTH.grass),
    new THREE.Color(VOXEL_EARTH.sand),
    new THREE.Color(0xd2b882), // wet shoreline sand
    new THREE.Color(0xb49668), // shallow submerged seabed
  ];
  const sideColors = [
    new THREE.Color(0x000000),
    new THREE.Color(VOXEL_EARTH_SIDE.grass),
    new THREE.Color(VOXEL_EARTH_SIDE.sand),
    new THREE.Color(0xa98d62),
    new THREE.Color(0x9c8259),
  ];

  const pushQuad = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    nx: number, ny: number, nz: number,
    c: THREE.Color,
  ) => {
    posArr.push(
      ax, ay, az, bx, by, bz, cx, cy, cz,
      ax, ay, az, cx, cy, cz, dx, dy, dz,
    );
    const x = nx * 127, y = ny * 127, z = nz * 127;
    normArr.push(x, y, z, x, y, z, x, y, z, x, y, z, x, y, z, x, y, z);
    const r = Math.round(c.r * 255), g = Math.round(c.g * 255), b = Math.round(c.b * 255);
    colArr.push(
      r, g, b, r, g, b, r, g, b,
      r, g, b, r, g, b, r, g, b,
    );
  };

  const PAD = VOXELS_PER_TILE + 2; // 18x18 padded column grid for seamless cross-chunk skirts
  const yGrid = new Float32Array(PAD * PAD);
  const bGrid = new Uint8Array(PAD * PAD);
  const visited = new Uint8Array(VOXELS_PER_TILE * VOXELS_PER_TILE);
  const grassTop = topColors[1];

  for (let gz = minZ; gz < maxZ; gz++) {
    const z0 = gz * TILE_SIZE;
    const z1 = z0 + TILE_SIZE;
    const zMid = z0 + TILE_SIZE * 0.5;
    for (let gx = minX; gx < maxX; gx++) {
      const x0 = gx * TILE_SIZE;
      const x1 = x0 + TILE_SIZE;
      const xMid = x0 + TILE_SIZE * 0.5;

      const m00 = islandMargin(x0, z0, version);
      const m10 = islandMargin(x1, z0, version);
      const m01 = islandMargin(x0, z1, version);
      const m11 = islandMargin(x1, z1, version);
      const mc = islandMargin(xMid, zMid, version);
      const mMin = Math.min(m00, m10, m01, m11, mc);
      const mMax = Math.max(m00, m10, m01, m11, mc);

      // Deep seabed under opaque ocean: skip geometry
      if (mMax < -7.5) continue;

      // Flat interior grass plateau: 1 quad rendered with exact 0.25m voxel checker in fragment shader
      if (mMin >= 3.2) {
        pushQuad(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0, 0, 1, 0, grassTop);
        continue;
      }

      // Coastal / shoreline / beach / terrace transition: true 0.25m voxel columns
      for (let pz = 0; pz < PAD; pz++) {
        const wz = z0 + (pz - 0.5) * VOXEL_PITCH;
        const rowOff = pz * PAD;
        for (let px = 0; px < PAD; px++) {
          const wx = x0 + (px - 0.5) * VOXEL_PITCH;
          const m = islandMargin(wx, wz, version);
          const y = elevationFromMargin(m);
          const idx = rowOff + px;
          yGrid[idx] = y;
          if (y < -2.25) {
            bGrid[idx] = 0;
          } else if (m >= 2.2) {
            bGrid[idx] = 1;
          } else if (m >= 1.2 && y > -0.34) {
            bGrid[idx] = 2;
          } else if (y >= -0.62) {
            bGrid[idx] = 3;
          } else {
            bGrid[idx] = 4;
          }
        }
      }

      // 2D greedy meshing of 0.25m voxel top faces
      visited.fill(0);
      for (let lz = 0; lz < VOXELS_PER_TILE; lz++) {
        for (let lx = 0; lx < VOXELS_PER_TILE; lx++) {
          const vIdx = lz * VOXELS_PER_TILE + lx;
          if (visited[vIdx]) continue;
          const pIdx = (lz + 1) * PAD + (lx + 1);
          const bucket = bGrid[pIdx];
          if (bucket === 0) {
            visited[vIdx] = 1;
            continue;
          }
          const y = yGrid[pIdx];

          let w = 1;
          while (lx + w < VOXELS_PER_TILE) {
            const nV = lz * VOXELS_PER_TILE + (lx + w);
            const nP = (lz + 1) * PAD + (lx + w + 1);
            if (visited[nV] || bGrid[nP] !== bucket || yGrid[nP] !== y) break;
            w++;
          }

          let h = 1;
          outerH: while (lz + h < VOXELS_PER_TILE) {
            for (let dx = 0; dx < w; dx++) {
              const nV = (lz + h) * VOXELS_PER_TILE + (lx + dx);
              const nP = (lz + h + 1) * PAD + (lx + dx + 1);
              if (visited[nV] || bGrid[nP] !== bucket || yGrid[nP] !== y) break outerH;
            }
            h++;
          }

          for (let dz = 0; dz < h; dz++) {
            for (let dx = 0; dx < w; dx++) {
              visited[(lz + dz) * VOXELS_PER_TILE + (lx + dx)] = 1;
            }
          }

          const qx0 = x0 + lx * VOXEL_PITCH;
          const qz0 = z0 + lz * VOXEL_PITCH;
          const qx1 = qx0 + w * VOXEL_PITCH;
          const qz1 = qz0 + h * VOXEL_PITCH;
          pushQuad(qx0, y, qz0, qx0, y, qz1, qx1, y, qz1, qx1, y, qz0, 0, 1, 0, topColors[bucket]);
        }
      }

      // Exposed vertical 0.25m step skirts along every elevation drop
      for (let lz = 0; lz < VOXELS_PER_TILE; lz++) {
        const vz0 = z0 + lz * VOXEL_PITCH;
        const vz1 = vz0 + VOXEL_PITCH;
        const pRow = (lz + 1) * PAD;
        for (let lx = 0; lx < VOXELS_PER_TILE; lx++) {
          const pIdx = pRow + (lx + 1);
          const bucket = bGrid[pIdx];
          if (bucket === 0) continue;
          const y = yGrid[pIdx];
          const vx0 = x0 + lx * VOXEL_PITCH;
          const vx1 = vx0 + VOXEL_PITCH;
          const sc = sideColors[bucket];

          const nN = yGrid[pIdx - PAD];
          if (nN < y - 0.005) {
            pushQuad(vx0, nN, vz0, vx0, y, vz0, vx1, y, vz0, vx1, nN, vz0, 0, 0, -1, sc);
          }
          const nS = yGrid[pIdx + PAD];
          if (nS < y - 0.005) {
            pushQuad(vx1, nS, vz1, vx1, y, vz1, vx0, y, vz1, vx0, nS, vz1, 0, 0, 1, sc);
          }
          const nW = yGrid[pIdx - 1];
          if (nW < y - 0.005) {
            pushQuad(vx0, nW, vz1, vx0, y, vz1, vx0, y, vz0, vx0, nW, vz0, -1, 0, 0, sc);
          }
          const nE = yGrid[pIdx + 1];
          if (nE < y - 0.005) {
            pushQuad(vx1, nE, vz0, vx1, y, vz0, vx1, y, vz1, vx1, nE, vz1, 1, 0, 0, sc);
          }
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute("normal", new THREE.Int8BufferAttribute(normArr, 3, true));
  geo.setAttribute("color", new THREE.Uint8BufferAttribute(colArr, 3, true));
  geo.computeBoundingSphere();

  return geo;
}

export function buildNaturalTerrainGeometry(version: number): THREE.BufferGeometry {
  return buildTerrainSection(version, -GRID_HALF, -GRID_HALF, GRID_HALF, GRID_HALF);
}

/** Independent draw bounds limit submission to visible terrain while retaining the exact voxel surface. */
export function buildNaturalTerrainChunks(version: number): THREE.BufferGeometry[] {
  const chunks: THREE.BufferGeometry[] = [];
  for (let z = -GRID_HALF; z < GRID_HALF; z += tilesPerChunk) {
    for (let x = -GRID_HALF; x < GRID_HALF; x += tilesPerChunk) {
      const geo = buildTerrainSection(version, x, z, Math.min(x + tilesPerChunk, GRID_HALF), Math.min(z + tilesPerChunk, GRID_HALF));
      if (geo.getAttribute("position").count) chunks.push(geo);
    }
  }
  return chunks;
}
