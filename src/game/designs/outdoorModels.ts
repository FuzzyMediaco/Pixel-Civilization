import { OUTDOOR_ELEMENTS, plantSpacing, FOOTBRIDGE_IDS, CAMPING_IDS } from "../outdoorCatalog";
import { defineDesigns, type DesignEntry } from "./registry";
import { bench, cyl, door, gable, hip, tree, type Ctx } from "./kit";
import { PixelVox } from "../voxelCore";

type Point = [number, number, number];

function twig(v: PixelVox, a: Point, b: Point, color: string, width = 1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2])));
  for (let i = 0; i <= steps; i++) {
    const [x,y,z] = a.map((start, axis) => Math.round(start + (b[axis] - start) * i / steps));
    v.box(x, y, z, x + width, y + width, z + width, color);
  }
}

const palettes = {
  bark: ["woodDark", "oak", "#5c4d3c", "#e4d9bc"],
  leaves: ["leaf", "#95b757", "leafDark", "#c58e4a"],
  canvas: ["oliveDrab", "terracotta", "blueDark", "sandDark"],
  roof: ["woodDark", "slate", "tealDark", "terracotta"],
  stone: ["granite", "stone", "limestone", "basalt"],
};

function leafyTree(c: Ctx) {
  const {v, lv, id, variant} = c;
  const h = 6 + lv * 2;
  const wide = id === "weeping_willow" || id === "sugar_maple" || id === "japanese_maple";
  const thin = id === "silver_birch" || id === "golden_aspen";
  const bark = thin ? "cream" : palettes.bark[variant % 3];
  const canopy: Record<string, string[]> = {
    weeping_willow: ["#7fa052", "#9eaf64", "#557c43", "#b6bc69"],
    japanese_maple: ["#d26852", "#8d3d32", "#c4854b", "#b56b4d"],
    sugar_maple: ["#72a354", "#c66549", "#b97c41", "#e5a84a"],
    golden_aspen: ["#e2ab49", "#dba756", "#c38d43", "#94a953"],
    cherry_blossom: ["pink", "#e5b9c5", "#e8919e", "#efcfbc"],
    silver_birch: ["#8fb368", "#bac77a", "#a0af58", "#d0ae5e"],
  };
  const color = canopy[id]?.[variant] ?? palettes.leaves[variant];
  const top = id === "japanese_maple" ? h - 3 : h;
  if (id === "blue_spruce") {
    const needles = ["#548d88","#48796f","#6e9d92","#537b87"][variant];
    v.box(0,0,0,1,h-1,1,bark);
    for (let y=3; y<=h+1; y++) {
      const radius = Math.max(.6, (h+2-y)*.32 - y%3*.35);
      cyl(v, .5, .5, y, y+1, radius, y%3 ? needles : "tealDark");
    }
    return;
  }
  if (id === "coastal_palm" || id === "joshua_tree") {
    const fork = id === "joshua_tree";
    const crown = fork ? [[-4,top-1,-1],[3,top+2,1]] : [[2,top+1,0]];
    twig(v,[0,0,0],[fork?0:2,fork?Math.floor(top*.65):top,0],bark,2);
    for (const [x,y,z] of crown) {
      twig(v, [0,Math.floor(top*.62),0], [x,y,z], bark);
      for (let ray = 0; ray < 6; ray++) {
        const angle=(ray+variant*.23)*Math.PI/3, reach=fork ? 2 : 4;
        const tip:[number,number,number]=[x+Math.cos(angle)*reach,y+(fork?2:-1),z+Math.sin(angle)*reach];
        twig(v, [x,y,z], tip, ray%2 ? "leafDark" : "leaf");
        if(!fork) v.put(Math.round(tip[0]),y-2,Math.round(tip[2]),"leafDark");
      }
    }
    return;
  }
  twig(v, [0,0,0], [thin ? 0 : 1, top, 0], bark, thin ? 1 : 2);
  if (thin) for (let y=2; y<top; y+=3) v.put(0,y,0,"charcoal");
  const boughs = Math.min(6, 2 + lv);
  for (let i = 0; i < boughs; i++) {
    const angle = (i+.2*variant)*2.4, reach = wide ? 2 + i % 2 : 1.6;
    const x = Math.round(Math.cos(angle)*reach), z = Math.round(Math.sin(angle)*reach);
    const y = top - 1 + i % 3;
    twig(v, [0,Math.max(3,y-4),0], [x,y,z], bark);
    v.sphere(x,y,z,wide?3:2,thin?3:2,wide?3:2,color);
    if (id === "weeping_willow") {
      for (let j=0;j<3;j++) twig(v,[x-1+j,y,z+1],[x-1+j,y-5-j%2,z+2],j%2?"leafDark":color);
    }
    if (id === "cherry_blossom") v.put(x,y+1,z+1,"#f4dadd");
  }
}

