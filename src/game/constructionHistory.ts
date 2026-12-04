import { economyOf, transfer, type SiteAccount } from "./cityEconomy";
import { ELEMENT_BY_ID, getElementFootprintLimit } from "./catalog";
import { roadReservation } from "./roadCorridors";
import { ensureInfrastructure, markInfrastructureChanged, type TerrainCell, type Crossing, type Conduit, type StreetControl } from "./terrain";
import type { VoxelTilePatch } from "./voxelTerrain";
import { recomputeConnectivityAndMetrics, type GameState, type PlacedElement } from "./simulation";
import { nextIslandEditOrder, type IslandEditOrder } from "./islandEditOrder";
import { withinMap } from "./mapBounds";

type GroundLayers = {cells:TerrainCell; voxels:VoxelTilePatch; spans:Crossing; conduits:Conduit; streets:StreetControl};
type GroundKey = keyof GroundLayers;
interface GroundEdit {key:string; layer:GroundKey; before?:GroundLayers[GroundKey]; after?:GroundLayers[GroundKey]}
interface SiteEdit {id:string; before?:PlacedElement; after?:PlacedElement; previousAccount?:SiteAccount; workAfter?:number}
export interface BuildingEdit extends IslandEditOrder {
  label:string;
  sites:SiteEdit[];
  ground:GroundEdit[];
  guardedGround:string;
  /** Existing facilities touching a beach apron when it was graded, by tile. */
  beachNeighbors?: Record<string, string[]>;
  routes:string;
  refund:number;
}
const layers:GroundKey[]=["cells","voxels","spans","conduits","streets"];
const authored = ["defId","gx","gz","spanX","spanZ","rotation","level","variant","edgeOverrides","exteriorLighting","christmasDecorated",
  "overWater","waterUnderlay","sculptsTerrain","landformGround","wallSegment","wallLegacyShare","roadAxis","roadGrade","crossingAxis","pedestrianDeck","awaitingStreet","autoDrive"] as const;

function sameLayout(a: PlacedElement | undefined, b: PlacedElement | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return authored.every(key => {
    if (key === "waterUnderlay") return sameLayout(a.waterUnderlay, b.waterUnderlay);
    if (key === "edgeOverrides" || key === "roadGrade" || key === "autoDrive" || key === "landformGround") return JSON.stringify(a[key]) === JSON.stringify(b[key]);
    return a[key] === b[key];
  });
}
function footprint(e:PlacedElement, keys:Set<string>) {
  if (e.roadGrade && e.roadAxis) {
    for (const [x,z] of roadReservation(e)) keys.add(`${x},${z}`);
    return;
  }
  for(let x=e.gx;x<e.gx+e.spanX;x++) for(let z=e.gz;z<e.gz+e.spanZ;z++) keys.add(x+","+z);
}
function groundAt(state:GameState,layer:GroundKey,key:string) {
  return state.infrastructure?.[layer]?.[key];
}
function physicalValue(value:GroundLayers[GroundKey] | undefined) {
  if(value && "requestedAt" in value) {
    const {requestedAt:_,...structure}=value;
    return structure;
  }
  return value;
}
function guardedTiles(sites: SiteEdit[]): Set<string> {
  const keys=new Set<string>();
  for(const site of sites) {if(site.before) footprint(site.before,keys);if(site.after) footprint(site.after,keys);}
  return keys;
}

function groundSignature(state:GameState, sites:SiteEdit[]) {
  return JSON.stringify([...guardedTiles(sites)].map(k => layers.map(layer=>physicalValue(groundAt(state,layer,k)))));
}

