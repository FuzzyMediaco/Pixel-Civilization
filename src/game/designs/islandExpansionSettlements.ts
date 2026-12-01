import type { Ctx } from "./kit";
import { columnRing, gable, outdoorTree, windowBlock } from "./islandExpansionKit";

type Roof = "gable" | "flat" | "hip" | "saw" | "upturned" | "vault";
const siding = ["#d8b48c", "#b9c0b4", "#b98d73", "#c3b7a4"];
const roofTiles = ["#754d3c", "#657371", "#9b583f", "#5f6c77"];
const glazing = ["#77a1a1", "#819a9d", "#66948d", "#4d7e8e"];

function room(c: Ctx, x: number, z: number, w: number, d: number, floor: number, ht: number, roof: Roof,
  wall = siding[c.variant], cover = roofTiles[c.variant]) {
  w = Math.max(3,w); d = Math.max(3,d);
  const { v } = c;
  const a = x - Math.floor(w/2), b = z - Math.floor(d/2), y = floor+ht;
  windowBlock(c,a,floor,b,w,ht,d,wall,glazing[c.variant],c.variant===2?2:3);
  v.box(x-1,floor,b+d-1,x+1,Math.min(y,floor+3),b+d,"woodDark");
  if (roof === "gable" || roof === "upturned") {
    gable(c,a-1,y,b-1,w+2,d+2,roof==="upturned"?.48:[.75,1,.6,1.1][c.variant],cover,wall,roof==="upturned");
    if (roof === "upturned") for (const ax of [a-1,a+w]) for (const az of [b-1,b+d]) v.put(ax,y+1,az,cover);
  } else if (roof === "hip" || roof === "vault") {
    for(let t=0;t<Math.ceil(w/3);t++){
      const slope=roof==="vault"?Math.floor(Math.sqrt(t)*2):t;
      const inset=roof==="vault"?0:t;
      v.box(a-1+t,y+slope,b-1+inset,a+w+1-t,y+slope+1,b+d+1-inset,cover);
    }
  } else {
    v.box(a-1,y,b-1,a+w+1,y+1,b+d+1,cover);
    for(let t=0;t<d;t+=3) {
      if(roof==="saw")v.box(a,y+1+t%2,b+t,a+w,y+2+Math.floor(w*.4),b+t+1,cover);
      else if(c.variant===1||c.variant===3)v.box(a,y+1,b+t,a+w,y+2,b+t+1,"slateLight");
    }
  }
  if (c.variant===3 && ht<=9) v.box(x+2,y,b+1,x+3,y+3,b+2,"brickDark");
}
const railing = (c: Ctx, x0:number,y:number,z:number,x1:number) => {
  c.v.box(x0,y+2,z,x1,y+3,z+1,"woodDark");
  for(let x=x0;x<x1;x+=3)c.v.box(x,y,z,x+1,y+2,z+1,"wood");
};

