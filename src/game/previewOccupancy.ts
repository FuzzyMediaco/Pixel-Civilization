import type { PlacedElement } from "./simulation";

/** A prospective plan reserves a few cells against the current island's spatial index. */
export class PreviewOccupancy implements ReadonlyMap<string, PlacedElement> {
  private readonly reservations = new Map<string, PlacedElement>();

  constructor(private readonly built: ReadonlyMap<string, PlacedElement>) {}

  get size() {
    let size = this.built.size;
    for (const key of this.reservations.keys()) if (!this.built.has(key)) size++;
    return size;
  }

  get(key: string) { return this.reservations.get(key) ?? this.built.get(key); }
  has(key: string) { return this.reservations.has(key) || this.built.has(key); }
  set(key: string, site: PlacedElement) { this.reservations.set(key, site); }

  *entries(): Generator<[string, PlacedElement], undefined> {
    for (const [key, site] of this.built) yield [key, this.reservations.get(key) ?? site];
    for (const entry of this.reservations) if (!this.built.has(entry[0])) yield entry;
    return undefined;
  }

  *keys(): Generator<string, undefined> {
    for (const [key] of this) yield key;
    return undefined;
  }

  *values(): Generator<PlacedElement, undefined> {
    for (const [, site] of this) yield site;
    return undefined;
  }

  [Symbol.iterator]() { return this.entries(); }

  forEach(fn: (site: PlacedElement, key: string, map: ReadonlyMap<string, PlacedElement>) => void, thisArg?: unknown) {
    for (const [key, site] of this) fn.call(thisArg, site, key, this);
  }
}