function lowPlant(c: Ctx) {
  const {v,lv,variant,id} = c;
  const green = palettes.leaves[variant], n = 2 + lv;
  for (let i = 0; i < n; i++) {
    const angle=i*2.4 + variant*.4, r=i===0 ? 0 : 1.5+Math.floor(i/3);
    const x=Math.round(Math.cos(angle)*r), z=Math.round(Math.sin(angle)*r);
    const h=3 + (i+variant)%3 + Math.floor(lv/2);
    switch (id) {
      case "bamboo_grove":
      case "cattail_reeds": {
        const bamboo = id === "bamboo_grove", stop = bamboo ? h+4 : h;
        for(let y=0; y<=stop; y++) v.put(x,y,z,y%3===2?"leafDark":green);
        if (bamboo) twig(v,[x,stop-1,z],[x+2,stop+1,z+(i%2?1:-1)],"leaf");
        else v.box(x,stop,z,x+1,stop+3,z+1,"woodDark");
        break;
      }
      case "saguaro_cactus":
        if(i > Math.floor(lv/2)) break;
        v.box(x,0,z,x+2,h+2+lv,z+2,green);
        twig(v, [x,h,z], [x-2,h,z], green);
        twig(v, [x-2,h,z], [x-2,h+2,z], "leafDark");
        twig(v, [x+1,h-1,z+1], [x+3,h+1,z+1], green);
        break;
      case "prickly_pear":
        v.sphere(x,h-3,z,1.8,2.1,1,green);
        v.sphere(x+1,h-1,z,1.4,1.5,1,"olive");
        v.put(x+1,h,z,"crimson");
        break;
      case "agave_rosette":
      case "sword_fern": {
        const fern=id === "sword_fern";
        const rx=Math.cos(angle)*4, rz=Math.sin(angle)*4;
        twig(v,[0,0,0],[rx*.48,2,rz*.48],green);
        twig(v,[rx*.48,2,rz*.48],[rx,fern?1:3,rz],fern?"leaf":"tealDark");
        if(fern) {
          for(const side of [-1,1]) twig(v,[rx*.66,2,rz*.66],[rx*.78-rz*.25*side,1,rz*.78+rx*.25*side],green);
        }
        break;
      }
      case "water_lilies":
        cyl(v,x,z,0,1,1.45,"olive");
        v.put(x,1,z,i%2?"white":"pink");
        v.put(x+1,1,z,"pink");
        v.put(x,2,z,"gold");
        break;
      case "sunflowers":
        twig(v,[x,0,z],[x,h,z],"leafDark");
        v.put(x+1,h-2,z,"leaf");
        v.box(x-1,h-1,z,x+2,h+2,z+1,variant===2?"orange":"gold");
        v.put(x,h,z,"soilDark");
        break;
      case "lavender":
      case "lupines": {
        const bloom=(id==="lavender"?["#ad8fbf","#7f67ac","#c59cb5","#9793bd"]:["purple","blue","pink","white"])[variant];
        v.sphere(x,1,z,1.4,1,1.4,"leafDark");
        v.box(x,0,z,x+1,h-2,z+1,green);
        v.box(x,h-2,z,x+1,h+1,z+1,bloom);
        if(id==="lupines")v.put(x+1,h-2,z,bloom);
        break;
      }
      default:
        v.put(x,0,z,"leafDark");
        for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) v.put(x+dx,1,z+dz,["sky","white","purple","yellow"][variant]);
        v.put(x,1,z,"gold");
    }
  }
}

const canopySpecies = new Set(["weeping_willow","silver_birch","sugar_maple","japanese_maple","coastal_palm","cherry_blossom","blue_spruce","golden_aspen","joshua_tree"]);

