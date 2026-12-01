import { TILE_SIZE, VOXEL_SIZE } from "./voxelCore";
import { greatWallGateAt } from "./greatWall";
import { ParcelLayoutRevision } from "./parcelLayoutRevision";
import { ELEMENT_BY_ID, type CivElementDef } from "./catalog";
import { BuildingCollisionIndex } from "./buildingCollision";
import { getParcelEdges, getParcelEdgeKey, roadSiteAccess } from "./parcelEdges";
import type { DrivewayApron } from "./gradedDriveway";
import { getParcelSoils } from "./parcelGeometry";
import { corridorArt, roadBounds } from "./roadCorridors";
import { getRoadGrade, roadMaxHalfRise, ROAD_PAVEMENT_CLEARANCE, type RoadGrade } from "./roadGrades";
import { buildOccupancyMap, getNetworkConnMask, gridToWorldCenter, type GameState, type PlacedElement } from "./simulation";
import { getTerrainCell, tileKey } from "./terrain";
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
  const pieces = [state.islandId, String(state.terrainVersion ?? 1), tileKey(road.gx, road.gz), grade.terrain ? "terrain" : "", grade.center, ...grade.edges];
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

function renderParcel(state:GameState,el:PlacedElement,def:CivElementDef,occupancy:Map<string,PlacedElement>,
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
  const gate = def.isRoadNetwork ? greatWallGateAt(occupancy,el,state) : undefined;
  const gateKey = gate ? [gate.axis,...gate.banks.flatMap(wall=>[wall.id,wall.level,wall.variant])].join("/") : "";
  const deckKey = worksSpan ? [worksSpan.run, worksSpan.axis, worksSpan.startHeight, worksSpan.endHeight,
    worksSpan.direction, worksSpan.mode, worksSpan.shape, worksSpan.end, worksSpan.corridorWidth].join("/") : "";
  const key=[el.estate?.base??"",JSON.stringify(corridor)??"",terrainOverbuilt?"coexist":"",worldSculpted?"ws":"",deckKey,roadGrade && roadGradeRenderKey(state, el, roadGrade),roadApronRenderKey(roadAprons),
    el.wallSegment?"wall-section":"",el.defId,localSpanX+"x"+localSpanZ,"R"+el.rotation,"C"+connMask,getParcelEdgeKey(edges),soils??"",footbridge?.join(","),groundKey,gateKey].join("|");
  return {localSpanX,localSpanZ,connMask,edges,soils,corridor,worldSculpted,terrainOverbuilt,worksSpan,roadGrade,roadAprons,footbridge,contact,gate,wx,wz,baseY,key};
}
/** Render-only cache: simulation object identity may change on ticks or be edited in place. */
export class RenderLayout {
  private topology=new ParcelLayoutRevision();
  parcels=new Map<string,ReturnType<typeof renderParcel>>();
  blockers=new BuildingCollisionIndex([]);
  occupancy=new Map<string,PlacedElement>();
  update(state:GameState,ground:(def:CivElementDef,x:number,z:number)=>number):boolean{
    if(!this.topology.update(state))return false;
    const occupancy=this.occupancy=buildOccupancyMap(state.elements);
    this.parcels.clear();
    for(const el of state.elements){
      const def=ELEMENT_BY_ID[el.defId];if(def)this.parcels.set(el.id,renderParcel(state,el,def,occupancy,ground));
    }
    this.blockers=new BuildingCollisionIndex(state.elements);
    return true;
  }
}
