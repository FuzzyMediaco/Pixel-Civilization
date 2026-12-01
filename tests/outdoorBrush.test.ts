import assert from "node:assert/strict";
import test from "node:test";
import "../src/game/designs/index";
import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "../src/game/catalog";
import { OutdoorStroke } from "../src/game/outdoorBrush";
import { decodeOutdoorTrack, validOutdoorTiles } from "../src/game/outdoorTiles";
import { OUTDOOR_ELEMENTS, OUTDOOR_PLANTS, FOOTBRIDGE_IDS } from "../src/game/outdoorCatalog";
import { applySharedCommand } from "../src/game/sharedIsland";
import { makeSharedPatch, applySharedPatch } from "../src/game/sharedPatch";
import { createInitialGameState, planConstruction } from "../src/game/simulation";
import { redoInfrastructure, undoInfrastructure } from "../src/game/terrain";
import { buildDesignVoxels } from "../src/game/voxelArchitect";
import { packVoxKey } from "../src/game/voxelCore";
import { readWorldFile, serializeWorld } from "../src/game/worldTransfer";

const path = {kind:"path_brush",voxelRadius:2,precision:"voxel",live:true} as const;
const curve = [{vx:5,vz:4},{vx:12,vz:6},{vx:18,vz:13},{vx:24,vz:15}];
const keysIn = (state: ReturnType<typeof createInitialGameState>) => Object.keys(state.infrastructure?.outdoors ?? {});

test("freehand paths follow individual columns across a parcel boundary and load as one undoable gesture", () => {
  const state = createInitialGameState("god");
  const stroke = new OutdoorStroke(state,path);
  stroke.dab(curve,state.money);
  assert.equal(state.infrastructure?.outdoors,undefined);
  assert.ok(stroke.commit(state));
  assert.deepEqual(state.elements,[], "a brush stroke creates no occupied building parcels");
  const tiles = state.infrastructure!.outdoors!;
  for(const [vx,vz] of [[5,4],[12,6],[18,13],[24,15]]) {
    const gx=Math.floor(vx/16),gz=Math.floor(vz/16),i=(vx%16)+(vz%16)*16;
    assert.equal(decodeOutdoorTrack(tiles[gx+","+gz].track)[i],1);
  }
  assert.equal(decodeOutdoorTrack(tiles["0,0"].track)[14*16+4],0);
  const imported=readWorldFile(serializeWorld("Creek Walk",state))[0].state;
  assert.deepEqual(imported.infrastructure?.outdoors,JSON.parse(JSON.stringify(tiles)));
  assert.equal(state.infrastructure?.undo.length,1);
  assert.ok(undoInfrastructure(state));
  assert.deepEqual(keysIn(state),[]);
  assert.ok(redoInfrastructure(state));
  assert.deepEqual(state.infrastructure?.outdoors,imported.infrastructure?.outdoors);
});

test("the plant brush spreads species deterministically and the eraser restores the underlying ground", () => {
  const state=createInitialGameState("god");
  const tool={kind:"plant_brush",plant:"lavender",voxelRadius:12} as const;
  const brush=new OutdoorStroke(state,tool);
  brush.dab([{vx:8,vz:8}],state.money);
  brush.dab([{vx:8,vz:8}],state.money);
  assert.ok(brush.commit(state));
  const tiles=state.infrastructure!.outdoors!;
  const snapshot=structuredClone(tiles);
  const plants=Object.values(tiles).flatMap(tile=>tile.plants ?? []);
  assert.ok(plants.length>5);
  assert.ok(plants.every(([,id])=>id==="lavender"));
  assert.equal(state.elements.length,0);
  assert.ok(validOutdoorTiles(tiles));
  assert.ok(!validOutdoorTiles({"0,0":{plants:[[0,"house",0]]}}));
  const cut=new OutdoorStroke(state,{kind:"outdoor_erase",voxelRadius:16});
  cut.dab([{vx:8,vz:8}],state.money);
  assert.ok(cut.commit(state));
  assert.deepEqual(keysIn(state),[]);
  assert.deepEqual(state.infrastructure?.cells,{});
  assert.ok(undoInfrastructure(state));
  assert.deepEqual(state.infrastructure!.outdoors!,snapshot);
});

test("the exact brush gesture runs through Shared Islands and broadcasts only the changed outdoor tiles", () => {
  const original=createInitialGameState("god");
  const single=new OutdoorStroke(original,path);
  single.dab(curve,original.money);
  const edit=applySharedCommand(original,{kind:"live-sculpt",tool:path,dabs:[{path:curve,dt:.1}]});
  assert.equal(edit.undoKind,"terrain");
  assert.deepEqual(edit.state.infrastructure?.outdoors,Object.fromEntries(single.tiles));
  const patch=makeSharedPatch(original,edit.state);
  assert.ok(patch.infrastructure?.tables.outdoors);
  assert.deepEqual(applySharedPatch(original,patch).infrastructure?.outdoors,edit.state.infrastructure?.outdoors);
});

test("a freehand approach can pass under a tree's canopy and picks the footbridge axis",()=>{
  const state=applySharedCommand(createInitialGameState("god"),{
    kind:"place",defId:"trees",points:[{gx:0,gz:0}],rotation:0,level:1,
  },()=>"oak").state;
  const approach=new OutdoorStroke(state,path);
  approach.dab([{vx:5,vz:12},{vx:12,vz:12},{vx:15,vz:8}],state.money);
  assert.ok(approach.commit(state));
  const painted=decodeOutdoorTrack(state.infrastructure?.outdoors?.["0,0"]?.track);
  assert.equal(painted[12*16+5],1);
  assert.equal(painted[7*16+7],0,"the base of the trunk is clear");
  const bridge=ELEMENT_BY_ID.log_footbridge;
  assert.equal(planConstruction(state,bridge,1,0,1,0).rotation,1);
  assert.equal(planConstruction(state,bridge,1,0,1,0,true).rotation,0);
});

test("new nature and camping pieces populate the catalog across its levels and styles",()=>{
  assert.equal(OUTDOOR_ELEMENTS.length,52);
  assert.equal(OUTDOOR_PLANTS.length,20);
  assert.equal(FOOTBRIDGE_IDS.size,5);
  for(const item of OUTDOOR_ELEMENTS) {
    const def=ELEMENT_BY_ID[item.id];
    assert.ok(def?.category==="nature_terrain");
    for (let lv=1;lv<=5;lv++) for(let style=0;style<4;style++){
      const [sx,sz]=getStandardFootprintForLevel(def,lv);
      const art=buildDesignVoxels(def,lv,style,sx,sz,0,{worldSculpted:true});
      assert.ok(art.v.size>8,def.id+" L"+lv);
      assert.ok(!art.v.v.has(packVoxKey(-art.hx,0,-art.hz)),def.id+" uses a full parcel slab");
    }
  }
});

test("placed trees, shrubs and flowers expose the island through their former display pads",()=>{
  for(const id of ["trees","pine_trees","redwood_trees","plants","bushes","shrubs","tubbleweeds"]){
    const def=ELEMENT_BY_ID[id];
    const [sx,sz]=getStandardFootprintForLevel(def,1);
    const art=buildDesignVoxels(def,1,0,sx,sz,0);
    const placed=buildDesignVoxels(def,1,0,sx,sz,0,{worldSculpted:true});
    assert.ok(placed.v.size<art.v.size,id);
    assert.ok(placed.v.size + placed.rotors.reduce((n,rotor)=>n+rotor.vox.size,0)>5,id);
  }
});
