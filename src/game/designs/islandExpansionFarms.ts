import { teaTerraceFarm } from "./teaTerraceFarm";
import type { CritterKind, Ctx } from "./kit";
import { gable, outdoorTree } from "./islandExpansionKit";

const canvas = ["#acc38c","#8ead88","#ddbc82","#748e7f"] as const;
const crop = ["#739c4e","#52874c","#88a55d","#a6a660"] as const;
const trellis = ["#a4794e","#74664f","#926342","#877959"] as const;
type Crops = { spacing: number; canopy: number; head: string; stem: string; shape: "root" | "spike" | "leaf" | "seed" | "trellis" };
const fieldCrops: Record<string, Crops> = {
  ridges: { spacing: 3, canopy: 1, head: "#90a35f", stem: "#7b984b", shape: "root" },
  trellis: { spacing: 4, canopy: 3, head: "#6b9c56", stem: "#5a814b", shape: "trellis" },
  sunflowers: { spacing: 4, canopy: 3, head: "#efc457", stem: "#77a654", shape: "seed" },
  berries: { spacing: 4, canopy: 1, head: "#b65d57", stem: "#659965", shape: "leaf" },
  spice: { spacing: 3, canopy: 2, head: "#a586b1", stem: "#839e57", shape: "seed" },
  bamboo: { spacing: 2, canopy: 5, head: "#9fba6d", stem: "#6e9b57", shape: "spike" },
  pollinators: { spacing: 3, canopy: 2, head: "#d4b9ce", stem: "#8fa36b", shape: "seed" },
  flood: { spacing: 3, canopy: 2, head: "#c7ad62", stem: "#8caa68", shape: "spike" },
  basin: { spacing: 4, canopy: 1, head: "#9ba65f", stem: "#74885a", shape: "root" },
  windbreak: { spacing: 3, canopy: 2, head: "#cf9361", stem: "#7c9b58", shape: "leaf" },
};
const orchard: Record<string, { stone: string; fruit: string; shade: boolean; density: number }> = {
  citrus: { stone:"#809663",fruit:"#d89c50",shade:false,density:5 },
  figs: { stone:"#8fa27a",fruit:"#a36c71",shade:false,density:5 },
  cacao: { stone:"#6e9765",fruit:"#9b623e",shade:true,density:4 },
  coffee: { stone:"#578461",fruit:"#b76458",shade:true,density:5 },
  pigs: { stone:"#7b9466",fruit:"#c28c63",shade:false,density:7 },
};
const stock: Record<string, { kind: CritterKind; shed: string }> = {
  sheep:{kind:"sheep",shed:"stone"}, goats:{kind:"goat",shed:"wood"}, pigs:{kind:"pig",shed:"brick2"},
  ducks:{kind:"duck",shed:"woodLight"}, alpaca:{kind:"sheep",shed:"plaster"},
};