/** Rebind a saved edit to smaller lots while retaining its original later-earthworks guard. */
export function remapBuildingEditLots(edit: BuildingEdit, remap: (site: PlacedElement) => PlacedElement): BuildingEdit {
  let changed = false;
  const sites = edit.sites.map(site => {
    const before = site.before && remap(site.before);
    const after = site.after && remap(site.after);
    if (before === site.before && after === site.after) return site;
    changed = true;
    return { ...site, before, after };
  });
  if (!changed) return edit;
  if (edit.sites.some(({ before, after }) => [before, after].some(site => site && (
    ![site.gx, site.gz, site.spanX, site.spanZ].every(Number.isInteger) ||
    site.spanX < 1 || site.spanZ < 1 || Math.max(site.spanX, site.spanZ) > getElementFootprintLimit(site.defId) ||
    !withinMap(site.gx, site.gz) || !withinMap(site.gx + site.spanX - 1, site.gz + site.spanZ - 1)
  )))) return { ...edit, sites };
  let guardedGround = edit.guardedGround;
  try {
    const original = JSON.parse(guardedGround) as unknown[];
    const oldKeys = [...guardedTiles(edit.sites)];
    const nextKeys = [...guardedTiles(sites)];
    if (Array.isArray(original) && original.length === oldKeys.length) {
      const oldValues = new Map(oldKeys.map((key, index) => [key, original[index]]));
      if (nextKeys.every(key => oldValues.has(key))) guardedGround = JSON.stringify(nextKeys.map(key => oldValues.get(key)));
    }
  } catch {
    // Preserve a damaged legacy guard so the regular undo safety check can reject it.
  }
  return { ...edit, sites, guardedGround };
}
function routeSignature(state:GameState, sites:SiteEdit[]) {
  const ids=new Set(sites.map(s=>s.id));
  return JSON.stringify((state.mobility?.lines??[]).filter(l=>ids.has(l.depot)||l.stops.some(s=>ids.has(s)))
    .map(l=>[l.id,l.depot,l.mode,l.stops]));
}
function paid(state:GameState) {
  const bucket=Math.floor(state.activePlaySec/10)*10;
  return (state.economy?.ledger??[]).reduce((total,t)=>total+(t.time===bucket && t.from==="treasury" && t.to==="outside" &&
    (t.label==="Construction" || t.label==="Auto-Construction" || t.label==="Building upgrade" || t.label==="Crossing upgrade" || t.label==="Carriageway widening") ? t.amount:0),0);
}

/** Compare the two states already owned by the App transaction. Only the touched
 * parcels, affected infrastructure layers and exact paid amount enter the journal. */
export function rememberBuildingEdit(before:GameState, after:GameState, label:string):void {
  // Public works already record any sites they create or remove in their terrain stroke.
  if ((after.infrastructure?.undo.at(-1)?.order ?? 0) > (before.undoOrder ?? 0)) return;
  const old=new Map(before.elements.map(e=>[e.id,e])), next=new Map(after.elements.map(e=>[e.id,e]));
  const sites:SiteEdit[]=[];
  for(const id of new Set([...old.keys(),...next.keys()])) {
    const previous=old.get(id), current=next.get(id);
    if(sameLayout(previous,current)) continue;
    sites.push({id,before:previous && structuredClone(previous),after:current && structuredClone(current),
      previousAccount:structuredClone(before.economy?.sites[id]),workAfter:after.economy?.sites[id]?.work});
  }
  if(!sites.length) return;
  const ground:GroundEdit[]=[];
  if(before.infrastructure?.revision!==after.infrastructure?.revision) {
    for(const layer of layers) {
      const keys=new Set([...Object.keys(before.infrastructure?.[layer]??{}),...Object.keys(after.infrastructure?.[layer]??{})]);
      for(const key of keys) {
        const prev=groundAt(before,layer,key), now=groundAt(after,layer,key);
        if(prev!==now && JSON.stringify(physicalValue(prev))!==JSON.stringify(physicalValue(now)))
          ground.push({key,layer,before:structuredClone(prev),after:structuredClone(now)});
      }
    }
  }
  const edit:BuildingEdit={label,order:nextIslandEditOrder(after),sites,ground,guardedGround:groundSignature(after,sites),routes:routeSignature(after,sites),
    refund:Math.max(0,paid(after)-paid(before))};
  if (sites.some(site => site.after?.beachGrade || site.before?.beachGrade)) {
    const changed = new Set(ground.filter(g => g.layer === "cells").map(g => g.key));
    const neighbors: Record<string, string[]> = {};
    for (const site of before.elements) {
      if (site.sculptsTerrain) continue;
      const keys = new Set<string>();
      footprint(site, keys);
      for (const key of keys) if (changed.has(key)) (neighbors[key] ??= []).push(site.id);
    }
    if (Object.keys(neighbors).length) edit.beachNeighbors = neighbors;
  }
  after.constructionHistory=[...(after.constructionHistory??[]).slice(-23),edit];
  if (after.infrastructure?.redo?.length) after.infrastructure.redo = [];
}

