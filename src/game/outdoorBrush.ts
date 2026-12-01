import { ELEMENT_BY_ID } from "./catalog";
import { buildingCharges, transfer } from "./cityEconomy";
import { withinMap } from "./mapBounds";
import { plantSpacing, FOOTBRIDGE_IDS } from "./outdoorCatalog";
import { blocksOutdoorColumn, decodeOutdoorTrack, encodeOutdoorTrack, type OutdoorTile, type BrushPlant } from "./outdoorTiles";
import { footbridgePorts } from "./footbridges";
import { buildingLockReason, buildOccupancyMap, type GameState, type PlacedElement } from "./simulation";
import { ensureInfrastructure, recordInfrastructureEdit, type InfrastructureTool } from "./terrain";
import { readTileColumns, VOXELS_PER_TILE, type TileColumns, type VoxelCoord } from "./voxelTerrain";

export const OUTDOOR_BRUSH_KINDS = ["path_brush", "trail_brush", "plant_brush", "outdoor_erase"] as const;
export type OutdoorBrushKind = typeof OUTDOOR_BRUSH_KINDS[number];
export const isOutdoorBrush = (kind: string): kind is OutdoorBrushKind => OUTDOOR_BRUSH_KINDS.some(value => value === kind);
export type OutdoorBrushTool = InfrastructureTool & {kind: OutdoorBrushKind};
export const isOutdoorTool = (tool: InfrastructureTool | null | undefined): tool is OutdoorBrushTool =>
  !!tool && isOutdoorBrush(tool.kind);
export const OUTDOOR_BRUSH_LABELS: Record<OutdoorBrushKind, string> = {
  path_brush: "Draw path", trail_brush: "Draw trail", plant_brush: "Plant brush", outdoor_erase: "Erase planting or path",
};
export const MAX_OUTDOOR_BRUSH_RADIUS = 18;
export const MAX_OUTDOOR_STROKE_TILES = 192;

const N = VOXELS_PER_TILE;
const NO_TRACK = 0, GARDEN_PATH = 1, DIRT_TRAIL = 2;
export function outdoorStage(state: GameState, tool: OutdoorBrushTool) {
  if (tool.kind === "outdoor_erase") return;
  const id = tool.kind==="plant_brush" ? tool.plant ?? "trees" : tool.kind==="path_brush" ? "paths" : "trails";
  const def = ELEMENT_BY_ID[id];
  if (!def || (tool.kind==="plant_brush" && plantSpacing(id)===undefined)) return "Choose a plant for the brush.";
  return buildingLockReason(def,state);
}

function hash(x: number, z: number) {
  return ((Math.imul(x,73856093) ^ Math.imul(z,19349663)) >>> 0);
}

type TileEdit = {
  key: string;
  gx: number;
  gz: number;
  blocked: boolean;
  site?: PlacedElement;
  columns: TileColumns;
  pixels: Uint8Array;
  plants: Map<number, BrushPlant>;
};

function revision(state: GameState) {
  return state.infrastructure?.stamp ?? state.infrastructure?.revision ?? 0;
}

/** The preview is held separately, and each finished brush gesture records one undo step. */
export class OutdoorStroke {
  readonly tiles = new Map<string, OutdoorTile | undefined>();
  readonly label: string;
  cost = 0;
  stopped?: string;
  commitError?: string;
  private readonly radius: number;
  private readonly spacing: number;
  private readonly species: string;
  private readonly sourceRevision: string | number;
  private readonly occupancy;
  private readonly working = new Map<string, TileEdit>();
  private readonly stamped = new Set<number>();
  private readonly plantsTried = new Set<number>();
  private readonly touched = new Set<TileEdit>();
  private readonly bridgeEnds = new Map<string,VoxelCoord[]>();
  private readonly snapped = new Set<VoxelCoord>();
  private last?: VoxelCoord;

