import React from "react";
import { Check, Eraser, Footprints, Grid2X2, Mountain, Redo2, Route, Sprout, Undo2 } from "lucide-react";
import { ELEMENT_BY_ID } from "../game/catalog";
import { BRUSH_PLANT_IDS } from "../game/outdoorCatalog";
import { outdoorStage, type OutdoorBrushKind, type OutdoorBrushTool } from "../game/outdoorBrush";
import type { GameState } from "../game/simulation";
import { IconButton } from "./ui";

const tools = [
  {kind:"path_brush",caption:"Path",Icon:Route},
  {kind:"trail_brush",caption:"Trail",Icon:Footprints},
  {kind:"plant_brush",caption:"Plants",Icon:Sprout},
  {kind:"outdoor_erase",caption:"Erase",Icon:Eraser},
] as const;
const widths = [2,4,8,16];

export function OutdoorBrushBar({state,tool,cost,notice,canUndo,canRedo,onTool,onWidth,onPlant,onUndo,onRedo,onSculpt,onGrid,onDone}: {
  state: GameState;
  tool: OutdoorBrushTool;
  cost: number;
  notice?: {text:string;bad?:boolean};
  canUndo: boolean;
  canRedo: boolean;
  onTool: (kind: OutdoorBrushKind) => void;
  onWidth: (radius:number) => void;
  onPlant: (id:string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSculpt: () => void;
  onGrid: () => void;
  onDone: () => void;
}) {
  const planting=tool.kind==="plant_brush";
  const path=tool.kind==="path_brush" || tool.kind==="trail_brush";
  return (
    <div className="ui-placebar ui-sculptbar ui-outdoor-brush" role="toolbar" aria-label="Paths and planting">
      {notice && <p className={"ui-sb-hint" + (notice.bad ? " is-bad" : "")} role={notice.bad?"alert":"status"}>{notice.text}</p>}
      <div className="ui-sb-tools" role="group" aria-label="Outdoor tools">
        {tools.map(({kind,caption,Icon})=>(
          <button key={kind} type="button" className={"ui-sb-tool"+(kind===tool.kind?" is-on":"")} aria-pressed={kind===tool.kind} onClick={()=>onTool(kind)}>
            <Icon size={18} aria-hidden="true"/><span>{caption}</span>
          </button>
        ))}
        <button type="button" className="ui-sb-tool" onClick={onSculpt}>
          <Mountain size={18} aria-hidden="true"/><span>Sculpt</span>
        </button>
      </div>
      {planting && <select className="ui-select" aria-label="Plant species" value={tool.plant ?? "trees"} onChange={event=>onPlant(event.target.value)}>
        {BRUSH_PLANT_IDS.map(id=>{
          const locked=outdoorStage(state,{...tool,plant:id});
          return <option key={id} value={id} disabled={Boolean(locked) && tool.plant!==id}>{ELEMENT_BY_ID[id].name}{locked?" · locked":""}</option>;
        })}
      </select>}
      <div className="ui-sb-row">
        <div className="ui-sb-seg" role="group" aria-label="Brush width">
          {widths.map((radius,index)=>(
            <button key={radius} type="button" className={tool.voxelRadius===radius?"is-on":""}
              aria-pressed={tool.voxelRadius===radius} aria-label={["Fine","Medium","Wide","Extra wide"][index]+" brush"}
              onClick={()=>onWidth(radius)}>
              {["S","M","L","XL"][index]}
            </button>
          ))}
        </div>
        <span className="ui-sb-grow"/>
        {cost>0 && <span className="ui-sb-cost">${cost.toLocaleString()}</span>}
        {path && <IconButton variant="quiet" aria-label="Place grid tiles" icon={<Grid2X2 size={17}/>} onClick={onGrid}/>}
        <IconButton variant="quiet" aria-label="Undo brush stroke" disabled={!canUndo} icon={<Undo2 size={17}/>} onClick={onUndo}/>
        <IconButton variant="quiet" aria-label="Redo brush stroke" disabled={!canRedo} icon={<Redo2 size={17}/>} onClick={onRedo}/>
        <IconButton variant="primary" aria-label="Done brushing" icon={<Check size={18}/>} onClick={onDone}/>
      </div>
    </div>
  );
}