function scenery(c: Ctx) {
  const {v,id,lv,variant:s} = c, stone = palettes.stone[s];
  if (id === "mossy_boulder") {
    v.sphere(0,2,0,3+lv*.45,2+lv*.3,2.5+lv*.35,stone);
    v.sphere(-1,3+Math.floor(lv*.4),-1,2.2+lv*.32,1,1.8+lv*.25,"moss");
    return;
  }
  if (id === "granite_tor" || id === "sea_stack" || id === "rock_cairn") {
    const tor=id==="granite_tor", sea=id==="sea_stack", n=2+lv;
    for (let i=0; i<n; i++) {
      const y=i*(tor?2:sea?3:1);
      const radius=Math.max(.65,(sea?3.9:tor?3.7:2.5)-i*(tor?.42:.47));
      cyl(v,Math.round(Math.sin(i+s)),i%2-1,y,y+(tor?2:sea?3:1),radius,i%3===0?stone:"stone");
    }
    if (tor && lv>=3) v.sphere(4,1,1,1.8,1.4,1.7,stone);
    return;
  }
  if (id === "basalt_columns" || id === "alpine_scree") {
    for (let i=0; i<5+lv; i++) {
      const x=Math.round(Math.sin(i*3.5+s)*(i%4+1)), z=Math.round(Math.cos(i*3.5+s)*(i%4+1));
      const h=2+(i+lv*2)%7;
      if (id === "basalt_columns") {
        for(let dx=-1;dx<=1;dx++) v.box(x+dx,0,z-(dx<0?0:1),x+dx+1,h,z+(dx>0?1:2),i%2?"basalt":"slate");
      } else {
        v.sphere(x,1,z,1+i%2,1+(i%3)*.25,1.4,i%2?"stone":stone);
        if(i%3===0)v.put(x+1,0,z+1,"moss");
      }
    }
    return;
  }
  if (id === "fallen_log" || id === "driftwood") {
    const dry=id==="driftwood";
    const bark=(dry?["sandDark","cream","#b8a58f","woodLight"]:palettes.bark)[s];
    const end=dry?"cream":"woodLight";
    const length=2+lv;
    v.box(-length,0,-1,length,2,2,bark);
    v.box(-length,2,0,length,3,1,bark);
    for (const x of [-length,length-1]) v.box(x,0,-1,x+1,2,2,end);
    twig(v,[-1,1,0],[-2-s,2+Math.floor(lv/2),-2-s%2],bark);
    if(lv>=2)twig(v,[2,1,1],[length-1,2+s%2,3],bark);
    for(let i=0;i<lv;i++)v.put(-2+i,1,-2,dry?"sand":"moss");
    return;
  }
  for (let i=0; i<6+lv; i++) {
    const angle=i*2.4+s*.4, radius=id==="mushroom_ring"?4:1+i%4;
    const x=Math.round(radius*Math.sin(angle)),z=Math.round(radius*Math.cos(angle)),h=1+(i+lv)%3;
    if (id==="mushroom_ring") {
      v.box(x,0,z,x+1,h,z+1,"cream");
      v.sphere(x,h,z,1.1,0.8,1.1,i%2?["brick","brick2","copper","terracotta"][s]:"sandDark");
      if(i%3===0)v.put(x,h+1,z,"cream");
    } else {
      v.box(x,0,z,x+1,h,z+1,"leaf");
      v.put(x,h,z,["pink","white","purple","gold"][(i+s)%4]);
    }
  }
  if(id==="butterfly_meadow") {
    const wings = new PixelVox(v.seed);
    for(const x of [2,4]){
      wings.put(x,0,0,"charcoal");
      wings.put(x,1,0,s%2?"pink":"orange",.2);
      wings.put(x,0,1,s%2?"purple":"gold",.15);
    }
    c.addRotor({vox:wings,pivot:[0,4+lv%2,0],axis:"y",speed:.62});
  }
}

