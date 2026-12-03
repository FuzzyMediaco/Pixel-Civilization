import * as THREE from "three";
import { ELEMENT_BY_ID } from "./catalog";
import { type EraKey } from "./eraStyles";
import { eraArtRevision } from "./eraArtLoader";
import { blocksOutdoorColumn, decodeOutdoorTrack, type OutdoorTile, type OutdoorTiles } from "./outdoorTiles";
import { plantSpacing } from "./outdoorCatalog";
import type { GameState, PlacedElement } from "./simulation";
import { QuadBuffer, drawnColumnGround } from "./terrainMesh";
import { getOrBuildElementAsset } from "./voxelArchitect";
import { getPixelVoxelMaterial } from "./voxelCore";
import { readTileColumns, VOXEL_PITCH, VOXELS_PER_TILE } from "./voxelTerrain";

const N = VOXELS_PER_TILE;
const CHUNK = 4;
const colors = [
  [],
  [0xd8bc8b, 0xd1b380, 0xddc395],
  [0x99754f, 0xa58158, 0x9e7851],
].map(row => row.map(hex => new THREE.Color(hex)));
const coords = (key: string) => key.split(",").map(Number);
const chunkKey = (x: number, z: number) => Math.floor(x / CHUNK) + "," + Math.floor(z / CHUNK);

type BrushSurface = {
  paint: Uint8Array;
  levels: Float32Array;
  plantGround: Float32Array;
  plants?: OutdoorTile["plants"];
};

/** Small terrain patches are rebuilt only where the brush, a building, or ground changed. */
export class OutdoorView {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
  private readonly quads = new QuadBuffer();
  private readonly chunks = new Map<string, THREE.Group>();
  private readonly backdrop = new Map<string, BrushSurface>();
  private terrain?: GameState;
  private tiles?: OutdoorTiles;
  private previews?: ReadonlyMap<string, OutdoorTile | undefined>;
  private occupancy?: ReadonlyMap<string, PlacedElement>;
  private coast = "";
  private eraKey = "";
  private era: EraKey = "original";

  constructor() { this.group.name = "Paths and planting"; }

  sync(state: GameState, occupancy: ReadonlyMap<string, PlacedElement>, coast: string, era: EraKey,
    change?: {full: boolean; dirtyTiles: ReadonlySet<string>}) {
    const tiles = state.infrastructure?.outdoors;
    const eraKey = era + "/" + eraArtRevision();
    const coastChanged = coast !== this.coast;
    const reset = state.islandId !== this.terrain?.islandId || eraKey !== this.eraKey;
    const oldOccupancy = this.occupancy, oldTiles = this.tiles;
    this.terrain = state;
    this.occupancy = occupancy;
    this.coast = coast;
    this.era = era;
    this.eraKey = eraKey;
    this.tiles = tiles;
    if (reset) {
      this.backdrop.clear();
      this.previews = undefined;
    }
    if (!reset && change && !change.full) {
      if (change.dirtyTiles.size) this.redraw([...change.dirtyTiles].filter(key => Boolean(oldTiles?.[key] || tiles?.[key])));
      return;
    }
    if (!reset && !change?.full && !coastChanged && oldOccupancy === occupancy && oldTiles === tiles) return;
    const keys = new Set([...Object.keys(oldTiles ?? {}), ...Object.keys(tiles ?? {})]);
    this.redraw([...keys].filter(key => reset || change?.full || coastChanged || oldTiles?.[key] !== tiles?.[key] ||
      oldOccupancy?.get(key)?.id !== occupancy.get(key)?.id));
  }

  preview(tiles: ReadonlyMap<string, OutdoorTile | undefined>, dirty: readonly string[]) {
    this.previews = tiles;
    this.redraw(dirty);
  }

  endPreview() {
    if (!this.previews) return;
    const dirty = [...this.previews.keys()];
    this.previews = undefined;
    this.redraw(dirty);
  }

