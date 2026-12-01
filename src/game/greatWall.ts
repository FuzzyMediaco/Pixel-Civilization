import type { CivElementDef } from "./catalog";
import type { GameState, PlacedElement } from "./simulation";
import { sampleTerrainAt } from "./voxelTerrain";
import type { Ctx } from "./designs/kit";
import { VOXEL_SIZE, VOXELS_PER_TILE } from "./voxelCore";

const wallId="great_wall";
export const linearBuild=(def?: Pick<CivElementDef,"id"|"isNetwork">): boolean =>
  Boolean(def?.isNetwork || def?.id===wallId);
const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const;
type Occupancy = ReadonlyMap<string, PlacedElement>;
type WallPose = Pick<PlacedElement,"gx"|"gz">;
const gateRoads = new Set(["roads", "dirt_roads", "paths", "trails"]);
const at = (occupied: Occupancy, x: number, z: number) => occupied.get(x+","+z);
export type WallGate = {axis: "x" | "z"; banks: [PlacedElement,PlacedElement]; road: PlacedElement};

/** Use a narrow dry crossing. The road keeps ownership of its tile and its travel graph. */
export function greatWallGateAt(occupied: Occupancy, {gx,gz}: WallPose, state?: GameState): WallGate | undefined {
  const road=at(occupied,gx,gz);
  if (!road || !gateRoads.has(road.defId) || road.overWater || state?.infrastructure?.spans?.[gx+","+gz] ||
    state?.infrastructure?.conduits?.[gx+","+gz]) return;
  const orientations = [[1,0],[0,1]] as const;
  for (const [x,z] of orientations) {
    const a=at(occupied,gx-x,gz-z), b=at(occupied,gx+x,gz+z);
    if (!a?.wallSegment || !b?.wallSegment) continue;
    const before=at(occupied,gx-z,gz-x), after=at(occupied,gx+z,gz+x);
    if (before && after && gateRoads.has(before.defId) && gateRoads.has(after.defId)) {
      return {axis:x?"x":"z",banks:[a,b],road};
    }
  }
}

function wallNeighbor(e: WallPose, occupied: Occupancy, dx: number, dz: number, state?: GameState) {
  const next = {gx:e.gx+dx,gz:e.gz+dz};
  const neighbor=at(occupied,next.gx,next.gz);
  if (neighbor?.wallSegment) return neighbor;
  const gate=neighbor && greatWallGateAt(occupied,next,state);
  if (gate?.axis === (dx ? "x" : "z")) return at(occupied,next.gx+dx,next.gz+dz);
}

export const greatWallMask=(e: WallPose & Partial<Pick<PlacedElement,"rotation">>, occupied: Occupancy, state?: GameState) => {
  let mask=0;
  for(const [i,[x,z]] of directions.entries()){
    if(wallNeighbor(e,occupied,x,z,state)) mask|=1<<i;
  }
  return mask || ((e.rotation??0)%2 ? 10 : 5);
};

export function greatWallRun(start: PlacedElement, occupied: Occupancy, state: GameState) {
  if (!start.wallSegment) return [start];
  const seen=new Set([start.id]), run=[start];
  for (const section of run) for (const [dx,dz] of directions) {
    const neighbor=wallNeighbor(section,occupied,dx,dz,state);
    if (!neighbor || seen.has(neighbor.id)) continue;
    seen.add(neighbor.id);
    run.push(neighbor);
  }
  return run;
}

export const wallSectionShare = (section: PlacedElement) => section.wallLegacyShare ?? .2;

/** A longer wall reaches more of the island. Bound the citywide effect of a continuous run. */
export function wallServiceShares(state: GameState, occupied: Occupancy) {
  const shares = new Map<string, number>();
  for (const section of state.elements) {
    if (!section.wallSegment || shares.has(section.id)) continue;
    const run = greatWallRun(section,occupied,state);
    const built = run.filter(wall=>wall.wallLegacyShare===undefined).length;
    const scale = built>25?25/built:1;
    for (const wall of run) shares.set(wall.id,wall.wallLegacyShare ?? wallSectionShare(wall)*scale);
  }
  return shares;
}

export type WallGround = (x: number, z: number) => number;
export function greatWallGround(state: GameState, x: number, z: number, base: number): WallGround {
  return (dx,dz) => sampleTerrainAt(state,x+dx,z+dz).elevation-base;
}

