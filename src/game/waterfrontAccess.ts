import { ELEMENT_BY_ID } from "./catalog";
import type { GameState, PlacedElement } from "./simulation";
import { getTerrainCell } from "./terrain";
import { withinMap } from "./mapBounds";
import type { Hull, Point, TravelNetwork } from "./travelNetwork";
import { sampleVoxelColumn } from "./voxelTerrain";

/** The standard pedestrian connection can use a shallow local passenger boat. */
const publicHull: Hull = { beam: 1.1, draft: .18, height: .72 };
const dirs = [[0,1],[1,0],[0,-1],[-1,0]] as const;
const key = (x: number, z: number) => x + "," + z;
type Bank = { id: string; dry: Point; water: Point; region: string; sites: Set<string>; streets: Set<string> };
export interface WaterfrontAccess {
  banks: Map<string, Bank>;
  sites: Map<string, string>;
  virtualStop(id: string): PlacedElement | undefined;
}
const empty: WaterfrontAccess = { banks: new Map(), sites: new Map(), virtualStop: () => undefined };
const isChannel = (form?: string) => form === "river" || form === "canal";
const maxSlope = .95;

export function buildWaterfrontAccess(s: GameState, nav: TravelNetwork): WaterfrontAccess {
  const cells = s.infrastructure?.cells;
  if (!cells || !Object.values(cells).some(c => isChannel(c.form))) return empty;
  const channels = new Map<string, Point>();
  for (const [k, c] of Object.entries(cells)) {
    if (!isChannel(c.form)) continue;
    const [x,z] = k.split(",").map(Number);
    if (withinMap(x,z) && nav.water.canPass(x,z,publicHull)) channels.set(k,[x,z]);
  }
  const regions = new Map<string, string>();
  for (const [start, point] of channels) {
    if (regions.has(start)) continue;
    const queue = [point];
    regions.set(start, start);
    for (let i=0;i<queue.length;i++) for (const [dx,dz] of dirs) {
      const [x,z] = queue[i], nk=key(x+dx,z+dz), next=channels.get(nk);
      if (!next || regions.has(nk) || !nav.water.canStep(x,z,next[0],next[1],publicHull)) continue;
      regions.set(nk,start);
      queue.push(next);
    }
  }
  const mouths=new Map<string,Point>();
  for(const [where,[x,z]] of channels){
    const region=regions.get(where)!;
    if(mouths.has(region))continue;
    if(dirs.some(([dx,dz])=>{
      const nx=x+dx,nz=z+dz;
      return withinMap(nx,nz)&&!channels.has(key(nx,nz))&&nav.water.cell(nx,nz).salt&&nav.water.canStep(x,z,nx,nz,publicHull);
    }))mouths.set(region,[x,z]);
  }
  const oceanLinks=new Map<string,string>();
  for(const [group,from] of mouths){
    for(const [other,to] of mouths){
      if(group===other||!oceanLinks.has(other))continue;
      if(nav.path([from],[to],"ferry",publicHull)){oceanLinks.set(group,oceanLinks.get(other)!);break;}
    }
    if(!oceanLinks.has(group))oceanLinks.set(group,group);
  }
  for(const [tile,group] of regions)regions.set(tile,oceanLinks.get(group)??group);
  const allBanks = new Map<string, Bank>();
  for (const [waterKey,[x,z]] of channels) {
    for (const [dx,dz] of dirs) {
      const gx=x+dx,gz=z+dz;
      if (!withinMap(gx,gz)) continue;
      const nextKey=key(gx,gz), shore=getTerrainCell(s,gx,gz);
      if (shore.kind!=="land" && shore.depth>.2) continue;
      const elevation = nav.water.cell(x,z).waterLevel;
      let accessible = false;
      for (const side of [4,7,10,13]) {
        const vx=gx*16+(dx>0?1:dx<0?14:side), vz=gz*16+(dz>0?1:dz<0?14:side);
        const column=sampleVoxelColumn(s,vx,vz);
        if (column.depth <= .14 && column.elevation >= elevation - .12 && column.elevation-elevation <= maxSlope &&
            !column.overhang) { accessible=true; break; }
      }
      if (!accessible) continue;
      const id="bank:"+nextKey+">"+waterKey, bank:Bank={id,dry:[gx,gz],water:[x,z],region:regions.get(waterKey)!,sites:new Set(),streets:new Set()};
      allBanks.set(id,bank);

    }
  }
  const buildingsByBank=new Map<string, Set<string>>();
  const streetsByBank=new Set<string>();
  // Three parcel tiles is the longest natural approach. Roads can meet any walkable part of the shore.
  for (const bank of allBanks.values()) {
    const own = nav.occupancy.get(key(...bank.dry));
    if (own && !nav.canUse(...bank.dry,"walk")) {
      const def = ELEMENT_BY_ID[own.defId];
      if (def && !def.isNetwork && def.domain !== "water") bank.sites.add(own.id);
    } else {
      const queue: { point:Point; steps:number }[]=[{point:bank.dry,steps:0}];
      const visited=new Set<string>([key(...bank.dry)]);
      for (let i=0;i<queue.length;i++) {
        const {point:[gx,gz],steps}=queue[i];
        if (nav.canUse(gx,gz,"walk")) {
          const crossing=s.infrastructure?.spans[key(gx,gz)];
          if(!crossing||crossing.end)bank.streets.add(key(gx,gz));
        }
        for(const [dx,dz] of dirs){
          const x=gx+dx,z=gz+dz, k=key(x,z);
          if (!withinMap(x,z) || visited.has(k)) continue;
          visited.add(k);
          const ground=getTerrainCell(s,x,z), prior=getTerrainCell(s,gx,gz);
          if (ground.depth>.18 || Math.abs(ground.elevation-prior.elevation)>maxSlope) continue;
          const plot=nav.occupancy.get(k), def=plot&&ELEMENT_BY_ID[plot.defId];
          if(plot && def && !def.isNetwork && !def.passiveNature && def.domain!=="water"){
            bank.sites.add(plot.id);
          } else if(steps<2 && (!plot || def?.passiveNature || nav.canUse(x,z,"walk"))){
            queue.push({point:[x,z],steps:steps+1});
          }
        }
      }
    }
    if (bank.sites.size) {
      const group=buildingsByBank.get(bank.region)??new Set<string>();
      for(const id of bank.sites)group.add(id);
      buildingsByBank.set(bank.region,group);
    }
    if(bank.streets.size)streetsByBank.add(bank.region);
  }
  const sites = new Map<string, string>();
  const banks=new Map<string,Bank>();
  for (const bank of allBanks.values()) {
    if ((!bank.sites.size && !bank.streets.size) || ((buildingsByBank.get(bank.region)?.size??0)<2 && !streetsByBank.has(bank.region))) continue;
    for(const id of bank.sites) if(!sites.has(id))sites.set(id,"water:"+bank.region);
    banks.set(bank.id,bank);
  }
  const virtual=new Map<string,PlacedElement>();
  return { banks, sites, virtualStop(id) {
    const bank=banks.get(id);
    if (!bank) return;
    let stop=virtual.get(id);
    if (!stop) {
      stop={
        id, defId:"ferry_landings",gx:bank.dry[0],gz:bank.dry[1],spanX:1,spanZ:1,variant:0,level:1,rotation:0,
        connected:true,hasPoliceCover:false,hasFireCover:false,nuisancePenalty:0,maintTimerSec:0,disrepair:false,onFire:false,animProgress:0,animKind:"place",
      };
      virtual.set(id,stop);
    }
    return stop;
  }};
}
