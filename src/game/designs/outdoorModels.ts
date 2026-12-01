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

type TreeForm = readonly [stems: number, lean: number, spread: number, density: number, fork: number];
const treeForms: Record<string, readonly TreeForm[]> = {
  weeping_willow: [[1,1,3,4,0],[1,3,4,3,1],[2,-2,3,2,1],[1,-2,4,2,2]],
  silver_birch: [[1,0,2,3,1],[1,1,1,2,2],[3,-1,3,2,1],[2,0,2,1,2]],
  sugar_maple: [[1,0,4,4,1],[2,1,3,4,2],[1,-2,4,2,0],[2,0,3,3,1]],
  japanese_maple: [[1,-1,4,3,1],[1,2,3,4,0],[3,-2,4,2,2],[2,1,3,2,1]],
  coastal_palm: [[1,2,4,3,1],[1,-3,4,3,1],[2,1,3,2,1],[2,-2,4,2,2]],
  cherry_blossom: [[1,0,3,4,1],[2,1,3,3,0],[1,-2,4,3,2],[2,0,3,2,1]],
  blue_spruce: [[1,0,3,4,0],[1,0,2,3,0],[2,0,3,2,1],[1,1,3,2,2]],
  golden_aspen: [[3,0,2,2,0],[1,0,2,3,0],[3,-1,3,2,1],[2,0,2,1,2]],
  joshua_tree: [[1,0,3,2,1],[1,-2,3,2,0],[1,1,4,2,2],[2,-1,2,2,1]],
};
const broadleaf: Record<string,string[]> = {
  weeping_willow:["#7fa052","#a4b66b","#5a8248","#bb9a57"],
  silver_birch:["#8fb368","#bcc984","#809859","#cfae66"],
  sugar_maple:["#79a456","#b56646","#ac8549","#e0a059"],
  japanese_maple:["#cc674e","#973c36","#be7850","#af6048"],
  cherry_blossom:["#d99fac","#edc2c7","#d28194","#e7c3ad"],
  golden_aspen:["#dbaa50","#e5c062","#bc893d","#9fa658"],
};

