import test from "node:test";
import assert from "node:assert/strict";
import { ELEMENT_BY_ID } from "../src/game/catalog";
import { createExampleWorld } from "../src/game/exampleWorlds";
import { buildOccupancyMap, createInitialGameState, type GameState, type PlacedElement } from "../src/game/simulation";
import { BuildingCollisionIndex } from "../src/game/buildingCollision";
import { RenderLayout } from "../src/game/renderLayout";
import type { ParcelLayoutDelta } from "../src/game/parcelLayoutRevision";
import { OutdoorView } from "../src/game/outdoorView";
import { encodeOutdoorTrack } from "../src/game/outdoorTiles";
import { getTerrainCell } from "../src/game/terrain";
import { TILE_SIZE, VOXELS_PER_TILE } from "../src/game/voxelCore";

function slowCollision(elements:PlacedElement[],x:number,z:number,margin:number){
  for(let pass=0;pass<2;pass++)for(const site of elements){
    const def=ELEMENT_BY_ID[site.defId];
    if(!def||def.isNetwork||def.passiveNature||def.domain!=="land")continue;
    const left=site.gx*TILE_SIZE-margin,right=(site.gx+site.spanX)*TILE_SIZE+margin;
    const top=site.gz*TILE_SIZE-margin,bottom=(site.gz+site.spanZ)*TILE_SIZE+margin;
    if(x>left&&x<right&&z>top&&z<bottom){
      const d=Math.min(x-left,right-x,z-top,bottom-z);
      if(d===x-left)x=left;else if(d===right-x)x=right;else if(d===z-top)z=top;else z=bottom;
    }
  }
  return [x,z];
}
test("indexed walking and rescue collisions preserve two-pass ordering at corners, coast, long and overlapping lots",()=>{
  const city=createExampleWorld("rome-district","god"), house=city.elements.find(e=>e.defId==="house")??city.elements[0];
  const sites=[...city.elements,...Array.from({length:7},(_,i)=>({...house,id:"stack"+i,defId:"house",gx:i-4,gz:i%2-2,spanX:i%3+1,spanZ:2}))];
  for(const elements of [sites,[...sites].reverse()]){
    const grid=new BuildingCollisionIndex(elements);
    for(const margin of [0,.27,.36,.45,1.1]){
      for(let x=-24;x<24;x+=.9)for(let z=-12;z<18;z+=1.35){
        assert.deepEqual(grid.resolve(x,z,margin),slowCollision(elements,x,z,margin));
      }
      for(const {gx,gz} of elements.slice(0,12)){
        for(const [dx,dz] of [[0,0],[.5,.5],[-margin,.25],[0,.8],[margin,-margin]]){
          const x=gx*TILE_SIZE+dx,z=gz*TILE_SIZE+dz;
          assert.deepEqual(grid.resolve(x,z,margin),slowCollision(elements,x,z,margin));
        }
      }
    }
  }
});
test("render layout reuses ordinary ticks and refreshes parcel joins, corridors, dimensions, overlaps and terrain edits",()=>{
  const state=createExampleWorld("rome-starter","god"),cache=new RenderLayout(),height=()=>0;
  state.infrastructure??={revision:0,cells:{},spans:{},conduits:{},streets:{},storage:{},undo:[]};
  assert.equal(cache.update(state,height),true);
  const home=state.elements.find(e=>e.defId==="house")!, parcela=cache.parcels.get(home.id), collision=cache.blockers;
  state.timeOfDay=22;home.animProgress=.8;home.connected=!home.connected;
  assert.equal(cache.update(state,height),false);
  state.elements=state.elements.map(e=>({...e}));assert.equal(cache.update(state,height),false);
  assert.equal(cache.blockers,collision);assert.equal(cache.parcels.get(home.id),parcela);
  const el=state.elements.find(e=>e.id===home.id)!;
  for(const change of [()=>{el.rotation=(el.rotation+1)%4;},()=>{el.edgeOverrides={front:"closed"};},
    ()=>{el.edgeOverrides!.front="open";},()=>{el.autoDrive={side:"left",slot:1};},()=>{el.autoDrive!.slot=0;},()=>{el.spanX++;},
    ()=>{el.level++;},()=>{el.gx--;},()=>{el.sculptsTerrain=true;},()=>{el.roadAxis="x";},()=>{el.variant=(el.variant+1)%4;},
    ()=>{el.wallSegment=true;},()=>{el.pedestrianDeck=true;},()=>{state.islandId="second-island";},
    ()=>{state.elements.reverse();},()=>{state.terrainVersion=(state.terrainVersion??1)+1;},()=>{state.infrastructure!.revision++;}]){
    change();assert.equal(cache.update(state,height),true);
    const fresh=new RenderLayout();fresh.update(state,height);
    assert.deepEqual([...cache.parcels.entries()],[...fresh.parcels.entries()]);
    assert.equal(cache.update(state,height),false);
  }
  state.elements=state.elements.filter(e=>e!==el);
  assert.equal(cache.update(state,height),true);assert.equal(cache.parcels.has(el.id),false);
});

