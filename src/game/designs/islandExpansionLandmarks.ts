import type { Ctx } from "./kit";
import { columnRing, gable, outdoorTree, windowBlock } from "./islandExpansionKit";

const masonry = ["#e0ceb0", "#bdc1b5", "#b8a28b", "#d8c5a4"];
const stone = ["#af9f87", "#657876", "#a5795f", "#707d7d"];
const glass = ["#3c6a7a", "#647989", "#6faaa9", "#435b66"];
const metal = ["#8c795d", "#b5a48a", "#809698", "#d2ad67"];

export function realBuilding(c: Ctx, form: string) {
  const { v, lv, variant, hx, hz } = c;
  const wall = masonry[variant], shade = stone[variant], window = glass[variant], frame = metal[variant];
  const W = hx - 3, Z = hz - 3, H = 20 + lv * 9, mid = Math.floor;
  const base = (height = 4) => {
    v.box(-W-1,0,-Z-1,W+2,2,Z+2,shade);
    v.box(-W,2,-Z,W+1,height,Z+1,wall);
    for (let x = -W+2;x <= W-2;x+=3) {
      v.box(x,height-2,Z-1,x+1,height,Z+1,window);
      if (variant === 3) v.put(x,1,Z+1,"warmGlow",.5);
    }
    v.box(-2,2,Z,3,height,Z+2,window,.15);
  };
  const tower = (cx: number, cz: number, y: number, w: number, d: number, h: number, body = wall, lite = window, ribs = false) => {
    windowBlock(c,cx-w,y,cz-d,w*2+1,h,d*2+1,body,lite,ribs ? 2 : 3,ribs);
  };
  const trim = (x: number, y: number, z: number, w: number, d: number, color=frame) => v.box(x-w,y,z-d,x+w+1,y+1,z+d+1,color);
  const mast = (x: number,y: number,z: number,h: number) => {
    v.box(x,y,z,x+1,y+h,z+1,frame);
    c.blink(x,y+h,z,"#f5ae7f");
  };
  const centerEntry = (x = 0, z = Z, y = 2) => {
    v.box(x - 3,y,z,x+4,y+1,z+3,frame);
    v.box(x - 2,y+1,z,x+3,y+4,z+1,window);
  };
  const beveledCylinder = (radius: (h: number) => number, top: number, spiral = false, y0=3, cx=0, cz=0) => {
    for (let h = 0; h < top; h++) {
      const rx = Math.max(1, Math.round(radius(h)));
      for (let dx=-rx;dx<=rx;dx++) for(let dz=-rx;dz<=rx;dz++) {
        if (Math.hypot(dx,dz)>rx+.2) continue;
        if (Math.hypot(dx,dz)<rx-1.2) continue;
        const a=Math.round(Math.atan2(dz,dx)*3)+12;
        v.put(dx+cx,h+y0,dz+cz,(a+h+variant)%(spiral?7:3)<(spiral?2:1)?frame:window, h%3===1?.15:0);
      }
    }
    columnRing(c,cx,cz,y0+top,y0+top+1,Math.max(1,Math.round(radius(top-1))),frame,true);
  };
  const stems = (w: number, h: number, d: number) => {
    for(let x of [-w,w]) for(let z of [-d,d]) v.box(x,2,z,x+2,h,z+2,shade);
  };
  switch (form) {
    case "deco": {
      base(5);
      const w = Math.min(W-2,7), d = Math.min(Z-3,9);
      tower(0,-1,5,w,d,Math.round(H*.56),wall,window,true);
      tower(0,-1,Math.round(H*.56)+5,w-2,d-2,Math.round(H*.27),wall,window,true);
      tower(0,-1,H-1,Math.max(2,w-4),Math.max(2,d-5),7+lv,shade,window,true);
      for (let n = 0; n<4; n++) trim(0,H+6+lv+n,-1,3-n,3-n,frame);
      mast(0,H+10+lv,-1,9+lv);
      if(lv>=3)centerEntry();
      break;
    }
    case "steelArches": {
      base(4);
      const w=Math.min(W-1,9), d=Math.min(Z-1,8);
      tower(0,0,4,w,d,H);
      for (let tier=0;tier<5;tier++) {
        const r=Math.max(1,w-tier-2), y=H+4+tier*3;
        for (let n=0;n<3;n++) {
          const q=Math.max(1,r-Number(n===2));
          v.box(-q,y+n,-q,q+1,y+n+1,q+1,frame);
          if(n!==0)for(let x=-q+1;x<=q-1;x+=3) v.put(x,y+n,q,window,.2);
        }
      }
      mast(0,H+19,0,5+lv);
      break;
    }
    case "pairedRibs": case "twinSpire": {
      base(4);
      const taper=form==="twinSpire";
      const w=Math.floor((W-5)/2), d=Math.min(Z-3,w+1), off=w+3;
      for(const x of [-off,off]){
        if(!taper){
          tower(x,-1,4,w,d,H-2,shade,window,true);
          trim(x,H+2,-1,w,d,wall);
          if(x<0)mast(x,H+3,-1,8+lv);
          else for(const a of [-2,2]) v.box(x+a,H+3,-2,x+a+2,H+5,1,metal[variant]);
        } else {
          for(let y=4;y<H;y+=5) trim(x,y,-1,w,d,frame);
          beveledCylinder(h=>h<H*.8?w:w-(h-H*.8)*.3,H,true,4,x,-1);
          mast(x,H+4,-1,9+lv);
        }
      }
      if(taper){
        const y=mid(H*.56);
        windowBlock(c,-off,y,-2,off*2,3,3,frame,window,3);
        for(let x=-off;x<off;x++)v.put(x,y-1,-2,frame);
      }else{
        v.box(-2,2,4,3,3,Z-1,"water");
        if(lv>=3)for(const x of [-W+2,W-2])outdoorTree(c,x,2,Z-3,3,2,"leaf","leafLight");
      }
      break;
    }
    case "facets": case "glassShard": {
      base(4);
      const point=form==="glassShard", w=Math.min(W-1,10), d=Math.min(Z-1,10);
      for(let y=0;y<H+8;y++) {
        const t=y/(H+8);
        const f=point ? Math.max(1,Math.round(w*(1-t*.95))) : w;
        const q=point ? Math.max(1,Math.round(d*(1-t*.87))) : d;
        for(let x=-f;x<=f;x++)for(let z=-q;z<=q;z++){
          if(!point && Math.abs(x)+Math.abs(z)>w+d-Math.round(Math.sin(t*Math.PI)*w*.84))continue;
          if(point && y>H-7 && (x>0&&z>0&&y>H-4||z<0&&y>H))continue;
          if(Math.abs(x)<f-1&&Math.abs(z)<q-1&&(!point&&Math.abs(x)+Math.abs(z)<w+d-Math.round(Math.sin(t*Math.PI)*w*.84)-2||point))continue;
          v.put(x,4+y,z,(x+y+variant)%9===0?frame:window,y%5===0?.18:0);
        }
      }
      if(!point)mast(0,H+11,0,14+lv);
      break;
    }
    case "wedge": {
      const radius=Math.min(6,W-1);
      for(let z=-Z;z<=Z;z++) {
        const w=Math.max(1,Math.round(radius-(z+Z)/(2*Z)*radius*.9));
        for(let x=-w;x<=w;x++){
          const surface=Math.abs(x)===w||z===-Z||z===Z;
          if(!surface)continue;
          for(let y=1;y<H*.54;y++)v.put(x,y,z,y%3===2&&(z+variant)%3!==0?window:y%8===0?shade:wall);
          v.put(x,Math.floor(H*.54),z,frame);
        }
      }
      centerEntry(0,Z,0);
      break;
    }
    case "slab":
      base(5);
      tower(0,-2,5,Math.min(W-1,9),Math.min(Z-2,10),mid(H*.45),wall,window,true);
      tower(0,-3,5+mid(H*.45),5,9,mid(H*.26),wall,window,true);
      tower(0,-4,5+mid(H*.71),3,7,mid(H*.29)+3,wall,window,true);
      trim(0,H+8,-4,4,7,frame);
      centerEntry();
      break;
    case "diagrid": {
      base(9);
      const w=Math.min(W-2,7),d=Math.min(Z-1,7), high=mid(H*.64);
      tower(0,0,9,w,d,high,window,shade);
      for(let y=0;y<high;y++)for(let x=-w;x<=w;x++) if ((y+x+variant)%8===0||(y-x)%8===0){
        v.put(x,9+y,d,frame);
        v.put(w,9+y,x,frame);
        v.put(x,9+y,-d,frame);
      }
      trim(0,9+high,0,w,d,frame);
      break;
    }
    case "bronze":
      for(const x of [-W,-W+4,W-4,W])v.box(x,1,-Z,x+1,7,Z,frame);
      tower(0,-3,6,Math.min(W-2,8),Math.min(Z-4,6),H*.72|0,frame,window,true);
      for(const x of [-W+2,W-4])v.box(x,0,Z-2,x+3,1,Z+1,"water");
      if(lv>2)centerEntry(0,4,0);
      break;
    case "bundle": {
      base(4);
      const r=Math.min(5,mid((Math.min(W,Z)-2)/3));
      for(let z=-1;z<=1;z++)for(let x=-1;x<=1;x++){
        const phase=(x+1)*2+(z+1)+variant;
        const visible=4+mid(H*(.51+(phase%6)*.095));
        tower(2*r*x,2*r*z,3,r,r,visible,"#3b484f",window,true);
        if(phase%6===5)mast(2*r*x,visible+3,2*r*z,6+lv);
      }
      break;
    }
    case "gothic":
      base(6);
      tower(0,-1,6,Math.min(W,8),Math.min(Z,7),mid(H*.78),wall,window);
      for(const x of [-5,5])for(const z of [-5,4]){
        let yy=mid(H*.78)+6;
        for(let n=0;n<5;n++){v.box(x-Math.max(0,2-n),yy+n,z-1,x+Math.max(1,3-n),yy+n+1,z+2,shade);}
        v.put(x,yy+5+lv,z,frame);
        v.box(x,yy+4,z,x+1,yy+5+lv,z+1,wall);
      }
      break;
    case "clockBridge":
      base(4);
      tower(-5,0,4,4,6,Math.floor(H*.57));tower(5,-1,4,3,5,Math.floor(H*.43));
      tower(-5,0,Math.floor(H*.57)+4,2,2,8+lv,wall,window);
      v.box(-7,Math.floor(H*.57)+8,3,-2,Math.floor(H*.57)+11,4,"cream");
      v.put(-5,Math.floor(H*.57)+9,4,shade);
      windowBlock(c,-4,13+lv,-2,9,3,3,wall,window);
      break;
    case "lightCourt":
      base(3);
      for(const x of [-W,-W+1,W-5,W-4]) tower(x+2,0,3,2,Z-1,7+lv*2,wall,window);
      windowBlock(c,-W+3,3,-Z+1,W*2-5,7+lv*2,5,shade,window);
      for(let q=0;q<W-2;q++) v.box(-q,8+lv*2,-Z+3,-q+1,9+lv*2,Z-2,"glass");
      centerEntry();
      break;
    case "spiral": {
      base(4);
      const width=Math.min(W-1,Z,10);
      beveledCylinder(y=>Math.max(1,(width-1)*Math.sin((y/H*.9+.1)*Math.PI)*.82+2),H,true,4);
      break;
    }
    case "pipes":
      base(4);
      tower(0,-1,4,W-4,Z-4,Math.floor(H*.72),shade,window);
      for(const x of [-W+1,W-1])for(const z of [-Z+3,Z-3]){
        columnRing(c,x,z,3,Math.floor(H*.8)+5,2,frame);
        for(let y=4;y<H*.8;y+=4)v.put(x,y,z+2,window,.21);
        v.box(x,8,z,x+1,Math.floor(H*.8)+5,z+4,wall);
      }
      break;
    case "pagodaTower": {
      base(5);
      const tiers=4+lv;
      for(let tier=0;tier<tiers;tier++)for(let n=0;n<5;n++){
        const w=Math.min(W-1,7+Math.floor(tier/3)-Math.floor((tiers-tier)/4)+Number(n>2));
        tower(0,-1,5+tier*5+n,w,Math.min(Z-1,w),1,n===4?frame:window,n===4?frame:"glass");
      }
      mast(0,tiers*5+5,-1,8+lv);
      break;
    }
    case "suspended": {
      base(2);stems(Math.min(W-2,7),H*.75|0,Math.min(Z-2,6));
      for(let y=8;y<H-3;y+=6){
        tower(0,0,y,W-2,Z-2,5,window,frame);
        for(let dx=-(W-2);dx<=W-2;dx++)v.put(dx,y+4-Math.floor(Math.abs(dx)%5),Z-1,wall);
      }
      break;
    }
    case "roofShip": {
      const off=mid((W-3)/1.5);
      for(const x of [-off,0,off])for(let y=2;y<H*.69;y++){
        const j=mid((1-y/H)*4);
        v.box(x-2,y,-6-j,x+3,y+1,6+j,y%3===0?wall:window);
      }
      const y=mid(H*.69);
      for(let x=-W-1;x<=W+1;x++){
        const w=4+Number(Math.abs(x)<7)*2;
        v.box(x,y-Math.floor(Math.abs(x)/9),-w,x+1,y+2,w+1,shade);
        if(Math.abs(x)<W-2)v.put(x,y+2,1,x%4===0?"leaf":"water");
      }
      break;
    }
    case "wings": {
      base(4);
      const radius = Math.min(W-3,Z-3,14);
      for(let y=4;y<H+12;y++) {
        const taper=(y-4)/(H+8), reach=Math.max(1, Math.floor(radius*(1-taper)**.8));
        const half=Math.max(1,Math.floor(reach*.38));
        v.box(-half,y,-reach,half+1,y+1,reach+1,y%3===1?window:frame);
        v.box(-reach,y,-half,Math.max(1,reach-Math.floor(y/9)),y+1,half+1,y%3===1?window:wall);
      }
      mast(0,H+12,0,13+lv);
      break;
    }
    case "shells": {
      v.box(-W-1,0,-Z,W+2,2,Z+2,shade);
      for (const [cx,cz,length] of [[-5,0,8],[5,-2,10],[-1,Z-5,5]]) {
        for(let n=0;n<3;n++)for(let zz=0;zz<length;zz++){
          const y=2+Math.round((3+lv+n*2)*Math.sin((zz+2)/(length+2)*Math.PI*.82));
          const w=2+n-Math.floor(zz*.2);
          v.box(cx-Math.max(1,w),y,cz-zz+n*3,cx+Math.max(1,w)+1,y+2,cz-zz+n*3+1,wall);
          if(zz<2)v.box(cx-Math.max(1,w),2,cz-zz+n*3,cx+Math.max(1,w)+1,y,cz-zz+n*3+1,window);
        }
      }
      break;
    }
    case "exposed":
      base(3);tower(0,-2,3,W-2,Z-2,8+lv*2,window,frame);
      stems(W-2,13+lv*2,Z-1);
      for(let x=-W+1;x<=W-1;x+=3){
        v.box(x,2,Z-1,x+1,11+lv*2,Z+1,["#6899aa","#c67453","#87a46e","#c0a568"][Math.abs(x+variant)%4]);
        v.box(x,11+lv*2,-Z,x+1,12+lv*2,Z+1,shade);
      }
      for(let x=-W+2;x<W;x++) v.box(x,3+Math.floor((x+W)*.7),Z+1,x+1,4+Math.floor((x+W)*.7),Z+3,"glass");
      break;
    case "scales":
      tower(0,0,1,W,Z,9+lv*3,wall,window);
      for(let y=3;y<9+lv*3;y+=3)for(let x=-W+1;x<W;x+=3) {
        v.box(x,y,Z,x+2,y+1,Z+2,shade);
        v.box(x,y+1,Z+1,x+2,y+2,Z+2,wall);
      }
      for(let x=-W;x<=W;x++) v.box(x,9+lv*3+Math.floor(3*Math.cos(x*.22)), -Z,x+1,11+lv*3+Math.floor(3*Math.cos(x*.22)),Z+1,["#68978e","#71969f","#b6765a","#899971"][(x+32+variant)%4]);
      mast(-W+1,11+lv*3,1,5);
      break;
    case "stackedHomes":
      for(let tier=0;tier<lv+3;tier++) {
        const row=Math.max(2,4-Math.floor(tier/2));
        for(let n=0;n<row;n++){
          const x=Math.round((n-(row-1)/2)*6)+(tier%2?2:-1);
          const z=Math.floor(Math.cos(n*1.2+tier*.6)*6)-(tier-2);
          tower(x,z,tier*4,3,4,4,wall,window);
          v.box(x-2,4+tier*4,z+2,x+2,5+tier*4,z+5,(tier+n)%3===0?"leaf":shade);
        }
      }
      break;
  }
}

