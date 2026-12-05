import * as THREE from "three";
import type { BuiltRotor, BuiltVoxelAsset } from "./voxelAssetBuilder";

type Point = [number, number, number];
interface AttributeBuffer {
  data: THREE.TypedArray;
  width: number;
  normalized: boolean;
}
interface GeometryBuffers {
  attributes: Record<string, AttributeBuffer>;
  index: AttributeBuffer | null;
  box: [Point, Point] | null;
  sphere: [Point, number] | null;
}
export interface VoxelAssetBuffers extends Omit<BuiltVoxelAsset, "baseGeo" | "roadBank" | "rotors"> {
  baseGeo: GeometryBuffers;
  roadBank?: GeometryBuffers;
  rotors?: (Omit<BuiltRotor, "geo"> & { geo: GeometryBuffers })[];
}

function packAttribute(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, compactName?: string): AttributeBuffer {
  if (!(attribute instanceof THREE.BufferAttribute)) throw new Error("Voxel geometry needs individual attributes");
  const { array, itemSize: width, normalized } = attribute;
  if (compactName && !normalized && array instanceof Float32Array) {
    if (compactName === "normal" && array.every(value => value === 0 || Math.abs(value) === 1)) {
      return { data: Int8Array.from(array, value => value * 127), width, normalized: true };
    }
    if (compactName === "uv" && array.every(value => Number.isInteger(value) && value >= 0 && value <= 65_535)) {
      return { data: new Uint16Array(array), width, normalized: false };
    }
    if (compactName === "color" && array.every(value => value >= 0 && value <= 1)) {
      // Keep linear-light color to within one part in 131,070. Positions,
      // lighting metadata, authored motion, and the index order are unchanged.
      return { data: Uint16Array.from(array, value => Math.round(value * 65_535)), width, normalized: true };
    }
  }
  return { data: array, width, normalized };
}

function packGeometry(geometry: THREE.BufferGeometry, transfer: Set<ArrayBuffer>, compact: boolean): GeometryBuffers {
  const attributes: Record<string, AttributeBuffer> = {};
  for (const [name, attribute] of Object.entries(geometry.attributes)) attributes[name] = packAttribute(attribute, compact ? name : undefined);
  const index = geometry.index ? packAttribute(geometry.index) : null;
  for (const attribute of Object.values(attributes)) {
    if (attribute.data.buffer instanceof ArrayBuffer) transfer.add(attribute.data.buffer);
  }
  if (index?.data.buffer instanceof ArrayBuffer) transfer.add(index.data.buffer);
  const box = geometry.boundingBox, sphere = geometry.boundingSphere;
  return {
    attributes, index,
    box: box ? [box.min.toArray(), box.max.toArray()] : null,
    sphere: sphere ? [sphere.center.toArray(), sphere.radius] : null,
  };
}

export function packVoxelAsset(asset: BuiltVoxelAsset, compact = false): { buffers: VoxelAssetBuffers; transfer: ArrayBuffer[] } {
  const transfer = new Set<ArrayBuffer>();
  const { baseGeo, roadBank, rotors, ...metadata } = asset;
  const buffers: VoxelAssetBuffers = {
    ...metadata,
    baseGeo: packGeometry(baseGeo, transfer, compact),
    roadBank: roadBank && packGeometry(roadBank, transfer, compact),
    rotors: rotors?.map(({ geo, ...part }) => ({ ...part, geo: packGeometry(geo, transfer, compact) })),
  };
  return { buffers, transfer: [...transfer] };
}

function hydrateGeometry(buffers: GeometryBuffers): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const [name, { data, width, normalized }] of Object.entries(buffers.attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(data, width, normalized));
  }
  if (buffers.index) {
    const { data, width, normalized } = buffers.index;
    geometry.setIndex(new THREE.BufferAttribute(data, width, normalized));
  }
  if (buffers.box) geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...buffers.box[0]), new THREE.Vector3(...buffers.box[1]));
  if (buffers.sphere) geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...buffers.sphere[0]), buffers.sphere[1]);
  return geometry;
}

export function hydrateVoxelAsset(buffers: VoxelAssetBuffers): BuiltVoxelAsset {
  const { baseGeo, roadBank, rotors, ...metadata } = buffers;
  return {
    ...metadata,
    baseGeo: hydrateGeometry(baseGeo),
    roadBank: roadBank && hydrateGeometry(roadBank),
    rotors: rotors?.map(({ geo, ...part }) => ({ ...part, geo: hydrateGeometry(geo) })),
  };
}

export function voxelAssetGeometries(asset: BuiltVoxelAsset): THREE.BufferGeometry[] {
  const result = [asset.baseGeo];
  if (asset.roadBank) result.push(asset.roadBank);
  for (const { geo } of asset.rotors ?? []) result.push(geo);
  return result;
}

export function voxelAssetBytes(asset: BuiltVoxelAsset): number {
  const seen = new Set<ArrayBufferLike>();
  let size = 0;
  for (const geometry of voxelAssetGeometries(asset)) size += geometryBufferBytes(geometry, seen);
  if (asset.roadRim) size += asset.roadRim.points.length * 32 + asset.roadRim.edges.length * 16;
  return size;
}

export function geometryBufferBytes(geometry: THREE.BufferGeometry, seen = new Set<ArrayBufferLike>()): number {
  let size = 0;
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
    if (!attribute || !(attribute instanceof THREE.BufferAttribute) || seen.has(attribute.array.buffer)) continue;
    const buffer = attribute.array.buffer;
    size += buffer.byteLength;
    seen.add(buffer);
  }
  return size;
}