export function newHome(c: Ctx, form: string) {
  const { v, hx, hz, lv, variant } = c;
  const w=hx-2, d=hz-2;
  const half=Math.floor, common=4+lv;
  const porch=(a:number,b:number,z:number,y:number,cover=false)=>{
    v.box(a,y,z,b,y+1,z+2,"wood");
    if(cover){
      for(const x of [a,b-1])v.box(x,y+1,z+1,x+1,y+4,z+2,"wood");
      v.box(a-1,y+4,z,b+1,y+5,z+3,roofTiles[variant]);
    }else railing(c,a,y+1,z+1,b);
  };
  const steps=(x:number,z:number,y:number,width=3)=>{
    for(let n=0;n<y;n++)v.box(x,y-1-n,z+n,x+width,y-n,z+n+1,"stone");
  };
  const supports=(x:number,z:number,hi:number,wide:number,len:number)=>{
    for(const a of [x-wide,x+wide])for(const b of [z-len,z+len])v.box(a,0,b,a+1,hi,b+1,"woodDark");
  };
  if(variant===1&&lv>=4) v.box(-w+1,0,d-2,-w+2,lv-2,d,"stone");
  switch(form){
    case "berm":
      room(c,0,-1,2*w-2,d+3,0,2+lv,"flat","#9c8c6b");
      v.box(-w,3+half(lv/2),-d,w+1,5+half(lv/2),1,"grass2");
      for(let x=-w+2;x<w;x+=3) v.box(x,1,half((d+1)/2)-1,x+2,3+half(lv/2),half((d+1)/2),glazing[variant]);
      if(lv>=3)porch(-w+1,w,d-2,0);
      break;
    case "adobe":
      for(let n=-Math.min(2,lv-1);n<=Math.min(2,lv-1);n++){
        const w0=Math.max(3,half(2*w/(1+Math.min(4,(lv-1)*2))));
        room(c,n*w0,0,w0,d+3,0,4+((n+lv+8)%3),"flat",variant===3?"brick2":"terracotta");
      }
      if(lv>=2)outdoorTree(c,w-1,d-1,0,2,1,"leaf","grass3");
      break;
    case "shotgun":
      room(c,-Number(lv>2)*3,-1,Math.min(6,w),d*2-2,0,3+lv,"gable");
      if(lv>=3)room(c,3,-1,Math.min(6,w),d*2-2,0,5,"gable");
      porch(-w+1,w,d-1,0,true);
      if(lv>=2)steps(-1,d,1+Number(variant===1));
      break;
    case "stilt": case "floating": {
      const floating=form==="floating";
      const y=floating?1:3+half(lv/2);
      const x=floating&&lv>2 ? Math.floor(w*.43) : 0;
      supports(x,0,y,Math.min(w-2,4),d-2);
      room(c,x,-1,Math.min(w+1,9),2*d-4,y,3+lv,floating?"hip":"gable");
      if(floating){c.bob();v.box(-w,-1,-d,w+1,1,d,"woodDark");}
      if(lv>=3)room(c,-Math.max(4,half(w/2)),1,5,d,Math.max(0,y-1),4,floating?"gable":"hip");
      porch(-w+1,w,d-2,y,true);steps(-1,d-1,y);
      break;
    }
    case "croft":
      room(c,-1,-2,2*w-3,d+1,0,2+lv,"gable","stone","slate");
      if(lv>1)room(c,w-2,Math.floor(d/2),4,Math.min(6,d),0,3+(lv%2),"hip","granite","slate");
      for(let z=1;z<d;z++)v.put(-w,0,z,"stone");
      break;
    case "longhouse":
      room(c,0,-1,Math.min(w*2-2,13),d*2-2,0,5+half(lv/2),variant===1?"vault":"gable","woodDark");
      porch(-w+2,w-1,d-1,0,true);
      if(lv>=3)for(const x of [-w+2,w-2]) v.box(x,0,-d,x+2,2+lv,-d+2,"wood");
      break;
    case "sideCourt": case "riad": case "atrium": case "siheyuan": {
      const court=form==="siheyuan"||form==="riad";
      const height = court?common:7+lv*3;
      const roof = form==="siheyuan" ? "upturned" : variant===2?"hip":"flat";
      const wings = Math.min(w-1,4+Math.floor(lv/2));
      room(c,-w+half(wings/2),0,wings,d*2,0,height,roof);
      room(c,w-half(wings/2),-1,wings,d*2-2,0,form==="sideCourt"?height-3:height,roof);
      room(c,0,-d+2,Math.min(w*2-2,14),4+Number(lv>=4)*2,0,height-2,roof);
      if(form==="atrium"){
        for(let x=-w+4;x<w-3;x+=3)v.box(x,7+lv, -d+3,x+1,8+lv,d-2,"glass");
        room(c,0,d-3,Math.min(w,9),4,0,7+lv,roof);
      } else if(form==="riad")v.box(-1,0,-3,2,1,4,"blue");
      else outdoorTree(c,0,0,1,3+lv,Math.min(3,lv),"leaf","grass3");
      for(let n=0;n<Math.min(lv,d-1);n++)v.box(0,n*2,d-1-n,3,n*2+1,d-n,"wood");
      break;
    }
    case "machiya":
      room(c,0,-1,Math.min(10,w*2),d*2-2,0,5+lv,"upturned","woodDark");
      for(let x=-Math.min(w-2,5);x<=Math.min(w-2,5);x+=2) v.box(x,0,d-1,x+1,5+lv,d,"wood");
      if(lv>2)porch(-w+2,w-1,d,0,true);
      break;
    case "split": case "ledges":
      for(let k=0;k<(form==="ledges" ? 3 : 2)+Number(lv>=4);k++){
        const x=k%2===0?-Math.floor(w*.46):Math.floor(w*.46);
        const z=-d+3+Math.floor(k*d*.55);
        room(c,x,z,Math.min(8,w),Math.min(8,d),Math.max(0,4-k*2),3+lv,k%2?"gable":"flat");
        steps(x-1,z+1,Math.max(0,4-k*2));
      }
      break;
    case "artist": case "warehouse":
      room(c,0,-1,2*w-2,d*2-2,0,6+lv*2,form==="artist"?"saw":"gable",form==="warehouse"?"brickDark":siding[variant]);
      v.box(-w+2,2,d-1,w-1,5+lv,d+1,glazing[variant],.22);
      for(let i=-w+3;i<w-1;i+=4)v.box(i,2,d,i+1,6+lv,d+1,roofTiles[variant]);
      if(lv>=3)porch(-w+2,w-1,d,1,true);
      break;
    case "gallery":
      room(c,0,-2,2*w-3,d+2,0,7+lv*3,"flat");
      for(let y=2;y<7+lv*3;y+=3){
        v.box(-w+1,y,Math.floor(d/2),w,y+1,Math.floor(d/2)+3,"wood");
        railing(c,-w+1,y,Math.floor(d/2)+2,w);
      }
      break;
    case "terraces":
      for(let n=0;n<4+lv;n++){
        const width=2*w-2-Math.min(8,n), h=n*3;
        const z=1-n;
        room(c,0,z,width,Math.min(12,d+3)-Math.floor(n/3),h,3,"flat");
        for(let x=-Math.floor(width/2)+1;x<width/2;x+=3)v.put(x,h+3,z+Math.floor(Math.min(12,d+3)/2)-1,"leaf");
      }
      break;
    case "microTower": case "skyBridge":
      for(const x of form==="microTower"?[0]:[-Math.floor(w/2),Math.floor(w/2)]){
        const tower=Math.min(w-1,8);
        room(c,x,0,tower,d+1,0,12+lv*4+(x>0?5:0),"flat");
        for(let h=1;h<10+lv*4;h++)v.put(x-tower/2|0,h,3+h%3,"wood");
      }
      if(form==="skyBridge")for(let n=0;n<1+Math.floor(lv/2);n++)
        v.box(-Math.floor(w/2),7+n*5,-1,Math.floor(w/2)+1,9+n*5,2,glazing[variant],.2);
      break;
  }
}

