import { roadBounds } from "./roadCorridors";
import { ParcelOccupancy, type ParcelLookup } from "./parcelOccupancy";
import type { GameState, PlacedElement } from "./simulation";

type ParcelFootprint = Pick<PlacedElement, "defId" | "gx" | "gz" | "spanX" | "spanZ" | "rotation" | "roadAxis">;
type Infrastructure = NonNullable<GameState["infrastructure"]>;

export interface IslandEditDelta {
  readonly added: readonly PlacedElement[];
  readonly changed: readonly PlacedElement[];
  readonly removed: readonly string[];
  readonly footprints: readonly {id: string; before?: ParcelFootprint; after?: ParcelFootprint}[];
  readonly tiles: readonly string[];
  readonly workTiles: readonly string[];
  readonly neighbors: readonly string[];
  readonly terrainChanged: boolean;
  readonly networkChanged: boolean;
  readonly terrainRevision: number;
  readonly global: boolean;
}

export const unchangedIslandEditDelta: IslandEditDelta = {
  added: [], changed: [], removed: [], footprints: [], tiles: [], workTiles: [], neighbors: [],
  terrainChanged: false, networkChanged: false, terrainRevision: 0, global: false,
};

const snapshotIds = new WeakMap<GameState, object>();
const edits = new WeakMap<GameState, {baseId: object; delta: IslandEditDelta}>();
const snapshotLookups = new WeakMap<GameState, ParcelLookup>();
const drafts = new WeakMap<GameState, GameState>();
const metricInfrastructure = new WeakMap<GameState, Infrastructure>();

/** A renderer which skipped a snapshot must use its full layout path. */
export function islandEditDelta(next: GameState, base: GameState): IslandEditDelta | undefined {
  const edit = edits.get(next);
  return edit?.baseId === snapshotIds.get(base) ? edit?.delta : undefined;
}

/** Publish an accepted worker edit or a plain state transition against its exact base. */
export function registerIslandEditDelta(next: GameState, base: GameState, delta = collectEdit(base, next)): IslandEditDelta {
  let baseId = snapshotIds.get(base);
  if (!baseId) snapshotIds.set(base, baseId = {});
  edits.set(next, {baseId, delta});
  return delta;
}

/** Reuse the current published snapshot during hover or repeated placement planning. */
export function islandSpatialLookup(state: GameState): ParcelLookup {
  let lookup = snapshotLookups.get(state);
  if (!lookup) {
    lookup = new ParcelOccupancy(state.elements);
    snapshotLookups.set(state, lookup);
  }
  return lookup;
}

function cloneInfrastructure(infrastructure: Infrastructure): Infrastructure {
  // Voxel and outdoor tools replace patches, and the history tools replace journal entries.
  const {voxels, outdoors, undo, ...works} = infrastructure;
  return {
    ...structuredClone(works), undo: [...(undo ?? [])],
    ...(voxels && {voxels: {...voxels}}),
    ...(outdoors && {outdoors: {...outdoors}}),
  };
}

function cloneElements(elements: PlacedElement[]): PlacedElement[] {
  return elements.map(site => {
    const result = {...site};
    // Most site fields are scalars, including live timers. Copy only mutable member values.
    const fields = result as unknown as Record<string, unknown>;
    for (const key in fields) {
      const value = fields[key];
      if (value && typeof value === "object") {
        if (key === "synergies" && Array.isArray(value)) fields[key] = value.slice();
        else if (key === "roadGrade" && site.roadGrade) fields[key] = {...site.roadGrade, edges: [...site.roadGrade.edges]};
        else if (key === "edgeOverrides" || key === "autoDrive") fields[key] = {...value};
        else fields[key] = structuredClone(value);
      }
    }
    return result;
  });
}

function mutableBranch<K extends keyof GameState>(key: K, value: GameState[K]): GameState[K] {
  if (key === "elements") return cloneElements(value as PlacedElement[]) as GameState[K];
  if (key === "infrastructure") return cloneInfrastructure(value as Infrastructure) as GameState[K];
  if (key === "constructionHistory" || key === "cityHistory") return [...value as unknown[]] as GameState[K];
  return structuredClone(value);
}

/** The synchronous edit uses ordinary plain saves and helpers, including structuredClone.
 * Lazy branches are only materialized if the edit actually accesses them. */
