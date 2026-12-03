import { FOOTBRIDGE_IDS } from "./outdoorCatalog";
import type { GameState, PlacedElement } from "./simulation";

/** A proven delta from the state last supplied to this cache. No hint requests a value comparison. */
export interface ParcelLayoutDelta {
  readonly added: readonly PlacedElement[];
  readonly changed: readonly PlacedElement[];
  readonly removed: readonly string[];
  readonly tiles: readonly string[];
  /** Exact infrastructure writes. The broader tiles list can also contain site footprints. */
  readonly workTiles?: readonly string[];
  readonly global: boolean;
  readonly terrainChanged: boolean;
  readonly networkChanged: boolean;
}

function snapshot(el: PlacedElement, order: number) {
  return {
    order, defId: el.defId, gx: el.gx, gz: el.gz, spanX: el.spanX, spanZ: el.spanZ,
    rotation: el.rotation, level: el.level, variant: el.variant, axis: el.roadAxis,
    grade: el.roadGrade?.center, bench: el.roadGrade?.bench, terrainGrade: el.roadGrade?.terrain,
    edges: el.roadGrade?.edges.slice(), crossing: el.crossingAxis, overWater: el.overWater,
    under: el.waterUnderlay?.defId, underLevel: el.waterUnderlay?.level, sculpt: el.sculptsTerrain,
    side: el.autoDrive?.side, slot: el.autoDrive?.slot, estateBase: el.estate?.base,
    wallSegment: el.wallSegment, pedestrianDeck: el.pedestrianDeck, beachGrade: el.beachGrade,
    waterfrontAccess: el.waterfrontAccess,
    front: el.edgeOverrides?.front, back: el.edgeOverrides?.back, left: el.edgeOverrides?.left, right: el.edgeOverrides?.right,
    wellActive: el.defId === "wells" && !el.disrepair && !el.onFire,
    christmasDecorated: el.christmasDecorated, lighting: el.exteriorLighting,
  };
}

type SiteSnapshot = ReturnType<typeof snapshot>;

function sameLayout(s: SiteSnapshot, el: PlacedElement): boolean {
  const edges = el.edgeOverrides, drive = el.autoDrive, grade = el.roadGrade;
  return s.defId === el.defId && s.gx === el.gx && s.gz === el.gz && s.spanX === el.spanX && s.spanZ === el.spanZ &&
    s.rotation === el.rotation && s.level === el.level && s.axis === el.roadAxis && s.crossing === el.crossingAxis &&
    s.grade === grade?.center && s.bench === grade?.bench && s.terrainGrade === grade?.terrain &&
    s.edges?.length === grade?.edges.length && (!s.edges || s.edges.every((height, i) => height === grade?.edges[i])) &&
    s.overWater === el.overWater && s.under === el.waterUnderlay?.defId && s.underLevel === el.waterUnderlay?.level &&
    s.sculpt === el.sculptsTerrain && s.estateBase === el.estate?.base && s.wallSegment === el.wallSegment &&
    s.pedestrianDeck === el.pedestrianDeck && s.beachGrade === el.beachGrade && s.waterfrontAccess === el.waterfrontAccess &&
    s.side === drive?.side && s.slot === drive?.slot && s.front === edges?.front && s.back === edges?.back &&
    s.left === edges?.left && s.right === edges?.right &&
    s.wellActive === (el.defId === "wells" && !el.disrepair && !el.onFire) &&
    // Road gates use nearby wall art, and the rope variants have different tread heights.
    (s.variant === el.variant || !el.wallSegment && !FOOTBRIDGE_IDS.has(el.defId));
}

function sameAsset(s: SiteSnapshot, el: PlacedElement): boolean {
  return s.level === el.level && s.variant === el.variant && s.christmasDecorated === el.christmasDecorated &&
    s.lighting === el.exteriorLighting;
}

function sceneInputs(state: GameState) {
  const i = state.infrastructure;
  return {
    islandId: state.islandId, terrainVersion: state.terrainVersion ?? 1,
    revision: i?.revision ?? 0, stamp: i?.stamp, coast: i?.coastlineStamp,
    terrace: i?.beachTerraceLayout, cells: i?.cells, voxels: i?.voxels, spans: i?.spans,
    conduits: i?.conduits, streets: i?.streets, outdoors: i?.outdoors,
  };
}

type SceneInputs = ReturnType<typeof sceneInputs>;

export interface ParcelSiteChange {
  readonly site: PlacedElement;
  readonly before: SiteSnapshot;
  readonly layout: boolean;
  readonly asset: boolean;
}