  constructor(private readonly state: GameState, readonly tool: OutdoorBrushTool) {
    this.species = tool.plant ?? "trees";
    this.spacing = plantSpacing(this.species) ?? 8;
    this.radius = Math.max(1, Math.min(MAX_OUTDOOR_BRUSH_RADIUS, Math.round(tool.voxelRadius ?? 3)));
    this.label = OUTDOOR_BRUSH_LABELS[tool.kind];
    this.sourceRevision = revision(state);
    this.occupancy = buildOccupancyMap(state.elements);
    if (tool.kind==="path_brush" || tool.kind==="trail_brush") {
      for (const site of state.elements) if (FOOTBRIDGE_IDS.has(site.defId)) {
        for (const port of footbridgePorts(site)) {
          const key=Math.floor(port.vx/N)+","+Math.floor(port.vz/N);
          const list=this.bridgeEnds.get(key) ?? [];
          list.push(port);
          this.bridgeEnds.set(key,list);
        }
      }
    }
  }

  private at(vx: number, vz: number) {
    const gx = Math.floor(vx / N), gz = Math.floor(vz / N);
    if (!withinMap(gx,gz)) return;
    const key = gx + "," + gz;
    let tile = this.working.get(key);
    if (!tile) {
      const i = this.state.infrastructure;
      const source = i?.outdoors?.[key];
      const site = this.occupancy.get(key);
      tile = {key,gx,gz,site,blocked: Boolean(i?.spans[key]),
        columns: readTileColumns(this.state,gx,gz), pixels: decodeOutdoorTrack(source?.track),
        plants: new Map(source?.plants?.map(plant => [plant[0],plant]) ?? [])};
      this.working.set(key,tile);
    }
    return {tile,index:(vz-gz*N)*N+vx-gx*N};
  }

  private reserve(tile: TileEdit, price: number, money: number) {
    const newTile = !this.tiles.has(tile.key);
    if (newTile && this.tiles.size >= MAX_OUTDOOR_STROKE_TILES) {
      this.stopped = "Lift to finish this stroke and keep drawing.";
      return false;
    }
    if (buildingCharges(this.state)) {
      if (this.cost + price > money) { this.stopped = "Treasury funds used up."; return false; }
      this.cost += price;
    }
    this.touched.add(tile);
    if (newTile) this.tiles.set(tile.key, undefined);
    return true;
  }

  private plant(vx: number, vz: number, money: number) {
    const key = (vx + 8192) * 16384 + vz + 8192;
    if (this.plantsTried.has(key)) return;
    this.plantsTried.add(key);
    const spot = this.at(vx,vz);
    if (!spot || spot.tile.blocked || blocksOutdoorColumn(spot.tile.site,vx,vz,true) || spot.tile.pixels[spot.index]) return;
    const {tile,index} = spot, {columns} = tile;
    const depth = columns.w[index] ? columns.wl[index] - columns.y[index] : 0;
    if (this.species === "water_lilies" ? columns.w[index] !== 1 || depth < .12 : depth > (this.species === "cattail_reeds" ? .8 : .025)) return;
    const minSpace = Math.floor(this.spacing * .68);
    const left = Math.floor((vx-minSpace)/N), right = Math.floor((vx+minSpace)/N);
    const top = Math.floor((vz-minSpace)/N), bottom = Math.floor((vz+minSpace)/N);
    for (let gz=top; gz<=bottom; gz++) for (let gx=left; gx<=right; gx++) {
      const neighbor = this.at(gx*N,gz*N)?.tile;
      if (!neighbor) continue;
      for (const [n,id] of neighbor.plants.values()) {
        const distance = Math.max(minSpace, Math.floor((plantSpacing(id) ?? 4)*.6));
        if (Math.hypot(vx-(gx*N+n%N),vz-(gz*N+Math.floor(n/N))) < distance) return;
      }
    }
    if (!this.reserve(tile, ELEMENT_BY_ID[this.species].cost, money)) return;
    tile.plants.set(index,[index,this.species,hash(vx,vz) % 4]);
  }

