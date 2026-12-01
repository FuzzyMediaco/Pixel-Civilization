import { FOOTBRIDGE_IDS } from "./outdoorCatalog";
import { decodeOutdoorTrack } from "./outdoorTiles";
import type { GameState, PlacedElement } from "./simulation";
import { readTileColumns, type VoxelCoord } from "./voxelTerrain";
import { VOXEL_SIZE, VOXELS_PER_TILE } from "./voxelCore";

type Pose = Pick<PlacedElement,"gx"|"gz"|"rotation">;
const N = VOXELS_PER_TILE;
const forward = [[0,1],[1,0],[0,-1],[-1,0]] as const;

export function footbridgePorts({gx,gz,rotation}: Pose): [VoxelCoord,VoxelCoord] {
  const [dx,dz] = forward[rotation & 3];
  const cx=gx*N+N/2, cz=gz*N+N/2;
  return [-1,1].map(side=>{
    const x=side*dx,z=side*dz;
    return {vx:cx+x*(N/2)+(x<0?-1:0),vz:cz+z*(N/2)+(z<0?-1:0)};
  }) as [VoxelCoord,VoxelCoord];
}

function portGround(state: GameState, {vx,vz}: VoxelCoord) {
  const gx=Math.floor(vx/N),gz=Math.floor(vz/N), key=gx+","+gz;
  const i=(vz-gz*N)*N+vx-gx*N;
  const tile=readTileColumns(state,gx,gz);
  const y=tile.y[i];
  const wet=tile.w[i]!==0 && tile.wl[i]-y>.03;
  return {y:wet?tile.wl[i]+.22:y+.022,wet,track:state.infrastructure?.outdoors?.[key]?.track,i};
}

export function chooseFootbridgeRotation(state: GameState, gx:number, gz:number, preferred:number) {
  const score = (rotation:number) => footbridgePorts({gx,gz,rotation}).reduce((total,port)=>{
    const end=portGround(state,port);
    return total + Number(!end.wet) + (end.track && decodeOutdoorTrack(end.track)[end.i] ? 3 : 0);
  },0);
  const cross = (preferred+1)%4;
  return score(cross)>score(preferred)?cross:preferred;
}

export function footbridgeGrade(state: GameState, site: Pose & {defId:string; variant?:number}, baseY: number): [number,number] | undefined {
  if (!FOOTBRIDGE_IDS.has(site.defId)) return;
  const [a,b]=footbridgePorts(site);
  // The authored end treads are two voxels high, except the stepped rope approaches.
  const rope=site.defId==="rope_footbridge";
  const top=(rope?4+Number(site.variant===2):2)*VOXEL_SIZE;
  const adjustment=(port:VoxelCoord)=>{
    const end=portGround(state,port);
    return end.y-baseY-top+(rope && end.wet ? .5 : 0);
  };
  return [adjustment(a),adjustment(b)];
}
