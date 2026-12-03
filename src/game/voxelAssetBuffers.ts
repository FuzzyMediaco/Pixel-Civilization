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

function packAttribute(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): AttributeBuffer {
  if (!(attribute instanceof THREE.BufferAttribute)) throw new Error("Voxel geometry needs individual attributes");
  return { data: attribute.array, width: attribute.itemSize, normalized: attribute.normalized };
}

function packGeometry(geometry: THREE.BufferGeometry, transfer: Set<ArrayBuffer>): GeometryBuffers {
  const attributes: Record<string, AttributeBuffer> = {};
  for (const [name, attribute] of Object.entries(geometry.attributes)) attributes[name] = packAttribute(attribute);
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

export function packVoxelAsset(asset: BuiltVoxelAsset): { buffers: VoxelAssetBuffers; transfer: ArrayBuffer[] } {
  const transfer = new Set<ArrayBuffer>();
  const { baseGeo, roadBank, rotors, ...metadata } = asset;
  const buffers: VoxelAssetBuffers = {
    ...metadata,
    baseGeo: packGeometry(baseGeo, transfer),
    roadBank: roadBank && packGeometry(roadBank, transfer),
    rotors: rotors?.map(({ geo, ...part }) => ({ ...part, geo: packGeometry(geo, transfer) })),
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
  for (const geometry of voxelAssetGeometries(asset)) {
    for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
      if (!attribute || !(attribute instanceof THREE.BufferAttribute) || seen.has(attribute.array.buffer)) continue;
      const buffer = attribute.array.buffer;
      size += buffer.byteLength;
      seen.add(buffer);
    }
  }
  if (asset.roadRim) size += asset.roadRim.points.length * 32 + asset.roadRim.edges.length * 16;
  return size;
}
