import { useEffect, useRef, useState } from "react";
import { Map, ScrollText } from "lucide-react";
import { decodeSave, playerIslands, type GiftIsland } from "../game/accountSync";
import { operations } from "../game/operationsClient";
import { ELEMENT_BY_ID } from "../game/catalog";
import type { GameState } from "../game/simulation";
import { serializeWorld } from "../game/worldTransfer";
import { Button, ListRow } from "./ui";

function Overview({state}: {state:GameState}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const context=canvas.current?.getContext("2d");
    if(!context)return;
    const sites=state.elements;
    const minX=Math.min(-4,...sites.map(site=>site.gx));
    const maxX=Math.max(4,...sites.map(site=>site.gx+site.spanX));
    const minZ=Math.min(-4,...sites.map(site=>site.gz));
    const maxZ=Math.max(4,...sites.map(site=>site.gz+site.spanZ));
    const scale=Math.min(416/(maxX-minX),246/(maxZ-minZ));
    context.fillStyle="#dce9d8"; context.fillRect(0,0,440,270);
    for(const site of sites) {
      context.fillStyle=ELEMENT_BY_ID[site.defId]?.accentHex ?? "#235944";
      context.fillRect(12+(site.gx-minX)*scale,12+(site.gz-minZ)*scale,site.spanX*scale,site.spanZ*scale);
    }
  },[state]);
  return <canvas ref={canvas} width={440} height={270} className="pc-support-map" aria-label="Top-down overview of the uploaded island"/>;
}

export function OwnerIslandSnapshot({issuer,player}: {issuer:string;player:string}) {
  const [islands,setIslands]=useState<GiftIsland[]>([]), [key,setKey]=useState(""), [reason,setReason]=useState("");
  const [state,setState]=useState<GameState>(), [revision,setRevision]=useState<number>(), [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let alive=true;
    void playerIslands(issuer,player).then(result=>{if(alive)setIslands(result.islands);})
      .catch(e=>{if(alive)setError(e.message);});
    return ()=>{alive=false;};
  },[issuer,player]);
  async function openSnapshot() {
    setBusy(true);setError("");setState(undefined);
    try {
      const result=await operations<{data:string;version:number}>("snapshot",issuer,{recipientId:player,key,reason});
      const payload=JSON.parse(await decodeSave(result.data));
      const next=payload.state ?? payload;
      if(!next || !Array.isArray(next.elements)) throw Error("This island snapshot is unreadable.");
      setState(next);setRevision(result.version);
    } catch(e){setError(e instanceof Error?e.message:"Could not open the snapshot.");}
    finally{setBusy(false);}
  }
  function download() {
    if(!state)return;
    const blob=new Blob([serializeWorld("Support snapshot",state)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url;link.download="pixel-civilization-support-island.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <form className="player-auth" onSubmit={e=>{e.preventDefault();void openSnapshot();}}>
    <label>Cloud island<select value={key} onChange={e=>{setKey(e.target.value);setState(undefined);}} required>
      <option value="">Choose an uploaded island</option>
      {islands.map(island=><option key={island.key} value={island.key}>{island.name}</option>)}
    </select></label>
    <label>Support reason<input value={reason} onChange={e=>setReason(e.target.value)} required minLength={5} maxLength={300}/></label>
    <Button label={busy?"Opening":"Open snapshot"} type="submit" icon={<Map size={16}/>} disabled={busy||!key}/>
    {error && <p role="alert">{error}</p>}
    {state && <>
      <ListRow icon={<Map size={16}/>} title={"Cloud revision "+revision} subtitle={"Read-only · "+state.elements.length+" placed elements"}/>
      <Overview state={state}/>
      <Button label="Export support copy" icon={<ScrollText size={16}/>} onClick={download}/>
    </>}
  </form>;
}