function leafyTree(c: Ctx) {
  const {v, lv, id, variant} = c;
  const [stems,lean,spread,density,fork]=treeForms[id][variant];
  const japanese=id==="japanese_maple", willow=id==="weeping_willow";
  const pale=id==="silver_birch"||id==="golden_aspen";
  const cone=id==="blue_spruce", palm=id==="coastal_palm", desert=id==="joshua_tree";
  const h=(japanese?5:7) + lv * (japanese?1:2) + Number(variant===1);
  const bark = pale ? "#e3dfcb" : palettes.bark[variant];
  const leaves = broadleaf[id]?.[variant] ?? ["#658f54","#9bae6a","#507b57","#759b7e"][variant];
  for(let stem=0;stem<Math.min(stems,lv+1);stem++){
    const root=stem===0?0:stem%2?2:-2, rz=stem===0?0:stem%2?-2:1;
    const height=h-stem*(2+variant%2);
    const bend=Math.round(lean*(.6+.1*lv)), mid=Math.floor(height*.58);
    const x=root+bend+Number(stem>0)*Math.sign(root), z=rz+Number(variant===2);
    for(let a=0;a<4;a++){
      const ang=a*Math.PI/2+stem*.27+variant*.45;
      const reach=lv>3?3:2;
      twig(v,[root,0,rz],[root+Math.cos(ang)*reach,-1,rz+Math.sin(ang)*reach],a%2?bark:"woodDark");
    }
    twig(v,[root,-1,rz],[root+Math.floor(bend*.5),mid,rz],bark,pale||cone?1:2);
    twig(v,[root+Math.floor(bend*.5),mid,rz],[x,height,z],bark);
    if(pale)for(let y=2;y<height-1;y+=2+(stem%2)){
      const progress=y/height;
      v.put(Math.round(root+(x-root)*progress),y,rz,"#525049");
      if(lv>=3)v.put(Math.round(root+(x-root)*progress)+1,y+1,rz,"#b0aa94");
    }
    if(cone){
      const color=["#658f88","#537975","#789c8c","#67898d"][variant];
      for(let tier=0;tier<3+lv;tier++){
        const y=height-tier*2, radius=Math.max(.7,(tier+1)*(.54+spread*.07));
        const drift=variant===3?Math.round(Math.sin(tier*2.9)):0;
        cyl(v,x+.5+drift,z+.5,y,y+1,radius,color);
        for(let b=0;b<4;b++){
          const a=b*Math.PI/2+tier*.45;
          twig(v,[x,y,z],[x+Math.cos(a)*(radius+1),y-1,z+Math.sin(a)*(radius+1)],tier%2?"tealDark":leaves);
        }
      }
    }else if(palm||desert){
      const heads = desert ? 2+Number(lv>=3&&variant===2) : 1;
      for(let i=0;i<heads;i++){
        const ox=heads===1?x:x+(i%2?2:-1)*(1+Math.floor(lv/2)), oz=z+(i===2?2:0), oy=height+i%2*2;
        twig(v,[x,mid,z],[ox,oy,oz],bark);
        for(let ray=0;ray<4+lv;ray++){
          const a=ray*2.4+variant*.63, reach=spread+(palm?lv*.25:0);
          const px=Math.cos(a)*reach,pz=Math.sin(a)*reach;
          twig(v,[ox,oy,oz],[ox+px*.6,oy+(desert?1:2),oz+pz*.6],leaves);
          twig(v,[ox+px*.6,oy+(desert?1:2),oz+pz*.6],
            [ox+px,oy+(desert?2:-1-variant%2),oz+pz],"leafDark");
          if(lv>=2&&palm)v.put(Math.round(ox+px*.4-pz*.13),oy+1,Math.round(oz+pz*.4+px*.13),"leafLight");
        }
      }
    }else{
      const tiers=2+Math.floor((lv+density)/2);
      for(let i=0;i<tiers;i++){
        const ang=i*2.4+stem*.34+variant*.72;
        const reach=(1+spread*.55)+lv*.2+(i%2)*.45;
        const x0=Math.round(x+Math.cos(ang)*reach),z0=Math.round(z+Math.sin(ang)*reach);
        const y=height-Math.round((i%3)*(.7+fork*.44));
        const stemY= Math.max(mid,y-3-i%2);
        twig(v,[x,stemY,z],[(x+x0)/2,y-2,(z+z0)/2],bark);
        twig(v,[(x+x0)/2,y-2,(z+z0)/2],[x0,y,z0],bark);
        const radius=japanese?1.35+lv*.09:1.55+density*.19+lv*.13;
        v.sphere(x0,y,z0,radius,pale?2.2+density*.13:japanese?.9:1.35,radius,leaves);
        if(lv>=2)for(let n=0;n<2+lv;n++){
          const a=n*2.15+i*.71;
          const dx=x0+Math.round(Math.cos(a)*(radius+.35)),dz=z0+Math.round(Math.sin(a)*(radius+.35));
          const tint=id==="cherry_blossom"?(n%2?"#f2cbd0":"#f0b2b8"):n%2?leaves:"leafLight";
          v.put(dx,y+Number(n%3===0),dz,tint);
        }
        if(willow)for(let fringe=0;fringe<density;fringe++){
          const a=ang+(fringe-density/2)*.44;
          const bx=x0+Math.cos(a)*radius*.75,bz=z0+Math.sin(a)*radius*.75;
          const drop=2+lv+variant%2-(fringe+i)%3;
          twig(v,[bx,y,bz],[bx+Math.cos(a)*.7,y-drop,bz+Math.sin(a)*.7],fringe%2?"#5f8447":leaves);
        }
      }
    }
  }
}