export function newFarm(c: Ctx, form: string) {
  const { v, lv, variant, hx, hz } = c;
  if (form === "tea") return teaTerraceFarm(c);
  const W=hx-2, D=hz-2, timber=trellis[variant], cloth=canvas[variant], leaf=crop[variant];
  const along=variant===1?1:0;
  const put = (x:number,y:number,z:number,color:string) => {
    if(along) v.put(z,y,x,color); else v.put(x,y,z,color);
  };
  const shed=(x:number,z:number,width:number,depth:number,ht:number,wall: string = timber)=>{
    v.box(x,0,z,x+width,ht,z+depth,wall);
    v.box(x+Math.floor(width/2)-1,1,z+depth-1,x+Math.floor(width/2)+1,ht-1,z+depth,"woodDark");
    gable(c,x-1,ht,z-1,width+2,depth+2,variant===3?.36:.65,cloth,wall,variant===2);
  };
  const bed=(x:number,z:number,width:number,depth:number,y:number,color="soil")=>v.box(x,y,z,x+width,y+1,z+depth,color);
  const cropArea = fieldCrops[form];
  const grove = orchard[form];
  const flock = stock[form];
  if(cropArea) {
    const isDry=form==="basin", slope=form==="flood";
    const stop=lv >= 3 ? D-4 : D-1;
    for(let a=-W;a<=W;a+=cropArea.spacing) for(let b=-D;b<=stop;b++){
      if(isDry && (b+2)%5===0)continue;
      const y=slope?Math.max(0,Math.floor((a+W)*.27)):0;
      put(a,y,b,"soil");
      put(a+1,y,b,variant===3?"soilDark":"soil");
      if ((b+D)%2 || cropArea.shape!=="root"){
        const height=cropArea.canopy+Number(lv>=3)+Number(c.rand()>.7);
        if((a+b+lv+48)%3===0 && cropArea.shape!=="trellis")continue;
        for(let u=0;u<height;u++)put(a,y+u+1,b,cropArea.stem);
        if(cropArea.shape==="seed") {
          put(a,y+height+1,b,cropArea.head);
          if(lv>=2)put(a+1,y+height,b,cropArea.head);
        } else if(cropArea.shape==="leaf"){put(a,y+height,b,cropArea.head);put(a+1,y+height,b,leaf);}
        else if(cropArea.shape==="trellis"&&(b+D)%3===0) {
          put(a-1,y+1,b,timber);put(a+1,y+1,b,timber);
          put(a,y+height+1,b,timber);put(a+1,y+height,b,cropArea.head);
        } else if(cropArea.shape==="spike")put(a,y+height+1,b,cropArea.head);
      }
    }
    if(lv>=3||form==="windbreak"||form==="spice")shed(-W+1,D-4,Math.min(W*2-2,4+lv),3,3+Math.floor(lv/3));
    if(form==="windbreak"||isDry)for(let d=-D+1;d<D;d+=4)outdoorTree(c,W,d<0?1:0,d,3+Math.floor(lv/2),1,leaf,"leafLight");
    if(form==="pollinators"&&lv>=2)c.critters({kind:"bee",count:lv,area:[-W,-D,W,D]});
  }
  if(grove) {
    for(let z=-D+1;z<D-1;z+=grove.density)for(let x=-W+1;x<W;x+=grove.density+Number(variant===3)){
      const y=1+Math.floor((lv+variant)/3);
      outdoorTree(c,x,y,z,2+Math.floor(lv/2),2+Number(lv===5),grove.stone,leaf,grove.fruit);
      bed(x,z,1,2,0);
      if(grove.shade&&(x+z)%3===0)outdoorTree(c,x+1,y,z+2,5+Math.floor(lv/2),2,"leafDark","leafLight");
    }
    if(lv>2)for(let x=-W+1;x<W-1;x+=3)v.box(x,1,D-4,x+2,2,D-1,timber);
    if(form==="figs"&&lv>=2)v.box(-1,0,-D,0,1,D,"water");
  }
  if(flock) {
    shed(-W+1,-D+1,Math.min(6+lv,2*W-1),4,3+Math.floor(lv/2),flock.shed);
    for(let x=-W;x<=W;x++)for(const z of [-D,D])v.box(x,x%3===0?0:1,z,x+1,2+Number(form==="goats"),z+1,timber);
    for(let z=-D;z<=D;z++)for(const x of [-W,W])v.box(x,z%3===0?0:1,z,x+1,2,z+1,timber);
    c.critters({kind:flock.kind,count:Math.min(7,lv+2),area:[-W+1,-D+6,W,D-1],y:0});
    if(form==="ducks")bed(-W+2,-1,Math.min(W*2-3,4+lv),4+Number(lv>2),0,"water");
    if(lv>=3)bed(1,-D+2,Math.min(4,W-1),3,1,"woodLight");
  }
  if (["raft","aquaponics","kelp","oysters","trout","mushroom"].includes(form)) {
    const water=form==="kelp"||form==="raft"||form==="oysters";
    if(water){
      v.box(-W,0,-D,-W+2,1,D+1,timber);
      v.box(-W,0,D-1,W+1,1,D+1,timber);
      for(let x=-W+2;x<W-1;x+=3)for(let z=-D+1;z<D-2;z+=3) {
        if(form==="kelp"){
          for(let t=0;t<2+lv;t++)v.put(x+t%2,-t,z+(t%3===0?1:0),"leafDark");
          v.put(x,0,z,variant===2?"amber":"wood");
        } else if(form==="oysters") {
          bed(x,z,2,2,-1,"woodDark");
          v.put(x,0,z,"cream");
        } else {
          bed(x,z,2,2,0,timber);
          v.put(x,1,z,leaf);v.put(x+1,1,z+1,cloth);
        }
      }
      if(lv>2)shed(-W,D-3,Math.min(W-1,3+lv),3,4,cloth);
    } else {
      const trout=form==="trout";
      for(let z=-D;z<D-4;z+=4){
        bed(-W+1,z,2*W-1,3,0,trout?"limestone":form==="mushroom"?"soilDark":"steel");
        for(let x=-W+2;x<W-1;x+=2) {
          if(form==="mushroom")v.put(x,1,z+1,"cream");
          else v.box(x,1,z+1,x+2,2,z+2,trout?"water":leaf);
        }
      }
      if(trout)shed(-W+1,D-4,W,3,3+Math.floor(lv/2));
      else for(let x=-W;x<=W;x++){
        const y=4+Math.floor((W-Math.abs(x))*.45)+Number(lv>=3);
        v.box(x,y,-D,x+1,y+1,D,x%4===0?timber:form==="mushroom"?"slate":"glass",form==="mushroom"?0:.04);
        v.box(x,2,-D,x+1,y,-D+1,x%3===0?timber:cloth);
      }
    }
  }
  // Each tier adds one more row of stacked crates or trays at the working entrance.
  const staging=-W+1+variant%2;
  for(let n=0;n<lv;n++)v.put(staging+n,1+Math.floor(n/4),D,variant===3?"crate":"woodLight");
}
