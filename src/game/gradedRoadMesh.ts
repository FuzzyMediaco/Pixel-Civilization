import * as THREE from "three";
import { corridorTransform, type CorridorArt } from "./roadCorridors";
import type { RoadGrade } from "./roadGrades";
import { sampleGradedPavement, type DrivewayApron } from "./gradedDriveway";
export { sampleRoadMeshHeight } from "./roadGrades";
import { packVoxKey, parseColorLinear, PixelVox, TILE_SIZE, VOXEL_SIZE } from "./voxelCore";

const looseVerge = new Set<number>();
const probe = new PixelVox();
for (const color of ["grass", "grass2", "grass3", "olive"]) {
  probe.put(0, 0, 0, color);
  looseVerge.add(probe.v.get(packVoxKey(0, 0, 0))!);
}

/** Bare grass belongs to the mountain. Keep a little gravel directly under roadside furniture. */
export function trimGradedRoadVerge(vox: PixelVox) {
  for (const [key, style] of vox.v) {
    if (!looseVerge.has(style) || ((key >>> 10) & 1023) !== 512) continue;
    const x = ((key >>> 20) & 1023) - 512, z = (key & 1023) - 512;
    if (vox.v.has(packVoxKey(x, 1, z))) vox.put(x, 0, z, "#978a75");
    else vox.v.delete(key);
  }
}

interface RimPoint { x: number; z: number; nx: number; nz: number }
export interface RoadRim { points: RimPoint[]; edges: [number, number][] }

const sides = [
  { dx: 0, dz: -1, ax: 0, az: 0, bx: 1, bz: 0 },
  { dx: 1, dz: 0, ax: 1, az: 0, bx: 1, bz: 1 },
  { dx: 0, dz: 1, ax: 1, az: 1, bx: 0, bz: 1 },
  { dx: -1, dz: 0, ax: 0, az: 1, bx: 0, bz: 0 },
] as const;

/** Keep only exposed edges of the authored pavement. Adjacent, connected mouths share a deck. */
export function roadRim(vox: PixelVox, unit: number, ports: number, corridor?: CorridorArt): RoadRim {
  const points: RimPoint[] = [], edges: [number, number][] = [];
  const indices = new Map<number, number>();
  const point = (x: number, z: number, nx: number, nz: number) => {
    const key = packVoxKey(x, 0, z);
    let index = indices.get(key);
    if (index === undefined) {
      let px = x * unit, pz = z * unit;
      if (corridor?.axis === "x") pz = corridorTransform(corridor, px, pz);
      else if (corridor) px = corridorTransform(corridor, pz, px);
      index = points.length;
      indices.set(key, index);
      points.push({ x: px, z: pz, nx: 0, nz: 0 });
    }
    points[index].nx += nx;
    points[index].nz += nz;
    return index;
  };
  const radius = TILE_SIZE / (2 * unit);
  for (const key of vox.v.keys()) {
    if (((key >>> 10) & 1023) !== 512) continue;
    const x = ((key >>> 20) & 1023) - 512, z = (key & 1023) - 512;
    for (let i = 0; i < sides.length; i++) {
      const { dx, dz, ax, az, bx, bz } = sides[i];
      if (vox.v.has(packVoxKey(x + dx, 0, z + dz))) continue;
      const atBoundary = (x + dx < -radius || x + dx >= radius || z + dz < -radius || z + dz >= radius);
      if (atBoundary && (ports & (1 << i))) continue;
      edges.push([point(x + ax, z + az, dx, dz), point(x + bx, z + bz, dx, dz)]);
    }
  }
  return { points, edges };
}

const stone = ["#827c70", "#918a7b", "#797971", "#a19b89", "#8d897b"];
const soil = ["#a38c6c", "#9c8669", "#998265", "#ab9476"];

/** One parcel-owned mesh. Low shoulders slope into the ground. Deeper fills expose courses of stone. */
export function buildRoadBank(
  rim: RoadRim, grade: RoadGrade, ground: (x: number, z: number) => number,
  corridor?: CorridorArt, aprons?: readonly DrivewayApron[],
) {
  const base = grade.center - VOXEL_SIZE;
  const vertices = rim.points.map(({ x, z, nx, nz }) => {
    const length = Math.hypot(nx, nz) || 1;
    nx /= length;
    nz /= length;
    const top = sampleGradedPavement(grade, x, z, corridor, aprons) - VOXEL_SIZE;
    const edgeGround = ground(x + nx * 0.04, z + nz * 0.04);
    const drop = Math.max(0, top - edgeGround);
    const toe = Math.min(drop, 0.25) * (drop > 0.55 ? 0.3 : 1);
    const tx = x + nx * toe, tz = z + nz * toe;
    const bottom = Math.min(top, edgeGround, ground(tx, tz)) - 0.025;
    return { x, z, tx, tz, top, depth: top - bottom, exposed: drop > 0.025 };
  });
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  const point = (v: typeof vertices[number], depth: number) => {
    const d = Math.min(v.depth, depth), t = d / v.depth;
    positions.push(v.x + (v.tx - v.x) * t, v.top - d - base, v.z + (v.tz - v.z) * t);
  };
  for (const [ia, ib] of rim.edges) {
    const a = vertices[ia], b = vertices[ib];
    if (!a.exposed && !b.exposed) continue;
    const depth = Math.max(a.depth, b.depth);
    const deep = depth > 0.55;
    const along = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? (a.x + b.x) / 2 : (a.z + b.z) / 2;
    const stoneSize = 0.5, course = deep ? 0.36 : depth;
    for (let row = 0; row * course < depth; row++) {
      const top = row * course, bottom = Math.min(top + course, depth);
      const offset = positions.length / 3;
      point(a, top); point(b, top); point(b, bottom); point(a, bottom);
      const col = Math.floor(along / stoneSize + (row % 2) * 0.5 + 64);
      const palette = deep ? stone : soil;
      const rgb = parseColorLinear(palette[(col * 7 + row * 3) % palette.length]);
      for (const light of [1, 1, deep ? 0.89 : 0.93, deep ? 0.89 : 0.93]) {
        colors.push(rgb[0] * light, rgb[1] * light, rgb[2] * light);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    }
  }
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry(), count = positions.length / 3;
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("aEmit", new THREE.BufferAttribute(new Float32Array(count), 1));
  geometry.setAttribute("aJitterSeed", new THREE.BufferAttribute(new Float32Array(count), 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function deformRoadDeck(
  geometry: THREE.BufferGeometry, grade: RoadGrade, corridor?: CorridorArt, aprons?: readonly DrivewayApron[],
) {
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const offset = sampleGradedPavement(grade, pos.getX(i), pos.getZ(i), corridor, aprons) - grade.center;
    pos.setY(i, pos.getY(i) + offset);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