function footbridge(c: Ctx) {
  const {v, id, lv, variant:s, hz} = c, stone = palettes.stone[s], timber = palettes.bark[s];
  const width = lv >= 3 ? 3 : 2;
  for(let z=-hz; z<hz; z++) {
    const end=Math.min(z+hz,hz-z-1);
    if (id === "stepping_stone_bridge") {
      const stride=5-Math.floor(lv/2);
      if ((z+hz)%stride === 0 && end>0) continue;
      const x=(Math.floor(z/stride)%2 ? 0 : 1) - 1;
      v.box(x-width,-1,z,x+width+1,2+(end%3===1?1:0),z+1,stone);
      if(lv>=4 && end>0)v.put(x,1,z,lv===5?"moss":"marbleShade");
    } else if (id === "stone_footbridge") {
      const deck=Math.min(4,1+Math.floor(end/2));
      const arch=Math.max(0,Math.min(2,Math.floor(end/2)-1));
      v.box(-width,arch-1,z,width+1,deck,z+1,stone);
      v.box(-width,deck,z,width+1,deck+1,z+1,z%4===0?stone:"marbleShade");
      if(lv>=2 && end>0) for(const x of [-width,width]) {
        v.box(x,deck+1,z,x+1,deck+2,z+1,stone);
        if(lv>=4 && z%(8-lv)===0)v.put(x,deck+2,z,lv===5?"limestone":stone);
      }
    } else {
      const rope = id === "rope_footbridge";
      const deck = rope ? Math.max(1,3-Math.floor(end/2)) : end===0?1:2;
      v.box(-width,deck,z,width+1,deck+1,z+1,z%3===0?timber:"woodLight");
      for (const x of [-width,width]) {
        if(id==="log_footbridge" || (id==="plank_footbridge" && z%(6-Math.min(4,lv))===0)) v.box(x,-2,z,x+1,deck,z+1,timber);
        if (lv>=2 && end>0) v.put(x,deck+1,z,timber);
        if(rope || lv>=3) {
          const post=rope?5:4;
          if(z%(7-lv)===0 || end===0)v.box(x,deck+1,z,x+1,deck+post,z+1,timber);
          if(end>0)v.put(x,deck+post-1,z,rope?"sandDark":timber);
          if(lv>=4 && z%(7-lv)===0)v.put(x,deck+post,z,lv===5?"brass":"woodLight");
        }
      }
    }
  }
}

function campfire(c: Ctx, x=0, z=0) {
  const {v,lv,variant} = c;
  for(let dx=-2; dx<=2; dx++)for(let dz=-2; dz<=2; dz++) {
    const distance=dx*dx+dz*dz;
    if(distance>=3 && distance<=6) v.put(x+dx,0,z+dz,dx%2?"stone":palettes.stone[variant]);
  }
  twig(v,[x-1,0,z-1],[x+1,1,z+1],"woodDark");
  twig(v,[x-1,0,z+1],[x+1,1,z-1],"charcoal");
  v.box(x-1,1,z-1,x+2,2,z+2,"lava",.9);
  const height=2+lv;
  for(let y=1;y<=height;y++) {
    const lean=Math.sin(y*.8+variant)*.55;
    const width=Math.max(.55,1.6-y/height);
    cyl(v,x+.5+lean,z+.5,y,y+1,width,y>height-2?"gold":"fire",1.25);
    if(y<height*.72) v.put(x,y,z-1,y%2?"fire":"gold",1.4);
  }
  v.put(x+(variant%2?1:-1),height-2,z+1,"fire",1.2);
  v.put(x,height-1,z,"warmGlow",1.5);
  c.smoke(x,3+lv,z,"smoke");
}

function tent(v: PixelVox, x: number, z: number, color: string, round: boolean, level: number) {
  const peak=3+Math.floor(level/2), depth=2+Math.ceil(level/2);
  for(let dx=-3;dx<=3;dx++) {
    const y=round?Math.max(1,Math.round(peak*Math.cos(dx*.46))):peak-Math.floor(Math.abs(dx)*peak/4);
    v.box(x+dx,y,z-depth,x+dx+1,y+1,z+depth+1,color);
    v.box(x+dx,0,z-depth,x+dx+1,y,z-depth+1,"woodDark");
    if(Math.abs(dx)>1)v.box(x+dx,0,z+depth,x+dx+1,y,z+depth+1,color);
  }
  v.box(x-3,0,z-depth,x+4,1,z+depth+1,"path");
  twig(v,[x,peak,z+depth],[x+4,0,z+depth+2],"cream");
  twig(v,[x,peak,z-depth],[x-4,0,z-depth-1],"cream");
  v.put(x-1,1,z+depth,"warmGlow",.5);
}

function picnic(c: Ctx, x=0, z=0) {
  const {v,variant} = c, wood=palettes.bark[variant];
  const reach=2+Math.ceil(c.lv/2);
  v.box(x-reach,3,z-2,x+reach+1,4,z+3,"woodLight");
  for(const side of [-4,4])v.box(x-reach,1,z+side,x+reach+1,2,z+side+1,wood);
  for(const end of [-2,2]){
    twig(v,[x+end,0,z-3],[x+end,3,z+1],wood);
    twig(v,[x+end,0,z+3],[x+end,3,z-1],wood);
  }
  if(c.lv>=2) v.put(x+1,4,z,variant%2?"red":"cream");
  if(c.lv>=4) v.box(x-1,4,z-1,x+1,5,z+2,variant%2?"teal":"crate");
}