function fixture() {
  const state = createInitialGameState("god");
  state.elements = [];
  state.infrastructure = {revision:0,cells:{},spans:{},conduits:{},streets:{},storage:{},undo:[]};
  return state;
}

function site(id: string, defId: string, gx: number, gz: number, options: Partial<PlacedElement> = {}): PlacedElement {
  return {id,defId,gx,gz,spanX:1,spanZ:1,rotation:0,level:1,variant:0,connected:true,
    hasPoliceCover:false,hasFireCover:false,nuisancePenalty:0,maintTimerSec:0,disrepair:false,onFire:false,
    animProgress:0,animKind:"place",...options};
}

const delta = (fields: Partial<ParcelLayoutDelta> = {}): ParcelLayoutDelta => ({
  added:[],changed:[],removed:[],tiles:[],global:false,terrainChanged:false,networkChanged:false,...fields,
});

test("proven quiet and art-only deltas reuse layout records without scanning the island", () => {
  const state = fixture(), homes = Array.from({length:40}, (_, i) => site("home"+i,"house",i-20,0));
  state.elements = homes;
  const layout = new RenderLayout();
  layout.update(state, () => 0);
  const record = layout.parcels.get(homes[0].id), oldOccupancy = layout.occupancy, previousRevision = layout.revision;
  const cloned = homes.map(el => ({...el, animProgress:.4}));
  state.elements = new Proxy(cloned,{get(target, key){
    if (key === Symbol.iterator || typeof key === "string" && /^\d+$/.test(key)) throw Error("Scanned a trusted state");
    return Reflect.get(target,key);
  }});
  const noGround = () => {throw Error("Rebuilt parcel geometry on an art-only update");};
  assert.equal(layout.update(state, noGround, delta()), false);
  const altered = cloned[0];
  altered.variant = 2;
  altered.christmasDecorated = true;
  altered.exteriorLighting = "lit";
  assert.equal(layout.update(state, noGround, delta({changed:[altered], tiles:["-20,0"], workTiles:[]})), true);
  assert.equal(layout.parcels.get(altered.id), record);
  assert.equal(layout.occupancy, oldOccupancy);
  assert.equal(layout.byId(altered.id), altered);
  assert.deepEqual([...layout.changes.assetIds], [altered.id]);
  assert.equal(layout.changes.layoutIds.size, 0);
  assert.equal(layout.revision, previousRevision);
});

