import { aqueductEraPalette, type AqueductBay } from "./aqueductArt";
import type { EraKey } from "./eraStyles";
import { buildOccupancyMap, getNetworkConnMask, type GameState, type PlacedElement } from "./simulation";
import { corridorArt } from "./roadCorridors";
import { getRoadGrade, isGradeRoad, roadNaturalPavementHeight, roadPavementContains, sampleRoadMeshHeight } from "./roadGrades";
import { sampleTerrainAt, VOXEL_PITCH, VOXELS_PER_TILE } from "./voxelTerrain";
import { TILE_SIZE } from "./voxelCore";
import { aqueductPorts, CONDUIT_CLEARANCE, conduitLevel, DIRECTIONS, getTerrainCell, tileKey } from "./terrain";

// Road clearance is measured to the waterline; the channel bed occupies the top 0.30 m.
// Raised lane markings on divided roads stand up to 0.017 m above the traffic plane.
const PASSAGE = CONDUIT_CLEARANCE - .30 + .02;
const pitch = VOXEL_PITCH, cells = VOXELS_PER_TILE;

export function aqueductRoadCrossing(state: GameState, gx: number, gz: number, ports: number, height: number,
  occupancy: Map<string,PlacedElement>): Pick<AqueductBay, "roadOpening"|"roadPortal"> {
  const left = gx*TILE_SIZE, north = gz*TILE_SIZE, cx = left+TILE_SIZE/2, cz = north+TILE_SIZE/2;
  const fields: number[] = [];
  let roadPortal: AqueductBay["roadPortal"];
  for (const [dx,dz] of [[0,0],...DIRECTIONS]) {
    const road = occupancy.get(tileKey(gx+dx,gz+dz));
    if (!road || !isGradeRoad(state,road) || ((dx || dz) && !road.roadAxis)) continue;
    const corridor = corridorArt(road,occupancy), mask = getNetworkConnMask(state.elements,road,occupancy,state);
    const grade = getRoadGrade(state,road.gx,road.gz,occupancy);
    const plane = grade?.center ?? roadNaturalPavementHeight(state,road.gx,road.gz);
    const rx = (road.gx+.5)*TILE_SIZE, rz = (road.gz+.5)*TILE_SIZE;
    const paved = (x: number,z: number) => roadPavementContains(road.defId,mask,x-rx,z-rz,corridor);
    const top = (x: number,z: number) => grade ? sampleRoadMeshHeight(grade,x-rx,z-rz,corridor) : plane;
    for (let iz=0; iz<cells; iz++) for (let ix=0; ix<cells; ix++) {
      const x=left+ix*pitch, z=north+iz*pitch;
      if (!paved(x+pitch/2,z+pitch/2)) continue;
      const idx=iz*cells+ix;
      fields[idx]=Math.max(fields[idx] ?? -Infinity,top(x,z),top(x+pitch,z),top(x,z+pitch),top(x+pitch,z+pitch));
    }
    // Beneath a parallel street the former centreline piers would all disappear.
    // A transverse stone cap picks up the trough on two feet outside the paved lane.
    if (dx || dz) continue;
    const axis = corridor?.axis ?? ((mask&10) && !(mask&5) ? "x" : "z");
    const alongPorts = axis==="x" ? 10 : 5;
    if ((ports & ~alongPorts) && (ports & (ports-1))) continue;
    const cross = (offset:number) => axis==="x" ? [cx,cz+offset] : [cx+offset,cz];
    const feet = [-1,1].map(sign => {
      const reach = (corridor?.width ?? 1)*TILE_SIZE/2;
      for (let d=.5; d<=reach; d+=pitch) {
        const [insideX,insideZ] = cross(sign*(d-.2));
        if (paved(insideX,insideZ)) continue;
        const [x,z] = cross(sign*d), site = occupancy.get(tileKey(Math.floor(x/TILE_SIZE),Math.floor(z/TILE_SIZE)));
        const ground = sampleTerrainAt(state,x,z);
        if ((site && site.id!==road.id && !site.sculptsTerrain) || ground.water!=="dry" || ground.overhang) continue;
        return { at: axis==="x" ? z : x, ground: ground.elevation };
      }
    });
    if (feet[0] && feet[1]) {
      let ceiling = -Infinity;
      const center = axis==="x" ? cz : cx;
      for (let at=feet[0].at; at<=feet[1].at; at+=pitch/2) {
        const [x,z] = cross(at-center);
        if (paved(x,z)) ceiling = Math.max(ceiling,top(x,z)+PASSAGE);
      }
      const underside = Math.min(height-.30,Math.max(height-.49,ceiling));
      roadPortal = {axis,low:feet[0].at,high:feet[1].at,
        lowGround:feet[0].ground,highGround:feet[1].ground,underside};
    }
  }
  if (!fields.length) return {};
  return {roadPortal, roadOpening(x,z,width,depth) {
    let floor = -Infinity;
    const maxX = Math.min(cells, Math.ceil((x+width-left)/pitch)), maxZ = Math.min(cells,Math.ceil((z+depth-north)/pitch));
    for (let iz=Math.max(0,Math.floor((z-north)/pitch)); iz<maxZ; iz++)
      for (let ix=Math.max(0,Math.floor((x-left)/pitch)); ix<maxX; ix++)
        floor = Math.max(floor,fields[iz*cells+ix] ?? -Infinity);
    return floor + PASSAGE;
  }};
}

export function aqueductBayAt(state: GameState, gx: number, gz: number, era: EraKey = "original", wet = false, occupancy?: Map<string,PlacedElement>): AqueductBay | undefined {
  const ducts = state.infrastructure?.conduits;
  const duct = ducts?.[tileKey(gx, gz)];
  if (!duct || !ducts) return undefined;
  const ports = aqueductPorts(ducts, gx, gz);
  const neighbors = DIRECTIONS.map(([dx, dz], index) => ports & (1 << index) ? ducts[tileKey(gx + dx, gz + dz)] : undefined);
  return {
    ...aqueductRoadCrossing(state,gx,gz,ports,duct.height,occupancy ?? buildOccupancyMap(state.elements)),
    x: gx * 4 + 2, z: gz * 4 + 2, ground: getTerrainCell(state, gx, gz).elevation, height: duct.height,
    level: conduitLevel(duct), style: duct.style, palette: aqueductEraPalette(era, duct.style), wet, ports,
    heights: neighbors.map(n => n?.height), neighborLevels: neighbors.map(n => n && conduitLevel(n)),
  };
}
