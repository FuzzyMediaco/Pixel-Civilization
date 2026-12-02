import { useEffect, useMemo, useRef, useState } from "react";
import { Boxes, Layers, Paintbrush, RefreshCw, RotateCw, Save, Send, Undo2 } from "lucide-react";
import { CATEGORY_META, ELEMENTS, getMaxElementLevel, getStandardFootprintForLevel, styleCount } from "../game/catalog";
import { buildDesignVoxels } from "../game/voxelArchitect";
import { getVoxelStyleColor, packVoxKey } from "../game/voxelCore";
import { operations } from "../game/operationsClient";
import { cacheStudioForNextLaunch, type StudioContent, type VoxelEdit } from "../game/studioClient";
import { studioModelKey } from "../game/studioContent.mjs";
import { Button, ListRow, Tabs } from "./ui";
import { OperationsLoading } from "./OperationsFeedback";

type Edition = {version:number;content:StudioContent};
type StudioState = {draft:Edition;live:Edition;history:number[]};
const menus = [
  ["home","Housing"],["roads","Roads"],["food","Farms"],["utilities","Utilities"],["trade","Trade"],["civic","Civic"],
  ["safety","Safety"],["maritime","Maritime"],["nature","Nature"],["faith","Faith"],["projects","Projects"],["holiday","Holiday"],
  ["hud-sync","Desktop sync"],["downloads-title","Downloads"],["account-title","Account"],
] as const;
const elements = ELEMENTS.filter(def=>!def.isNetwork && !def.isWaterFeature && def.domain==="land");
const categories = CATEGORY_META;
const noEdits: VoxelEdit[] = [];
const errorText = (e:unknown)=>e instanceof Error ? e.message : "Studio could not complete this change.";