function lowPlant(c: Ctx) {
  const {v,lv,variant,id} = c;
  const green = palettes.leaves[variant], n = 2 + lv;
  const upright = ["bamboo_grove","cattail_reeds","lavender","lupines","sunflowers"].includes(id);
  for (let i = 0; i < n; i++) {
    const angle=i*2.4 + variant*.4, r=i===0 ? 0 : 1.4+Math.floor(i/3)+lv*.16;
    const x=variant===1&&upright?i%3*2-2:Math.round(Math.cos(angle)*r*(variant===2?1.32:1));
    const z=variant===1&&upright?Math.floor(i/3)*2-2:Math.round(Math.sin(angle)*r);
    const h=2 + (i+variant)%3 + lv + (variant===3&&i%2===0?2:0);
    switch (id) {
      case "bamboo_grove":
      case "cattail_reeds": {
        const bamboo = id === "bamboo_grove", stop = bamboo ? h+4 : h;
        for(let y=0; y<=stop; y++) v.put(x,y,z,y%3===2?"leafDark":green);
        if (bamboo) for(let k=1;k<=Math.min(4,lv);k++){
          const side=(i+k+variant)%2?1:-1;
          twig(v,[x,stop-k,z],[x+side*(1+variant%2),stop-k+1,z+(i%2?1:-1)],k%2?"leaf":"leafLight");
        }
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
        v.put(x+1,h,z,variant===2?"gold":"crimson");
        if(lv>=3)v.put(x,h-2,z+1,variant===1?"pink":"orange");
        break;
      case "agave_rosette":
      case "sword_fern": {
        const fern=id === "sword_fern";
        const rx=Math.cos(angle)*(3+lv*.51), rz=Math.sin(angle)*(3+lv*.43+variant*.2);
        twig(v,[0,0,0],[rx*.48,2,rz*.48],green);
        twig(v,[rx*.48,2,rz*.48],[rx,fern?1:3,rz],fern?"leaf":"tealDark");
        if(fern) {
          for(const side of [-1,1]) twig(v,[rx*.66,2,rz*.66],[rx*.78-rz*.25*side,1,rz*.78+rx*.25*side],green);
        }
        break;
      }
      case "water_lilies":
        cyl(v,x,z,0,1,1.15+lv*.16,variant===2?"leafDark":"olive");
        v.clear(x+1,0,z,x+3,1,z+1);
        v.put(x,1,z,i%2?"white":"pink");
        v.put(x+1,1,z,"pink");
        v.put(x,2,z,"gold");
        if(lv>2)v.put(x-1,1,z,["pink","cream","purple","white"][variant]);
        break;
      case "sunflowers":
        twig(v,[x,0,z],[x,h,z],"leafDark");
        v.put(x+1,h-2,z,"leaf");
        v.box(x-1,h-1,z,x+2,h+2,z+1,variant===2?"orange":"gold");
        v.put(x,h,z,"soilDark");
        if(lv>=3)v.put(x-1,h-2,z,green);
        break;
      case "lavender":
      case "lupines": {
        const bloom=(id==="lavender"?["#ad8fbf","#7f67ac","#c59cb5","#9793bd"]:["purple","blue","pink","white"])[variant];
        v.sphere(x,1,z,1.4,1,1.4,"leafDark");
        v.box(x,0,z,x+1,h-2,z+1,green);
        v.box(x,h-2,z,x+1,h+1,z+1,bloom);
        if(id==="lupines") for(let a=0;a<1+Math.floor(lv/2);a++)v.put(x+1,h-2-a,z,bloom);
        else if(lv>2)for(let a=0;a<lv-1;a++)v.put(x+(a%2?1:-1),h-2-a,z,bloom);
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
    const forms=[[3.4,2.1,3.5],[4.6,1.4,2.7],[2.6,3.3,2.2],[3.8,2.3,3.9]][s];
    const [x,y,z]=forms;
    v.sphere(0,1.2+y*.4,0,x+lv*.40,y+lv*.28,z+lv*.30,stone);
    for(let n=0;n<lv+2;n++){
      const a=n*2.4+s;
      const dx=Math.round(Math.cos(a)*(1+s*.3)),dz=Math.round(Math.sin(a)*2);
      v.sphere(dx,2+y+lv*.2,dz,1+n%2*.4,.6,1.25,n%3?"moss":"leafDark");
    }
    if(lv>=3)v.sphere(3,1,-2,2,.9,1.45,stone);
    return;
  }
  if (id === "granite_tor" || id === "sea_stack" || id === "rock_cairn") {
    const tor=id==="granite_tor", sea=id==="sea_stack", n=2+lv;
    for (let i=0; i<n; i++) {
      const y=i*(tor?2:sea?3:1);
      const radius=Math.max(.65,(sea?3.9:tor?3.7:2.5)+[.22,.63,-.36,.87][s]-i*(tor?.42:.47));
      cyl(v,Math.round(Math.sin(i+s)*(1+s*.42)),i%2-1,y,y+(tor?2:sea?3:1),radius,i%3===0?stone:"stone");
      if(s===2&&i%2===0)cyl(v,-2,1,y,y+1,radius*.85,"limestone");
      if(sea&&i===1&&lv>=3)v.clear(-1,y-1,-2,2,y+3,2);
    }
    if (tor && lv>=3) v.sphere(4,1,1,1.8,1.4,1.7,stone);
    return;
  }
  if (id === "basalt_columns" || id === "alpine_scree") {
    for (let i=0; i<5+lv; i++) {
      const x=Math.round(Math.sin(i*3.5+s)*(i%4+1)), z=Math.round(Math.cos(i*3.5+s)*(i%4+1));
      const h=2+(i+lv*2)%7;
      if (id === "basalt_columns") {
        for(let dx=-1;dx<=1;dx++){
          const tier=s===1?h+Math.floor(x/2):s===2?h+Math.abs(x)/2:h;
          v.box(x+dx,0,z-(dx<0?0:1),x+dx+1,Math.max(1,Math.round(tier)),z+(dx>0?1:2),i%2?"basalt":stone);
        }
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
    const angle=i*2.4+s*.4, radius=id==="mushroom_ring"?3+lv*.4+Math.sin(i+s)*.52:1+i%4+lv*.19;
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
  const width = lv >= 3 || s===1 ? 3 : 2;
  for(let z=-hz; z<hz; z++) {
    const end=Math.min(z+hz,hz-z-1);
    if (id === "stepping_stone_bridge") {
      const stride=5-Math.floor(lv/2)+Number(s===1);
      if ((z+hz)%stride === 0 && end>0) continue;
      const group=Math.floor((z+hz)/stride), bend=Number(end>0);
      const x=bend*(s===1?Math.round(1.5*Math.sin(z*.44)):s===2?Number(z<0)-1:s===3?(group%3)-1:(group%2)-1);
      const rim=width-Number(s===3 && end%stride===1);
      const height=2+Number(end>0 && (s===2?end>2:end%3===1));
      v.box(x-rim,-1,z,x+rim+1,height,z+1,stone);
      if(lv>=3 && (end===0 || end===1)) v.box(x-width,1,z,x+width+1,2,z+1,"marbleShade");
      if(lv>=3 && end%stride===2) v.put(x+width+1,0,z,stone);
      if(lv>=4 && end>0)v.put(x,1,z,lv===5?"moss":"marbleShade");
    } else if (id === "stone_footbridge") {
      const deck=Math.min(s===3?5:4,1+Math.floor(end/(s===1?3:2))+Number(s===2 && end>=3));
      const arch=Math.max(0,Math.min(s===3?3:2,Math.floor((end-1)/(s===1?3:2))));
      const flared=s===1 && end<=1 ? width+1 : width;
      v.box(-flared,arch-1,z,flared+1,deck,z+1,stone);
      v.box(-flared,deck,z,flared+1,deck+1,z+1,z%4===0?stone:"marbleShade");
      if(lv>=3 && z%3!==0) for(const x of [-width,width]) v.put(x,arch-1,z,"marbleShade");
      if(lv>=2 && end>0) for(const x of [-width,width]) {
        v.box(x,deck+1,z,x+1,deck+2,z+1,stone);
        if(lv>=4 && z%(8-lv)===0)v.put(x,deck+2,z,lv===5?"limestone":stone);
      }
      if (s===2 && end===0) v.put(0,0,z,"slate");
      if (s===3 && end===2) v.put(width+1,1,z,"moss");
    } else {
      const rope = id === "rope_footbridge";
      const deck = rope ? Math.max(0,3+Number(s===2)-Math.floor(end/(s===1?3:lv>=4?1.65:2))) : end===0?1:2+Number(s===3);
      const tread = rope && end>1 && (z+hz)%4===2 ? width-1 : width;
      v.box(-tread,deck,z,tread+1,deck+1,z+1,z%3===0?timber:"woodLight");
      for (const x of [-width,width]) {
        if (rope) {
          const hemp = ["#a08c68","#d9c8a5","#93886a","#85905c"][s];
          const rail = deck+4+Number(end<2)+Number(lv===5&&s===2);
          const pier = end<=1 || lv>=3 && (z+hz)%Math.max(4,8-lv)===0;
          if(pier) {
            v.box(x,deck,z,x+1,rail+1,z+1,timber);
            if(end===0)v.box(x,-2,z,x+1,deck,z+1,s===2?stone:timber);
            if (lv>=4) v.put(x,rail+1,z,hemp);
          }
          v.put(x,deck,z,hemp);
          v.put(x,rail,z,hemp);
          if(lv>=2 && (z+hz)%3===0) v.box(x,deck+1,z,x+1,rail,z+1,hemp);
          if(lv>=4 && end>1) v.put(x,deck+2,z,hemp);
          if(lv===5 && end<=1) twig(v,[x,rail-1,z],[x+Math.sign(x)*2,deck-1,z],hemp);
          continue;
        }
        if(id==="log_footbridge" || (id==="plank_footbridge" && z%(6-Math.min(4,lv))===0)) v.box(x,-2,z,x+1,deck,z+1,timber);
        if (lv>=2 && end>0) v.put(x,deck+1,z,timber);
        if(lv>=3) {
          if(z%(7-lv)===0 || end===0)v.box(x,deck+1,z,x+1,deck+4,z+1,timber);
          if(end>0)v.put(x,deck+3,z,timber);
          if(s===2&&z%2===1)v.put(x,deck+2,z,stone);
          if(lv>=4 && z%(7-lv)===0)v.put(x,deck+4,z,lv===5?"brass":"woodLight");
        }
      }
    }
  }
}

function campfire(c: Ctx, x=0, z=0) {
  const {v,lv,variant} = c;
  for(let dx=-2; dx<=2; dx++)for(let dz=-2; dz<=2; dz++) {
    const distance=dx*dx+dz*dz;
    const rim=variant===1 ? Math.max(Math.abs(dx),Math.abs(dz))===2 && dz!==2 :
      variant===2 ? Math.abs(dx)+Math.abs(dz)===3 :
      variant===3 ? distance>=4 && distance<=6 && dx+dz!==0 : distance>=3 && distance<=6;
    if (rim) v.put(x+dx,0,z+dz,dx%2?"stone":palettes.stone[variant]);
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
  if(lv>=3) {
    if (variant===1) v.box(x-2,1,z-2,x+3,2,z-1,"iron");
    else if (variant===2) v.box(x-2,1,z-1,x-1,3,z+1,"basalt");
    else if (variant===3) v.put(x+2,1,z+1,"brick");
    else v.put(x-1,1,z+2,"granite");
  }
  if(lv>=4) {
    for(const side of [-1,1]) v.put(x+side*3,0,z,variant===2?"slate":"oak");
  }
  if(lv===5) v.put(x,0,z+3,variant===1?"iron":"charcoal");
  c.smoke(x,3+lv,z,"smoke");
}

function tent(v: PixelVox, x: number, z: number, style: number, level: number) {
  const peak=3+Math.floor(level/2), depth=2+Math.ceil(level/2), color=palettes.canvas[style];
  for(let dz=-depth;dz<=depth;dz++) for(let dx=-3;dx<=3;dx++) {
    const round=style===1?Math.cos(dx*.43)*Math.cos(dz*.09):style===2?Math.cos(dx*.38):0;
    const ridge=style===3 ? Math.abs(dx+1) : Math.abs(dx);
    const y=round ? Math.max(1,Math.round(peak*round)) : Math.max(1,peak-Math.floor(ridge*peak/4));
    const shell=style===2 && Math.abs(dx)===2 && level>=3 ? "blueDark" : color;
    v.put(x+dx,y,z+dz,dz===-depth && level>=2?"cream":shell);
    if(dz===-depth || dz===depth && Math.abs(dx)>1 || Math.abs(dx)===3) {
      v.box(x+dx,0,z+dz,x+dx+1,y,z+dz+1,dz===-depth?"woodDark":color);
    }
  }
  // Mat and guy ropes only occupy the entrance and the four pegs.
  v.box(x-1,0,z+depth-1,x+2,1,z+depth+1,"woodLight");
  twig(v,[x,peak,z+depth],[x+4,0,z+depth+2],"cream");
  twig(v,[x,peak,z-depth],[x-4,0,z-depth-1],"cream");
  if(level>=2) v.put(x-1,1,z+depth,"warmGlow",.5);
  if(level>=4) {
    const side=style===3?-1:1;
    v.box(x-2,peak-1,z+depth,x+3,peak,z+depth+2,"cream");
    v.box(x+side*2,0,z+depth+1,x+side*2+1,peak,z+depth+2,"oak");
  }
  if(level===5) v.put(x+2,1,z+depth+2,"red");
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
  if(c.lv>=3) v.box(x-reach,2,z+3,x+reach+1,3,z+4,variant===2?"granite":wood);
  if(c.lv>=4) v.box(x-1,4,z-1,x+1,5,z+2,variant%2?"teal":"crate");
  if(c.lv===5) {
    if(variant===1) v.box(x-reach,0,z-2,x-reach+1,3,z+3,"stone");
    else if(variant===2) v.put(x+reach,4,z+2,"cream");
    else v.box(x+reach-1,4,z+1,x+reach+1,5,z+2,variant===3?"terracotta":"wood");
  }
}

function cabin(c: Ctx) {
  const {v,id,lv,variant:s} = c;
  const aFrame=id==="a_frame_cabin", stone=id==="stone_bothy";
  const top=aFrame?2:4+lv, roof=palettes.roof[s], wall=stone?palettes.stone[s]:palettes.bark[s];
  for(const x of [-5,4])for(const z of [-4,3])v.box(x,0,z,x+2,2,z+2,stone?"granite":"oak");
  const loft=s===2?2:0;
  if (!aFrame) {
    v.box(-5,1,-4,6,top,5,wall);
    v.clear(-4,1,-3,5,top,4);
    if (!stone) for(let y=1;y<top;y++) {
      v.box(-5,y,y%2?-4:-3,-4,y+1,5, y%2 ? "wood" : wall);
      v.box(5,y,-4,6,y+1,y%2?5:4,y%2 ? "wood" : wall);
    }
    if(s===1)hip(v,-6,top-1,-5,6,5,roof);
    else gable(v,-6,top-1,-5,6,5,s===2?"z":"x",roof,wall);
    if(s===3)for(let x=-4;x<5;x+=2)v.box(x,top,4,x+1,top+2,6,wall);
    door(v,-1,1,4,"woodDark",2,3,true);
    v.box(-4,2,4,-2,4,5,"glass",.15);
    v.box(2,2,4,4,4,5,"glass",.15);
  } else {
    const ridge=6+lv+loft;
    for(let y=1;y<=ridge;y++){
      const x=Math.max(0,5-Math.floor(y*5/ridge));
      for(const side of [-x,x])v.box(side,y,-4,side+1,y+1,5,roof);
      v.box(-x+1,y,-4,x,y+1,-3,wall);
      v.box(-x+1,y,4,x,y+1,5,y<3?"woodDark":"glass",y<3?0:.14);
    }
    door(v,-1,1,4,"woodDark",2,3,true);
  }
  if(lv>=2) {
    v.box(-4,1,5,5,2,7,"oak");
    v.box(-3,0,6,4,1,7,"woodDark");
    v.box(3,1,5,4,lv>=3?4:2,7,wall);
  }
  if(!aFrame) {
    v.box(3,top-2,-3,5,top+5,-1,stone?"granite":"brick");
    if(lv>=2)c.smoke(4,top+5,-2,"smoke");
  }
  if(lv>=3) {
    if(stone) v.box(-6,0,2,-4,3,6,wall);
    else if(s===2) v.box(-6,2,0,-4,3,5,"woodLight");
    else v.box(-4,4,4,4,5,lv+3,roof);
  }
  if(lv>=4) {
    const loftBase=aFrame?lv+2:top-1;
    v.box(-3,loftBase,3,0,loftBase+3,5,wall);
    v.put(-2,loftBase+1,5,"glass",.18);
    gable(v,-4,loftBase+2,3,1,6,"x",roof,wall);
    v.put(-3,2,5,"warmGlow",.8);
  }
  if(lv===5) {
    const side=s===2?1:-1;
    for(const z of [-3,2]) v.box(side*6,0,z,side*6+1,4,z+1,stone?"granite":"oak");
    for(let z=-4;z<5;z++)v.box(side*6-1,4+Number(z<0),z,side*6+2,5+Number(z<0),z+1,roof);
  }
}

function camping(c: Ctx) {
  const {v,id,lv,variant:s} = c, wood=palettes.bark[s], canvas=palettes.canvas[s], roof=palettes.roof[s];
  switch (id) {
    case "camp_tent":
      tent(v,0,-1,s,lv);
      if(lv>=3) v.box(-4,0,2,-3,1,4,"crate");
      break;
    case "woodland_campsite":
      tent(v,s%2===0?-7:7,-6,s,lv);
      if(lv>=2)tent(v,s%2===0?7:-7,s===2?0:-6,(s+1)%4,lv-1);
      campfire(c,s===3?2:-3,4);
      picnic(c,s===3?-6:6,5);
      if(lv>=3)tree(v,-10,0,10,s===1?"oak":"pine",.72,v.seed);
      if(lv>=4)tree(v,10,0,11,"pine",.8,v.seed+1);
      if(lv===5) for(const side of [-1,1]) v.box(8*side,0,1,8*side+2,2,2,wood);
      break;
    case "campfire": campfire(c); break;
    case "picnic_table": picnic(c); break;
    case "garden_gazebo": {
      const h=5+lv;
      for(const x of [-3,3])for(const z of [-3,3])v.box(x-1,0,z-1,x+2,1,z+2,s===3?"stone":"woodLight");
      for(const x of [-3,3])for(const z of [-3,3])v.box(x,1,z,x+1,h,z+1,wood);
      if(s===1) gable(v,-5,h-1,-4,5,5,"x",roof,wood);
      else if(s===2){
        for(let x=-5;x<6;x+=2)v.box(x,h,-4,x+1,h+1,5,roof);
        for(let z=-4;z<5;z+=2)v.box(-4,h+1,z,5,h+2,z+1,wood);
      }else hip(v,-5,h-1,-5,5,5,roof);
      if(lv>=2) v.put(0,h-2,0,"warmGlow",.9);
      bench(v,-2,1,-3,"x",wood);
      if(lv>=3) for(const x of [-3,3]) for(const z of [-3,3]) twig(v,[x,h-3,z],[x/3,h-1,z],wood);
      if(lv>=4 && s!==2) v.box(-2,1,-3,3,2,-2,s===3?"limestone":wood);
      if(lv===5) v.put(0,h+2,0,s===2?"oak":"brass");
      break;
    }
    case "lean_to_shelter":
      for(let z=-4;z<=3;z++){
        const y=3+lv+Math.floor((z+4)*.47);
        v.box(-5,y,z,6,y+1,z+1,roof);
        for(const x of [-4,4])v.box(x,0,z,x+1,y,z+1,wood);
      }
      v.box(-4,0,-4,5,4,-3,wood);
      if(lv>2&&s!==3)v.box(-3,1,-3,4,2,3,"oak");
      if(lv>=2)bench(v,-2,1,-2,"x","woodLight");
      if(lv>=3) for(const x of [-4,4]) twig(v,[x,1,-2],[x,4,-4],wood);
      if(lv>=4 && s%2===1) v.box(-4,1,-3,-3,5,1,"slate");
      if(lv===5) v.box(3,0,-3,4,2,0,"crate");
      break;
    case "hammock":
      for(const x of [-5,5]) v.box(x,0,0,x+1,4+lv,1,wood);
      for(let x=-4;x<=4;x++){
        const y=1+Math.round(x*x/(9-lv+s%2));
        v.box(x,y,-1,x+1,y+1,2,canvas);
        if((x+s)%2===0)v.put(x,y,1,"cream");
        if(Math.abs(x)===4)twig(v,[x,y,0],[x<0?-5:5,3+lv,0],"cream");
      }
      if(lv>=3) for (const x of [-5,5]) v.put(x,0,s===2?-1:1,"granite");
      if(lv>=4) twig(v,[-3,3,0],[-5,4+lv,1],wood);
      if(lv===5) v.put(-2,3,-1,"cream");
      break;
    case "trailhead_kiosk": {
      const height=4+lv;
      for(const x of [-3,3])v.box(x,0,0,x+1,height+1,1,wood);
      v.box(-3,2,0,4,height,1,"woodLight");
      v.box(-2,2,1,3,height,2,"cream");
      for(let x=-2;x<3;x++)v.put(x,3+(x+4)%2,1,canvas);
      if(lv>=3)v.box(4,2,0,6,3,1,wood);
      if(s===1) hip(v,-4,height,-2,4,2,roof);
      else if(s===3) v.box(-4,height,-2,5,height+1,3,roof);
      else gable(v,-4,height,-2,4,2,s===2?"z":"x",roof,"oak");
      if(lv>=4) v.put(0,height-1,1,"warmGlow",.55);
      if(lv===5) bench(v,-2,1,-3,"x",wood);
      break;
    }
    case "camp_cookstation": {
      const reach=2+lv;
      if (s===1) {
        cyl(v,-reach+2,0,0,4,1.8,"steelDark");
        v.box(reach-1,0,-2,reach,3,2,"iron");
      } else {
        v.box(-reach,0,-2,-reach+2,3,2,"brick");
        v.box(reach-1,0,s===3?-3:-2,reach+1,3,s===3?3:2,"brick");
        if (s===2) v.box(-reach,3,-2,-reach+1,lv+4,0,"granite");
      }
      v.box(-reach,3,-2,reach+1,4,s===3?3:2,palettes.stone[s]);
      const grate=s===1?-1:s===3?1:0;
      for(let z=-2;z<2;z++)v.box(grate-2,4,z,grate+2,5,z+1,z%2?"iron":"steelDark");
      v.put(grate,4,1,"fire",.75);
      if(lv>=2)v.box(2,4,0,reach,5,1,"woodLight");
      if(lv>=3)c.smoke(0,5,0,"smoke");
      if(lv>=4) for(const z of [-2,1]) v.box(-reach,4,z,-reach+1,6,z+1,"brick");
      if(lv===5) v.box(-reach,6,-2,-3,7,2,roof);
      break;
    }
    case "camp_water_pump": {
      const head=3+lv;
      for(const x of [-1,1])v.box(x,0,0,x+1,1,2,palettes.stone[s]);
      cyl(v,.5,.5,1,head,1.2,["tealDark","iron","copper","slate"][s]);
      twig(v,[0,head-1,0],[-3,head,0],"iron");
      twig(v,[0,head-2,0],[2,head-2,0],"teal");
      if(lv>=2){
        cyl(v,2.5,.5,0,s===2?3:2,s===1?1.4:1,wood);
        v.put(2,s===2?3:2,0,"water");
      }
      if(lv>=4) twig(v,[0,head-1,0],[0,1,-2],s===2?"copper":"steelDark");
      if(lv===5) v.box(-2,0,-1,-1,2,1,palettes.stone[s]);
      break;
    }
    case "camp_outhouse": {
      const h=4+lv;
      v.box(-2,0,-2,3,h,3,wood);
      door(v,-1,1,2,"woodLight",2,4,false);
      v.put(0,4,2,"charcoal");
      if(s===1) hip(v,-3,h-1,-3,3,3,roof);
      else gable(v,-3,h-1,-3,3,3,s===3?"z":"x",roof,"oak");
      if(lv>=3)v.box(-2,h,-2,-1,h+3,-1,"iron");
      if(lv>=4) v.box(-2,0,3,3,1,5,wood);
      if(lv===5) v.put(1,3,3,"warmGlow",.45);
      break;
    }
    case "bear_box":
      if(s===2) v.box(-3,0,-2,4,2,2,"granite");
      else for(const x of [-3,3]) v.box(x,0,s===3?-3:-2,x+1,3,2,"iron");
      v.box(-3,2,-2,4,4+lv,2,["oliveDrab","steelDark","concreteDark","brickDark"][s]);
      for(const x of [-2,1]) v.put(x,3,2,"silver");
      if(s===1) v.box(-2,3,-3,3,lv+3,-2,"steelDark");
      if(s===3) v.box(2,2,2,4,lv+3,3,"woodDark");
      if(lv>=2) v.box(-3,4+lv,-2,4,5+lv,2,s===1?"steelLight":roof);
      if(lv>=3)v.box(-4,1,2,5,2,4,"wood");
      if(lv>=4) v.box(0,3,2,1,4+lv,3,"steelDark");
      if(lv===5) for(const x of [-3,3]) v.put(x,lv+2,2,"cream");
      break;
    case "firewood_rack": {
      const height=3+lv;
      for(const x of [-4,4]) v.box(x,0,-2,x+1,height,2,wood);
      if (s===1) hip(v,-5,height-1,-3,5,3,roof);
      else if (s===3) v.box(-5,height,-3,6,height+1,4,roof);
      else gable(v,-5,height-1,-3,5,3,s===2?"z":"x",roof,"oak");
      if (s===2) v.box(-4,0,2,5,1,3,"limestone");
      for(let x=-3;x<4;x++)for(let y=0;y<2+Math.floor(lv/2);y++) {
        v.box(x,y,-2,x+1,y+1,1,(x+y)%2?"oak":"woodDark");
        v.put(x,y,1,(x+y)%3===0?"woodLight":"wood");
      }
      if(lv>=3) twig(v,[-3,1,-2],[3,height-2,-2],wood);
      if(lv>=4) for(const x of [-4,4]) v.box(x,1,2,x+1,2,4,"woodLight");
      if(lv===5) v.put(0,height-1,3,"warmGlow",.45);
      break;
    }
    case "stargazing_deck": {
      for(const x of [-3,3])for(const z of [-3,3])v.box(x,0,z,x+1,2,z+1,wood);
      for(let z=-4;z<5;z++)v.box(-4,2,z,5,3,z+1,z%3?"oak":wood);
      for(const x of [-4,4])v.box(x,1,-4,x+1,3,5,wood);
      for(const [dx,dz] of [[1,2],[-2,0],[2,-2]])twig(v,[dx,1,dz],[0,3+lv,0],"iron");
      twig(v,[-1,2+lv,1],[2,5+lv,-2],"steelLight");
      v.put(2,5+lv,-2,"glass",.25);
      if(lv>=2)bench(v,-2,1,4,"x",wood);
      if(lv>=3) for(const z of [-3,3]) v.box(-4,3,z,-3,5,z+1,wood);
      if(lv>=4) v.box(-4,4,-3,-3,5,4,s===3?"stone":"woodLight");
      if(lv===5) v.put(4,3,3,"warmGlow",.5);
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
