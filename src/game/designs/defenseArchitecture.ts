import { type Ctx } from "./kit";
import { columnRing, gable, windowBlock } from "./islandExpansionKit";

type Profile = readonly [role: "civil" | "medical" | "shore" | "flight" | "yard" | "protected",
  form: "porch" | "arch" | "court" | "tower" | "wing" | "vault" | "shed" | "dome" | "gantry" | "slope",
  material: string, trim: string, lateral: number, depth: number];
const profiles: Record<string, Profile> = {
  police_precinct:["civil","porch","#bd8e78","#536e71",-1,0],
  jails:["civil","arch","#b7a68e","#6f7066",0,0],
  police_departments:["civil","tower","#b4ae9d","#375a69",1,0],
  prisons:["protected","court","#a1a69d","#627477",0,0],
  swat_team_hq:["civil","wing","#879299","#384c5b",-1,1],
  police_heli_pad:["flight","porch","#b6c0b5","#467891",-1,1],
  emergency_dispatch:["civil","wing","#b6aa89","#7a5d52",1,0],
  k9_police_unit:["civil","court","#b7a183","#64816f",-1,2],
  forensic_crime_lab:["civil","wing","#b0b7b4","#527c83",1,2],
  traffic_precinct:["civil","gantry","#b3ac94","#696e56",0,2],
  riot_command_center:["civil","court","#9ba9a2","#4f6576",1,2],
  harbor_patrol_pier:["shore","tower","#bfc3ad","#416f79",1,1],
  medevac_heli_pad:["medical","wing","#cbb9a4","#9c5f51",-1,2],
  fire_heli_base:["flight","gantry","#b08a74","#a55640",-1,1],
  coast_rescue_station:["shore","porch","#a5b5a8","#c36d49",1,2],
  hazmat_response:["medical","shed","#adb5a5","#74916f",1,1],
  fire_academy:["yard","tower","#a7836f","#9e5844",-1,1],
  search_rescue_hq:["medical","vault","#a29276","#a36b4d",-1,1],
  civil_defense_bunker:["protected","slope","#858f80","#5b6e67",-1,2],
  military_base:["yard","court","#949375","#657054",1,0],
  army_garrison:["yard","arch","#a8a385","#72745b",0,1],
  army_signal_corps:["yard","dome","#949e8b","#526c68",-1,1],
  army_logistics_depot:["yard","shed","#a5a081","#7b6c50",0,2],
  army_airborne_school:["yard","tower","#9aa18c","#647969",1,2],
  army_engineer_base:["yard","gantry","#a99978","#79654d",-1,1],
  army_medical_corps:["medical","court","#b6b89b","#8e7162",0,1],
  naval_base:["shore","wing","#a4a9a4","#586e7c",1,1],
  submarine_base:["shore","vault","#94978a","#58636a",-1,2],
  naval_shipyard_base:["shore","gantry","#a89b87","#74716d",-1,2],
  naval_coast_guard_base:["shore","porch","#bfc3ba","#c67951",1,2],
  naval_destroyer_dock:["shore","shed","#989ea2","#536775",-1,2],
  naval_carrier_berth:["shore","gantry","#a4b0ae","#66747d",1,2],
  naval_amphibious_dock:["shore","slope","#b7b196","#737860",-1,1],
  airforce_base:["flight","vault","#aaafa4","#617481",1,2],
  strategic_bomber_wing:["flight","shed","#acb1a8","#596c7c",-1,3],
  stealth_bomber_hangar:["flight","slope","#7e8b8e","#465463",0,2],
  fighter_wing_base:["flight","wing","#9eaaa9","#517088",1,2],
  airlift_cargo_base:["flight","gantry","#b5b4a2","#88734e",-1,2],
  awacs_radar_base:["flight","dome","#abaea4","#5c7386",1,3],
  drone_recon_base:["flight","shed","#919e9a","#566a72",1,1],
  underground_missile_silo:["protected","slope","#828f87","#5a6965",-1,2],
  marine_corps_base:["yard","court","#a3907c","#96564c",0,1],
  marine_amphib_base:["shore","slope","#9c9e91","#8d6954",1,1],
  marine_aviation_wing:["flight","wing","#adb0a3","#9d5b50",-1,1],
  mech_assembly_yard:["yard","gantry","#9ca49b","#b9874e",0,3],
};
export const safetyArchitectureIds: ReadonlySet<string> = new Set(Object.keys(profiles));

