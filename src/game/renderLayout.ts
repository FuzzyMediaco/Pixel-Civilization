import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";
import { greatWallGateAt } from "./greatWall";
import { ParcelLayoutRevision, type ParcelLayoutDelta } from "./parcelLayoutRevision";
import { ParcelLayoutDependencies } from "./parcelLayoutDependencies";
import { forEachOccupiedTile, ParcelOccupancy, type ParcelLookup } from "./parcelOccupancy";
import { ELEMENT_BY_ID, type CivElementDef } from "./catalog";
import { BuildingCollisionIndex } from "./buildingCollision";
import { getParcelEdges, getParcelEdgeKey, roadSiteAccess } from "./parcelEdges";
import type { DrivewayApron } from "./gradedDriveway";
import { getParcelSoils } from "./parcelGeometry";
import { corridorArt, roadBounds } from "./roadCorridors";
import { getRoadGrade, roadMaxHalfRise, ROAD_PAVEMENT_CLEARANCE, type RoadGrade } from "./roadGrades";
import { getNetworkConnMask, gridToWorldCenter, type GameState, type PlacedElement } from "./simulation";
import { bindParcelRoadLookup, getTerrainCell, tileKey } from "./terrain";
import { isLandformElement, stripsFlatGroundSlabInWorld } from "./terrainInteraction";
import { footbridgeGrade } from "./footbridges";
import { outdoorContact, outdoorGroundKey } from "./outdoorGround";
import { sampleTerrainAt, worldToVoxel, type VoxelColumnEdit, type VoxelTilePatch } from "./voxelTerrain";

type RoadRenderSite = Pick<PlacedElement, "gx" | "gz" | "defId" | "spanX" | "spanZ" | "roadAxis">;
const roadGroundKeys = new WeakMap<VoxelTilePatch, string>();

/** A deck preview below an existing channel must still be hidden by its arches and trough. */
export function roadBeneathConduit(state: GameState, road: RoadRenderSite): boolean {
  const conduits = state.infrastructure?.conduits;
  if (!conduits) return false;
  const bounds = roadBounds(road);
  for (let z = Math.floor(bounds.minZ); z < bounds.maxZ; z++) {
    for (let x = Math.floor(bounds.minX); x < bounds.maxX; x++) {
      if (conduits[tileKey(x, z)]) return true;
    }
  }
  return false;
}

/** Rebuild a graded road only when its profile or the ground beneath its own footprint changes. */
export function roadGradeRenderKey(state: GameState, road: RoadRenderSite, grade: RoadGrade): string {
  const bounds = roadBounds(road);
  const infrastructure = state.infrastructure;
  const pieces = [state.islandId, String(state.terrainVersion ?? 1), tileKey(road.gx, road.gz), grade.terrain ? "terrain" : grade.bench ? "bench" : "", grade.center, ...grade.edges];
  const skirtReach = VOXEL_SIZE / TILE_SIZE;
  for (let z = Math.floor(bounds.minZ - skirtReach); z <= bounds.maxZ + skirtReach; z++) {
    for (let x = Math.floor(bounds.minX - skirtReach); x <= bounds.maxX + skirtReach; x++) {
      const key = tileKey(x, z);
      const patch = infrastructure?.voxels?.[key];
      if (!patch) {
        pieces.push(infrastructure?.cells[key]?.elevation ?? "");
        continue;
      }
      let token = roadGroundKeys.get(patch);
      if (token === undefined) {
        token = Object.entries(patch.cols).map(([index, column]) => `${index}:${column.y}`).join(",") +
          "|" + (patch.beach?.join(",") ?? "");
        roadGroundKeys.set(patch, token);
      }
      pieces.push(token, infrastructure?.cells[key]?.elevation ?? "");
    }
  }
  return pieces.join("/");
}

export function roadPreviewGround(edits: readonly VoxelColumnEdit[]): ReadonlyMap<string, number> {
  return new Map(edits.map(edit => [tileKey(edit.vx, edit.vz), edit.col.y]));
}

type ParcelGround = (def: CivElementDef, x: number, z: number) => number;

