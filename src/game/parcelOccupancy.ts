import { COURTYARD_VILLA_ID } from "./courtyardVilla";
import { estateClaimsTile } from "./villaEstate";
import type { PlacedElement } from "./simulation";

export interface ParcelLookup {
  byId(id: string): PlacedElement | undefined;
  occupancy(ignoreIds?: ReadonlySet<string>): ReadonlyMap<string, PlacedElement>;
  orderOf?(id: string): number;
}

type FootprintSite = Pick<PlacedElement, "defId" | "gx" | "gz" | "spanX" | "spanZ">;

export function forEachOccupiedTile(site: FootprintSite, visit: (key: string) => void) {
  for (let x = 0; x < site.spanX; x++) {
    for (let z = 0; z < site.spanZ; z++) {
      if (site.defId === COURTYARD_VILLA_ID && !estateClaimsTile(site.spanX, site.spanZ, x, z)) continue;
      visit(`${site.gx + x},${site.gz + z}`);
    }
  }
}

export function sameOccupiedTiles(a: FootprintSite, b: FootprintSite): boolean {
  return a.gx === b.gx && a.gz === b.gz && a.spanX === b.spanX && a.spanZ === b.spanZ &&
    (a.defId === COURTYARD_VILLA_ID) === (b.defId === COURTYARD_VILLA_ID);
}

interface ParcelSlot {
  rank: number;
  site: PlacedElement;
  footprint: FootprintSite;
  tiles: string[];
}

function footprintOf({defId, gx, gz, spanX, spanZ}: FootprintSite): FootprintSite {
  return {defId, gx, gz, spanX, spanZ};
}

/** One index per caller. Overlaps retain the original array's last-winner rule. */
export class ParcelOccupancy implements ParcelLookup {
  private sites = new Map<string, ParcelSlot>();
  private tiles = new Map<string, ParcelSlot | Set<ParcelSlot>>();
  private nextRank = 0;
  private view = new OccupancyView(this);

  constructor(elements: readonly PlacedElement[] = []) {
    this.reset(elements);
  }

  reset(elements: readonly PlacedElement[]): void {
    this.sites.clear();
    this.tiles.clear();
    this.nextRank = 0;
    for (const site of elements) this.upsert(site);
  }

  byId(id: string): PlacedElement | undefined {
    return this.sites.get(id)?.site;
  }

  orderOf(id: string): number {
    return this.sites.get(id)?.rank ?? Infinity;
  }

  occupancy(ignoreIds?: ReadonlySet<string>): ReadonlyMap<string, PlacedElement> {
    return ignoreIds?.size ? new OccupancyView(this, ignoreIds) : this.view;
  }

  /** Repoint a proven current layout to new live records after a state copy. */
  rebind(elements: readonly PlacedElement[]): void {
    for (const site of elements) {
      const slot = this.sites.get(site.id);
      if (slot) slot.site = site;
    }
  }

  upsert(site: PlacedElement): void {
    let slot = this.sites.get(site.id);
    if (slot && sameOccupiedTiles(slot.footprint, site)) {
      slot.site = site;
      return;
    }
    if (slot) this.removeTiles(slot);
    else {
      slot = {rank: this.nextRank++, site, footprint: footprintOf(site), tiles: []};
      this.sites.set(site.id, slot);
    }
    slot.site = site;
    slot.footprint = footprintOf(site);
    slot.tiles = [];
    forEachOccupiedTile(site, key => {
      slot.tiles.push(key);
      const current = this.tiles.get(key);
      if (!current) this.tiles.set(key, slot);
      else if (current instanceof Set) current.add(slot);
      else this.tiles.set(key, new Set([current, slot]));
    });
  }

  remove(id: string): void {
    const slot = this.sites.get(id);
    if (!slot) return;
    this.removeTiles(slot);
    this.sites.delete(id);
  }

  private removeTiles(slot: ParcelSlot): void {
    for (const key of slot.tiles) {
      const current = this.tiles.get(key);
      if (current === slot) this.tiles.delete(key);
      else if (current instanceof Set) {
        current.delete(slot);
        if (current.size === 1) this.tiles.set(key, current.values().next().value!);
      }
    }
  }

  at(key: string, ignoreIds?: ReadonlySet<string>): PlacedElement | undefined {
    const occupants = this.tiles.get(key);
    if (!(occupants instanceof Set)) {
      return occupants && !ignoreIds?.has(occupants.site.id) ? occupants.site : undefined;
    }
    let winner: ParcelSlot | undefined;
    for (const slot of occupants) {
      if (!ignoreIds?.has(slot.site.id) && (!winner || slot.rank > winner.rank)) winner = slot;
    }
    return winner?.site;
  }

  *entries(ignoreIds?: ReadonlySet<string>): Generator<[string, PlacedElement], undefined> {
    // Match full occupancy order even after a move frees and then reuses a cell.
    const visited = new Set<string>();
    for (const slot of this.sites.values()) {
      if (ignoreIds?.has(slot.site.id)) continue;
      for (const key of slot.tiles) {
        if (visited.has(key)) continue;
        visited.add(key);
        const site = this.at(key, ignoreIds);
        if (site) yield [key, site];
      }
    }
    return undefined;
  }

  get size(): number {
    return this.tiles.size;
  }

  get siteCount(): number {
    return this.sites.size;
  }
}

class OccupancyView implements ReadonlyMap<string, PlacedElement> {
  constructor(private index: ParcelOccupancy, private ignored?: ReadonlySet<string>) {}
  get size() { return this.ignored?.size ? [...this].length : this.index.size; }
  get(key: string) { return this.index.at(key, this.ignored); }
  has(key: string) { return this.get(key) !== undefined; }
  entries() { return this.index.entries(this.ignored); }
  *keys(): Generator<string, undefined> {
    for (const [key] of this) yield key;
    return undefined;
  }
  *values(): Generator<PlacedElement, undefined> {
    for (const [, site] of this) yield site;
    return undefined;
  }
  [Symbol.iterator]() { return this.entries(); }
  forEach(callback: (site: PlacedElement, key: string, map: ReadonlyMap<string, PlacedElement>) => void, thisArg?: unknown) {
    for (const [key, site] of this) callback.call(thisArg, site, key, this);
  }
}