/** Find the main roof on an existing facility without filling a runway or covering a moving display. */
function mainRoof(c: Ctx) {
  const { v, hx, hz, rotors } = c;
  const width = hx * 2, length = width * hz * 2;
  const tops = new Int16Array(length), units = new Int16Array(length);
  for (const key of v.v.keys()) {
    const x = (key >>> 20) - 512, z = (key & 1023) - 512, y = ((key >>> 10) & 1023) - 511;
    if (x < -hx || x >= hx || z < -hz || z >= hz) continue;
    const i = (z + hz) * width + x + hx;
    tops[i] = Math.max(tops[i], y);
  }
  for (const {pivot:[x,y,z]} of rotors) {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const a = Math.round(x) + dx, b = Math.round(z) + dz;
      if (a < -hx || a >= hx || b < -hz || b >= hz) continue;
      const i = (b + hz) * width + a + hx;
      if (tops[i] >= y - 12 && tops[i] <= y + 2) tops[i] = 0;
    }
  }
  let found: {x:number;y:number;z:number;size:number} | undefined, score = 0;
  for (let z = -hz + 1; z < hz - 1; z++) for (let x = -hx + 1; x < hx - 1; x++) {
    const i = (z + hz) * width + x + hx, y = tops[i];
    if (y < 5) continue;
    const flat = tops[i-1] === y && tops[i-width] === y && tops[i-width-1] === y;
    const size = units[i] = flat ? 1+Math.min(units[i-1], units[i-width], units[i-width-1], 23) : 1;
    const weight = size * size + y * Math.min(10,size) * .24;
    if (size >= 5 && weight > score) {
      found = {x:x+1-size, y, z:z+1-size, size};
      score = weight;
    }
  }
  return found;
}

function reshapeRoof(c: Ctx, layout: Profile[1], colors: readonly [string, string, string]) {
  const core = mainRoof(c);
  if (!core) return;
  const [wall, trim, glass] = colors;
  const {x, y, z, size} = core, {v, lv, variant} = c;
  const rise = Math.min(10, 2+Math.round(size/5)+Math.floor(lv/2));
  const vertical = variant%2===0;
  for (let a=0; a<size; a++) for (let b=0; b<size; b++) {
    const across = vertical ? a : b, along = vertical ? b : a;
    const u = 2*across/(size-1)-1, w = 2*along/(size-1)-1;
    const edge = Math.max(Math.abs(u),Math.abs(w));
    const ridge = 1-Math.abs(u);
    let h: number;
    switch (layout) {
      case "porch": h = Math.floor(rise*ridge*(1-.35*Math.abs(w))); break;
      case "arch": case "vault": h = Math.floor(rise*Math.sqrt(Math.max(0,1-u*u))); break;
      case "court": h = edge>.68 ? 2+Number(edge>.9) : 0; break;
      case "tower": h = Math.max(1,Math.floor(rise*(1-Math.round(edge*3)/4))); break;
      case "wing": h = across < size*.48 ? Math.floor(rise*(.4+ridge*.6)) : 2; break;
      case "dome": h = Math.floor(rise*Math.sqrt(Math.max(0,1-u*u-w*w))); break;
      case "gantry": h = along % 4 === 0 ? rise : Math.floor(rise * .45); break;
      case "slope": h = Math.floor(rise * Math.round(ridge*4)/4); break;
      default: h = Math.floor(rise*(u+1)/2); break;
    }
    const accent = along % 4 === 0 || edge === 1;
    const glazing = !accent && (layout==="court"?edge<.53:layout==="wing"||layout==="shed"?across%4===1:across===Math.floor(size/2));
    if (h>0) v.box(x+a,y,z+b,x+a+1,y+h,z+b+1,wall);
    v.put(x+a,y+h,z+b,glazing?glass:accent?trim:wall,glazing?.16:0);
    if (along===size-1 && across%3===1 && y>=8) v.put(x+a,y-2,z+b,glass,.21);
  }
}