export function roadDrivewayAprons(
  state: GameState, road: Parameters<typeof roadSiteAccess>[0], grade: RoadGrade | undefined,
  occupancy: ReadonlyMap<string, PlacedElement>, ground: ParcelGround,
): DrivewayApron[] | undefined {
  if (!grade) return;
  const aprons: DrivewayApron[] = [];
  const maxRise = grade.bench ? roadMaxHalfRise(road.defId, grade) + ROAD_PAVEMENT_CLEARANCE : 1.3;
  for (const { site, kind, dx, dz } of roadSiteAccess({ ...road, roadGrade: grade }, occupancy, state)) {
    const def = ELEMENT_BY_ID[site.defId];
    if (kind !== "drive" || def?.domain !== "land") continue;
    const side = dx > 0 ? 1 : dx < 0 ? 3 : dz > 0 ? 2 : 0;
    const [wx, wz] = gridToWorldCenter(site.gx, site.gz, site.spanX, site.spanZ);
    const height = site.estate ? site.estate.base + 0.025 : ground(def, wx, wz) + VOXEL_SIZE;
    const rise = height - grade.edges[side];
    if (rise > 0.05 && rise <= maxRise) aprons.push({ side, height });
  }
  return aprons.length ? aprons : undefined;
}

export function roadApronRenderKey(aprons?: readonly DrivewayApron[]): string {
  return aprons?.map(({ side, height }) => `${side}:${height.toFixed(3)}`).join("/") ?? "";
}

export function roadGradeAppearance(
  state: GameState, wx: number, wz: number, roadGrade: RoadGrade | undefined,
  earthworks?: ReadonlyMap<string, number>, roadAprons?: readonly DrivewayApron[],
) {
  if (!roadGrade) return {};
  return {
    roadGrade,
    roadAprons,
    roadGround: (x: number, z: number) => {
      if (earthworks) {
        const [vx, vz] = worldToVoxel(wx + x, wz + z);
        const bed = earthworks.get(tileKey(vx, vz));
        if (bed !== undefined) return bed;
      }
      return sampleTerrainAt(state, wx + x, wz + z).elevation;
    },
  };
}

function renderParcel(state:GameState,el:PlacedElement,def:CivElementDef,occupancy:ReadonlyMap<string,PlacedElement>,
  ground:(def:CivElementDef,x:number,z:number)=>number){
  const connMask=(def.isNetwork || el.wallSegment)?getNetworkConnMask(state.elements,el,occupancy,state):0;
  const swapped=!def.isNetwork && el.rotation%2===1;
  const localSpanX=swapped?el.spanZ:el.spanX, localSpanZ=swapped?el.spanX:el.spanZ;
  const worksSpan=state.infrastructure?.spans[tileKey(el.gx,el.gz)];
  const pose=def.isNetwork?{...el,rotation:0}:el;
  const edges=getParcelEdges(pose,occupancy,state).filter(e=>e.kind!=="road" && e.kind!=="rail" && e.kind!=="channel");
  const soils=def.domain==="land"?getParcelSoils(state,pose):undefined;
  const corridor=corridorArt(el,occupancy);
  const strip=el.sculptsTerrain || stripsFlatGroundSlabInWorld(el.defId);
  let terrainOverbuilt=false,worldSculpted=!!el.beachGrade ||
    (def.category==="nature_terrain" && (!isLandformElement(el.defId) || !!el.sculptsTerrain));
  if(strip){
    for(let dx=0;dx<el.spanX;dx++)for(let dz=0;dz<el.spanZ;dz++){
      const x=el.gx+dx,z=el.gz+dz,k=tileKey(x,z);
      if(el.sculptsTerrain && !def.isNetwork && occupancy.get(k)?.id!==el.id)terrainOverbuilt=true;
      if(state.infrastructure?.voxels?.[k] || (!el.sculptsTerrain && getTerrainCell(state,x,z).kind==="coast"))worldSculpted=true;
    }
  }
  const [wx,wz]=gridToWorldCenter(el.gx,el.gz,el.spanX,el.spanZ);
  // An estate's model is built on its own base level, wherever the parcel's centre falls.
  const roadGrade = def.isRoadNetwork && !worksSpan ? getRoadGrade(state, el.gx, el.gz, occupancy) : undefined;
  const roadAprons = roadDrivewayAprons(state, el, roadGrade, occupancy, ground);
  const baseY = roadGrade ? roadGrade.center - VOXEL_SIZE
    : el.estate ? el.estate.base + 0.025 - VOXEL_SIZE : ground(def, wx, wz);
  const footbridge = footbridgeGrade(state,el,baseY);
  const contact = outdoorContact(def, worldSculpted);
  const groundKey = contact ? outdoorGroundKey(state, el, baseY) : "";
  const join = def.isRoadNetwork ? greatWallGateAt(occupancy,el,state) : undefined;
  const gate = join && { axis: join.axis, banks: join.banks.map(({id,level,variant})=>({id,level,variant})) };
  const gateKey = gate ? [gate.axis,...gate.banks.flatMap(wall=>[wall.id,wall.level,wall.variant])].join("/") : "";
  const deckKey = worksSpan ? [worksSpan.run, worksSpan.axis, worksSpan.startHeight, worksSpan.endHeight,
    worksSpan.direction, worksSpan.mode, worksSpan.shape, worksSpan.end, worksSpan.corridorWidth].join("/") : "";
  const key=[el.estate?.base??"",JSON.stringify(corridor)??"",terrainOverbuilt?"coexist":"",worldSculpted?"ws":"",deckKey,roadGrade && roadGradeRenderKey(state, el, roadGrade),roadApronRenderKey(roadAprons),
    el.wallSegment?"wall-section":"",el.defId,localSpanX+"x"+localSpanZ,"R"+el.rotation,"C"+connMask,getParcelEdgeKey(edges),soils??"",footbridge?.join(","),groundKey,gateKey].join("|");
  return {localSpanX,localSpanZ,connMask,edges,soils,corridor,worldSculpted,terrainOverbuilt,worksSpan,roadGrade,roadAprons,footbridge,contact,gate,wx,wz,baseY,key};
}
export type RenderParcel = ReturnType<typeof renderParcel>;