  private stamp(vx: number, vz: number, money: number) {
    const key = (vx + 8192) * 16384 + vz + 8192;
    if (this.stamped.has(key) || this.stopped) return;
    const first = !this.stamped.size;
    this.stamped.add(key);
    const r = this.radius;
    if (this.tool.kind === "plant_brush") {
      if (first || r < this.spacing / 2) this.plant(vx,vz,money);
      // Sample a stable, jittered lattice so the distribution is independent of framerate and drag speed.
      for (let z=Math.floor((vz-r)/this.spacing); z<=Math.floor((vz+r)/this.spacing); z++)
        for (let x=Math.floor((vx-r)/this.spacing); x<=Math.floor((vx+r)/this.spacing); x++) {
          const h=hash(x,z);
          const px=x*this.spacing+h%this.spacing, pz=z*this.spacing+(h>>>5)%this.spacing;
          if (Math.hypot(px-vx,pz-vz) <= r) this.plant(px,pz,money);
        }
      return;
    }
    const paint = this.tool.kind === "path_brush" ? GARDEN_PATH : this.tool.kind === "trail_brush" ? DIRT_TRAIL : NO_TRACK;
    this.paintDisc(vx,vz,r,paint,money);
    if (paint && this.bridgeEnds.size) {
      const reach=r+2;
      for (let z=Math.floor((vz-reach)/N);z<=Math.floor((vz+reach)/N);z++)
        for (let x=Math.floor((vx-reach)/N);x<=Math.floor((vx+reach)/N);x++)
          for (const port of this.bridgeEnds.get(x+","+z) ?? []) {
            const distance=Math.hypot(port.vx-vx,port.vz-vz);
            if (this.snapped.has(port) || distance>reach) continue;
            this.snapped.add(port);
            const steps=Math.max(1,Math.ceil(distance));
            for(let i=1;i<=steps;i++) this.paintDisc(
              Math.round(vx+(port.vx-vx)*i/steps),Math.round(vz+(port.vz-vz)*i/steps),Math.min(2,r),paint,money);
          }
    }
  }

  private paintDisc(vx:number,vz:number,r:number,paint:number,money:number) {
    for (let dz=-r; dz<=r; dz++) for (let dx=-r; dx<=r; dx++) {
      if (dx*dx+dz*dz>r*r || this.stopped) continue;
      const spot=this.at(vx+dx,vz+dz);
      if (!spot) continue;
      const {tile,index}=spot;
      if (tile.pixels[index] === paint && !tile.plants.has(index)) continue;
      if (paint && (tile.blocked || blocksOutdoorColumn(tile.site,vx+dx,vz+dz,false) ||
          (tile.columns.w[index] && tile.columns.wl[index]-tile.columns.y[index] > .025))) continue;
      if (!this.reserve(tile, paint && !this.tiles.has(tile.key) && !this.touched.has(tile) ? 3 : 0, money)) continue;
      tile.pixels[index] = paint;
      tile.plants.delete(index);
    }
  }

  dab(points: readonly VoxelCoord[], money: number) {
    this.touched.clear();
    for (const p of points) {
      const from=this.last ?? p, length=Math.max(1,Math.abs(p.vx-from.vx),Math.abs(p.vz-from.vz));
      for(let step=0; step<=length && !this.stopped; step++) {
        this.stamp(Math.round(from.vx+(p.vx-from.vx)*step/length), Math.round(from.vz+(p.vz-from.vz)*step/length),money);
      }
      this.last=p;
      if (this.stopped) break;
    }
    for (const t of this.touched) {
      const track=t.pixels.some(Boolean)?encodeOutdoorTrack(t.pixels):undefined;
      const plants=t.plants.size?[...t.plants.values()]:undefined;
      this.tiles.set(t.key,track || plants ? {...(track && {track}),...(plants && {plants})} : undefined);
    }
    return [...this.touched].map(t=>t.key);
  }

  commit(state: GameState): boolean {
    if (!this.tiles.size) return false;
    this.commitError = outdoorStage(state,this.tool);
    if (!this.commitError && (state.islandId !== this.state.islandId || revision(state) !== this.sourceRevision)) {
      this.commitError = "The island changed while drawing. Try the stroke again.";
    }
    if (this.cost > 0 && this.cost > state.money) this.commitError = "Treasury funds used up.";
    if (this.commitError) return false;
    const current = buildOccupancyMap(state.elements);
    if (this.tool.kind !== "outdoor_erase" && [...this.tiles.keys()].some(key => current.get(key)?.id !== this.occupancy.get(key)?.id)) {
      this.commitError = "A building moved into the stroke. Try again.";
      return false;
    }
    recordInfrastructureEdit(state,this.tiles.keys(),this.cost,()=>{
      const i=ensureInfrastructure(state);
      i.outdoors ??= {};
      for (const [key,value] of this.tiles) {
        if(value) i.outdoors[key]=value;
        else delete i.outdoors[key];
      }
      if(this.cost)transfer(state,"treasury","outside",this.cost,"Public works");
    },false,this.label);
    return true;
  }
}