function overlaps(a:PlacedElement,b:PlacedElement) {
  return a.gx < b.gx+b.spanX && b.gx < a.gx+a.spanX && a.gz < b.gz+b.spanZ && b.gz < a.gz+a.spanZ;
}
function conflict(state:GameState,edit:BuildingEdit) {
  const live=new Map(state.elements.map(e=>[e.id,e])), ids=new Set(edit.sites.map(s=>s.id));
  if(edit.sites.some(s=>!sameLayout(live.get(s.id),s.after))) return "A later edit changed one of these buildings.";
  if(routeSignature(state,edit.sites)!==edit.routes) return "A transit line now uses an edited site. Update that route first.";
  if(groundSignature(state,edit.sites)!==edit.guardedGround || edit.ground.some(g=>
    JSON.stringify(physicalValue(groundAt(state,g.layer,g.key)))!==JSON.stringify(physicalValue(g.after))))
    return "Later public works changed the ground or crossing at this site.";
  for(const site of edit.sites) {
    const restoring=site.before;
    if(!restoring || (site.after && site.after.gx===restoring.gx && site.after.gz===restoring.gz &&
      site.after.spanX===restoring.spanX && site.after.spanZ===restoring.spanZ)) continue;
    for(const other of state.elements) {
      if(ids.has(other.id) || !overlaps(restoring,other)) continue;
      // Terrain elements intentionally support a building or would already have
      // been legal beneath a saved legacy footprint.
      if(other.sculptsTerrain && !ELEMENT_BY_ID[other.defId]?.isWaterFeature) continue;
      if(restoring.sculptsTerrain && !ELEMENT_BY_ID[restoring.defId]?.isWaterFeature) continue;
      return "The former footprint is occupied. Move the newer building first.";
    }
  }
  // An intervening building can legitimately be placed on a sculpted lot, but
  // refunding that first paint/earthwork could leave the new building underwater.
  const gradedRoad = edit.sites.some(site => site.before?.roadGrade || site.after?.roadGrade);
  for(const g of edit.ground) if(g.layer==="cells" || (gradedRoad && g.layer==="voxels")) {
    const [x,z]=g.key.split(",").map(Number);
    if(state.elements.some(e=>!ids.has(e.id)&&!e.sculptsTerrain&&!edit.beachNeighbors?.[g.key]?.includes(e.id)&&x>=e.gx&&x<e.gx+e.spanX&&z>=e.gz&&z<e.gz+e.spanZ))
      return "A building now uses ground altered by this edit.";
  }
}

export function undoBuildingEdit(state:GameState): {ok:boolean; reason?:string; label?:string; refunded?:number} {
  const edit=state.constructionHistory?.at(-1);
  if(!edit) return {ok:false,reason:"No building edits to undo."};
  const reason=conflict(state,edit);
  if(reason) return {ok:false,reason};
  const live=new Map(state.elements.map(e=>[e.id,e]));
  const remove=new Set(edit.sites.filter(s=>!s.before).map(s=>s.id));
  state.elements=state.elements.filter(e=>!remove.has(e.id));
  for(const site of edit.sites) {
    const prev=site.before, current=live.get(site.id);
    if(!prev) continue;
    if(current) {
      // Preserve live fires, maintenance time, inventories and time since the build.
      for(const k of authored) {
        if(k==="waterUnderlay" ? sameLayout(prev.waterUnderlay,site.after?.waterUnderlay) : JSON.stringify(prev[k])===JSON.stringify(site.after?.[k])) continue;
        if(prev[k]===undefined) delete current[k];
        else Object.assign(current,{[k]:structuredClone(prev[k])});
      }
      const account=state.economy?.sites[site.id];
      if(current.level!==site.after?.level && account && site.previousAccount) {
        account.level=prev.level;
        account.work=site.previousAccount.work+Math.max(0,account.work-(site.workAfter??0));
      }
    } else {
      state.elements.push(structuredClone(prev));
      if(site.previousAccount) economyOf(state).sites[site.id]=structuredClone(site.previousAccount);
    }
  }
  if(edit.ground.length) {
    const inf=ensureInfrastructure(state);
    for(const g of edit.ground) {
      if(g.layer==="voxels" && !inf.voxels) inf.voxels={};
      const records:Record<string,GroundLayers[GroundKey]>=inf[g.layer]!;
      if(g.before===undefined) delete records[g.key];
      else records[g.key]=structuredClone(g.before);
    }
    markInfrastructureChanged(inf, edit.ground.some(g => g.layer === "cells" || g.layer === "voxels"));
  }
  if(edit.refund) transfer(state,"outside","treasury",edit.refund,"Building edit refund");
  state.constructionHistory!.pop();
  recomputeConnectivityAndMetrics(state);
  return {ok:true,label:edit.label,refunded:edit.refund};
}

/** Voxel writers replace patches and both undo journals replace or append snapshots.
 * Copy their containers for the transaction without cloning unrelated earthworks. */
export function cloneEditableGameState(state: GameState): GameState {
  const { infrastructure, constructionHistory, cityHistory, ...world } = state;
  const next: GameState = structuredClone(world);
  if (constructionHistory) next.constructionHistory = [...constructionHistory];
  if (cityHistory) next.cityHistory = [...cityHistory];
  if (infrastructure) {
    const { voxels, outdoors, undo, ...works } = infrastructure;
    next.infrastructure = {
      ...structuredClone(works),
      undo: [...(undo ?? [])],
      ...(voxels && { voxels: { ...voxels } }),
      ...(outdoors && { outdoors: { ...outdoors } }),
    };
  }
  return next;
}
