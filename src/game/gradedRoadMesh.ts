import * as THREE from "three";
import { corridorTransform, type CorridorArt } from "./roadCorridors";
import { roadPavementContains, type RoadGrade } from "./roadGrades";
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

const looseForestFloor = new Set<number>();
for (const color of ["moss", "orange", "leafDark"]) {
  probe.put(0, 0, 0, color);
  looseForestFloor.add(probe.v.get(packVoxKey(0, 0, 0))!);
}

/** Stepping stones and forest trails on fill need a continuous earth tread beneath their original details. */
export function supportMountainPath(vox: PixelVox, id: string, mask: number, unit: number): void {
  const radius = Math.round(TILE_SIZE / (2 * unit));
  for (let z = -radius; z < radius; z++) for (let x = -radius; x < radius; x++) {
    const key = packVoxKey(x, 0, z), style = vox.v.get(key);
    if (roadPavementContains(id, mask, (x + 0.5) * unit, (z + 0.5) * unit)) {
      if (style === undefined) vox.put(x, 0, z, ((x + z * 3) & 3) ? "#9a8c72" : "#aa9b80");
    } else if (id === "trails" && style !== undefined && looseForestFloor.has(style) && !vox.v.has(packVoxKey(x, 1, z))) {
      vox.v.delete(key);
    }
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

/** Draw the lane shoulders at their actual heights. Open mouths continue into the next road. */
export function gradedLaneOutline(rim: RoadRim, grade: RoadGrade, corridor?: CorridorArt, aprons?: readonly DrivewayApron[]): THREE.BufferGeometry {
  const positions = new Float32Array(rim.points.length * 3);
  for (const [i, {x, z}] of rim.points.entries()) {
    positions[3 * i] = x;
    positions[3 * i + 1] = sampleGradedPavement(grade, x, z, corridor, aprons) + 0.09;
    positions[3 * i + 2] = z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(rim.edges.flat());
  return geometry;
}

const stone = ["#827c70", "#918a7b", "#797971", "#a19b89", "#8d897b"].map(parseColorLinear);
const soil = ["#a38c6c", "#9c8669", "#998265", "#ab9476"].map(parseColorLinear);
const cutRock = ["#938879", "#a89b83", "#827867", "#9f927a"].map(parseColorLinear);
const maxCourses = 10;

/** One parcel-owned mesh for soil shoulders, retaining courses and exposed cuts in a mountainside. */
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
    const pavement = top + VOXEL_SIZE;
    // Face the excavated shoulder inwards, just ahead of the vertical terrain face.
    const cut = grade.terrain ? Math.max(0, edgeGround - pavement - 0.025) : 0;
    return { x, z, tx, tz, nx, nz, top, depth: top - bottom, exposed: drop > 0.025, cut };
  });
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  const point = (v: typeof vertices[number], distance: number, cut: boolean) => {
    if (cut) {
      positions.push(v.x - v.nx * 0.018, v.top + VOXEL_SIZE + Math.min(v.cut, distance) - base, v.z - v.nz * 0.018);
    } else {
      const d = Math.min(v.depth, distance), t = d / v.depth;
      positions.push(v.x + (v.tx - v.x) * t, v.top - d - base, v.z + (v.tz - v.z) * t);
    }
  };
  const face = (a: typeof vertices[number], b: typeof vertices[number], cut: boolean) => {
    const depth = cut ? Math.max(a.cut, b.cut) : Math.max(a.depth, b.depth);
    const deep = depth > 0.55;
    const along = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? (a.x + b.x) / 2 : (a.z + b.z) / 2;
    const palette = cut ? cutRock : deep ? stone : soil;
    const course = deep ? Math.max(0.36, depth / maxCourses) : depth;
    const rows = Math.min(maxCourses, Math.ceil(depth / course));
    for (let row = 0; row < rows; row++) {
      const from = row * course, to = Math.min((row + 1) * course, depth);
      const offset = positions.length / 3;
      point(a, from, cut); point(b, from, cut); point(b, to, cut); point(a, to, cut);
      const col = Math.floor(along * 2 + (row % 2) * 0.5 + 64);
      const rgb = palette[(col * 7 + row * 3) % palette.length];
      for (const light of [1, 1, deep ? 0.89 : 0.93, deep ? 0.89 : 0.93]) {
        colors.push(rgb[0] * light, rgb[1] * light, rgb[2] * light);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    }
  };
  for (const [ia, ib] of rim.edges) {
    const a = vertices[ia], b = vertices[ib];
    if (a.exposed || b.exposed) face(a, b, false);
    if (a.cut > 0.12 || b.cut > 0.12) face(a, b, true);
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