export interface RenderLayoutChanges {
  readonly full: boolean;
  readonly layoutIds: ReadonlySet<string>;
  readonly assetIds: ReadonlySet<string>;
  readonly removed: ReadonlySet<string>;
  readonly occupancyTiles: ReadonlySet<string>;
  readonly dirtyTiles: ReadonlySet<string>;
  readonly topologyChanged: boolean;
  readonly networkChanged: boolean;
  readonly terrainChanged: boolean;
}

const noChanges = new Set<string>();
const unchanged: RenderLayoutChanges = {
  full: false, layoutIds: noChanges, assetIds: noChanges, removed: noChanges,
  occupancyTiles: noChanges, dirtyTiles: noChanges, topologyChanged: false, networkChanged: false, terrainChanged: false,
};
const berths = new Set(["docks", "ferry_landings", "seafood_pier"]);

function networkSite(site: Pick<PlacedElement, "defId" | "wallSegment">): boolean {
  return Boolean(site.wallSegment || ELEMENT_BY_ID[site.defId]?.isNetwork);
}

/** Indexed layout facts. Site model keys and scene activity have a separate revision from parcel geometry. */
export class RenderLayout {
  private readonly topology = new ParcelLayoutRevision();
  private readonly index = new ParcelOccupancy();
  readonly spatial: ParcelLookup = this.index;
  private readonly dependencies = new ParcelLayoutDependencies(this.index.occupancy());
  readonly occupancy: ReadonlyMap<string, PlacedElement> = this.dependencies;
  readonly parcels = new Map<string, RenderParcel>();
  blockers = new BuildingCollisionIndex([]);
  changes = unchanged;
  revision = 0;
  assetRevision = 0;

  /** Latest site data observed by the layout. Mutable simulation status belongs to the scene state. */
  byId(id: string): PlacedElement | undefined { return this.index.byId(id); }

  /** Include overlapping parcels and open courtyard tiles when sweeping a selection. */
  sitesCovering(gx: number, gz: number): PlacedElement[] {
    const sites = [];
    for (const id of this.dependencies.readersOf(tileKey(gx, gz)) ?? []) {
      const site = this.index.byId(id);
      if (site && gx >= site.gx && gx < site.gx + site.spanX && gz >= site.gz && gz < site.gz + site.spanZ) sites.push(site);
    }
    return sites.sort((first, second) => this.index.orderOf(first.id) - this.index.orderOf(second.id));
  }