function draftOf(base: GameState): {state: GameState; finish: () => void} {
  const state = {...base};
  const untouched = new Map<keyof GameState, GameState[keyof GameState]>();
  const put = (key: keyof GameState, value: GameState[keyof GameState]) => {
    untouched.delete(key);
    Object.defineProperty(state, key, {value, writable: true, enumerable: true, configurable: true});
  };
  for (const key of Object.keys(base) as (keyof GameState)[]) {
    const value = base[key];
    if (!value || typeof value !== "object") continue;
    untouched.set(key, value);
    Object.defineProperty(state, key, {
      configurable: true, enumerable: true,
      get() {
        const copy = mutableBranch(key, value);
        put(key, copy);
        return copy;
      },
      set(replacement: GameState[keyof GameState]) { put(key, replacement); },
    });
  }
  return {state, finish: () => {
    for (const [key, value] of untouched) {
      if (Object.hasOwn(state, key)) put(key, value);
    }
  }};
}

function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const old = a as Record<string, unknown>, next = b as Record<string, unknown>;
  const keys = Object.keys(old);
  if (keys.length !== Object.keys(next).length) return false;
  for (const key of keys) {
    const previous = old[key], current = next[key];
    if (Object.is(previous, current)) {
      if (previous === undefined && !Object.hasOwn(next, key)) return false;
    } else if (!sameData(previous, current)) return false;
  }
  return true;
}

function footprint({defId, gx, gz, spanX, spanZ, rotation, roadAxis}: PlacedElement): ParcelFootprint {
  return {defId, gx, gz, spanX, spanZ, rotation, roadAxis};
}

const terrainLayers = ["cells", "voxels", "outdoors"] as const;
const networkLayers = ["spans", "conduits", "streets"] as const;

/** Supply stable cache inputs during one exact metrics pass. Mutable edit tables stay owned by the draft. */
export function withIslandMetricLayout(state: GameState, compute: () => void): void {
  const previous = drafts.get(state), base = previous?.infrastructure, works = state.infrastructure;
  if (!base || !works || works === base || previous.islandId !== state.islandId || previous.terrainVersion !== state.terrainVersion ||
      base.revision !== works.revision || base.stamp !== works.stamp) {
    compute();
    return;
  }
  const references = {...works};
  let allWorksEqual = true;
  for (const layer of [...terrainLayers, ...networkLayers]) {
    if (sameData(base[layer], works[layer])) Object.assign(references, {[layer]: base[layer]});
    else allWorksEqual = false;
  }
  if (!allWorksEqual) references.cells = works.cells;
  metricInfrastructure.set(state, references);
  try { compute(); }
  finally { metricInfrastructure.delete(state); }
}

/** Reading through this snapshot is safe for cache identity. Writers continue to use state.infrastructure. */
export function islandMetricInfrastructure(state: GameState): Infrastructure | undefined {
  return metricInfrastructure.get(state) ?? state.infrastructure;
}

/** Reading a writable works draft does not invalidate unchanged marine navigation. */
export function islandTravelCells(state: GameState) {
  const cells = islandMetricInfrastructure(state)?.cells;
  const source = drafts.get(state)?.infrastructure?.cells;
  return source && sameData(source, cells) ? source : cells;
}

function changedKeys(before: Record<string, unknown> | undefined, after: Record<string, unknown> | undefined, changes: Set<string>) {
  if (before === after) return false;
  let dirty = false;
  for (const key of Object.keys(before ?? {})) {
    if (sameData(before?.[key], after?.[key])) continue;
    dirty = true;
    changes.add(key);
  }
  for (const key of Object.keys(after ?? {})) {
    if (Object.hasOwn(before ?? {}, key)) continue;
    dirty = true;
    changes.add(key);
  }
  return dirty;
}