/** Fit the front, shelter and working edge around each facility's existing animated equipment. */
export function finishSafetyArchitecture(c: Ctx) {
  const profile = profiles[c.id];
  if (!profile) return;
  const { v, hx, hz, lv, variant } = c;
  const [role,form,base,trim,lateral,depth] = profile;
  const palette = [base, role==="flight"?"#bdac8e":"#c5b598", role==="shore"?"#acb6b2":"#a5a9a4",
    role==="shore"?"#886e58":"#728377", "#59696e"];
  const wall=palette[variant], coping=variant===3?"#9b9b7b":trim;
  const lite=role==="medical"?"#bbe1d6":role==="shore"?"#bad2d5":"#8fb7c2";
  const layout=variant===1 ? (role==="shore"?"vault":"arch") : variant===2 ? (role==="civil"?"tower":"shed") :
    variant===3 ? (role==="medical"?"court":"slope") : variant===4?"wing":form;
  reshapeRoof(c, layout, [wall,coping,lite]);
  const span = Math.min(hx-3, 3+Math.floor(lv/2)+(role==="flight"?2:0));
  const boundary = hz-2;
  const shift = lateral*Math.max(1,Math.floor((hx-span)*.22));
  const xb = Math.max(-hx+1,Math.min(hx-span-2,shift));
  const y = 2 + lv + (role==="flight"?1:0);
  const post=(x:number,z:number,top:number,color=coping)=>{
    v.box(x,1,z,x+1,top,z+1,color);
    v.put(x,top,z,variant===4?"steelLight":wall);
  };
  const window=(x1:number,x2:number,z:number,start:number,top:number,div=3)=>{
    for(let x=x1;x<x2;x++) for(let yy=start;yy<top;yy++)v.put(x,yy,z,x%div===0?coping:lite,x%div===0?0:.24);
  };
  const topSurface=(x0:number,x1:number,z0:number,z1:number)=>{
    let top=0;
    for(const key of v.v.keys()){
      const x=(key>>>20)-512,z=(key&1023)-512,y=(key>>>10&1023)-512;
      if(x>=x0&&x<x1&&z>=z0&&z<z1&&y>top)top=y;
    }
    return top;
  };
  function shadedRoof(x0: number,z0: number,w:number,d:number,h:number) {
    if(layout==="porch"||layout==="tower"||layout==="arch"){
      gable(c,x0,h,z0,w,d,.53,coping,wall,variant===0&&role==="shore");
    }else if(layout==="vault"){
      for(let x=0;x<w;x++){
        const a=2*x/(w-1)-1;
        const top=h+Math.round(Math.sqrt(Math.max(0,1-a*a))*2);
        v.box(x0+x,top,z0,x0+x+1,top+1,z0+d,x%3===0?coping:wall);
      }
    }else if(layout==="shed"||layout==="wing"){
      for(let z=0;z<d;z++){
        const offset=layout==="wing"?Math.floor(z/3):Number(z%4===2);
        v.box(x0,h+offset,z0+z,x0+w,h+1+offset,z0+z+1,z%3===0?coping:wall);
        if(z%3===1&&lv>=3)v.box(x0+1,h+offset,z0+z,x0+w-1,h+1+offset,z0+z+1,lite);
      }
    }else if(layout==="slope"){
      for(let x=0;x<w;x++){
        const top=h+Math.floor(x*.31);
        v.box(x0+x,top,z0+Math.floor(x*.23),x0+x+1,top+1,z0+d,x%2===0?wall:coping);
      }
    }else {
      v.box(x0,h,z0,x0+w,h+1,z0+d,wall);
      for(let x=x0;x<x0+w;x+=2)v.put(x,h+1,z0+d-1,coping);
    }
  }
  if(role==="civil"||role==="medical") {
    const x0=-span+xb,x1=span+xb;
    const z0=boundary-2-Math.min(depth,2);
    const yy=y+Number(form==="tower")*2;
    v.box(x0,1,z0,x1+1,2,boundary+1,variant===1?"limestone":"concrete2");
    for(const x of [x0,x1])post(x,z0,yy,wall);
    post(x0,boundary,yy);post(x1,boundary,yy);
    if(layout==="wing")window(x0+1,x1,z0,3,yy);
    if(layout==="arch")for(let w=0;w<Math.min(3,span);w++){
      v.box(x0+w,yy-w,z0,x0+w+1,yy+1,z0+1,wall);
      v.box(x1-w,yy-w,z0,x1-w+1,yy+1,z0+1,wall);
    }
    shadedRoof(x0-1,z0-1,x1-x0+3,boundary-z0+2,yy);
    if(lv>=3)for(let x=x0+2;x<x1;x+=3)v.put(x,yy-1,boundary-1,"warmGlow",.5);
    if(form==="court"||form==="wing"){
      const side=xb<0?1:-1;
      const edge=side*(hx-3);
      for(let z=boundary-4;z>=boundary-5-lv;z-=2){
        post(edge,z,Math.max(3,yy-2),wall);
        v.put(edge-side,2,z,role==="medical"?"cream":"leaf");
      }
    }
    if(form==="tower"&&lv>=3){
      const x=xb+span-2,z=z0-3,roof=y+6+lv;
      windowBlock(c,x,Math.max(3,y-2),z,3,roof-y+2,3,wall,lite);
      c.blink(x+1,roof+1,z+1,trim);
    }
  }else if(role==="shore") {
    const side=lateral||1,x=side*(hx-3), width=Math.max(2,Math.min(4,span));
    const z=boundary-depth;
    const baseHeight=Math.max(1,topSurface(x-1,x+2,z-3,z+1));
    const canopy=Math.max(4,Math.min(9,baseHeight))+lv;
    for(let q=0;q<lv+2;q++){
      const at=z-q*2;
      v.box(x-width,-3,at,x-width+1,2,at+1,coping);
      v.box(x+1,-3,at,x+2,2,at+1,coping);
      v.box(x-width,2,at,x+2,3,at+1,wall);
      if(q%2===0){
        post(x+1,at,canopy);
        v.put(x+1,3,at,"warmGlow",.45);
      }
    }
    shadedRoof(x-width,z-lv*2,width+2,lv*2+2,canopy);
    if(form==="tower"||form==="gantry") {
      post(Math.max(-hx+1,x-1),z-3,canopy+4+lv);
      v.box(x-2,canopy+2+lv,z-3,x+2,canopy+4+lv,z-2,lite);
    }
  }else if(role==="protected"){
    const x=xb+(lateral||1)*Math.max(1,hx-5);
    const z=boundary-2;
    for(let n=0;n<lv+2;n++){
      const reach=Math.min(4,lv+1-n/2|0);
      v.box(x-reach,1+n%2,z-n,x+reach+1,2+n%2,z+1-n,n%2?wall:coping);
    }
    if(lv>=3){
      post(x,z,4+lv);
      v.box(x-1,3+lv,z-1,x+2,4+lv,z+2,lite);
    }
  }else{
    const x0=role==="flight"?(lateral<0?-hx+2:hx-span-3):-span+xb;
    const size=Math.min(role==="flight"?span+1:span*2,hx*2-3);
    const z0=-hz+2+depth;
    const length=Math.min(hz-1,5+lv);
    const existing=topSurface(x0,x0+size,z0,z0+length);
    const eave=Math.max(y,Math.min(existing,12+lv))+1;
    for(const xx of [x0,x0+size-1])for(const zz of [z0,z0+length-1])post(xx,zz,eave,wall);
    shadedRoof(x0,z0,size,length,eave);
    if(form==="dome")columnRing(c,x0+Math.floor(size/2),z0+1,eave+2,eave+5+lv%2,1+Math.floor(lv/2),wall,true);
    if(form==="gantry"||form==="tower"){
      const crown=eave+3+lv;
      for(const xx of [x0,x0+size-1])v.box(xx,eave,z0,xx+1,crown,z0+1,coping);
      for(let x=x0;x<x0+size;x++)v.put(x,crown-1-Math.abs(x-x0)%3,z0,wall);
      if(lv>2)v.box(x0,crown,z0,x0+size,crown+1,z0+1,coping);
    }
    for(let n=0;n<lv;n++)v.put(x0+n,2,z0+length,coping,.25);
  }
  if (c.id === "mech_assembly_yard") {
    // Move the outer service galleries into the visible frame around the assembly equipment.
    const x0 = -hx+2, z0 = -Math.floor(hz*.57), length = Math.max(4, Math.floor(hz*.9));
    const roof = 9 + 2*lv, depth = 3+variant%3;
    for (let n=0; n<length; n++) {
      const z = z0+n;
      if (n%3===0 || n===length-1) {
        post(x0,z,roof,wall);
        post(x0+depth,z,roof,coping);
      }
      v.box(x0,roof,z,x0+depth+1,roof+1+Number(variant===4),z+1,n%2?coping:wall);
      v.box(x0,Math.floor(roof*.55),z,x0+depth+1,Math.floor(roof*.55)+1,z+1,wall);
      if(n%2===0) v.put(x0,roof-1,z,lite,.3);
    }
  }
}