export function ancientWonder(c: Ctx, form: string) {
  const { v, lv, variant, hx, hz } = c;
  const wall = masonry[variant], shade = stone[variant], roof = metal[variant];
  const W = Math.min(hx-2,10+lv), D = Math.min(hz-3,9+lv);
  const tiers = (n: number,height: number) => {
    for(let y=0;y<n;y++)v.box(-W+y,y*height,-D+y,W-y+1,(y+1)*height,D-y+1,y%2?wall:shade);
  };
  const hall = (base: number, width: number, depth: number, height: number) => {
    for (let x=-width;x<=width;x+=3) for(const z of [-depth,depth])
      v.box(x,base,z,x+1,base+height,z+1,wall);
    for(let z=-depth+3;z<depth;z+=3)for(const x of [-width,width])
      v.box(x,base,z,x+1,base+height,z+1,wall);
    v.box(-width-1,base+height,-depth-1,width+2,base+height+2,depth+2,shade);
  };
  switch (form) {
    case "terraces":
      for(let level=0;level<2+lv;level++){
        const w=W-level*2,d=D-level*2,y=level*3;
        v.box(-w,y,-d,w+1,y+2,d+1,wall);
        for(let x=-w+1;x<w;x+=4) {
          outdoorTree(c,x,y+2,d-1,2+Number(level%2===0),1+Number(lv>2),"leaf","leafLight");
          v.put(x,y+1,-d,"water");
        }
        v.box(-1,y+1,d-1,2,y+3,d+2,"water");
      }
      break;
    case "colonnade":
      tiers(3,1);hall(3,W-2,D-2,5+lv);
      v.box(-W+4,3,-D+4,W-3,7+lv,D-4,wall);
      gable(c,-W,10+lv,-D+1,2*W+1,2*D,.42,roof,shade);
      break;
    case "throne":
      v.box(-W,0,-D,W+1,2,D+1,shade);
      hall(2,W-1,D-1,7+lv);
      if(variant!==1)v.clear(-W+2,9+lv,-2,W-1,11+lv,D+2);
      v.box(-5,2,-5,6,5,1,roof);
      v.box(-4,4,-4,5,9+lv,-2,shade);
      v.box(-3,5,-2,4,8+lv,2,"gold");
      v.put(0,11+lv,1,"gold");
      v.box(-3,4,0,-1,8,5,wall);v.box(2,4,0,4,8,5,wall);
      columnRing(c,0,-1,8+lv,12+lv,2,wall,true);
      v.box(2,8+lv,3,5,9+lv,5,"gold");
      if(variant!==1)v.box(-W-1,11+lv,-D,W+2,12+lv,-2,roof);
      break;
    case "tomb":
      tiers(3,2);
      hall(6,W-4,D-4,5+lv);
      for(let n=0;n<Math.min(W,D)-3;n++)v.box(-W+4+n,12+lv+n,-D+4+n,W-3-n,13+lv+n,D-3-n,wall);
      v.box(-3,12+lv+W-5,0,4,13+lv+W-5,3,shade);
      for(const x of [-2,1])v.box(x,13+lv+W-5,-2,x+2,15+lv+W-5,2,roof);
      break;
    case "colossus": {
      tiers(3,1);
      const body=["#887656","#767f66","#927c55","#659580"][variant];
      const knees=7+lv, torso=13+lv, head=20+lv;
      for(const x of [-3,2]){
        v.box(x,3,-2,x+2,knees,1,body);
        v.box(x+Math.sign(-x),knees,-2,x+2+Math.sign(-x),torso,1,body);
      }
      v.box(-3,torso-1,-3,4,head-2,2,body);
      columnRing(c,0,-1,head-2,head+2,2,body);
      for(let n=0;n<5+lv;n++)v.box(-4-Math.floor(n/3),head-4+n,-1,-2-Math.floor(n/3),head-3+n,1,body);
      v.put(-4-Math.floor((4+lv)/3),head+1+lv,0,roof,.6);
      if(lv>=3)v.box(4,torso,-2,5,head+2,-1,body);
      break;
    }
    case "pharos": {
      const baseHeight=7+lv*2;
      tiers(2,1);v.box(-5,2,-5,6,baseHeight,6,wall);
      for(let y=3;y<baseHeight;y+=3)v.box(-1,y,5,2,y+1,6,shade);
      columnRing(c,0,0,baseHeight,baseHeight+6+lv,4,shade,true);
      const y=baseHeight+6+lv;
      columnRing(c,0,0,y,y+4,3,wall);
      v.box(-1,y+3,-1,2,y+6,2,"gold",1.1);
      columnRing(c,0,0,y+6,y+7,3,wall,true);
      c.blink(0,y+5,0,"#ffe4aa");
      if(lv>=4)v.box(-4,1,5,5,2,D+1,roof);
      break;
    }
  }
}
