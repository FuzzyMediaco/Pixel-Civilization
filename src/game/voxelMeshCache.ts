import type { BufferGeometry } from "three";
import type { BuiltVoxelAsset } from "./voxelAssetBuilder";
import { voxelAssetBytes, voxelAssetGeometries } from "./voxelAssetBuffers";

interface MeshUse {
  readers: number;
  dispose?: ReturnType<typeof setTimeout>;
}

const managedAssets = new WeakSet<BuiltVoxelAsset>();
const readers = new WeakMap<BufferGeometry, MeshUse>();

export function managesElementAsset(asset: BuiltVoxelAsset): boolean {
  return managedAssets.has(asset);
}

/** A live group or a staged installation keeps all of its buffers through cache eviction. */
export function retainElementAsset(asset: BuiltVoxelAsset): () => void {
  if (!managedAssets.has(asset)) return () => {};
  const held = new Set(voxelAssetGeometries(asset));
  for (const geometry of held) {
    let use = readers.get(geometry);
    if (!use) readers.set(geometry, use = { readers: 0 });
    if (use.dispose !== undefined) {
      clearTimeout(use.dispose);
      use.dispose = undefined;
    }
    use.readers++;
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const geometry of held) {
      const use = readers.get(geometry)!;
      if (--use.readers > 0) continue;
      use.dispose = setTimeout(() => {
        readers.delete(geometry);
        geometry.dispose();
      });
    }
  };
}

/** Give promise consumers a turn to retain the returned asset before its cache owner can drop it. */
export function publishElementAsset(asset: BuiltVoxelAsset): BuiltVoxelAsset {
  managedAssets.add(asset);
  const release = retainElementAsset(asset);
  setTimeout(release);
  return asset;
}

interface CacheEntry {
  id: string;
  asset: BuiltVoxelAsset;
  bytes: number;
  release: () => void;
}

/** Byte budget for reusable meshes. Active borrowers own additional buffers for as long as they render. */
export class VoxelMeshCache {
  private readonly entries = new Map<string, CacheEntry>();
  private bytes = 0;
  private hits = 0;
  private evictions = 0;

  constructor(private readonly budget: number) {}

  get(key: string): BuiltVoxelAsset | undefined {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.hits++;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.asset;
  }

  remember(id: string, key: string, asset: BuiltVoxelAsset): BuiltVoxelAsset {
    const bytes = voxelAssetBytes(asset) + 2 * key.length;
    publishElementAsset(asset);
    if (bytes > this.budget) return asset;
    this.drop(key);
    while (this.bytes + bytes > this.budget) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.drop(oldest);
      this.evictions++;
    }
    this.entries.set(key, { id, asset, bytes, release: retainElementAsset(asset) });
    this.bytes += bytes;
    return asset;
  }

  invalidate(id: string) {
    for (const [key, entry] of this.entries) if (entry.id === id) this.drop(key);
  }

  stats() {
    return { entries: this.entries.size, bytes: this.bytes, budget: this.budget, hits: this.hits, evictions: this.evictions };
  }

  private drop(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.bytes -= entry.bytes;
    entry.release();
  }
}