/** Steps and parapets meet on the same terrain sample at each shared tile edge. */
export function buildGreatWallSegment(c: Ctx, height: WallGround, gate?: {axis: "x" | "z"; roadHeight: number}) {
  const {v,lv,variant,conn}=c;
  const wall=["#a3977e","#b88d63","#a2a8a1","#ab8870"][variant];
  const dark=["#766d5f","#8d7157","#74838a","#695a4d"][variant];
  const coping=["#c9b99c","#c9a575","#e3e9e3","#d9bd92"][variant];
  const roof=["#6b665a","#8e734c","#71817f","#994b38"][variant];
  const arms = directions.filter((_,i)=>conn&(1<<i));
  const connections=arms.length || 2;
  const turn=arms.length===2 && arms[0][0]!==-arms[1][0] && arms[0][1]!==-arms[1][1];
  const groundSamples = new Map<string,number>();
  const surface=(x:number,z:number) => {
    const key=x+","+z;
    const known=groundSamples.get(key);
    if (known!==undefined) return known;
    const elevation=Math.round(height(x*VOXEL_SIZE,z*VOXEL_SIZE)/VOXEL_SIZE);
    groundSamples.set(key,elevation);
    return elevation;
  };
  const width = 2+Number(lv>=4);
  const deckAt=(x:number,z:number,dx:number,dz:number) => {
    // Approach a cliff over several nearby steps. Either tile samples the same
    // slopes on both sides of its joint, so the ends meet even on custom terrain.
    let tread=surface(x,z);
    for (let step=-12; step<=12; step++) {
      tread=Math.max(tread,surface(x+step*dx,z+step*dz)-Math.abs(step)*2);
    }
    return tread+3+Math.ceil(lv/2);
  };
  const half = VOXELS_PER_TILE/2;
  if (gate) {
    const roadTop=Math.round(gate.roadHeight/VOXEL_SIZE);
    for (let step=-half;step<half;step++) {
      const side=step<0?-1:1, distance=Math.abs(step+.5);
      const axisX=gate.axis==="x";
      const edge=axisX?deckAt(side*half,0,1,0):deckAt(0,side*half,0,1);
      const opening=Math.abs(step+.5)<half-2;
      const arch=roadTop+9+Math.floor(2*Math.sqrt(Math.max(0,1-(distance/(half-2))**2)));
      const top=distance>=half-1?edge:Math.max(edge,arch+2-Math.floor(distance/3));
      for(let across=-width;across<=width;across++) {
        const x=axisX?step:across,z=axisX?across:step;
        const foot=opening?Math.min(arch,top-1):Math.min(top-1,surface(x,z)-1);
        v.box(x,foot,z,x+1,top,z+1,across===width||across===-width?dark:wall);
        v.put(x,top,z,coping);
        if(Math.abs(across)===width && (step+half)%2===0) v.put(x,top+2,z,wall);
      }
    }
    if(variant===3) c.blink(0,roadTop+13,width,"#ffcc82");
    return;
  }
  const junction=Math.max(...arms.map(([dx,dz])=>deckAt(0,0,dx,dz)),surface(0,0)+3+Math.ceil(lv/2));
  for(const [dx,dz] of arms) for(let step=0;step<half;step++) {
    const x=dx*step - Number(dx<0), z=dz*step - Number(dz<0);
    const boundary=step===half-1 ? half : step;
    const natural=deckAt(dx*boundary,dz*boundary,dx,dz);
    const shared=step===half-1 ? natural : Math.max(natural,junction-2*step);
    for (let across=-width;across<=width;across++) {
      const a=x+dz*across, b=z+dx*across;
      const foot=Math.max(shared-48,Math.min(shared-4,surface(a,b)-1));
      v.box(a,foot,b,a+1,shared,b+1,(step+across+16)%5===0?dark:wall);
      v.put(a,shared,b,coping);
      if(Math.abs(across)===width && step>width-1){
        v.put(a,shared+1,b,dark);
        if((step+variant)%2===0 || lv>=4)v.put(a,shared+2,b,coping);
        if(lv>=5 && step%2===0 && variant!==1)v.put(a,shared+3,b,wall);
      }
    }
  }
  if (lv>=2 && (turn || connections!==2)) {
    const span=lv>=4?4:3;
    const base=junction-2;
    const top=base+5+lv;
    for(let x=-span;x<=span;x++)for(let z=-span;z<=span;z++){
      v.box(x,Math.min(surface(x,z)-1,base),z,x+1,base,z+1,wall);
      if(Math.abs(x)===span||Math.abs(z)===span)for(let y=base;y<top;y++){
        if(y===top-2&&Math.abs(x+z)%3===0)continue;
        if(x>=-1&&x<=1&&z===span&&y<base+3)continue;
        v.put(x,y,z,(y+x+z+22)%6===0?dark:wall);
      }
      if(lv>=3)v.put(x,top+Math.floor((span-Math.max(Math.abs(x),Math.abs(z)))/2),z,roof);
    }
    v.put(0,top+3,0,coping);
    if(variant===3||lv>=4) c.blink(0,top+2,0,"#ffcc82");
  }
}
