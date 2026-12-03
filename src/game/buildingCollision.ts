import { ELEMENT_BY_ID } from "./catalog";
import type { PlacedElement } from "./simulation";
import { TILE_SIZE } from "./voxelCore";

type Bounds = {order:number;left:number;right:number;top:number;bottom:number};
const indexedMargin = .45;
const byOrder = (a: Bounds, b: Bounds) => a.order - b.order;

/** Nearby solid parcels, ordered exactly as the two-pass walking resolver visits them. */
export class BuildingCollisionIndex {
  private readonly columns = new Map<number, Map<number, Bounds[]>>();
  private readonly bounds = new Map<string, Bounds>();
  private readonly orders = new Map<string, number>();
  private nextOrder = 0;
  private fallback?: Bounds[];

  constructor(elements: readonly PlacedElement[]) {
    for (const site of elements) this.upsert(site);
  }

  upsert(el: PlacedElement): void {
    let order = this.orders.get(el.id);
    if (order === undefined) {
      order = this.nextOrder++;
      this.orders.set(el.id, order);
    }
    const def = ELEMENT_BY_ID[el.defId];
    if (!def || def.isNetwork || def.passiveNature || def.domain !== "land") {
      this.removeBounds(el.id);
      return;
    }
    const box = {order, left:el.gx*TILE_SIZE, right:(el.gx+el.spanX)*TILE_SIZE,
      top:el.gz*TILE_SIZE, bottom:(el.gz+el.spanZ)*TILE_SIZE};
    const prior = this.bounds.get(el.id);
    if (prior && prior.left === box.left && prior.right === box.right && prior.top === box.top && prior.bottom === box.bottom) return;
    this.removeBounds(el.id);
    this.bounds.set(el.id, box);
    this.fallback = undefined;
    this.forCells(box, (gx, gz) => {
      let column = this.columns.get(gx);
      if (!column) {
        column = new Map();
        this.columns.set(gx, column);
      }
      const occupants = column.get(gz);
      if (!occupants) column.set(gz, [box]);
      else if (occupants.at(-1)!.order < order) occupants.push(box);
      else occupants.splice(occupants.findIndex(other => other.order > order), 0, box);
    });
  }

  remove(id: string): void {
    this.removeBounds(id);
    this.orders.delete(id);
  }

  private removeBounds(id: string): void {
    const box = this.bounds.get(id);
    if (!box) return;
    this.bounds.delete(id);
    this.fallback = undefined;
    this.forCells(box, (gx, gz) => {
      const column = this.columns.get(gx)!;
      const occupants = column.get(gz)!;
      occupants.splice(occupants.indexOf(box), 1);
      if (!occupants.length) column.delete(gz);
      if (!column.size) this.columns.delete(gx);
    });
  }

  private forCells(box: Bounds, visit: (gx: number, gz: number) => void): void {
    const x0 = Math.floor((box.left-indexedMargin)/TILE_SIZE), x1 = Math.floor((box.right+indexedMargin)/TILE_SIZE);
    const z0 = Math.floor((box.top-indexedMargin)/TILE_SIZE), z1 = Math.floor((box.bottom+indexedMargin)/TILE_SIZE);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) visit(gx, gz);
  }

  resolve(x:number,z:number,margin=.45):[number,number] {
    let gx=Math.floor(x/TILE_SIZE),gz=Math.floor(z/TILE_SIZE);
    const all = margin > indexedMargin ? this.fallback ??= [...this.bounds.values()].sort(byOrder) : undefined;
    for(let pass=0;pass<2;pass++){
      let candidates=all ?? this.columns.get(gx)?.get(gz);
      let index=0,moved=false;
      while(candidates && index<candidates.length){
        const box=candidates[index++];
        const left=box.left-margin,right=box.right+margin,top=box.top-margin,bottom=box.bottom+margin;
        if(x<=left || x>=right || z<=top || z>=bottom)continue;
        const dist=Math.min(x-left,right-x,z-top,bottom-z);
        if(dist===x-left)x=left;
        else if(dist===right-x)x=right;
        else if(dist===z-top)z=top;
        else z=bottom;
        moved=true;
        const nextX=Math.floor(x/TILE_SIZE),nextZ=Math.floor(z/TILE_SIZE);
        if(!all && (nextX!==gx || nextZ!==gz)){
          gx=nextX;gz=nextZ;candidates=this.columns.get(gx)?.get(gz);index=0;
          // A push can cross a tile boundary. Continue the same pass only with later parcels.
          while(candidates && index<candidates.length && candidates[index].order<=box.order)index++;
        }
      }
      if(!moved)break;
    }
    return [x,z];
  }
}