type TempleShape = readonly [style: string, bears: number, position: "front" | "rear" | "sides" | "corners" | "none",
  tower: "point" | "square" | "drum", roof: Roof, material?: string];
const templeShapes: Record<string, readonly TempleShape[]> = {
  kirtland_temple: [
    ["meetinghouse",1,"front","drum","gable","plaster"],["palmyra",1,"front","point","hip"],["winter",1,"front","point","gable"],["colonia",1,"front","point","flat"],
  ],
  nauvoo_temple: [
    ["sunstone",1,"front","drum","gable","limestone"],["brigham",2,"sides","point","gable"],["payson",1,"front","point","hip"],["kansas",2,"sides","point","flat"],
  ],
  st_george_temple: [
    ["buttress",1,"front","point","flat","marble"],["vernal",1,"front","point","gable","brick"],["provo",1,"front","point","hip","brick2"],["red_cliffs",1,"front","point","hip","limestone"],
  ],
  cedar_city_temple: [
    ["hill",1,"front","point","hip"],["bountiful",1,"front","point","flat"],["draper",1,"front","square","hip"],["timpanogos",1,"front","point","gable"],
  ],
  san_diego_temple: [
    ["split",2,"sides","point","hip","marble"],["portland",6,"corners","point","flat"],["washington",6,"corners","point","hip"],["las_vegas",6,"corners","point","gable"],
  ],
  manti_temple: [
    ["keep",2,"sides","square","gable","limestone"],["cardston",0,"none","square","flat"],["idaho_falls",1,"front","square","flat"],["rexburg",1,"front","point","hip"],
  ],
  logan_temple: [
    ["gothic",2,"sides","point","gable","granite"],["ogden",1,"front","point","hip"],["boise",6,"corners","point","gable"],["twin_falls",1,"front","point","flat"],
  ],
  oakland_temple: [
    ["oakland",5,"corners","point","hip","limestone"],["los_angeles",1,"rear","square","flat"],["newport",1,"front","point","hip"],["sacramento",1,"front","point","gable"],
  ],
  mesa_temple: [
    ["mesa",0,"none","square","flat","limestone"],["gilbert",1,"rear","point","flat"],["phoenix",1,"front","point","hip"],["tucson",1,"front","drum","flat"],
  ],
  laie_temple: [
    ["winged",0,"none","square","flat","marble"],["hamilton",1,"front","point","gable"],["suva",1,"rear","point","hip"],["apia",1,"front","point","flat"],
  ],
};
export function namedTemple(c: Ctx) {
  const { v, id, hx, hz, lv, variant } = c;
  const [silhouette,count,position,tower,roof,stone] = templeShapes[id][variant];
  const wall=stone??siding[variant], light=variant===2?"#7596a1":"#6a91a7";
  const w=hx-3,d=hz-3,H=5+lv;
  const setback = Math.floor(d/3);
  v.box(-w,0,-d,w+1,1,d+1,"limestone");
  if(silhouette==="split"){
    room(c,-Math.floor(w/2),-1,Math.min(w-1,9),d+3,1,H,"hip",wall,"marbleShade");
    room(c,Math.floor(w/2),-1,Math.min(w-1,9),d+3,1,H,"hip",wall,"marbleShade");
    v.box(-3,2,-d+2,4,H+3,d-4,"glass",.2);
  } else if (["winged","mesa","cardston","idaho_falls"].includes(silhouette)){
    windowBlock(c,-w,1,-d+1,2*w+1,H-1,2*d-1,wall,light);
    for(let i=0;i<lv+2;i++) v.box(-w+2+i,H+i,-d+2+i,w-1-i,H+i+1,d-1-i,wall);
    if(silhouette==="winged")for(const x of [-w+3,w-3])room(c,x,-setback,5,d+2,1,H+1,"flat",wall,"limestone");
  } else {
    room(c,0,-2,Math.min(2*w-1,22),2*d-5,1,H,roof,wall,variant===1?"slate":wall);
    for(let x=-w+4;x<w-3;x+=4){
      v.box(x,2,d-3,x+2,H,d-2,light,.12);
      if(silhouette==="sunstone"||silhouette==="buttress")v.box(x-1,1,d-2,x,Math.max(3,H-1),d,wall);
    }
  }
  const off = Math.max(2,Math.floor(w/2));
  const anchors: [number,number][] = position==="front"?[[0,d-4]]:position==="rear"?[[0,-d+4]]:
    position==="sides"?[[-off,-1],[off,-1]]:position==="corners"?[[-off,-d+4],[off,-d+4],[-off,d-4],[off,d-4],[0,-2],[0,-d+3]]:[];
  for(let i=0;i<count;i++){
    const [x,z]=anchors[i], r = id==="kirtland_temple"?1:Math.min(3,2+Number(lv>=4));
    const top=H+5+lv*2+(i%3===2?2:0)+(silhouette==="split"?4:0);
    windowBlock(c,x-r,2,z-r,r*2+1,top-2,2*r+1,wall,light,3);
    if(tower==="drum")columnRing(c,x,z,top,top+3,r,wall,true);
    if(tower==="square")v.box(x-r-1,top,z-r-1,x+r+2,top+2,z+r+2,wall);
    if(tower==="point")for(let t=0;t<=r;t++)v.box(x-r+t,top+t*2,z-r+t,x+r+1-t,top+t*2+2,z+r+1-t,wall);
    if(silhouette==="split"){
      const spire=top+r*2+1;
      v.box(x,spire,z,x+1,spire+4+Math.floor(lv/2),z+1,wall);
      for(const m of [-1,1])for(let h=0;h<5+lv;h++)v.put(x+m*(2+Math.floor((5+lv-h)/3)),top-5+h,z+2,wall);
    }
    v.put(x,top+(tower==="point"?r*2+2+Number(silhouette==="split")*4:3),z,"gold");
  }
  for(let k=1;k<=Math.min(lv,d-2);k++) {
    v.box(-2,0,d-k,3,1,d-k+1,"path");
    if(k%2===1)for(const x of [-w+1,w-1])outdoorTree(c,x,1,d-k-1,2+Math.floor(lv/2),1,"leaf","grass3");
  }
  if(lv>=3&&(silhouette==="winged"||silhouette==="mesa"))v.box(-1,1,d-4,2,2,d+1,"blue");
}

