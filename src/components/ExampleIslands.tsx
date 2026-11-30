import { DialogHeader } from "./ui";
import { PERIODS, PRODUCTION_ERAS } from "../game/periods";
import { PERIOD_TOURS } from "../game/periodTours";
import { useState } from "react";
import { ArrowLeft, Compass, Map as MapIcon, MapPin, X } from "lucide-react";
import { EXAMPLE_WORLDS, type ExampleMode, type ExampleWorld, type ExampleWorldId } from "../game/exampleWorlds";
import { GameDialog } from "./GameDialog";
import "./exampleIslands.css";

export function ExampleIslands({current, currentMode, error, onOpen, onReturn, onClose}: {
  current?: ExampleWorldId;
  currentMode: ExampleMode;
  error: boolean;
  onOpen: (id: ExampleWorldId, mode: ExampleMode) => void;
  onReturn: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<ExampleMode>(current ? currentMode : "god");
  const [filter,setFilter]=useState("featured");
  const tourKeys=new Map(PERIOD_TOURS.map(item=>[item.world.id,item.era]));
  const visible=EXAMPLE_WORLDS.filter(w=>filter==="all" || (filter==="featured" ? !tourKeys.has(w.id) && !w.id.startsWith("rome-") : (tourKeys.get(w.id)??(w.id.startsWith("rome-")?"rome-aqueduct":""))===filter));
  return <GameDialog label="Example islands" className="example-islands ui-dialog" onDismiss={onClose}>
    <DialogHeader icon={<MapIcon size={20}/>} title="Example islands" subtitle="Each island saves your edits separately for each mode." onClose={onClose} closeLabel="Close example islands"/>
    <label className="example-mode ui-field">Explore in
      <select value={mode} onChange={e=>setMode(e.target.value as ExampleMode)}>
        <option value="god">God mode</option><option value="real">Real mode</option>
      </select>
    </label>
    <label className="example-mode ui-field">Filter tours
      <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="featured">Original islands</option>{PRODUCTION_ERAS.map(key=><option key={key} value={key}>{PERIODS[key].label}</option>)}<option value="all">All islands</option></select>
    </label>
    {error && <p className="world-save-alert" role="alert">There is not enough browser storage to switch safely. Your current island is still open.</p>}
    <div className="world-cards">{visible.map(world=>
      <button type="button" className="world-card" key={world.id} onClick={()=>onOpen(world.id,mode)}>
        <img src={"./handbook/worlds/"+world.id+".webp"} alt="" loading="lazy" width="900" height="560"/>
        <span><strong>{world.name}</strong><span>{world.description}</span>
        <b>{world.id===current&&mode===currentMode?"Continue exploring":"Explore island"} <span aria-hidden="true">→</span></b></span>
      </button>
    )}</div>
    {current && <footer><button type="button" onClick={onReturn}><ArrowLeft size={15}/> Return to my island</button></footer>}
  </GameDialog>;
}

export function WorldGuide({world, selected, onVisit, onBrowse,onRailYard}: {
  world: ExampleWorld;
  selected?: number;
  onVisit: (index: number) => void;
  onBrowse: () => void;
  onRailYard:()=>void;
}) {
  const [open,setOpen]=useState(false);
  const point = world.viewpoints[selected ?? -1];
  return <aside className={"world-guide"+(open?" is-open":"")} aria-label={world.name+" island guide"}>
    <button type="button" className="world-guide-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <Compass size={16}/><strong>{world.name}</strong><span>{open?"Close guide":"Island guide"}</span>
    </button>
    {open && <div className="world-stops">
      <label><MapPin size={15}/> Visit a place
        <select value={selected ?? -1} onChange={e=>onVisit(Number(e.target.value))}>
          <option value={-1}>Island overview</option>
          {world.viewpoints.map((v,i)=><option key={v.name} value={i}>{v.name}</option>)}
        </select>
      </label>
      <p>{point?.tryThis ?? world.description}</p>
      {world.id==="switchyard-city"&&<div><button onClick={()=>{setOpen(false);onRailYard();}}>Open Orchard Valley rail yard</button></div>}
      <div><button type="button" onClick={()=>onVisit(((selected ?? -1)+1)%world.viewpoints.length)}>Next stop →</button>
        <button type="button" onClick={onBrowse}>Example islands</button></div>
    </div>}
  </aside>;
}