function collectEdit(base: GameState, state: GameState): IslandEditDelta {
  const added: PlacedElement[] = [], changed: PlacedElement[] = [], removed: string[] = [];
  const footprints: {id: string; before?: ParcelFootprint; after?: ParcelFootprint}[] = [];
  let global = base.islandId !== state.islandId || base.terrainVersion !== state.terrainVersion;
  let spatial = false;
  const tiles = new Set<string>();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const include = (x: number, z: number) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  };
  const cover = (site: PlacedElement) => {
    const box = roadBounds(site);
    for (let x = Math.floor(Math.min(site.gx, box.minX)); x < Math.max(site.gx + site.spanX, box.maxX); x++) {
      for (let z = Math.floor(Math.min(site.gz, box.minZ)); z < Math.max(site.gz + site.spanZ, box.maxZ); z++) {
        tiles.add(`${x},${z}`);
        include(x, z);
      }
    }
  };
  if (base.elements !== state.elements) {
    const compare = (index: number, previous: PlacedElement, site: PlacedElement) => {
      if (sameData(previous, site)) {
        state.elements[index] = previous;
        return;
      }
      changed.push(site);
      const before = footprint(previous), after = footprint(site);
      spatial ||= !sameData(before, after) || site.level !== previous.level ||
        !sameData(site.edgeOverrides, previous.edgeOverrides) || !sameData(site.roadGrade, previous.roadGrade) ||
        !sameData(site.autoDrive, previous.autoDrive) || site.onFire !== previous.onFire ||
        site.disrepair !== previous.disrepair || site.overWater !== previous.overWater ||
        site.crossingAxis !== previous.crossingAxis || site.pedestrianDeck !== previous.pedestrianDeck ||
        site.wallSegment !== previous.wallSegment || site.wallLegacyShare !== previous.wallLegacyShare ||
        !sameData(site.waterUnderlay, previous.waterUnderlay) || site.defId === "stone_bridges" && site.variant !== previous.variant;
      cover(previous);
      cover(site);
      footprints.push({id: site.id, before, after});
    };
    if (base.elements.length === state.elements.length && state.elements.every((site, index) => site.id === base.elements[index].id)) {
      for (let i = 0; i < state.elements.length; i++) compare(i, base.elements[i], state.elements[i]);
    } else {
      const old = new Map(base.elements.map((site, rank) => [site.id, rank] as const));
      const seen = new Set<string>();
      let rank = -1;
      let appended = false;
      global ||= old.size !== base.elements.length;
      for (const [index, site] of state.elements.entries()) {
        const previous = old.get(site.id);
        global ||= seen.has(site.id);
        seen.add(site.id);
        if (previous === undefined) {
          appended = true;
          spatial = true;
          added.push(site);
          cover(site);
          footprints.push({id: site.id, after: footprint(site)});
        } else {
          global ||= appended || previous <= rank;
          rank = previous;
          compare(index, base.elements[previous], site);
        }
      }
      for (const [id, index] of old) {
        if (seen.has(id)) continue;
        const site = base.elements[index];
        spatial = true;
        removed.push(id);
        cover(site);
        footprints.push({id, before: footprint(site)});
      }
    }
  }
  const oldWorks = base.infrastructure, works = state.infrastructure;
  const changedWorks = new Set<string>();
  let terrainChanged = base.terrainVersion !== state.terrainVersion;
  let networkChanged = spatial || !sameData(base.railYard, state.railYard);
  const unchangedLayers: (typeof terrainLayers[number] | typeof networkLayers[number])[] = [];
  for (const layer of terrainLayers) {
    const dirty = changedKeys(oldWorks?.[layer], works?.[layer], changedWorks);
    if (!dirty) unchangedLayers.push(layer);
    terrainChanged ||= dirty;
  }
  for (const layer of networkLayers) {
    const dirty = changedKeys(oldWorks?.[layer], works?.[layer], changedWorks);
    if (!dirty) unchangedLayers.push(layer);
    networkChanged ||= dirty;
  }
  if (oldWorks && works && oldWorks !== works) {
    for (const layer of unchangedLayers) {
      if (Object.hasOwn(oldWorks, layer) && (layer !== "cells" || changedWorks.size === 0)) {
        Object.assign(works, {[layer]: oldWorks[layer]});
      }
    }
  }
  for (const key of changedWorks) {
    tiles.add(key);
    const comma = key.indexOf(",");
    include(Number(key.slice(0, comma)), Number(key.slice(comma + 1)));
  }
  const terrainRevision = works?.revision ?? 0;
  if (terrainRevision !== (oldWorks?.revision ?? 0) && !changedWorks.size) global = true;
  const neighbors = new Set<string>();
  if (tiles.size && !global) {
    // Match or overestimate local spatial dependencies. Global networks still run their whole solver.
    for (const site of state.elements) {
      if (!site.roadAxis) {
        if (site.gx + site.spanX >= minX - 2 && site.gx <= maxX + 3 && site.gz + site.spanZ >= minZ - 2 && site.gz <= maxZ + 3) neighbors.add(site.id);
      } else {
        const box = roadBounds(site);
        if (box.maxX >= minX - 2 && box.minX <= maxX + 3 && box.maxZ >= minZ - 2 && box.minZ <= maxZ + 3) neighbors.add(site.id);
      }
    }
  }
  return {added, changed, removed, footprints, global, terrainChanged, networkChanged: networkChanged || terrainChanged || global,
    terrainRevision, tiles: [...tiles], workTiles: [...changedWorks], neighbors: [...neighbors]};
}

export function editIsland(
  base: GameState,
  mutate: (draft: GameState) => void,
  options: {journal?: (before: GameState, after: GameState) => void} = {},
): {state: GameState; delta: IslandEditDelta} {
  const {state, finish} = draftOf(base);
  drafts.set(state, base);
  try {
    mutate(state);
    options.journal?.(base, state);
  } finally {
    drafts.delete(state);
  }
  finish();
  // Derived traffic reads identify their memo by report object. Preserve an edit's fresh report identity
  // even when the mutator leaves the saved metric values alone.
  if (state.metrics === base.metrics) state.metrics = structuredClone(base.metrics);
  const delta = registerIslandEditDelta(state, base);
  return {state, delta};
}