interface RevisionChange {
  readonly full: boolean;
  readonly added: readonly PlacedElement[];
  readonly changed: readonly ParcelSiteChange[];
  readonly removed: readonly { id: string; before: SiteSnapshot }[];
  readonly tiles: readonly string[];
  readonly terrainChanged: boolean;
  readonly networkChanged: boolean;
}

const UNCHANGED: RevisionChange = {
  full: false, added: [], changed: [], removed: [], tiles: [], terrainChanged: false, networkChanged: false,
};

/** The previous parcel layout and asset fields, insulated from edits to live game objects. */
export class ParcelLayoutRevision {
  private readonly sites = new Map<string, SiteSnapshot>();
  private scene?: SceneInputs;
  private nextOrder = 0;

  collect(state: GameState, hint?: ParcelLayoutDelta): RevisionChange {
    const now = sceneInputs(state), old = this.scene;
    this.scene = now;
    if (!old || hint?.global || old.islandId !== now.islandId || old.terrainVersion !== now.terrainVersion) {
      return this.reset(state, true);
    }

    const terrain = old.cells !== now.cells || old.voxels !== now.voxels || old.outdoors !== now.outdoors ||
      old.coast !== now.coast || old.terrace !== now.terrace;
    const works = old.spans !== now.spans || old.conduits !== now.conduits || old.streets !== now.streets;
    const stamped = old.revision !== now.revision || old.stamp !== now.stamp;
    if (!hint && (terrain || works || stamped)) return this.reset(state, terrain || stamped);

    if (hint) {
      const tiles = hint.workTiles ?? (hint.terrainChanged || terrain || works || stamped ? hint.tiles : []);
      // A revision with unlocated terrain/works edits must take the canonical full path.
      if (!tiles.length && (hint.terrainChanged || stamped && (terrain || works))) return this.reset(state, terrain || hint.terrainChanged);
      if (this.sites.size - hint.removed.length + hint.added.length !== state.elements.length) return this.reset(state, true);
      const changed: ParcelSiteChange[] = [];
      for (const site of hint.changed) {
        const before = this.sites.get(site.id);
        if (!before) return this.reset(state, true);
        const change = this.classify(site, before);
        if (change) changed.push(change);
      }
      if (!changed.length && !hint.added.length && !hint.removed.length && !tiles.length && !hint.networkChanged) return UNCHANGED;
      return this.apply(hint.added, changed, hint.removed, tiles, hint.terrainChanged, hint.networkChanged);
    }

    const added: PlacedElement[] = [], changed: ParcelSiteChange[] = [];
    let order = -1;
    for (const site of state.elements) {
      const before = this.sites.get(site.id);
      if (!before) {
        added.push(site);
        continue;
      }
      // Existing records retain their relative placement order. A different order can change overlap winners.
      if (added.length || before.order <= order) return this.reset(state, false);
      order = before.order;
      const change = this.classify(site, before);
      if (change) changed.push(change);
    }
    const removed: string[] = [];
    if (this.sites.size + added.length !== state.elements.length) {
      const present = new Set(state.elements.map(site => site.id));
      for (const id of this.sites.keys()) if (!present.has(id)) removed.push(id);
    }
    if (!changed.length && !added.length && !removed.length) return UNCHANGED;
    return this.apply(added, changed, removed);
  }

  private classify(site: PlacedElement, before: SiteSnapshot): ParcelSiteChange | undefined {
    const layout = !sameLayout(before, site), asset = !sameAsset(before, site);
    if (layout || asset) return { before, site, layout, asset };
  }

  private apply(added: readonly PlacedElement[], changed: readonly ParcelSiteChange[], removed: readonly string[],
    tiles: readonly string[] = [], terrainChanged = false, networkChanged = false): RevisionChange {
    const removedSites = [];
    for (const id of removed) {
      const before = this.sites.get(id);
      if (before) removedSites.push({ id, before });
      this.sites.delete(id);
    }
    for (const site of added) this.sites.set(site.id, snapshot(site, this.nextOrder++));
    for (const entry of changed) this.sites.set(entry.site.id, snapshot(entry.site, entry.before.order));
    return { full: false, added, changed, removed: removedSites, tiles, terrainChanged, networkChanged };
  }

  private reset(state: GameState, terrainChanged: boolean): RevisionChange {
    this.sites.clear();
    this.nextOrder = 0;
    for (const site of state.elements) this.sites.set(site.id, snapshot(site, this.nextOrder++));
    return { ...UNCHANGED, full: true, terrainChanged, networkChanged: true };
  }

  /** District connections depend on layout inputs, while art-only edits stay local to the renderer. */
  update(state: GameState): boolean {
    const diff = this.collect(state);
    return Boolean(diff.full || diff.added.length || diff.removed.length || diff.tiles.length || diff.changed.some(site => site.layout));
  }
}