  update(state: GameState, ground: ParcelGround, delta?: ParcelLayoutDelta): boolean {
    const changed = this.topology.collect(state, delta);
    bindParcelRoadLookup(this.occupancy, state.elements);
    if (changed.full) {
      const removed = new Set(this.parcels.keys());
      this.index.reset(state.elements);
      this.dependencies.clear();
      this.parcels.clear();
      for (const site of state.elements) {
        this.render(state, site, ground);
        removed.delete(site.id);
      }
      this.blockers = new BuildingCollisionIndex(state.elements);
      const layoutIds = new Set(this.parcels.keys());
      this.changes = { ...unchanged, full: true, layoutIds, assetIds: layoutIds, removed,
        topologyChanged: true, networkChanged: true, terrainChanged: changed.terrainChanged };
      this.revision++;
      this.assetRevision++;
      return true;
    }
    if (!changed.added.length && !changed.changed.length && !changed.removed.length && !changed.tiles.length) {
      this.changes = changed.networkChanged ? { ...unchanged, networkChanged: true } : unchanged;
      return changed.networkChanged;
    }

    const layoutIds = new Set<string>(), assetIds = new Set<string>(), removed = new Set<string>();
    const occupancyTiles = new Set<string>(), shorelineTiles = new Set<string>();
    let networkChanged = changed.networkChanged;
    const dirtySite = (site: Pick<PlacedElement, "defId" | "gx" | "gz" | "spanX" | "spanZ" | "wallSegment">) => {
      forEachOccupiedTile(site, key => {
        occupancyTiles.add(key);
        if (berths.has(site.defId)) shorelineTiles.add(key);
      });
      networkChanged ||= networkSite(site);
    };

    for (const {id, before} of changed.removed) {
      dirtySite(before);
      this.index.remove(id);
      this.blockers.remove(id);
      this.dependencies.remove(id);
      this.parcels.delete(id);
      removed.add(id);
    }
    for (const site of changed.added) {
      this.index.upsert(site);
      this.blockers.upsert(site);
      dirtySite(site);
      layoutIds.add(site.id);
      assetIds.add(site.id);
    }
    for (const {site, before, layout, asset} of changed.changed) {
      this.index.upsert(site);
      if (asset) assetIds.add(site.id);
      if (layout) {
        this.blockers.upsert(site);
        dirtySite(before);
        dirtySite(site);
        layoutIds.add(site.id);
      }
    }
    for (const key of occupancyTiles) this.dependencies.addReaders(key, layoutIds);
    // Road shoulders can sample the next tile. Shore deposits sample adjacent columns and berth inlets.
    // Revisit those local terrain readers even when their own occupancy is unchanged.
    const terrainTiles = new Set([...changed.tiles, ...shorelineTiles]);
    const dirtyTiles = new Set(occupancyTiles);
    for (const key of terrainTiles) {
      const comma = key.indexOf(","), x = Number(key.slice(0, comma)), z = Number(key.slice(comma + 1));
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        const nearby = tileKey(x + dx, z + dz);
        dirtyTiles.add(nearby);
        this.dependencies.addReaders(nearby, layoutIds);
      }
    }
    for (const id of layoutIds) {
      const site = this.index.byId(id);
      if (site) this.render(state, site, ground);
    }

    const topologyChanged = Boolean(layoutIds.size || removed.size || terrainTiles.size);
    this.changes = { full: false, layoutIds, assetIds, removed, occupancyTiles, dirtyTiles, topologyChanged,
      networkChanged, terrainChanged: changed.terrainChanged || shorelineTiles.size > 0 };
    if (topologyChanged) this.revision++;
    if (assetIds.size) this.assetRevision++;
    return true;
  }

  private render(state: GameState, site: PlacedElement, ground: ParcelGround): void {
    const def = ELEMENT_BY_ID[site.defId];
    if (!def) {
      this.dependencies.remove(site.id);
      this.parcels.delete(site.id);
      return;
    }
    this.parcels.set(site.id, this.dependencies.record(site, () => renderParcel(state, site, def, this.dependencies, ground)));
  }
}