function cabin(c: Ctx) {
  const {v,id,lv,variant:s} = c;
  const aFrame=id==="a_frame_cabin", stone=id==="stone_bothy";
  const top=aFrame?2:4+lv, roof=palettes.roof[s], wall=stone?palettes.stone[s]:palettes.bark[s];
  v.box(-5,0,-4,6,1,5,stone?"granite":"oak");
  if (!aFrame) {
    v.box(-5,1,-4,6,top,5,wall);
    v.clear(-4,1,-3,5,top,4);
    if (!stone) for(let y=1;y<top;y++) {
      v.box(-5,y,y%2?-4:-3,-4,y+1,5, y%2 ? "wood" : wall);
      v.box(5,y,-4,6,y+1,y%2?5:4,y%2 ? "wood" : wall);
    }
    gable(v,-6,top-1,-5,6,5,"x",roof,wall);
    door(v,-1,1,4,"woodDark",2,3,true);
    v.box(-4,2,4,-2,4,5,"glass",.15);
    v.box(2,2,4,4,4,5,"glass",.15);
  } else {
    const ridge=6+lv;
    for(let y=1;y<=ridge;y++){
      const x=Math.max(0,5-Math.floor(y*5/ridge));
      for(const side of [-x,x])v.box(side,y,-4,side+1,y+1,5,roof);
      v.box(-x+1,y,-4,x,y+1,-3,wall);
      v.box(-x+1,y,4,x,y+1,5,y<3?"woodDark":"glass",y<3?0:.14);
    }
    door(v,-1,1,4,"woodDark",2,3,true);
  }
  if(lv>=2) {
    v.box(-4,0,5,5,1,7,"oak");
    v.box(3,1,5,4,2,7,wall);
  }
  if(!aFrame) {
    v.box(3,top-2,-3,5,top+5,-1,stone?"granite":"brick");
    if(lv>=2)c.smoke(4,top+5,-2,"smoke");
  }
  if (lv>=4)v.put(-3,2,5,"warmGlow",.8);
}