export function sacredSite(c: Ctx, form: string) {
  const { v, hx, hz, lv, variant } = c;
  const w=hx-2,d=hz-2;
  const stone = ["#b3a486","#987f66","#c1b69d","#8b9587"][variant];
  const rock = ["#8f806d","#806a58","#a1967e","#697874"][variant];
  const tree = (x:number,z:number,y=0) => outdoorTree(c,x,y,z,3+Math.floor(lv/2),2,"leaf","grass3");
  switch (form) {
    case "summit":
      if(!c.worldSculpted)for(let y=0;y<4+lv*2;y++) columnRing(c,0,-d/3|0,y,y+1,Math.max(2,Math.floor(w-y*.5)),rock,true);
      // The island seats the summit stones over the actual rock profile.
      v.box(-2,c.worldSculpted?0:4+lv*2,-1,-1,c.worldSculpted?3:7+lv*2,2,stone);
      v.box(0,c.worldSculpted?0:4+lv*2,0,1,c.worldSculpted?3:7+lv*2,3,stone);
      break;
    case "pavilion":
      for(const a of [-w,w])for(let z=-d;z<=d;z+=2){v.box(a,0,z,a+1,3,z+1,"wood");v.put(a,2,z+1,stone);}
      for(let x=-4;x<=4;x++){
        const y=4+Math.floor((4-Math.abs(x))*.63);
        v.box(x,y,-d+1,x+1,y+1,d-1,x%3===variant?"#b07057":"cream");
      }
      if(lv>1)for(const z of [-d+1,d-2])for(let t=0;t<lv;t++)v.box(-2+t,0,z,-1+t,2+(t%2),z+1,"wood");
      break;
    case "exhibit":
      v.box(-2,1,-1,3,3,2,"goldDark"); v.box(-2,3,-1,3,4,2,"gold");
      v.box(-4,0,-2,5,1,3,stone);
      v.box(-2,3,-2,3,4,-1,rock);
      for(const a of [-3,3])v.box(a,2,-3,a+1,3,4,"wood");
      for(const a of [-2,2])v.box(a,4,-1,a+1,5,0,"gold");
      if(lv>=2){
        for(const a of [-4,4])for(const z of [-4,4])v.box(a,0,z,a+1,5+lv,z+1,stone);
        v.box(-5,5+lv,-5,6,6+lv,5,rock);
      }
      break;
    case "pillars":
      room(c,0,-2,w*2-3,d+4,1,6+lv,"flat","limestone","goldDark");
      for(const x of [-w+3,w-3])columnRing(c,x,d-3,0,7+lv,2,stone);
      for(let y=0;y<Math.min(4,lv+1);y++)v.box(-4+y,y,d-6,5-y,y+1,d+1-y,stone);
      break;
    case "olives": case "grove": case "tombGarden": case "shore":
      if(form==="tombGarden"){
        for(let y=0;y<5+lv;y++)v.box(-w+1,y,-d+2,w,y+1,-1,rock);
        v.box(-2,0,-1,3,4,0,"soilDark");
        columnRing(c,2,1,0,4,2,stone,true);
      }
      for(let k=0;k<lv+2;k++)tree(Math.round(Math.cos(k*2.37)*(w-1)),Math.round(Math.sin(k*2.37)*(d-1)));
      if(form==="shore"||form==="olives")for(let z=-d;z<=d;z+=2)v.box(-1,0,z,2,1,z+1,stone);
      if(form==="shore")for(let x=-w;x<=w;x++)v.box(x,0,d-2,x+1,1,d+1,rock);
      if(form==="grove"&&variant===2)tree(1,1,0);
      break;
    case "broadSteps": case "steepSteps": {
      const steep=form==="steepSteps";
      const tiers=(steep?3:2)+lv;
      for(let n=0;n<tiers;n++){
        const d0=Math.max(2,d-2*n),w0=Math.max(2,w-2*(n+1));
        v.box(-w0,n*2,-d0,w0+1,n*2+2,d0+1,stone);
        for(let x=-w0;x<=w0;x+=2)v.put(x,n*2+1,d0,rock);
        v.box(-2,n*2,2,3,n*2+1,d0+1,rock);
      }
      room(c,0,-1,5+Number(!steep)*2,6,tiers*2,4+lv,"gable","limestone",rock);
      if(!steep&&lv>2)for(const x of [-w+2,w-2]) tree(x,d-2);
      break;
    }
  }
}
