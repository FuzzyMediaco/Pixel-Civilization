import type { CivElementDef } from "./catalog";
import type { GameState, PlacedElement } from "./simulation";
import { sampleTerrainAt } from "./voxelTerrain";
import type { Ctx } from "./designs/kit";

const wallId="great_wall";
export const linearBuild=(def?: Pick<CivElementDef,"id"|"isNetwork">): boolean =>
  Boolean(def?.isNetwork || def?.id===wallId);
const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const;
export const greatWallMask=(e: Pick<PlacedElement,"gx"|"gz"> & Partial<Pick<PlacedElement,"rotation">>, occupied: ReadonlyMap<string,PlacedElement>) => {
  let mask=0;
  for(const [i,[x,z]] of directions.entries()){
    const neighbor=occupied.get((e.gx+x)+","+(e.gz+z));
    if(neighbor?.defId===wallId) mask|=1<<i;
  }
  return mask || ((e.rotation??0)%2 ? 10 : 5);
};

export type WallGround = (x: number, z: number) => number;
export function greatWallGround(state: GameState, x: number, z: number, base: number): WallGround {
  return (dx,dz) => sampleTerrainAt(state,x+dx,z+dz).elevation-base;
}

/** Steps and parapets meet on the same terrain sample at each shared tile edge. */
export function buildGreatWallSegment(c: Ctx, height: WallGround) {
  const {v,lv,variant,conn}=c;
  const wall=["#a3977e","#b88d63","#a2a8a1","#ab8870"][variant];
  const dark=["#766d5f","#8d7157","#74838a","#695a4d"][variant];
  const coping=["#c9b99c","#c9a575","#e3e9e3","#d9bd92"][variant];
  const roof=["#6b665a","#8e734c","#71817f","#994b38"][variant];
  const arms = directions.filter((_,i)=>conn&(1<<i));
  const connections=arms.length || 2;
  const turn=arms.length===2 && arms[0][0]!==-arms[1][0] && arms[0][1]!==-arms[1][1];
  const surface=(x:number,z:number) => Math.round(height(x/4,z/4)*4);
  const width = 2+Number(lv>=4);
  const deckAt=(x:number,z:number) => surface(x,z)+3+Math.ceil(lv/2);
  for(const [dx,dz] of arms) for(let step=0;step<8;step++) {
    const x=dx*step - Number(dx<0), z=dz*step - Number(dz<0);
    const boundary=step===7 ? 8 : step;
    const natural=deckAt(dx*boundary,dz*boundary);
    const before=deckAt(dx*(boundary-1),dz*(boundary-1));
    const shared=step===7 ? natural : Math.max(natural,before-1);
    for (let across=-width;across<=width;across++) {
      const a=x+dz*across, b=z+dx*across;
      const foot=Math.max(shared-26,Math.min(shared-4,surface(a,b)-1));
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
    const base=deckAt(0,0)-2;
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
