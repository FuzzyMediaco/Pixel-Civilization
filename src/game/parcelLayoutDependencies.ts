import type { PlacedElement } from "./simulation";
import { tileKey } from "./terrain";

/** Reverse index of occupied cells read by each layout, including reads of empty tiles. */
export class ParcelLayoutDependencies implements ReadonlyMap<string, PlacedElement> {
  private readonly readers = new Map<string, Set<string>>();
  private readonly watched = new Map<string, Set<string>>();
  private recording?: Set<string>;

  constructor(private readonly occupied: ReadonlyMap<string, PlacedElement>) {}

  get size() { return this.occupied.size; }
  get(key: string) {
    this.recording?.add(key);
    return this.occupied.get(key);
  }
  has(key: string) { return this.get(key) !== undefined; }
  entries() { return this.occupied.entries(); }
  values() { return this.occupied.values(); }
  keys() { return this.occupied.keys(); }
  [Symbol.iterator]() { return this.entries(); }
  forEach(callback: (site: PlacedElement, key: string, map: ReadonlyMap<string, PlacedElement>) => void, thisArg?: unknown) {
    this.occupied.forEach((site, key) => callback.call(thisArg, site, key, this));
  }

  record<T>(site: PlacedElement, render: () => T): T {
    const reads = this.recording = new Set<string>();
    // Terrain can affect material, elevation and contact even when the tile has no neighbor.
    for (let x = site.gx; x < site.gx + site.spanX; x++) {
      for (let z = site.gz; z < site.gz + site.spanZ; z++) reads.add(tileKey(x, z));
    }
    try {
      const parcel = render();
      this.remove(site.id);
      this.watched.set(site.id, reads);
      for (const key of reads) {
        let set = this.readers.get(key);
        if (!set) this.readers.set(key, set = new Set());
        set.add(site.id);
      }
      return parcel;
    } finally {
      this.recording = undefined;
    }
  }

  addReaders(key: string, into: Set<string>): void {
    for (const id of this.readersOf(key) ?? []) into.add(id);
  }

  readersOf(key: string): ReadonlySet<string> | undefined { return this.readers.get(key); }

  remove(id: string): void {
    const reads = this.watched.get(id);
    if (!reads) return;
    this.watched.delete(id);
    for (const key of reads) {
      const set = this.readers.get(key)!;
      set.delete(id);
      if (!set.size) this.readers.delete(key);
    }
  }

  clear(): void {
    this.watched.clear();
    this.readers.clear();
  }
}