function hex(style:number) {
  return "#"+getVoxelStyleColor(style).map(n=>{
    const srgb=n<=.0031308?12.92*n:1.055*n**(1/2.4)-.055;
    return Math.min(255,Math.max(0,Math.round(srgb*255))).toString(16).padStart(2,"0");
  }).join("");
}
function VoxelEditor({content,change}: {content:StudioContent;change:(next:StudioContent)=>void}) {
  const [category,setCategory]=useState("nature_terrain");
  const candidates=elements.filter(el=>el.category===category);
  const [selected,setSelected]=useState("log_cabin"), [level,setLevel]=useState(1), [variant,setVariant]=useState(0);
  const [view,setView]=useState(0), [tool,setTool]=useState<"paint"|"add"|"erase">("paint");
  const [color,setColor]=useState("#957052"), [position,setPosition]=useState({x:0,y:1,z:0});
  const [undo,setUndo]=useState<VoxelEdit[][]>([]), [note,setNote]=useState("");
  const canvas=useRef<HTMLCanvasElement>(null);
  const polygons=useRef<Array<{x:number;y:number;z:number;px:number;py:number;size:number}>>([]);
  const def=candidates.find(item=>item.id===selected) ?? candidates[0];
  const model=useMemo(()=>{
    if(!def)return;
    const [sx,sz]=getStandardFootprintForLevel(def,level);
    return buildDesignVoxels(def,level,variant,sx,sz,0,{studio:false});
  },[def,level,variant]);
  const key=def?studioModelKey(def.id,level,variant):"";
  const edits=content.models[key] ?? noEdits;
  const voxels=useMemo(()=>{
    const base=new Map([...model?.v.v.entries()??[]].map(([address,style])=>[address,hex(style)]));
    for(const [x,y,z,shade] of edits){
      const address=packVoxKey(x,y,z);
      if(shade===null)base.delete(address); else base.set(address,shade);
    }
    return base;
  },[edits,model]);
  useEffect(()=>{
    const context=canvas.current?.getContext("2d");
    if(!context)return;
    context.clearRect(0,0,440,330);
    const sides=[[1,0,0,1],[0,1,-1,0],[-1,0,0,-1],[0,-1,1,0]];
    const [dx,dz,ex,ez]=sides[view];
    const pixels=[...voxels].flatMap(([address,shade])=>{
      const x=(address>>>20)-512,y=((address>>>10)&1023)-512,z=(address&1023)-512;
      const rotations=[[x,z],[z,-x],[-x,-z],[-z,x]];
      if(voxels.has(packVoxKey(x,y+1,z)) && voxels.has(packVoxKey(x+dx,y,z+dz)) &&
        voxels.has(packVoxKey(x+ex,y,z+ez))) return [];
      return [{x,y,z,u:rotations[view][0],v:rotations[view][1],shade}];
    }).sort((a,b)=>(a.u+a.v+a.y)-(b.u+b.v+b.y));
    const size=Math.min(12,132/Math.max(8,model?.hx??8,model?.hz??8),120/pixels.reduce((height,v)=>Math.max(height,v.y),10));
    const plot=(pts:number[][],fill:string,stroke:boolean)=>{
      context.beginPath();
      pts.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));
      context.closePath();
      context.fillStyle=fill;context.fill();
      if(stroke){context.strokeStyle="#a45312";context.stroke();}
    };
    polygons.current=pixels.map(p=>{
      const px=220+(p.u-p.v)*size,py=204+(p.u+p.v)*size*.5-p.y*size;
      const focused=p.x===position.x&&p.y===position.y&&p.z===position.z;
      plot([[px-size,py],[px,py-size*.5],[px+size,py],[px,py+size*.5]],p.shade,focused);
      context.globalAlpha=.83;plot([[px-size,py],[px,py+size*.5],[px,py+size*1.5],[px-size,py+size]],p.shade,focused);
      context.globalAlpha=.68;plot([[px,py+size*.5],[px+size,py],[px+size,py+size],[px,py+size*1.5]],p.shade,focused);
      context.globalAlpha=1;
      return {...p,px,py,size};
    });
  },[voxels,view,model,position]);
  function edit(p:{x:number;y:number;z:number}) {
    if(!key || !model)return;
    const y=p.y+(tool==="add"?1:0);
    if(p.x< -model.hx || p.x>=model.hx || p.z< -model.hz || p.z>=model.hz || y<0 || y>127) {setNote("Choose a voxel within the model footprint.");return;}
    const address=packVoxKey(p.x,y,p.z);
    if(tool==="erase" && voxels.has(address) && voxels.size<=1) {setNote("Keep at least one voxel.");return;}
    const edited:VoxelEdit=[p.x,y,p.z,tool==="erase"?null:color];
    const next=edits.filter(row=>!(row[0]===p.x&&row[1]===y&&row[2]===p.z));
    if(next.length>=1200){setNote("This model has reached the override limit.");return;}
    setUndo(stack=>[...stack.slice(-19),edits]);setPosition({x:p.x,y,z:p.z});setNote("");
    change({...content,models:{...content.models,[key]:[...next,edited]}});
  }
  return <div className="ui-list pc-studio-editor">
    <div className="pc-studio-controls">
      <label className="ui-field">Category<select value={category} onChange={e=>{setCategory(e.target.value);setLevel(1);setVariant(0);setUndo([]);}}>
        {categories.filter(group=>elements.some(el=>el.category===group.id)).map(group=><option key={group.id} value={group.id}>{group.label}</option>)}
      </select></label>
      <label className="ui-field">Element<select value={def?.id} onChange={e=>{setSelected(e.target.value);setLevel(1);setVariant(0);setUndo([]);}}>
        {candidates.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="ui-field">Level<select value={level} onChange={e=>{setLevel(Number(e.target.value));setUndo([]);}}>
        {Array.from({length:def?getMaxElementLevel(def.id):1},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
      </select></label>
      <label className="ui-field">Style<select value={variant} onChange={e=>{setVariant(Number(e.target.value));setUndo([]);}}>
        {Array.from({length:def?styleCount(def.id):1},(_,i)=><option key={i} value={i}>Style {i+1}</option>)}
      </select></label>
    </div>
    <canvas ref={canvas} width={440} height={330} className="pc-support-map" aria-label="Editable voxel model"
      onClick={e=>{
        const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*440/rect.width,y=(e.clientY-rect.top)*330/rect.height;
        for(let i=polygons.current.length-1;i>=0;i--) {
          const voxel=polygons.current[i];
          const side=Math.abs(x-voxel.px);
          if(side<=voxel.size && y>=voxel.py-(voxel.size-side)*.5 && y<=voxel.py+voxel.size*1.5-side*.5) {
            edit(voxel);
            break;
          }
        }
      }}/>
    <Tabs label="Voxel tool" items={[{id:"paint",label:"Paint"},{id:"add",label:"Add"},{id:"erase",label:"Erase"}]} value={tool} onChange={setTool}/>
    <div className="pc-studio-undo">
      <label className="ui-field">Material<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
      <Button icon={<RotateCw size={16}/>} label="Orbit" onClick={()=>setView(v=>(v+1)%4)}/>
      <Button icon={<Undo2 size={16}/>} label="Undo" disabled={!undo.length} onClick={()=>{
        change({...content,models:{...content.models,[key]:undo.at(-1)??[]}});setUndo(s=>s.slice(0,-1));
      }}/>
    </div>
    <div className="pc-studio-controls pc-studio-coordinates">
      {(["x","y","z"] as const).map(axis=><label key={axis} className="ui-field">{axis.toUpperCase()}
        <input type="number" value={position[axis]} onChange={e=>setPosition(p=>({...p,[axis]:Math.trunc(Number(e.target.value))}))}/>
      </label>)}
      <Button icon={<Paintbrush size={16}/>} label="Edit voxel" onClick={()=>edit(position)}/>
    </div>
    <p role="status">{note || edits.length+" edited voxels"}</p>
  </div>;
}

export function StudioWorkspace({account,openPix,onDirtyChange}: {account:string;openPix:()=>void;onDirtyChange:(dirty:boolean)=>void}) {
  const [data,setData]=useState<StudioState>(), [working,setWorking]=useState<StudioContent>();
  const [section,setSection]=useState<"menus"|"elements"|"release">("menus"), [label,setLabel]=useState<string>("nature");
  const [notice,setNotice]=useState(""), [busy,setBusy]=useState(false), [checked,setChecked]=useState(false);
  const [savedWorking,setSavedWorking]=useState<StudioContent>(), [attempt,retry]=useState(0);
  const [releasing,setReleasing]=useState(false);
  const lock=useRef(false);
  const dirty=working!==savedWorking;
  useEffect(()=>onDirtyChange(dirty),[dirty,onDirtyChange]);
  const change=(content:StudioContent)=>{setWorking(content);setChecked(false);};
  function acceptEdition(state:StudioState) {
    const content=state.draft.version ? state.draft.content : state.live.content;
    setData(state);setWorking(content);setSavedWorking(content);
  }
  useEffect(()=>{
    let active=true;
    setNotice("");
    void operations<StudioState>("studio-read",account,{}).then(state=>{
      if(active) acceptEdition(state);
    }).catch(e=>{if(active)setNotice(errorText(e));});
    return ()=>{ active=false; };
  },[account,attempt]);
  async function save() {
    if(!data||!working||lock.current)return;
    lock.current=true;setBusy(true);setNotice("");
    try{
      const next=await operations<{version:number}>("studio-draft",account,{base:data.draft.version,content:working});
      setData({...data,draft:{version:next.version,content:working}});setSavedWorking(working);setNotice("Draft saved.");
    }catch(e){setNotice(errorText(e));}finally{lock.current=false;setBusy(false);}
  }
  async function deploy(version:number,rollback=false) {
    if(!data||lock.current||!checked||dirty)return;
    lock.current=true;setBusy(true);setReleasing(true);setNotice("");
    try{
      await operations(rollback?"studio-rollback":"studio-publish",account,{version,live:data.live.version});
      setChecked(false);
      setNotice("Edition published. Reopen the game to load it.");
      try {
        acceptEdition(await operations<StudioState>("studio-read",account,{}));
        await cacheStudioForNextLaunch();
      } catch {
        setNotice("Edition published. Reopen Studio to refresh the edition list.");
      }
    }catch(e){setNotice(errorText(e));}finally{lock.current=false;setBusy(false);setReleasing(false);}
  }
  if(!working||!data)return notice ? <div className="ui-list">
    <p role="alert">{notice}</p>
    <Button label="Retry Studio" icon={<RefreshCw size={16}/>} onClick={()=>retry(value=>value+1)}/>
  </div> : <OperationsLoading label="Opening Studio…"/>;
  return <div className="ui-list">
    <div className="pc-studio-header">
    <Tabs label="Studio panels" items={[{id:"menus",label:"Menus",icon:<Layers size={16}/>},{id:"elements",label:"Elements",icon:<Boxes size={16}/>},{id:"release",label:"Release",icon:<Send size={16}/>}]}
      value={section} onChange={value=>{ if(!releasing) setSection(value); }}/>
    <Button label="Open Pix" icon={<Boxes size={16}/>} onClick={openPix}/>
    </div>
    {section==="menus" && <>
      <label className="ui-field">Label to edit<select value={label} onChange={e=>setLabel(e.target.value)}>{menus.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <label className="ui-field">Text<input value={working.labels[label]??menus.find(([key])=>key===label)?.[1]??""} maxLength={28}
        onChange={e=>change({...working,labels:{...working.labels,[label]:e.target.value}})}/></label>
      <label className="ui-field">God Build columns<select value={working.columns} onChange={e=>change({...working,columns:Number(e.target.value) as StudioContent["columns"]})}>
        {[4,5,6].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <label className="ui-field">Build buttons<select value={working.tapSize} onChange={e=>change({...working,tapSize:Number(e.target.value) as StudioContent["tapSize"]})}>
        <option value={44}>44 px</option><option value={48}>48 px</option>
      </select></label>
      <div className={"pc-studio-preview ui-build-category-grid is-god pc-studio-build-"+working.columns+" pc-studio-tap-"+working.tapSize}>
        {menus.slice(0,12).map(([id,fallback])=><Button key={id} label={working.labels[id]??fallback} small icon={<Layers size={16}/>} onClick={()=>setLabel(id)}/>)}
      </div>
    </>}
    {section==="elements" && <VoxelEditor content={working} change={change}/>}
    {section==="release" && <>
      <ListRow icon={<Layers size={16}/>} title={"Live edition "+data.live.version} subtitle={data.draft.version?"Saved draft "+data.draft.version:"Save a draft to publish."}/>
      <label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I reviewed this edition.</label>
      <Button label="Publish draft" icon={<Send size={16}/>} variant="primary" disabled={!checked||dirty||busy||!data.draft.version}
        onClick={()=>void deploy(data.draft.version)}/>
      {data.live.version>0 && [0,...data.history.filter(n=>n!==data.live.version)].slice(0,5).map(n=><Button key={n} icon={<Undo2 size={16}/>}
        label={n?"Restore edition "+n:"Restore bundled design"} disabled={!checked||dirty||busy} onClick={()=>void deploy(n,true)}/>)}
    </>}
    <div className="pc-studio-footer">
      <p role="status">{notice || (dirty?"Unsaved changes":data.draft.version?"Draft saved":"No draft yet")}</p>
      {(section!=="release" || dirty) && <Button label={busy?"Saving":"Save draft"} icon={<Save size={16}/>}
        variant="primary" disabled={busy||!dirty} onClick={()=>void save()}/>}
    </div>
  </div>;
}