function camping(c: Ctx) {
  const {v,id,lv,variant:s} = c, wood=palettes.bark[s], canvas=palettes.canvas[s], roof=palettes.roof[s];
  switch (id) {
    case "camp_tent":
      tent(v,0,-1,canvas,s%2===1,lv);
      if(lv>=3) v.box(-4,0,2,-3,1,4,"crate");
      break;
    case "woodland_campsite":
      tent(v,-7,-6,canvas,s%2===1,lv);
      if(lv>=2)tent(v,7,-6,palettes.canvas[(s+1)%4],s%2===0,lv-1);
      campfire(c,-3,4);
      picnic(c,6,5);
      if(lv>=3)tree(v,-10,0,10,"pine",.72,v.seed);
      if(lv>=4)tree(v,10,0,11,"pine",.8,v.seed+1);
      break;
    case "campfire": campfire(c); break;
    case "picnic_table": picnic(c); break;
    case "garden_gazebo": {
      const h=5+lv;
      cyl(v,.5,.5,0,1,4.5,"woodLight");
      for(const x of [-3,3])for(const z of [-3,3])v.box(x,1,z,x+1,h,z+1,wood);
      if(s===1) gable(v,-5,h-1,-4,5,5,"x",roof,wood);
      else hip(v,-5,h-1,-5,5,5,roof);
      if(lv>=2) v.put(0,h-2,0,"warmGlow",.9);
      bench(v,-2,1,-3,"x",wood);
      break;
    }
    case "lean_to_shelter":
      for(let z=-4;z<=3;z++){
        const y=3+lv+Math.floor((z+4)*.47);
        v.box(-5,y,z,6,y+1,z+1,roof);
        for(const x of [-4,4])v.box(x,0,z,x+1,y,z+1,wood);
      }
      v.box(-4,0,-4,5,4,-3,wood);
      v.box(-3,0,-3,4,1,3,"oak");
      if(lv>=2)bench(v,-2,1,-2,"x","woodLight");
      break;
    case "hammock":
      for(const x of [-5,5]) v.box(x,0,0,x+1,4+lv,1,wood);
      for(let x=-4;x<=4;x++){
        const y=1+Math.round(x*x/(10-lv));
        v.box(x,y,-1,x+1,y+1,2,canvas);
        if(x%2===0)v.put(x,y,1,"cream");
        if(Math.abs(x)===4)twig(v,[x,y,0],[x<0?-5:5,3+lv,0],"cream");
      }
      break;
    case "trailhead_kiosk": {
      const height=4+lv;
      for(const x of [-3,3])v.box(x,0,0,x+1,height+1,1,wood);
      v.box(-3,2,0,4,height,1,"woodLight");
      v.box(-2,2,1,3,height,2,"cream");
      for(let x=-2;x<3;x++)v.put(x,3+(x+4)%2,1,canvas);
      if(lv>=3)v.box(4,2,0,6,3,1,wood);
      gable(v,-4,height,-2,4,2,"x",roof,"oak");
      break;
    }
    case "camp_cookstation": {
      const reach=2+lv;
      v.box(-reach,0,-2,-reach+2,3,2,"brick");
      v.box(reach-1,0,-2,reach+1,3,2,"brick");
      v.box(-reach,3,-2,reach+1,4,2,palettes.stone[s]);
      for(let z=-2;z<2;z++)v.box(-2,4,z,2,5,z+1,z%2?"iron":"steelDark");
      v.put(0,4,1,"fire",.75);
      if(lv>=2)v.box(2,4,0,reach,5,1,"woodLight");
      if(lv>=3)c.smoke(0,5,0,"smoke");
      break;
    }
    case "camp_water_pump": {
      const head=3+lv;
      cyl(v,.5,.5,0,1,2.25,palettes.stone[s]);
      cyl(v,.5,.5,1,head,1.2,["tealDark","iron","copper","slate"][s]);
      twig(v,[0,head-1,0],[-3,head,0],"iron");
      twig(v,[0,head-2,0],[2,head-2,0],"teal");
      if(lv>=2)v.box(2,1,0,3,2,1,"water");
      break;
    }
    case "camp_outhouse": {
      const h=4+lv;
      v.box(-2,0,-2,3,h,3,wood);
      door(v,-1,1,2,"woodLight",2,4,false);
      v.put(0,4,2,"charcoal");
      gable(v,-3,h-1,-3,3,3,"x",roof,"oak");
      if(lv>=3)v.box(-2,h,-2,-1,h+3,-1,"iron");
      break;
    }
    case "bear_box":
      for(const x of [-3,3]) v.box(x,0,-2,x+1,3,2,"iron");
      v.box(-3,2,-2,4,4+lv,2,["oliveDrab","steelDark","concreteDark","brickDark"][s]);
      for(const x of [-2,1]) v.put(x,3,2,"silver");
      if(lv>=3)v.box(-4,1,2,5,2,4,"wood");
      break;
    case "firewood_rack": {
      const height=3+lv;
      for(const x of [-4,4]) v.box(x,0,-2,x+1,height,2,wood);
      gable(v,-5,height-1,-3,5,3,"x",roof,"oak");
      for(let x=-3;x<4;x++)for(let y=0;y<2+Math.floor(lv/2);y++) {
        v.box(x,y,-2,x+1,y+1,1,(x+y)%2?"oak":"woodDark");
        v.put(x,y,1,(x+y)%3===0?"woodLight":"wood");
      }
      break;
    }
    case "stargazing_deck": {
      v.box(-4,0,-4,5,1,5,"oak");
      for(const x of [-4,4])v.box(x,1,-4,x+1,3,5,wood);
      for(const [dx,dz] of [[1,2],[-2,0],[2,-2]])twig(v,[dx,1,dz],[0,3+lv,0],"iron");
      twig(v,[-1,2+lv,1],[2,5+lv,-2],"steelLight");
      v.put(2,5+lv,-2,"glass",.25);
      if(lv>=2)bench(v,-2,1,4,"x",wood);
      break;
    }
    default: cabin(c);
  }
}

const designs: Record<string, DesignEntry> = {};
for (const def of OUTDOOR_ELEMENTS) {
  const span = def.baseSpan ?? [1,1];
  const plant = plantSpacing(def.id) !== undefined;
  const build = plant ? (canopySpecies.has(def.id) ? leafyTree : lowPlant) :
    FOOTBRIDGE_IDS.has(def.id) ? footbridge : CAMPING_IDS.has(def.id) ? camping : scenery;
  designs[def.id] = {
    footprints: [span,span,span,span,span],
    levels: plant ? ["First Growth","Established","Mature","Flourishing","Specimen"] :
      ["Small","Established","Detailed","Expanded","Landmark"],
    growth: plant ? "Grows into a fuller specimen with more shoots, foliage, or blooms." : def.description,
    build,
  };
}
defineDesigns(designs);