test("indexed local edits match fresh layouts through road frontage, shores, wells, wall gates and overlaps", () => {
  const state = fixture(), infra = state.infrastructure!;
  const home = site("wide-home","large_homes",0,0,{spanX:6,spanZ:1});
  const roads = Array.from({length:6},(_,i)=>site("road"+i,"roads",i,1));
  const gateRoad = site("gate","roads",-4,-4);
  const gateWest = site("wall-west","great_wall",-5,-4,{wallSegment:true});
  const gateEast = site("wall-east","great_wall",-3,-4,{wallSegment:true});
  const field = site("field","fields",-6,1), well = site("well","wells",-6,0);
  const bridge = site("footbridge","rope_footbridge",-10,0,{variant:1});
  const lower = site("lower","hills",-9,5,{spanX:2,sculptsTerrain:true}), upper = site("upper","house",-9,5);
  const distant = site("distant","house",21,-20);
  const estate = site("estate","courtyard_villa",24,-20,{level:15,spanX:16,spanZ:18});
  state.elements = [home,...roads,gateRoad,gateWest,gateEast,site("north","roads",-4,-5),site("south","roads",-4,-3),
    field,well,bridge,lower,upper,site("chapel","churches",-4,6),site("graveyard","graveyards",-3,6),distant,estate];
  const layout = new RenderLayout();
  const height = (_: unknown, wx: number, wz: number) => getTerrainCell(state,Math.floor(wx/TILE_SIZE),Math.floor(wz/TILE_SIZE)).elevation;
  layout.update(state,height);
  const remote = layout.parcels.get(distant.id);
  function matchesFull() {
    const fresh = new RenderLayout();
    fresh.update(state,height);
    assert.deepEqual([...layout.parcels], [...fresh.parcels]);
    assert.deepEqual([...layout.occupancy].map(([key, owner])=>[key,owner.id]),
      [...buildOccupancyMap(state.elements)].map(([key, owner])=>[key,owner.id]));
  }
  function local(fields: Partial<ParcelLayoutDelta>) {
    assert.equal(layout.update(state,height,delta(fields)),true);
    assert.equal(layout.changes.full,false);
    assert.equal(layout.parcels.get(distant.id),remote);
    matchesFull();
  }
  assert.equal(layout.parcels.get(field.id)?.edges.some(edge=>edge.kind==="irrigation" && edge.flowing),true);
  assert.equal(layout.parcels.get(gateRoad.id)?.gate?.banks[0].id,gateWest.id);
  assert.deepEqual(layout.sitesCovering(-9,5).map(site=>site.id),[lower.id,upper.id]);
  assert.equal(layout.occupancy.has("24,-20"),false);
  assert.deepEqual(layout.sitesCovering(24,-20).map(site=>site.id),[estate.id]);
  const preferred = roads[1];
  state.elements = state.elements.filter(el => el !== preferred);
  local({removed:[preferred.id]});
  assert.equal(layout.changes.layoutIds.has(roads[5].id),true,"distant drive on the same frontage depends on the preferred slot");
  assert.equal(layout.occupancy.get("1,1"),undefined);

  gateWest.variant = 2;
  well.onFire = true;
  bridge.variant = 2;
  local({changed:[gateWest,well,bridge]});
  assert.equal(layout.parcels.get(gateRoad.id)?.gate?.banks[0].variant,2);
  assert.equal(layout.parcels.get(field.id)?.edges.some(edge=>edge.kind==="irrigation" && edge.flowing),false);

  upper.gx += 2;
  local({changed:[upper]});
  assert.equal(layout.occupancy.get("-9,5")?.id,lower.id);
  assert.deepEqual(layout.sitesCovering(-9,5).map(site=>site.id),[lower.id]);
  const x = upper.gx*TILE_SIZE+.1, z = upper.gz*TILE_SIZE+.1;
  assert.deepEqual(layout.blockers.resolve(x,z),slowCollision(state.elements,x,z,.45));
  assert.deepEqual(layout.blockers.resolve(x,z,1.1),slowCollision(state.elements,x,z,1.1));

  infra.revision++;
  infra.cells["-10,1"] = {elevation:.75,material:"rock",waterLevel:-.62,depth:0,kind:"land",source:0,water:"dry"};
  local({tiles:["-10,1"],terrainChanged:true});
  assert.equal(layout.changes.layoutIds.has(bridge.id),true);
  state.elements.reverse();
  assert.equal(layout.update(state,height),true);
  assert.equal(layout.changes.full,true);
  matchesFull();
});

test("outdoor paint responds when the stable indexed occupancy changes under it", () => {
  const state = fixture(), view = new OutdoorView(), layout = new RenderLayout(), ground = () => 0;
  const track = new Uint8Array(VOXELS_PER_TILE ** 2);
  track.fill(1);
  state.infrastructure!.outdoors = {"0,0": {track:encodeOutdoorTrack(track)}};
  const meshCount = () => {
    let count = 0;
    view.group.traverse(child => { if ("isMesh" in child) count++; });
    return count;
  };
  const synchronize = (change?: ParcelLayoutDelta) => {
    layout.update(state,ground,change);
    view.sync(state,layout.occupancy,"fixed-coast","original",layout.changes);
  };
  try {
    synchronize();
    assert.equal(meshCount(),1);
    const placed = site("new-home","house",0,0);
    state.elements.push(placed);
    synchronize(delta({added:[placed]}));
    assert.equal(meshCount(),0);
    state.elements.pop();
    synchronize(delta({removed:[placed.id]}));
    assert.equal(meshCount(),1);
  } finally {
    view.dispose();
  }
});