  private redraw(tiles: readonly string[]) {
    const dirty = new Set<string>();
    for (const key of tiles) {
      const [x,z] = coords(key);
      this.backdrop.delete(key);
      for (const [dx,dz] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]) dirty.add(chunkKey(x+dx,z+dz));
    }
    for (const key of dirty) this.drawChunk(key);
  }

  private surface(gx: number, gz: number): BrushSurface | undefined {
    const key = gx + "," + gz;
    const authored = this.previews?.has(key) ? this.previews.get(key) : this.tiles?.[key];
    if (!authored || !this.terrain) return;
    const cached = this.backdrop.get(key);
    if (cached) return cached;
    const site = this.occupancy?.get(key);
    if (this.terrain.infrastructure?.spans[key]) return;
    const paint = decodeOutdoorTrack(authored.track);
    const source = readTileColumns(this.terrain,gx,gz);
    const levels = new Float32Array(N*N), plantGround = new Float32Array(N*N);
    levels.fill(-Infinity);
    plantGround.fill(-Infinity);
    const validPlants = (authored.plants ?? []).filter(([index,id,variant]) =>
      Number.isInteger(index) && index>=0 && index<N*N && plantSpacing(id)!==undefined && Number.isInteger(variant) && variant>=0 && variant<=3);
    for (let i=0; i<N*N; i++) {
      if (!paint[i] || blocksOutdoorColumn(site,gx*N+i%N,gz*N+Math.floor(i/N),false)) continue;
      const ground = drawnColumnGround(source.y[i],source.f[i]);
      const top = source.ot[i] > source.ob[i] ? Math.max(ground, source.ot[i]) : ground;
      if (source.w[i] && source.wl[i]-top > .025) { paint[i] = 0; continue; }
      levels[i] = top + .018;
    }
    for (const [i,id] of validPlants) {
      if (blocksOutdoorColumn(site,gx*N+i%N,gz*N+Math.floor(i/N),true)) continue;
      const ground = drawnColumnGround(source.y[i],source.f[i]);
      const depth = source.w[i] ? source.wl[i]-ground : 0;
      if (id === "water_lilies" ? source.w[i] === 1 && depth >= .12 : depth <= (id==="cattail_reeds"?.8:.025)) {
        plantGround[i] = id === "water_lilies" ? source.wl[i] + .01 : ground + .018 - VOXEL_PITCH;
      }
    }
    const data = {paint,levels,plantGround,plants:validPlants};
    this.backdrop.set(key,data);
    return data;
  }

  private edgeHeight(vx: number, vz: number): number {
    const gx = Math.floor(vx / N), gz = Math.floor(vz / N);
    return this.surface(gx,gz)?.levels[(vz-gz*N)*N+vx-gx*N] ?? -Infinity;
  }

  private drawTrack(data: BrushSurface, gx: number, gz: number) {
    const q = this.quads, size = VOXEL_PITCH;
    for (let i=0; i<N*N; i++) {
      const style=data.paint[i], y = data.levels[i];
      if (!Number.isFinite(y) || !colors[style]?.length) continue;
      const columnX=gx*N+i%N, columnZ=gz*N+Math.floor(i/N);
      const x=columnX*size, z=columnZ*size, X=x+size, Z=z+size;
      const color=colors[style][Math.abs(Math.imul(columnX,7283)^Math.imul(columnZ,2179))%3];
      q.quad(x,y,z,x,y,Z,X,y,Z,X,y,z,color.r,color.g,color.b,0,1,0);
      for (const [dx,dz] of [[0,-1],[0,1],[-1,0],[1,0]]) {
        const neighbor = i + dx + dz*N;
        const inTile = (dx===0 || (i%N+dx>=0 && i%N+dx<N)) && neighbor>=0 && neighbor<N*N;
        const low = inTile ? data.levels[neighbor] : this.edgeHeight(columnX+dx,columnZ+dz);
        if (!Number.isFinite(low) || y-low<.03) continue;
        const ax=dx>0?X:x, az=dz>0?Z:z, bx=dx?ax:X, bz=dz?az:Z;
        q.quad(ax,y,az,bx,y,bz,bx,low,bz,ax,low,az,color.r,color.g,color.b,dx,0,dz);
      }
    }
  }

  private drop(key: string) {
    const group = this.chunks.get(key);
    if (!group) return;
    for (const child of group.children) {
      if (child instanceof THREE.InstancedMesh) child.dispose();
      else if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
    group.removeFromParent();
    this.chunks.delete(key);
  }

  private drawChunk(key: string) {
    this.drop(key);
    const [cx,cz] = coords(key);
    const group = new THREE.Group();
    const placements = new Map<string,{id:string,variant:number,points:[number,number,number,number][]}>();
    this.quads.reset();
    for(let dz=0; dz<CHUNK; dz++)for(let dx=0; dx<CHUNK; dx++) {
      const gx=cx*CHUNK+dx, gz=cz*CHUNK+dz;
      const data=this.surface(gx,gz);
      if (!data) continue;
      this.drawTrack(data,gx,gz);
      for (const [i,id,variant] of data.plants ?? []) {
        const y=data.plantGround[i];
        if (!Number.isFinite(y)) continue;
        const asset = id + "/" + variant;
        let batch=placements.get(asset);
        if (!batch) { batch={id,variant,points:[]}; placements.set(asset,batch); }
        batch.points.push([(gx*N+i%N+.5)*VOXEL_PITCH,y,(gz*N+Math.floor(i/N)+.5)*VOXEL_PITCH,i*2.4]);
      }
    }
    const track = this.quads.mesh(this.material);
    if (track) {
      track.name = "Freehand trail";
      track.receiveShadow = true;
      group.add(track);
    }
    const local = new THREE.Object3D();
    for (const {id,variant,points} of placements.values()) {
      if (!ELEMENT_BY_ID[id]) continue;
      const asset = getOrBuildElementAsset(id,1,variant,1,1,0,{era:this.era,worldSculpted:true});
      const parts = [{geo:asset.baseGeo, pivot:[0,0,0]}, ...(asset.rotors ?? [])];
      const matrix = new THREE.Matrix4(), partMatrix = new THREE.Matrix4();
      for (const {geo,pivot} of parts) {
        if (!geo.getAttribute("position")?.count) continue;
        const mesh = new THREE.InstancedMesh(geo,getPixelVoxelMaterial(),points.length);
        mesh.name = id + " brush";
        mesh.receiveShadow = true;
        partMatrix.makeTranslation(pivot[0]*VOXEL_PITCH,pivot[1]*VOXEL_PITCH,pivot[2]*VOXEL_PITCH);
        for(const [index,[x,y,z,angle]] of points.entries()) {
          local.position.set(x,y,z);
          local.rotation.y=angle;
          local.updateMatrix();
          mesh.setMatrixAt(index,matrix.multiplyMatrices(local.matrix,partMatrix));
        }
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
      }
    }
    if (group.children.length) {
      this.chunks.set(key,group);
      this.group.add(group);
    }
  }

  dispose() {
    for (const key of this.chunks.keys()) this.drop(key);
    this.material.dispose();
    this.backdrop.clear();
  }
}
