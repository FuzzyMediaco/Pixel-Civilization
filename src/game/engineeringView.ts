import { aqueductBayAt, aqueductRoadCrossing } from "./aqueductScene";
import type { EraKey } from "./eraStyles";
import { sharesOceanSurface } from "./coastline";
import { OceanColumnMask, OCEAN_MASK_MIXED } from "./oceanColumnMask";
import { GRID_SIZE, GRID_HALF, cellIndex, cellFromIndex } from "./mapBounds";
import { buildVoxelGeometry, getPixelVoxelMaterial, TILE_SIZE, type PixelVox } from "./voxelCore";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bridgeDeckWidth, bridgeRunProfiles, type BridgeRunProfile } from "./bridgeWorks";
import { stoneBridgeMaterials } from "./stoneBridgeArt";
import { buildBridgeBay } from "./bridgeBay";
import { aqueductPalette, buildAqueductBay } from "./aqueductArt";
import { productionPeriod } from "./periods";
import * as THREE from "three";
import {
  DIRECTIONS,
  aqueductPorts,
  conduitLevel,
  bridgeGrade,
  conduitHeight,
  conduitProfile,
  editedCell,
  getTerrainCell,
  hydraulics,
  liftProgress,
  LIFT_TRAVEL,
  naturalElevation,
  roadTravelOpen,
  tileKey,
  type InfrastructureTool,
  type WorksPreview,
  type Material,
  type TerrainCell,
} from "./terrain";
import {
  VOXELS_PER_TILE,
  VOXEL_PITCH,
  computeVoxelStrokeEdits,
  isVoxelSculptTool,
  sampleVoxelColumn,
  readTileColumns,
  type TileColumns,
  type VoxelTilePatch,
} from "./voxelTerrain";
import {buildOccupancyMap, getNetworkConnMask, type GameState} from "./simulation";
import { drawnColumnGround, drawnColumnWater, QuadBuffer, TerrainMesher } from "./terrainMesh";
import { createWaterSurfaceMaterial, riverReachesTide, type WaterSurfaceUniforms, WATER_SURFACE_MIN_DEPTH } from "./waterSurface";
import type { SculptSession, SculptTile } from "./sculptEngine";

export const VOXEL_EARTH: Record<Material, number> = {
  grass: 0x81b561,
  sand: 0xe1cb91,
  rock: 0x908781,
  clay: 0xa47b60,
  wetland: 0x6e8d68,
  snow: 0xe2ece8,
};
export const VOXEL_EARTH_ALT: Record<Material, number> = {
  grass: 0x77ad58,
  sand: 0xd9c084,
  rock: 0x847b75,
  clay: 0x966e54,
  wetland: 0x63825d,
  snow: 0xd8e4e0,
};
export const VOXEL_EARTH_SIDE: Record<Material, number> = {
  grass: 0x8d6e54,
  sand: 0xc2a874,
  rock: 0x6f6863,
  clay: 0x7d5a44,
  wetland: 0x556c50,
  snow: 0xc4d0d0,
};
const earth = VOXEL_EARTH;
/** The island's fine 0.25 m checker, faded with distance; shared by the island and sculpted ground. */
const CHECKER = `
          if (vVoxelTop > 0.5) {
            vec2 cell = vWorksXZ / 0.25;
            vec2 footprint = fwidth(cell);
            float detail = 1.0 - smoothstep(0.35, 1.2, max(footprint.x, footprint.y));
            float check = mix(0.5, mod(floor(cell.x) + floor(cell.y), 2.0), detail);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.935, 0.955, 0.925), check);
          }`;
const earthSide = VOXEL_EARTH_SIDE;
const corners = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];
const faces = [
  [0, 3, 2, 1],
  [4, 5, 6, 7],
  [0, 4, 7, 3],
  [1, 2, 6, 5],
  [3, 7, 6, 2],
  [0, 1, 5, 4],
];
class Blocks {
  private palette = new Map<number, THREE.Color>();
  positions: number[] = [];
  colors: number[] = [];
  face(a: number[], b: number[], c: number[], d: number[], hex: number) {
    let col = this.palette.get(hex);
    if (!col) this.palette.set(hex, col = new THREE.Color(hex));
    this.positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    const { r, g, b: blue } = col;
    this.colors.push(r, g, blue, r, g, blue, r, g, blue, r, g, blue, r, g, blue, r, g, blue);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    const v = corners.map(([cx, cy, cz]) => [x + w * cx, y + h * cy, z + d * cz]);
    for (const [a, b, c, e] of faces) this.face(v[a], v[b], v[c], v[e], color);
  }
  mesh(mat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }
}
/** Transform an indexed design slice into the engineering layer's world frame.
 * Keep its UVs, AO, normals and light emission on the game's pixel material. */
function bridgeGeometry(voxels: PixelVox, axis: "x" | "z", cx: number, deck: number, cz: number) {
  const geometry = buildVoxelGeometry(voxels);
  if (axis === "z") geometry.rotateY(-Math.PI / 2);
  return geometry.translate(cx, deck, cz);
}

export const maskTerrainFragment = `vec2 worksUV=(vWorksXZ+vec2(${(GRID_HALF * TILE_SIZE).toFixed(1)}))/${(GRID_SIZE * TILE_SIZE).toFixed(1)};
 if(all(greaterThanEqual(worksUV,vec2(0.0)))&&all(lessThan(worksUV,vec2(1.0)))&&texture2D(uWorksMask,worksUV).r>0.5) discard;`;
const terrainChunkSize = 4;
const terrainChunkKey = (gx: number, gz: number) =>
  tileKey(Math.floor(gx / terrainChunkSize), Math.floor(gz / terrainChunkSize));

type TerrainTile = { gx: number; gz: number; cell: TerrainCell; signature: string; patch?: VoxelTilePatch; gradedRoad: boolean };
const hasVoxelGround = (patch?: VoxelTilePatch) => Boolean(patch && (patch.beach?.length || Object.keys(patch.cols).length));
const previewableTerrain = (tile: TerrainTile) => hasVoxelGround(tile.patch) || !tile.cell.gateKind;

type SculptPoint = Pick<SculptTile, "gx" | "gz" | "key">;
type TerrainRange = { key: string; start: number; end: number };
type ChunkGround = { mesh: THREE.Mesh; material: THREE.Material; ranges: TerrainRange[] };
type TerrainChunk = {
  group: THREE.Group;
  ground: ChunkGround[];
};
type TerrainMask = { land: number; sea: number; alpha: number; packed?: Uint8Array };
type TerrainState = Pick<GameState, "infrastructure" | "terrainVersion" | "islandId">;
type TerrainChunkWork = {
  key: string;
  tiles: TerrainTile[];
  cursor: number;
  columnCursor: number;
  structures: Blocks;
  legacy: Blocks;
  terrainRanges: TerrainRange[];
  waterRanges: TerrainRange[];
  legacyRanges: TerrainRange[];
};
type TerrainUpdate = {
  state: TerrainState;
  version: number;
  beachLayout: string;
  tiles: Map<string, TerrainTile>;
  tilesByChunk: Map<string, TerrainTile[]>;
  keys: string[];
  cursor: number;
  chunk?: TerrainChunkWork;
  chunks: Map<string, TerrainChunk | null>;
  masks: Map<number, TerrainMask>;
};
type SculptPreview = {
  session: SculptSession;
  group: THREE.Group;
  held: boolean;
  tiles: Map<string, THREE.Group>;
  pending: Map<string, SculptPoint>;
  replaced: Map<string, Set<string>>;
  mask: Map<number, TerrainMask>;
};
const sculptFrameBudgetMs = 2;
const sculptTilesPerFrame = 6;
const terrainFrameBudgetMs = 3;
const terrainUnitsPerFrame = 6;

const sameTerrainTile = (old: TerrainTile | undefined, tile: TerrainTile) =>
  old && old.signature === tile.signature && old.patch === tile.patch && old.gradedRoad === tile.gradedRoad;

export class EngineeringView {
  readonly group = new THREE.Group();
  readonly preview = new THREE.Group();
  readonly mask: THREE.DataTexture;
  readonly oceanColumns = new OceanColumnMask();
  readonly waterUniforms: WaterSurfaceUniforms;
  private pixels = new Uint8Array(GRID_SIZE * GRID_SIZE * 4);
  private material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.87,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  private readonly waterMaterial: THREE.ShaderMaterial;
  private previewMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private stamp = "";
  private aqueductSelectionStamp = "";
  private terrainStamp = "";
  private beachLayout = "";
  private terrainVersion?: number;
  private terrainIslandId?: GameState["islandId"];
  private terrainTiles = new Map<string, TerrainTile>();
  private terrainUpdate?: TerrainUpdate;
  private terrainGroup = new THREE.Group();
  private terrainChunks = new Map<string, TerrainChunk>();
  private bridgeStamp = "";
  private bridgeMeshes = new Set<THREE.Object3D>();
  private moving = new Map<string, THREE.Mesh>();
  private lights = new Map<string, THREE.Mesh>();
  private weights = new Map<string, THREE.Mesh>();
  private streamMarks: THREE.InstancedMesh | null = null;
  private readonly flowTime = { value: 0 };
  /** Sculpted ground: the same look as the island, with its fine checker. Tops carry the slope of the land as their normal. */
  private terrainMaterial = this.material.clone();
  private readonly mesher: TerrainMesher;
  private readonly solidQuads = new QuadBuffer();
  private readonly waterQuads = new QuadBuffer();
  private readonly terrainQuads = new QuadBuffer();
  private readonly terrainWater = new QuadBuffer();
  /** Neighboring chunks share the column reads for one authoritative update. */
  private columnMemo = new Map<string, TileColumns>();
  /** The ground a gesture is shaping, drawn in place of the saved ground until the finger lifts. */
  private sculptPreview: SculptPreview | null = null;
  constructor(private readonly drawOceanWithWaves = false) {
    this.mesher = new TerrainMesher({top: VOXEL_EARTH, side: VOXEL_EARTH_SIDE}, drawOceanWithWaves, this.oceanColumns);
    this.terrainMaterial.flatShading = false;
    this.terrainMaterial.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec2 vWorksXZ;\nvarying float vVoxelTop;\n" +
        s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWorksXZ=(modelMatrix*vec4(position,1.)).xz;\nvVoxelTop=normal.y;");
      s.fragmentShader =
        "varying vec2 vWorksXZ;\nvarying float vVoxelTop;\n" +
        s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>" + CHECKER);
    };
    this.terrainGroup.name = "Edited terrain";
    this.group.add(this.terrainGroup);
    this.mask = new THREE.DataTexture(this.pixels, GRID_SIZE, GRID_SIZE);
    this.mask.magFilter = THREE.NearestFilter;
    this.mask.minFilter = THREE.NearestFilter;
    this.mask.needsUpdate = true;
    this.waterUniforms = {
      uTime: this.flowTime, uDaylight: { value: 1 }, uCoast: { value: null }, uBeachSurf: { value: null },
      uWorksMask: { value: this.mask }, uOceanColumnMask: { value: this.oceanColumns.texture },
    };
    this.waterMaterial = createWaterSurfaceMaterial(this.waterUniforms);
  }
  patchLand(mat: THREE.MeshStandardMaterial, voxelChecker = true) {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uWorksMask = { value: this.mask };
      s.vertexShader =
        "varying vec2 vWorksXZ;\nvarying float vVoxelTop;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWorksXZ=(modelMatrix*vec4(position,1.)).xz;\nvVoxelTop=normal.y;",
        );
      const checkerSnippet = voxelChecker ? CHECKER : "";
      s.fragmentShader =
        "varying vec2 vWorksXZ;\nvarying float vVoxelTop;\nuniform sampler2D uWorksMask;\n" +
        s.fragmentShader
          .replace(
            "#include <clipping_planes_fragment>",
            "#include <clipping_planes_fragment>\n" + maskTerrainFragment,
          )
          .replace("#include <color_fragment>", "#include <color_fragment>" + checkerSnippet);
    };
  }
  private clear(g: THREE.Group, preserve?: ReadonlySet<THREE.Object3D>) {
    for (const child of [...g.children]) {
      if (preserve?.has(child)) continue;
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      child.removeFromParent();
    }
  }
  private syncTerrain(state: GameState, defer: boolean) {
    const infra = state.infrastructure;
    const version = state.terrainVersion ?? 1;
    const coarseRoads = new Set<string>();
    if (infra?.voxels) for (const road of state.elements) {
      if (!road.roadGrade) continue;
      const key = tileKey(road.gx, road.gz);
      if (infra.cells[key] && !infra.voxels[key]) coarseRoads.add(key);
    }
    const stamp = [state.islandId, version, infra?.coastlineStamp ?? infra?.stamp ?? infra?.revision,
      ...coarseRoads].join("/");
    if ((!infra || infra.coastlineStamp !== undefined) && stamp === this.terrainStamp) {
      this.finishUnchangedTerrain(defer);
      return;
    }

    const beachLayout = infra?.beachTerraceLayout ?? "";
    const cells = Object.entries(infra?.cells ?? {});
    const changedIsland = this.terrainVersion !== undefined && state.islandId !== this.terrainIslandId;
    const mayDefer = defer && !changedIsland && version === this.terrainVersion;
    const queued = this.terrainUpdate;
    let sameTarget = queued && queued.tiles.size === cells.length && queued.version === version &&
      queued.state.islandId === state.islandId && queued.beachLayout === beachLayout;
    const dirty = new Set<string>();
    // Beach profiles and cliff skirts sample neighboring patches, including across chunk boundaries.
    const markAround = (gx: number, gz: number) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) dirty.add(terrainChunkKey(gx + dx, gz + dz));
    };
    const next = new Map<string, TerrainTile>();
    const tilesByChunk = new Map<string, TerrainTile[]>();
    for (const [key, cell] of cells) {
      const [gx, gz] = key.split(",").map(Number);
      const patch = infra?.voxels?.[key], signature = JSON.stringify(cell);
      const tile = { gx, gz, cell, signature, patch, gradedRoad: coarseRoads.has(key) };
      if (sameTarget && !sameTerrainTile(queued?.tiles.get(key), tile)) sameTarget = false;
      if (!sameTerrainTile(this.terrainTiles.get(key), tile) || changedIsland || version !== this.terrainVersion ||
          (patch?.beach?.length && beachLayout !== this.beachLayout)) markAround(gx, gz);
      next.set(key, tile);
      const chunkKey = terrainChunkKey(gx, gz);
      const tiles = tilesByChunk.get(chunkKey);
      if (tiles) tiles.push(tile);
      else tilesByChunk.set(chunkKey, [tile]);
    }
    this.terrainStamp = stamp;
    if (sameTarget) {
      this.finishUnchangedTerrain(defer);
      return;
    }

    const masks = new Map<number, TerrainMask>();
    for (const [key, { gx, gz }] of this.terrainTiles) {
      if (next.has(key)) continue;
      markAround(gx, gz);
      masks.set(cellIndex(gx, gz) * 4, {land: 0, sea: 0, alpha: 0});
    }
    this.discardTerrainUpdate();
    if (!mayDefer) this.endSculptPreview();
    // Individual cells and voxel patches are immutable. Capture their table membership as well,
    // so undo or a subsequent edit cannot change the neighbor reads for work already queued.
    const terrainState = mayDefer && infra ? {
      islandId: state.islandId, terrainVersion: version, infrastructure: {
        ...infra, cells: {...infra.cells}, voxels: infra.voxels && {...infra.voxels},
      },
    } : state;
    this.terrainUpdate = {state: terrainState, version, beachLayout, tiles: next, tilesByChunk,
      keys: [...dirty], cursor: 0, chunks: new Map(), masks};
    if (!mayDefer || !dirty.size) this.advanceTerrainWork(Infinity, Infinity);
  }

  private finishUnchangedTerrain(defer: boolean) {
    if (!defer && this.terrainUpdate) this.advanceTerrainWork(Infinity, Infinity);
    if (!this.terrainUpdate && this.sculptPreview?.held) this.endSculptPreview();
  }

  isTerrainSettled(): boolean {
    return !this.terrainUpdate && !this.sculptPreview?.held;
  }

  processTerrainWork(canPublish = true): void {
    if (this.terrainUpdate) this.advanceTerrainWork(performance.now() + terrainFrameBudgetMs, terrainUnitsPerFrame, canPublish);
  }

  private advanceTerrainWork(deadline: number, maxUnits: number, canPublish = true) {
    const update = this.terrainUpdate;
    if (!update) return;
    for (let unit = 0; unit < maxUnits && (!unit || performance.now() < deadline); unit++) {
      if (!update.chunk) {
        const key = update.keys[update.cursor];
        if (!key) break;
        update.cursor++;
        const tiles = update.tilesByChunk.get(key);
        if (!tiles) {
          update.chunks.set(key, null);
          continue;
        }
        this.terrainQuads.reset();
        this.terrainWater.reset();
        update.chunk = {key, tiles, cursor: 0, columnCursor: 0, structures: new Blocks(), legacy: new Blocks(),
          terrainRanges: [], waterRanges: [], legacyRanges: []};
      }
      const chunk = update.chunk;
      const tile = chunk.tiles[chunk.cursor];
      if (tile) {
        if (this.prepareTerrainNeighbor(update.state, chunk, tile)) continue;
        this.prepareTerrainTile(update, chunk, tile);
        chunk.cursor++;
        chunk.columnCursor = 0;
      } else {
        update.chunks.set(chunk.key, this.buildTerrainChunk(chunk));
        update.chunk = undefined;
      }
    }
    if (canPublish && !update.chunk && update.cursor >= update.keys.length) this.installTerrainUpdate(update);
  }

  private prepareTerrainNeighbor(state: TerrainState, chunk: TerrainChunkWork, tile: TerrainTile): boolean {
    if (!chunk.columnCursor && !hasVoxelGround(tile.patch)) return false;
    // A cold tile can need all eight neighbors for its slopes and water joins. Read at most
    // one uncached set of columns before checking the frame budget again.
    while (chunk.columnCursor < 9) {
      const neighbor = chunk.columnCursor++;
      const gx = tile.gx + neighbor % 3 - 1, gz = tile.gz + Math.floor(neighbor / 3) - 1;
      if (this.columnMemo.has(tileKey(gx, gz))) continue;
      this.columns(state, gx, gz);
      return true;
    }
    return false;
  }

  private prepareTerrainTile(update: TerrainUpdate, chunk: TerrainChunkWork, tile: TerrainTile) {
    const key = tileKey(tile.gx, tile.gz);
    const groundFrom = this.terrainQuads.vertexCount, waterFrom = this.terrainWater.vertexCount;
    const legacyFrom = chunk.legacy.positions.length / 3;
    const solid = hasVoxelGround(tile.patch) || tile.cell.gateKind ? chunk.structures : chunk.legacy;
    const oceanBits = new Uint8Array(VOXELS_PER_TILE ** 2 / 8);
    const sea = this.meshTerrainTile(update.state, tile, solid, oceanBits);
    update.masks.set(cellIndex(tile.gx, tile.gz) * 4, {land: 255, sea, alpha: 0,
      packed: sea === OCEAN_MASK_MIXED ? oceanBits : undefined});
    const groundTo = this.terrainQuads.vertexCount, waterTo = this.terrainWater.vertexCount;
    const legacyTo = chunk.legacy.positions.length / 3;
    if (groundTo > groundFrom) chunk.terrainRanges.push({key, start: groundFrom, end: groundTo});
    if (waterTo > waterFrom) chunk.waterRanges.push({key, start: waterFrom, end: waterTo});
    if (legacyTo > legacyFrom) chunk.legacyRanges.push({key, start: legacyFrom, end: legacyTo});
  }

  private buildTerrainChunk(work: TerrainChunkWork): TerrainChunk {
    const group = new THREE.Group();
    const ground: ChunkGround[] = [];
    const addGround = (mesh: THREE.Mesh | null, material: THREE.Material, ranges: TerrainRange[]) => {
      if (!mesh) return;
      mesh.userData.sculptGround = true;
      group.add(mesh);
      ground.push({mesh, material, ranges});
    };
    addGround(this.terrainQuads.mesh(this.terrainMaterial), this.terrainMaterial, work.terrainRanges);
    addGround(this.terrainWater.mesh(this.waterMaterial), this.waterMaterial, work.waterRanges);
    if (work.legacy.positions.length) addGround(work.legacy.mesh(this.terrainMaterial), this.terrainMaterial, work.legacyRanges);
    if (work.structures.positions.length) group.add(work.structures.mesh(this.terrainMaterial));
    return {group, ground};
  }

  private installTerrainUpdate(update: TerrainUpdate) {
    if (this.sculptPreview?.held) this.endSculptPreview();
    const preview = this.sculptPreview;
    for (const [key, replacement] of update.chunks) {
      const old = this.terrainChunks.get(key);
      if (old) {
        this.clear(old.group);
        old.group.removeFromParent();
        this.terrainChunks.delete(key);
      }
      if (!replacement) continue;
      this.terrainGroup.add(replacement.group);
      this.terrainChunks.set(key, replacement);
      if (preview?.replaced.has(key)) this.updatePreviewRanges(key, preview.replaced.get(key));
    }
    for (const [pixel, mask] of update.masks) {
      if (preview?.mask.has(pixel)) {
        // A newer stroke still owns the visible tile. Its cancellation now reveals this revision.
        preview.mask.set(pixel, mask);
      } else this.writeTerrainMask(pixel, mask);
    }
    if (update.masks.size) this.mask.needsUpdate = true;
    this.terrainTiles = update.tiles;
    this.terrainVersion = update.version;
    this.terrainIslandId = update.state.islandId;
    this.beachLayout = update.beachLayout;
    this.terrainUpdate = undefined;
    this.columnMemo.clear();
  }

  private writeTerrainMask(pixel: number, {land, sea, alpha, packed}: TerrainMask) {
    this.pixels[pixel] = land;
    this.pixels[pixel + 1] = sea;
    this.pixels[pixel + 3] = alpha;
    if (packed) {
      const [gx, gz] = cellFromIndex(pixel / 4);
      this.oceanColumns.restoreTile(gx, gz, packed);
    }
  }

  private discardTerrainUpdate() {
    for (const chunk of this.terrainUpdate?.chunks.values() ?? []) if (chunk) this.clear(chunk.group);
    this.terrainUpdate = undefined;
    this.columnMemo.clear();
  }

  private columns(state: TerrainState, gx: number, gz: number): TileColumns {
    const key = tileKey(gx, gz);
    let cols = this.columnMemo.get(key);
    if (!cols) this.columnMemo.set(key, (cols = readTileColumns(state, gx, gz)));
    return cols;
  }

  // ---------- Live sculpting preview ----------
  /** Keep every sculpt dab authoritative, then coalesce its visual work by tile. */
  previewSculpt(session: SculptSession, dirty: readonly SculptTile[]) {
    if (!dirty.length) return;
    if (this.sculptPreview && this.sculptPreview.session !== session) this.endSculptPreview();
    if (!this.sculptPreview) {
      const group = new THREE.Group();
      group.name = "Sculpt preview";
      this.group.add(group);
      this.sculptPreview = { session, group, held: false, tiles: new Map(), pending: new Map(), replaced: new Map(), mask: new Map() };
    }
    const preview = this.sculptPreview;
    for (const tile of dirty) preview.pending.set(tile.key, tile);
    for (const tile of dirty) {
      // Previously drawn neighbors share side faces and slope normals with this working tile.
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const gx = tile.gx + dx, gz = tile.gz + dz, key = tileKey(gx, gz);
        if (preview.pending.has(key)) continue;
        const saved = this.terrainTiles.get(key);
        if (preview.tiles.has(key) || saved && previewableTerrain(saved)) preview.pending.set(key, {gx, gz, key});
      }
    }
  }

  private drawSculptPreview() {
    const preview = this.sculptPreview;
    if (!preview?.pending.size) return;
    const deadline = performance.now() + sculptFrameBudgetMs;
    const { session } = preview;
    const heightAt = (vx: number, vz: number) => Math.round(session.heightAt(vx, vz) * 4) / 4;
    const tides = new Map<SculptTile, boolean>();
    const tidalRiver = (tile: SculptTile) => {
      if (!this.drawOceanWithWaves) return false;
      const cached = tides.get(tile);
      if (cached !== undefined) return cached;
      const cell = this.terrainTiles.get(tile.key)?.cell;
      const tidal = cell ? riverReachesTide(cell) : tile.w0.includes(2);
      tides.set(tile, tidal);
      return tidal;
    };
    const waterAt = (vx: number, vz: number) => {
      const tx = Math.floor(vx / VOXELS_PER_TILE), tz = Math.floor(vz / VOXELS_PER_TILE), tile = session.tile(tx, tz);
      if (!tile) return -Infinity;
      const i = (vz - tz * VOXELS_PER_TILE) * VOXELS_PER_TILE + (vx - tx * VOXELS_PER_TILE);
      return drawnColumnWater(tile, i, drawnColumnGround(tile.h[i], tile.f[i]), this.drawOceanWithWaves, tidalRiver(tile));
    };
    const spanAt = (vx: number, vz: number, out: Float32Array) => {
      const tx = Math.floor(vx / VOXELS_PER_TILE), tz = Math.floor(vz / VOXELS_PER_TILE), tile = session.tile(tx, tz);
      const i = (vz - tz * VOXELS_PER_TILE) * VOXELS_PER_TILE + (vx - tx * VOXELS_PER_TILE);
      out[0] = tile ? tile.ob[i] : 0;
      out[1] = tile ? tile.ot[i] : 0;
    };
    const chunks = new Set<string>();
    let installed = false;
    for (let units = 0; units < sculptTilesPerFrame && (units === 0 || performance.now() < deadline); units++) {
      const point = preview.pending.values().next().value;
      if (!point) break;
      preview.pending.delete(point.key);
      const tile = session.tile(point.gx, point.gz);
      if (!tile) continue;
      const pixel = cellIndex(tile.gx, tile.gz) * 4;
      if (!preview.mask.has(pixel)) {
        const land = this.pixels[pixel], sea = this.pixels[pixel + 1], alpha = this.pixels[pixel + 3];
        preview.mask.set(pixel, {land, sea, alpha,
          packed: sea === OCEAN_MASK_MIXED ? this.oceanColumns.readTile(tile.gx, tile.gz) : undefined});
        const key = terrainChunkKey(tile.gx, tile.gz);
        let replaced = preview.replaced.get(key);
        if (!replaced) preview.replaced.set(key, replaced = new Set());
        replaced.add(tile.key);
        chunks.add(key);
      }
      this.solidQuads.reset();
      this.waterQuads.reset();
      const sea = this.mesher.tile(tile, tile.h, tile.gx, tile.gz, heightAt, this.solidQuads, this.waterQuads,
        {spanAt, waterAt, tidalRiver: tidalRiver(tile)});
      const mesh = new THREE.Group();
      const ground = this.solidQuads.mesh(this.terrainMaterial), water = this.waterQuads.mesh(this.waterMaterial);
      if (ground) mesh.add(ground);
      if (water) mesh.add(water);
      const old = preview.tiles.get(tile.key);
      if (old) {
        this.clear(old);
        old.removeFromParent();
      }
      preview.group.add(mesh);
      preview.tiles.set(tile.key, mesh);
      this.pixels[pixel] = 255;
      this.pixels[pixel + 1] = sea;
      this.pixels[pixel + 3] = session.changedTiles.has(tile) ? 255 : 0;
      installed = true;
    }
    for (const chunk of chunks) this.updatePreviewRanges(chunk, preview.replaced.get(chunk));
    if (installed) this.mask.needsUpdate = true;
  }

  /** The working tile replaces its exact ranges. All other tiles still use the same batched mesh. */
  private updatePreviewRanges(key: string, replaced?: ReadonlySet<string>) {
    for (const {mesh, material, ranges} of this.terrainChunks.get(key)?.ground ?? []) {
      const geometry = mesh.geometry;
      geometry.clearGroups();
      if (!replaced) {
        mesh.material = material;
        mesh.visible = true;
        continue;
      }
      if (!Array.isArray(mesh.material)) mesh.material = [material];
      let start = 0, end = 0;
      for (const range of ranges) {
        if (replaced.has(range.key)) {
          if (end > start) geometry.addGroup(start, end - start, 0);
          start = end = range.end;
        } else end = range.end;
      }
      if (end > start) geometry.addGroup(start, end - start, 0);
      mesh.visible = geometry.groups.length > 0;
    }
  }

  /** Hold the last visible preview of an accepted edit until its authoritative geometry is installed. */
  endSculptPreview(holdForCommit = false) {
    const preview = this.sculptPreview;
    if (!preview) return;
    if (holdForCommit) {
      preview.held = true;
      preview.pending.clear();
      return;
    }
    this.sculptPreview = null;
    this.clear(preview.group);
    preview.group.removeFromParent();
    for (const key of preview.replaced.keys()) this.updatePreviewRanges(key);
    for (const [pixel, mask] of preview.mask) this.writeTerrainMask(pixel, mask);
    if (preview.mask.size) this.mask.needsUpdate = true;
  }
  private meshTerrainTile(state: TerrainState, { gx, gz, cell, patch, gradedRoad }: TerrainTile, solid: Blocks, oceanBits: Uint8Array): number {
    const x = gx * 4, z = gz * 4;
    const hasVoxels = hasVoxelGround(patch);
    const tidal = !hasVoxels && this.drawOceanWithWaves && sharesOceanSurface(cell);

    if (hasVoxels) {
      const cols = this.columns(state, gx, gz);
      const heightAt = (vx: number, vz: number) => {
        const tx = Math.floor(vx / VOXELS_PER_TILE), tz = Math.floor(vz / VOXELS_PER_TILE);
        return this.columns(state, tx, tz).y[(vz - tz * VOXELS_PER_TILE) * VOXELS_PER_TILE + (vx - tx * VOXELS_PER_TILE)];
      };
      const spanAt = (vx: number, vz: number, out: Float32Array) => {
        const tx = Math.floor(vx / VOXELS_PER_TILE), tz = Math.floor(vz / VOXELS_PER_TILE), near = this.columns(state, tx, tz);
        const i = (vz - tz * VOXELS_PER_TILE) * VOXELS_PER_TILE + (vx - tx * VOXELS_PER_TILE);
        out[0] = near.ob[i]; out[1] = near.ot[i];
      };
      const waterAt = (vx: number, vz: number) => {
        const tx = Math.floor(vx / VOXELS_PER_TILE), tz = Math.floor(vz / VOXELS_PER_TILE), near = this.columns(state, tx, tz);
        const i = (vz - tz * VOXELS_PER_TILE) * VOXELS_PER_TILE + (vx - tx * VOXELS_PER_TILE);
        const cell = state.infrastructure?.cells[tileKey(tx, tz)];
        return drawnColumnWater(near, i, drawnColumnGround(near.y[i], near.f[i]), this.drawOceanWithWaves,
          Boolean(cell && this.drawOceanWithWaves && riverReachesTide(cell)));
      };
      const tidalRiver = this.drawOceanWithWaves && riverReachesTide(cell);
      const oceanMask = this.mesher.tile(cols, cols.y, gx, gz, heightAt, this.terrainQuads, this.terrainWater,
        {spanAt, waterAt, tidalRiver, oceanBits});
      if (cell.depth > 0) {
        if (cell.gateKind) {
          const axis = cell.flowDir === 1 || cell.flowDir === 3;
          for (const offset of [-1, 1]) {
            solid.box(
              x + (axis ? 0.85 : 2 + offset * 1.6),
              cell.waterLevel - 0.3,
              z + (axis ? 2 + offset * 1.6 : 0.85),
              axis ? 2.3 : 0.4,
              1.3,
              axis ? 0.4 : 2.3,
              0x807b69,
            );
          }
          if (cell.gateKind === "dam") {
            const [dx, dz] = DIRECTIONS[cell.flowDir ?? 2];
            const upstream = getTerrainCell(state, gx - dx, gz - dz);
            const h = Math.max(0.8, cell.gateHead ?? 1),
              crest = cell.waterLevel + h + 0.24;
            const along = (a: number, y: number, b: number, len: number, high: number, w: number, col: number) =>
              solid.box(x + 2 + (axis ? a : b), y, z + 2 + (axis ? b : a), axis ? len : w, high, axis ? w : len, col);
            for (const side of [-1, 1]) {
              const b = side * 1.48;
              along(-0.58, cell.elevation, b - 0.34, 1.16, crest - cell.elevation + 0.06, 0.68, 0x918e7e);
              along(-0.68, crest, b - 0.43, 1.36, 0.24, 0.86, 0xaaa38f);
              along(-0.24, crest + 0.22, b - 0.17, 0.49, 0.45, 0.34, 0x637879);
            }
            along(-0.22, crest, -1.94, 0.44, 0.22, 3.88, 0x8b7960);
            for (const b of [-1.75, -1, -0.22, 0.55, 1.35, 1.8])
              along(-0.18, crest + 0.22, b, 0.065, 0.35, 0.065, 0x596461);
            along(-0.18, crest + 0.54, -1.8, 0.07, 0.07, 3.64, 0x697772);
            if (cell.gate === "closed") {
              along(-0.16, cell.elevation, -1.2, 0.32, Math.max(0.3, crest - cell.elevation - 0.28), 2.4, 0x657b7a);
              for (let gy = cell.elevation + 0.32; gy < crest - 0.4; gy += 0.45)
                along(-0.22, gy, -1.2, 0.44, 0.07, 2.4, 0xaab4a3);
              if (upstream.waterLevel > cell.waterLevel + 0.25) {
                const sign = dx || dz;
                for (const off of [-0.77, 0.59]) {
                  for (let j = 0; j < 5; j++)
                    along(
                      sign * (0.23 + j * 0.1),
                      cell.waterLevel + 0.03 + (4 - j) * 0.13,
                      off,
                      0.23,
                      0.2,
                      0.33,
                      j % 2 ? 0x8ed2cc : 0xb7e6da,
                    );
                }
              }
            }
          } else if (cell.gate === "closed") {
            solid.box(
              x + (axis ? 1.9 : 0.2),
              cell.waterLevel - 0.45,
              z + (axis ? 0.2 : 1.9),
              axis ? 0.25 : 3.6,
              0.95,
              axis ? 3.6 : 0.25,
              0x704e35,
            );
          } else {
            for (const off of [0.35, 3.25])
              solid.box(
                x + (axis ? 1 : off),
                cell.waterLevel - 0.25,
                z + (axis ? off : 1),
                axis ? 1.9 : 0.22,
                0.7,
                axis ? 0.22 : 1.9,
                0x947444,
              );
          }
        }
      }
      return oceanMask;
    }

    // Each edited cell owns its ground. Untouched coast retains the original island mesh.
    const dry = !cell.depth,
      base = cell.elevation;
    const neighbors = DIRECTIONS.map(([dx, dz]) => getTerrainCell(state, gx + dx, gz + dz));
    const rugged = cell.form === "bank" && (cell.material === "rock" || cell.material === "snow");
    const inset = cell.form === "canal" ? 0.18 : rugged ? 1.48 : 0.65;
    const coords = [0, inset, 4 - inset, 4];
    const heights = Array.from({ length: 4 }, (_, iz) =>
      Array.from({ length: 4 }, (_, ix) => {
        const dx = ix === 0 ? -1 : ix === 3 ? 1 : 0,
          dz = iz === 0 ? -1 : iz === 3 ? 1 : 0;
        if (!dx && !dz) {
          return rugged ? base + 0.26 * Math.sin(gx * 4.31 + gz * 9.75 + ix * 2.33 + iz * 1.8) : base;
        }
        let total = base,
          count = 1;
        for (const [ox, oz] of [
          [dx, 0],
          [0, dz],
          [dx, dz],
        ])
          if (ox || oz) {
            const key = tileKey(gx + ox, gz + oz);
            const nb = state.infrastructure?.cells[key];
            // The voxel bank already has a vertical face down to this roadbed.
            // Its tile-wide average can be higher than the cut below the road mouth.
            if (gradedRoad && dry && nb && nb.elevation > base && hasVoxelGround(state.infrastructure?.voxels?.[key])) return base;
            if (!nb) return naturalElevation(x + coords[ix], z + coords[iz], state.terrainVersion);
            total += nb.elevation;
            count++;
          }
        return total / count;
      }),
    );
    for (let rz = 0; rz < 3; rz++)
      for (let rx = 0; rx < 3; rx++) {
        // Match the natural seabed cutoff so a dredged tile cannot tint the waves at its outer edge.
        if (
          tidal &&
          Math.max(heights[rz][rx], heights[rz + 1][rx], heights[rz][rx + 1], heights[rz + 1][rx + 1]) < -2
        )
          continue;
        const vert = (i: number, j: number) => [x + coords[i], heights[j][i], z + coords[j]];
        const rockFace = heights[rz][rx] + heights[rz + 1][rx + 1];
        const rockPalette = [0x918777, 0x978d7a, 0xa39983, 0x8e8c7e];
        const color = rugged
          ? rockFace > 13
            ? (rx + rz) % 3 === 0
              ? 0xcdd4ca
              : 0xe0e2d6
            : rockFace < 3.6
              ? 0x8a9b6e
              : rockPalette[Math.abs(gx * 7 + gz * 3 + rx + rz * 2) % 4]
          : dry || (rx === 1 && rz === 1)
            ? earth[cell.material]
            : 0xc1a378;
        solid.face(vert(rx, rz), vert(rx, rz + 1), vert(rx + 1, rz + 1), vert(rx + 1, rz), color);
      }
    const corners = [
      [x, z],
      [x + 4, z],
      [x + 4, z + 4],
      [x, z + 4],
    ];
    for (let side = 0; side < 4; side++) {
      if (!cell.depth || neighbors[side].depth > 0) continue;
      const [dx, dz] = DIRECTIONS[side],
        a = corners[side],
        b = corners[(side + 1) % 4];
      const local = (along: number, inset: number, y: number) => [
        a[0] + (b[0] - a[0]) * along - dx * inset,
        y,
        a[1] + (b[1] - a[1]) * along - dz * inset,
      ];
      if (cell.form === "canal") {
        for (let n = 0; n < 8; n++) {
          const width = 0.117,
            y = cell.waterLevel,
            shade = n % 3 === 0 ? 0x9c846c : 0xaf967b;
          solid.face(
            local(n / 8, 0.08, y - 0.4),
            local(n / 8 + width, 0.08, y - 0.4),
            local(n / 8 + width, 0.08, y + 0.18),
            local(n / 8, 0.08, y + 0.18),
            shade,
          );
          solid.face(
            local(n / 8, -0.07, y + 0.19),
            local(n / 8 + width, -0.07, y + 0.19),
            local(n / 8 + width, 0.11, y + 0.19),
            local(n / 8, 0.11, y + 0.19),
            0xd7c09d,
          );
        }
        if ((gx + gz + side) % 3 === 0) {
          const [ax, ay, az] = local(0.42, 0, cell.waterLevel + 0.2);
          solid.box(ax - 0.08, ay, az - 0.08, 0.16, 0.28, 0.16, 0x4d5550);
        }
      }
    }
    const naturalWater = cell.depth > WATER_SURFACE_MIN_DEPTH && cell.form !== "canal";
    const canyon = cell.form === "canyon";
    if (naturalWater || canyon) {
      // Clip exposed corners inside the owning tile. Shared wet edges stay open from bank to bank.
      const exposed = neighbors.map((n) =>
        canyon ? n.form !== "canyon" && n.elevation > base + 0.1 : n.depth === 0,
      );
      const level = naturalWater ? cell.waterLevel : base + 0.02;
      const center = [x + 2, level, z + 2];
      const boundary: { outer: number[]; edge: number[]; hasBank: boolean }[] = [];
      for (let j = 0; j < 4; j++) {
        const prev = (j + 3) % 4;
        const [vx, vz] = corners[j],
          [pnx, pnz] = DIRECTIONS[prev],
          [nx, nz] = DIRECTIONS[j];
        // The shared vertex supplies the same offset on either side of a tile seam.
        const wave = 0.5 + 0.5 * Math.sin(vx * 0.77 + vz * 0.51),
          lip = 0.14 + 0.16 * wave,
          cut = (canyon ? 0.95 : 0.72) + wave * 0.45;
        const cornerBank = Math.max(level + 0.025, heights[j >= 2 ? 3 : 0][j === 1 || j === 2 ? 3 : 0]);
        const add = (dx: number, dz: number, hasBank = exposed[j]) =>
          boundary.push({ outer: [vx, cornerBank + 0.01, vz], edge: [vx + dx, level, vz + dz], hasBank });
        if (exposed[prev] && exposed[j]) {
          add(-pnx * lip - nx * cut, -pnz * lip - nz * cut);
          add(-pnx * cut - nx * lip, -pnz * cut - nz * lip);
        } else
          add(
            -(exposed[prev] ? pnx * lip : 0) - (exposed[j] ? nx * lip : 0),
            -(exposed[prev] ? pnz * lip : 0) - (exposed[j] ? nz * lip : 0),
          );
        if (exposed[j]) {
          const end = corners[(j + 1) % 4],
            mx = (vx + end[0]) / 2,
            mz = (vz + end[1]) / 2;
          const shift =
            (canyon ? 0.29 : 0.16) + (0.5 + 0.5 * Math.sin(mx * 0.46 + mz * 0.84)) * (canyon ? 0.5 : 0.27);
          boundary.push({
            outer: [mx, Math.max(level + 0.03, neighbors[j].elevation) + 0.008, mz],
            edge: [mx - nx * shift, level, mz - nz * shift],
            hasBank: true,
          });
        }
      }
      const beach = canyon ? [0xab9277, 0xb49e83, 0xa98d72] : [0xc6b57e, 0xcab98f, 0xb6ab7b];
      for (let j = 0; j < boundary.length; j++) {
        const a = boundary[j],
          b = boundary[(j + 1) % boundary.length];
        if (naturalWater && !tidal)
          this.terrainWater.waterSurface(level, center[0], center[2], b.edge[0], b.edge[2], a.edge[0], a.edge[2], center[0], center[2]);
        if (!a.hasBank) continue;
        const band = (v: { outer: number[]; edge: number[] }) =>
          v.outer.map((coord, n) => v.edge[n] + (coord - v.edge[n]) * 0.45);
        const am = band(a),
          bm = band(b);
        solid.face(a.outer, b.outer, bm, am, beach[Math.abs(gx + gz + j) % 3]);
        solid.face(am, bm, b.edge, a.edge, canyon ? 0x9a8271 : 0x9fbea7);
      }
    }
    if (cell.depth) {
      if (cell.form === "canal" && cell.depth > WATER_SURFACE_MIN_DEPTH && !tidal)
        this.terrainWater.waterSurface(cell.waterLevel, x, z, x, z + 4, x + 4, z + 4, x + 4, z);
      if (cell.gateKind) {
        const axis = cell.flowDir === 1 || cell.flowDir === 3;
        for (const offset of [-1, 1]) {
          solid.box(
            x + (axis ? 0.85 : 2 + offset * 1.6),
            cell.waterLevel - 0.3,
            z + (axis ? 2 + offset * 1.6 : 0.85),
            axis ? 2.3 : 0.4,
            1.3,
            axis ? 0.4 : 2.3,
            0x807b69,
          );
        }
        if (cell.gateKind === "dam") {
          const [dx, dz] = DIRECTIONS[cell.flowDir ?? 2];
          const upstream = getTerrainCell(state, gx - dx, gz - dz);
          const h = Math.max(0.8, cell.gateHead ?? 1),
            crest = cell.waterLevel + h + 0.24;
          const along = (a: number, y: number, b: number, len: number, high: number, w: number, col: number) =>
            solid.box(x + 2 + (axis ? a : b), y, z + 2 + (axis ? b : a), axis ? len : w, high, axis ? w : len, col);
          // A concrete intake, a transverse service gantry and a gate on each bank.
          for (const side of [-1, 1]) {
            const b = side * 1.48;
            along(-0.58, cell.elevation, b - 0.34, 1.16, crest - cell.elevation + 0.06, 0.68, 0x918e7e);
            along(-0.68, crest, b - 0.43, 1.36, 0.24, 0.86, 0xaaa38f);
            along(-0.24, crest + 0.22, b - 0.17, 0.49, 0.45, 0.34, 0x637879);
          }
          along(-0.22, crest, -1.94, 0.44, 0.22, 3.88, 0x8b7960);
          for (const b of [-1.75, -1, -0.22, 0.55, 1.35, 1.8])
            along(-0.18, crest + 0.22, b, 0.065, 0.35, 0.065, 0x596461);
          along(-0.18, crest + 0.54, -1.8, 0.07, 0.07, 3.64, 0x697772);
          if (cell.gate === "closed") {
            along(-0.16, cell.elevation, -1.2, 0.32, Math.max(0.3, crest - cell.elevation - 0.28), 2.4, 0x657b7a);
            for (let y = cell.elevation + 0.32; y < crest - 0.4; y += 0.45)
              along(-0.22, y, -1.2, 0.44, 0.07, 2.4, 0xaab4a3);
            if (upstream.waterLevel > cell.waterLevel + 0.25) {
              const sign = dx || dz;
              for (const off of [-0.77, 0.59]) {
                for (let j = 0; j < 5; j++)
                  along(
                    sign * (0.23 + j * 0.1),
                    cell.waterLevel + 0.03 + (4 - j) * 0.13,
                    off,
                    0.23,
                    0.2,
                    0.33,
                    j % 2 ? 0x8ed2cc : 0xb7e6da,
                  );
              }
            }
          }
        } else if (cell.gate === "closed") {
          solid.box(
            x + (axis ? 1.9 : 0.2),
            cell.waterLevel - 0.45,
            z + (axis ? 0.2 : 1.9),
            axis ? 0.25 : 3.6,
            0.95,
            axis ? 3.6 : 0.25,
            0x704e35,
          );
        } else
          for (const off of [0.35, 3.25])
            solid.box(
              x + (axis ? 1 : off),
              cell.waterLevel - 0.25,
              z + (axis ? off : 1),
              axis ? 1.9 : 0.22,
              0.7,
              axis ? 0.22 : 1.9,
              0x947444,
            );
      }
    }
    return tidal ? 0 : 255;
  }
  sync(state: GameState, era:EraKey="original", deferTerrain = false) {
    const materials=era!=="original" ? productionPeriod(era).materials.map(color=>Number.parseInt(color.slice(1),16)) : [];
    const [masonry,,signal]=materials;
    const infra = state.infrastructure;
    this.syncTerrain(state, deferTerrain);
    const stamp = [state.islandId, era].join("|") + "|" +
      (state.terrainVersion ?? 1) +
      "|" +
      (infra?.stamp ?? infra?.revision ?? 0) +
      "|" +
      Object.keys(infra?.cells ?? {}).length +
      "|" +
      Object.keys(infra?.voxels ?? {}).length +
      "|" +
      state.elements.map((e) => [e.id, e.defId, e.gx, e.gz, e.level, e.variant, e.disrepair, e.onFire, e.roadAxis, e.roadGrade && JSON.stringify(e.roadGrade)].join("/")).join(";") +
      "|" +
      state.weather +
      "|" +
      Number(state.metrics.powerSupply > 0 && state.metrics.powerSupply >= state.metrics.powerDemand) +
      "|" +
      Object.entries(infra?.storage ?? {})
        .map(([id, v]) => id + Number(v > 0))
        .join(",");
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    const keep = new Set([this.terrainGroup, ...this.bridgeMeshes]);
    if (this.sculptPreview) keep.add(this.sculptPreview.group);
    this.clear(this.group, keep);
    this.syncBridges(state, era, masonry, signal);
    const currents: { x: number; y: number; z: number; dx: number; dz: number; phase: number; drop?: number; grade?: number }[] = [];
    if (this.streamMarks) {
      (this.streamMarks.material as THREE.Material).dispose();
      this.streamMarks.dispose();
    }
    this.streamMarks = null;
    for (const m of this.lights.values()) (m.material as THREE.Material).dispose();
    this.lights.clear();
    if (!infra) return;
    const solid = new Blocks();
    const hydro = hydraulics(state);
    for (const k of hydro.channels.keys()) {
      const cell = infra.cells[k];
      if (!cell?.depth || cell.flowDir === undefined) continue;
      const [gx, gz] = k.split(",").map(Number), [dx, dz] = DIRECTIONS[cell.flowDir];
      currents.push({
        x: gx * 4 + 2 - dx * 0.9 + dz * 0.34,
        y: cell.waterLevel + 0.035,
        z: gz * 4 + 2 - dz * 0.9 + dx * 0.34,
        dx, dz, phase: (gx * 7 + gz * 5) * 0.14,
      });
    }
    const ducts = Object.entries(infra.conduits);
    const roadOccupancy = ducts.length ? buildOccupancyMap(state.elements) : undefined;
    for (const [k, duct] of ducts) {
      const [gx, gz] = k.split(",").map(Number),
        cx = gx * 4 + 2,
        cz = gz * 4 + 2,
        h = duct.height,
        r = hydro.runs.get(k)!;
      const bay = aqueductBayAt(state, gx, gz, era, r.filled, roadOccupancy)!;
      buildAqueductBay(solid, bay);
      for (let side = 0; side < 4; side++) {
        const [dx, dz] = DIRECTIONS[side];
        if ((r.downstream ?? 0) & (1 << side)) {
          const grade = ((bay.heights[side] ?? h) - h) / 4;
          currents.push({ x: cx, y: h + 0.10, z: cz, dx, dz, grade, phase: (gx * 3 + gz * 5) * 0.21 });
        }
        const feed = r.inlet === side,
          delivery = Boolean(((r.deliveries ?? 0) | (r.waterOutlets ?? 0)) & (1 << side));
        if (!feed && !delivery) continue;
        // Intake and drop pipe reach the receiving edge so water visibly enters the actual site.
        const sample = getTerrainCell(state, gx + dx, gz + dz),
          bottom = (sample.depth ? sample.waterLevel : sample.elevation) + 0.06;
        const reach = feed || (r.waterOutlets ?? 0) & (1 << side) ? 2.55 : 2.1,
          tx = cx + dx * reach,
          tz = cz + dz * reach;
        const metal = feed ? 0x587878 : 0x9d7958;
        solid.box(
          Math.min(cx, tx) - 0.15,
          h - 0.13,
          Math.min(cz, tz) - 0.15,
          Math.abs(tx - cx) + 0.3,
          0.25,
          Math.abs(tz - cz) + 0.3,
          metal,
        );
        solid.box(tx - 0.16, Math.min(bottom, h), tz - 0.16, 0.32, Math.max(0.25, Math.abs(h - bottom)), 0.32, metal);
        if (feed && sample.form === "bank" && sample.elevation > 2.8) {
          solid.box(tx - 0.48, bottom - 0.12, tz - 0.48, 0.96, 0.2, 0.96, 0x958675);
          solid.box(tx - 0.31, bottom + 0.08, tz - 0.31, 0.62, 0.09, 0.62, 0x74c7cd);
        }
        solid.box(tx - 0.23, bottom, tz - 0.23, 0.46, 0.25, 0.46, feed ? 0x637b74 : 0xaf9a72);
        for (let d = 0.7; d < reach; d += 0.66)
          solid.box(cx + dx * d - 0.19, h - 0.17, cz + dz * d - 0.19, 0.38, 0.32, 0.38, 0xd5af79);
        if (delivery) {
          solid.box(tx - 0.4, bottom - 0.055, tz - 0.4, 0.8, 0.08, 0.8, 0x83c6ca);
          solid.box(tx - 0.18, bottom + 0.015, tz - 0.18, 0.36, 0.13, 0.36, 0x9cd6d1);
        }
      }
      if (r.spill) {
        const [dx, dz] = r.spillSide === undefined ? [0, 0] : DIRECTIONS[r.spillSide];
        const exact = typeof duct.discharge === "object" && duct.discharge?.kind === "spill";
        const ground = getTerrainCell(state, gx + (exact ? dx : 0), gz + (exact ? dz : 0));
        const reach = exact ? 2.55 : 0.77;
        const x = cx + dx * reach,
          z = cz + dz * reach,
          bottom = ground.depth ? ground.waterLevel : ground.elevation;
        solid.box(
          Math.min(cx, x) - 0.12,
          h - 0.1,
          Math.min(cz, z) - 0.12,
          Math.abs(cx - x) + 0.25,
          0.18,
          Math.abs(cz - z) + 0.25,
          0x75c9d7,
        );
        solid.box(x - 0.14, bottom, z - 0.14, 0.28, Math.max(0.1, h - bottom), 0.28, 0x86d5df);
        const drop = h - bottom - 0.24;
        if (drop > 0.3) {
          currents.push({ x: x + dx * 0.145, y: h - 0.12, z: z + dz * 0.145, dx, dz, phase: gx * 0.37 + gz * 0.23, drop });
        }
        solid.box(x - 0.4, bottom + 0.02, z - 0.4, 0.8, 0.08, 0.8, 0xc3e9e4);
      }
    }
    const controlledStreets=Object.entries(infra.streets);
    const occupancy=controlledStreets.length?buildOccupancyMap(state.elements):undefined;
    for (const [k, control] of controlledStreets) {
      const [gx, gz] = k.split(",").map(Number),
        x = gx * 4,
        z = gz * 4,
        y = getTerrainCell(state, gx, gz).elevation + 0.045;
      const hway = Boolean(infra.spans[k]);
      const yRoad = hway ? infra.spans[k].deck + 0.04 : y;
      const road=occupancy?.get(k);
      if (!road || !occupancy) continue;
      const arms=getNetworkConnMask(state.elements,road,occupancy,state)&15;
      const alongX =
        control.axis !== undefined
          ? control.axis === "x"
          : Boolean(arms&10);
      if (control.lanes > 2)
        for (let n = 1; n < control.lanes; n++) {
          const normal = 0.25 + (3.5 * n) / control.lanes;
          for (const a of [0.4, 2.65]) {
            const side = a < 2 ? -1 : 1,
              other = infra.streets[tileKey(gx + (alongX ? side : 0), gz + (alongX ? 0 : side))];
            const direction=alongX?(side<0?3:1):(side<0?0:2);
            // An entrance tapers to its own paving; through-lane dashes end at the carriageway.
            if (!(arms & (1<<direction))) continue;
            const neighbor=occupancy.get(tileKey(gx+(alongX?side:0),gz+(alongX?0:side)));
            const lanes = other?.lanes ?? (neighbor?.defId === "freeways" ? 6 : neighbor?.defId === "highways" ? 4 : 2);
            const merge =
              lanes < control.lanes ? 0.25 + (3.5 * Math.round((n * lanes) / control.lanes)) / lanes : normal;
            const offset = (u: number) => normal + (merge - normal) * Math.abs(u - 2) * 0.5;
            const vertex = (u: number, edge: number) => [
              x + (alongX ? u : offset(u) + edge),
              yRoad + 0.04,
              z + (alongX ? offset(u) + edge : u),
            ];
            solid.face(
              vertex(a, -0.034),
              vertex(a, 0.034),
              vertex(a + 0.72, 0.034),
              vertex(a + 0.72, -0.034),
              0xf0e6c2,
            );
          }
        }
      if (control.signal === "yield") continue;
      for (const off of [0.35, 3.5]) {
        solid.box(x + off, yRoad, z + 0.3, 0.1, 1.3, 0.1, 0x374a50);
        solid.box(x + off - 0.1, yRoad + 1, z + 0.2, 0.3, 0.42, 0.24, 0x26343b);
      }
      const lamp = new Blocks();
      lamp.box(x + 0.27, yRoad + 1.15, z + 0.45, 0.19, 0.18, 0.05, 0xffffff);
      const mesh = lamp.mesh(new THREE.MeshBasicMaterial({ color: 0x47db76 }));
      this.lights.set(k, mesh);
      this.group.add(mesh);
    }
    if (currents.length) {
      const geometry = new THREE.BoxGeometry(0.26, 0.032, 0.1);
      const color = new THREE.MeshBasicMaterial({ color: 0xafe2e4 });
      const paths = new Float32Array(currents.length * 3);
      this.streamMarks = new THREE.InstancedMesh(geometry, color, currents.length);
      this.streamMarks.name = "Water current highlights";
      const matrix = new THREE.Matrix4();
      const forward = new THREE.Vector3(1, 0, 0), direction = new THREE.Vector3();
      const rotation = new THREE.Quaternion();
      currents.forEach((p, index) => {
        if (p.drop) matrix.makeRotationZ(-Math.PI / 2);
        else matrix.makeRotationFromQuaternion(rotation.setFromUnitVectors(forward, direction.set(p.dx, p.grade ?? 0, p.dz).normalize()));
        matrix.setPosition(p.x, p.y, p.z);
        this.streamMarks!.setMatrixAt(index, matrix);
        paths.set([p.phase, p.drop ?? 1.8, p.drop ? 3.4 / p.drop : 0.6], index * 3);
      });
      geometry.setAttribute("flowPath", new THREE.InstancedBufferAttribute(paths, 3));
      color.onBeforeCompile = (shader) => {
        shader.uniforms.uFlowTime = this.flowTime;
        shader.vertexShader = shader.vertexShader.replace("#include <common>",
          "#include <common>\nuniform float uFlowTime;\nattribute vec3 flowPath;").replace("#include <begin_vertex>", `
          #include <begin_vertex>
          float travel = fract(uFlowTime * flowPath.z + flowPath.x);
          transformed *= smoothstep(0.0, 0.13, travel) * (1.0 - smoothstep(0.84, 1.0, travel));
          transformed.x += travel * flowPath.y;
        `);
      };
      this.streamMarks.frustumCulled = false;
      this.group.add(this.streamMarks);
    }
    if (solid.positions.length) this.group.add(solid.mesh(this.material));
  }
  private syncBridges(state: GameState, era: EraKey, masonry: number, signal: number) {
    const spans = Object.entries(state.infrastructure?.spans ?? {});
    const profiles = bridgeRunProfiles(state);
    const beds = new Map<string, number>();
    const geometry = spans.map(([key, span]) => {
      const [gx, gz] = key.split(",").map(Number);
      const bed = getTerrainCell(state, gx, gz).elevation;
      beds.set(key, bed);
      const { lift: _lift, requestedAt: _requested, clearDelay: _delay, ...dimensions } = span;
      return [key, dimensions, bed, profiles.get(key)];
    });
    const stamp = JSON.stringify([era, geometry]);
    if (stamp === this.bridgeStamp) return;
    this.bridgeStamp = stamp;
    for (const mesh of this.bridgeMeshes) {
      mesh.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      mesh.removeFromParent();
    }
    this.bridgeMeshes.clear();
    this.moving.clear();
    this.weights.clear();
    const add = (mesh: THREE.Mesh) => {
      this.bridgeMeshes.add(mesh);
      this.group.add(mesh);
    };
    const solid = new Blocks();
    const roman = era !== "original", forum = era === "rome-forum";
    const fixedRuns = new Map<BridgeRunProfile, THREE.BufferGeometry[]>();
    const bridgeMaterial = getPixelVoxelMaterial();
    for (const [k, s] of spans) {
      if (s.run.startsWith("junction-")) continue;
      const [gx, gz] = k.split(",").map(Number),
        cx = gx * 4 + 2,
        cz = gz * 4 + 2;
      const g = s.shape === "lift" && !s.end ? new Blocks() : solid;
      let movingTrim: THREE.Mesh | undefined;
      const along = (
        target: Blocks,
        a: number,
        y: number,
        b: number,
        len: number,
        height: number,
        width: number,
        color: number,
      ) =>
        target.box(
          cx + (s.axis === "x" ? a : b),
          y,
          cz + (s.axis === "x" ? b : a),
          s.axis === "x" ? len : width,
          height,
          s.axis === "x" ? width : len,
          color,
        );
      const width = bridgeDeckWidth(s);
      const u = s.axis === "x" ? gx : gz;
      const ramps = s.end ? [-1, 1].map(offset => profiles.get(s.axis === "x" ? tileKey(gx + offset, gz) : tileKey(gx, gz + offset))) : [];
      const archRamp = ramps.find(run => run?.family === "masonry" && (run.lo === u + 1 || run.lo + run.length === u));
      const rampStone = archRamp ? stoneBridgeMaterials[archRamp.variant] : undefined;
      for (let n = 0; n < 8; n++) {
        const t = s.direction < 0 ? 1 - (n + 0.5) / 8 : (n + 0.5) / 8,
          y = s.startHeight + (s.endHeight - s.startHeight) * t;
        if(!s.ramp||s.mode==="foot")along(
          g,
          -2 + n * 0.5,
          y - 0.24,
          -width / 2,
          0.51,
          0.24,
          width,
          roman ? (forum ? 0xd6c5a3 : masonry) : s.mode === "foot" ? (n % 3 === 0 ? 0xc4aa86 : 0xd0bb99) : 0x535c61,
        );
        if (roman && !s.end && n % 4 === 0) {
          for (const side of [-1,1]) {
            const b=side*(width/2-.14);
            along(g,-2+n*.5,y+.03,b-.09,.18,.53,.18,forum?0xcebd98:signal);
            along(g,-2+n*.5-.04,y+.56,b-.14,.27,.10,.28,0xe3cba3);
          }
        }
        if (s.mode === "rail") {
          along(g,-1.99+n*.5,y+.005,-.86,.15,.06,1.72,s.railType==="elevated"?0xb1b6af:0x755b47);
          along(g, -2 + n * 0.5, y + 0.01, -0.62, 0.51, 0.08, 0.1, 0xaeb8bb);
          along(g, -2 + n * 0.5, y + 0.01, 0.52, 0.51, 0.08, 0.1, 0xaeb8bb);
        } else if (s.mode !== "foot" && n % 4 < 2) along(g, -2 + n * 0.5, y + 0.01, -0.045, 0.5, 0.025, 0.09, 0xe6cb74);
        if ((s.mode === "highway" || s.mode === "freeway") && n % 4 < 2) {
          for (const side of [-1, 1])
            for (let lane = 1; lane < (s.mode === "freeway" ? 3 : 2); lane++)
              along(
                g,
                -2 + n * 0.5,
                y + 0.015,
                (side * width * 0.5 * lane) / (s.mode === "freeway" ? 3 : 2),
                0.5,
                0.025,
                0.045,
                0xe9e3d1,
              );
        }
        if (s.end) {
          // The rail follows the stored grade while its rectangular steps meet the span trim.
          const half = Math.ceil(width / (2 * VOXEL_PITCH)) * VOXEL_PITCH;
          for (const z of [-half, half - VOXEL_PITCH]) {
            if (rampStone) {
              along(g, -2 + n * 0.5, y, z, 0.5, VOXEL_PITCH, VOXEL_PITCH, Number.parseInt(rampStone.wall.slice(1), 16));
              if (archRamp!.tier >= 4) along(g, -2 + n * 0.5, y + VOXEL_PITCH, z, 0.5, VOXEL_PITCH, VOXEL_PITCH, Number.parseInt(rampStone.ring.slice(1), 16));
            } else {
              along(g, -2 + n * 0.5, y + VOXEL_PITCH, z, 0.5, VOXEL_PITCH, VOXEL_PITCH, s.shape === "arch" ? 0xCEB995 : 0x8D9A99);
              if (n % 4 === 0) along(g, -2 + n * 0.5, y, z, VOXEL_PITCH, VOXEL_PITCH, VOXEL_PITCH, 0x758686);
            }
          }
        }
      }
      const run = profiles.get(k);
      if (run) {
        const index = (s.axis === "x" ? gx : gz) - run.lo;
        const bed = beds.get(k)!;
        const bay = buildBridgeBay(run, index, width, bed - s.deck);
        const geometry = (v: PixelVox) => bridgeGeometry(v, s.axis, cx, s.deck, cz);
        const slices = fixedRuns.get(run);
        if (slices) slices.push(geometry(bay.fixed));
        else fixedRuns.set(run, [geometry(bay.fixed)]);
        if (bay.moving.size) movingTrim = new THREE.Mesh(geometry(bay.moving), bridgeMaterial);
        if (bay.weights.size) {
          const weights = new THREE.Mesh(geometry(bay.weights), bridgeMaterial);
          weights.name = "Lift counterweight " + k;
          add(weights);
          this.weights.set(k, weights);
        }
      }
      if(s.ramp && s.mode!=="foot"){
        const a=s.direction<0?s.endHeight:s.startHeight,b=s.direction<0?s.startHeight:s.endHeight;
        const point=(u:number,v:number,h:number)=>[cx+(s.axis==="x"?u:v),h+.021,cz+(s.axis==="x"?v:u)];
        const strip=(v:number,w:number,color:number)=>s.axis==="x"?g.face(point(-2,v,a),point(-2,v+w,a),point(2,v+w,b),point(2,v,b),color):g.face(point(-2,v,a),point(2,v,b),point(2,v+w,b),point(-2,v+w,a),color);
        for(const side of [-width/2,width/2])g.face(point(-2,side,a-.24),point(2,side,b-.24),point(2,side,b),point(-2,side,a),rampStone ? Number.parseInt(rampStone.shade.slice(1), 16) : 0x767e7e);
        strip(-width/2,width,roman ? (forum?0xcdbb99:masonry) : 0x535c61);
        if (roman) {
          for (let row=1; row<6; row++) {
            const u=-2+row*4/6, rise=a+(b-a)*row/6+.009;
            g.face(point(u,-width/2,rise),point(u,width/2,rise),point(u+.023,width/2,rise+.002),point(u+.023,-width/2,rise+.002),0x917d66);
          }
          strip(-width/2,.14,0xe2d1ad);strip(width/2-.14,.14,0xe2d1ad);
        }
        if(s.mode==="rail"){strip(-.62,.1,0xaeb8bb);strip(.52,.1,0xaeb8bb);}
        else strip(-.035,.07,roman?0xb29a71:0xe6cb74);
      }
      if (g !== solid) {
        const mesh = g.mesh(this.material);
        mesh.name = "Lift deck " + k;
        if (movingTrim) mesh.add(movingTrim);
        add(mesh);
        this.moving.set(k, mesh);
      }
    }
    for (const slices of fixedRuns.values()) {
      const geometry = slices.length === 1 ? slices[0] : mergeGeometries(slices)!;
      const structure = new THREE.Mesh(geometry, bridgeMaterial);
      structure.name = "Bridge superstructure";
      structure.castShadow = structure.receiveShadow = true;
      add(structure);
      if (slices.length > 1) for (const slice of slices) slice.dispose();
    }
    if (solid.positions.length) add(solid.mesh(this.material));
  }
  animate(state: GameState, elapsedSeconds: number) {
    this.flowTime.value = elapsedSeconds;
    this.drawSculptPreview();
    for (const [k, m] of this.weights) {
      const s = state.infrastructure?.spans[k];
      if (s) m.position.y = -liftProgress(state, s) * 4.5;
    }
    for (const [k, m] of this.moving) {
      const s = state.infrastructure?.spans[k];
      if (s) m.position.y = liftProgress(state, s) * LIFT_TRAVEL;
    }
    for (const [k, m] of this.lights) {
      const [x, z] = k.split(",").map(Number);
      (m.material as THREE.MeshBasicMaterial).color.setHex(roadTravelOpen(state, x, z, 0, 1) ? 0x57e784 : 0xff5242);
    }
  }
  showPreview(
    state: GameState,
    plan: WorksPreview | null,
    tool?: InfrastructureTool,
    rawPoints?: { gx: number; gz: number; vx?: number; vz?: number }[],
  ) {
    this.aqueductSelectionStamp = "";
    this.clear(this.preview);
    if (!plan) return;
    const blocks = new Blocks();
    const col = plan.valid ? 0xf6ce70 : 0xf07962;

    if (tool?.kind === "aqueduct" && plan.aqueduct) {
      const planned = plan.aqueduct;
      const roadOccupancy = buildOccupancyMap(state.elements);
      const ducts = state.infrastructure?.conduits;
      const ghost = {
        box(x: number, y: number, z: number, width: number, height: number, depth: number) {
          blocks.box(x, y, z, width, height, depth, col);
        },
      };
      for (const [index, point] of plan.points.entries()) {
        const { gx, gz } = point;
        const conduit = planned.changes.get(tileKey(gx, gz));
        const ports = planned.ports[index];
        const height = planned.heights[index];
        const style = conduit?.style ?? tool.style ?? 0;
        const neighbors = DIRECTIONS.map(([dx, dz], side) => {
          if (!(ports & (1 << side))) return undefined;
          const key = tileKey(gx + dx, gz + dz);
          return planned.changes.get(key) ?? ducts?.[key];
        });
        buildAqueductBay(ghost, {
          ...aqueductRoadCrossing(state,gx,gz,ports,height,roadOccupancy),
          x: (gx + .5) * TILE_SIZE,
          z: (gz + .5) * TILE_SIZE,
          ground: getTerrainCell(state, gx, gz).elevation,
          height, ports, style,
          heights: neighbors.map(neighbor => neighbor?.height),
          neighborLevels: neighbors.map(neighbor => neighbor && conduitLevel(neighbor)),
          level: conduit ? conduitLevel(conduit) : planned.upgradeLevel,
          palette: aqueductPalette(style),
          wet: false,
        });
      }
      if (blocks.positions.length) this.preview.add(blocks.mesh(this.previewMat));
      return;
    }

    // Pure 0.25m voxel brush preview for all sculpt, shape, and water tools (no 4m tile box!)
    if (tool && isVoxelSculptTool(tool)) {
      const pts = (rawPoints && rawPoints.length ? rawPoints : plan.points).slice(-12);
      if (pts.length) {
        const stroke = computeVoxelStrokeEdits(state, tool, pts);
        const capCol = plan.valid ? 0x38bdf8 : 0xf07962;
        const rimCol = plan.valid ? 0xf8e187 : 0xf87171;
        const total = stroke.edits.size;
        const stride = total > 420 ? Math.ceil(total / 420) : 1;
        let idx = 0;
        for (const edit of stroke.edits.values()) {
          if (stride > 1 && idx++ % stride !== 0) continue;
          const wx = edit.vx * VOXEL_PITCH;
          const wz = edit.vz * VOXEL_PITCH;
          const cur = sampleVoxelColumn(state, edit.vx, edit.vz);
          const curTop = Math.max(cur.elevation, cur.depth > 0 ? cur.waterLevel : -Infinity);
          const nextTop = Math.max(edit.col.y, edit.col.w && edit.col.w !== "dry" ? (edit.col.wl ?? -0.62) : -Infinity);
          const y = Math.max(curTop, nextTop) + 0.05;
          blocks.box(wx + 0.015, y, wz + 0.015, VOXEL_PITCH - 0.03, 0.04, VOXEL_PITCH - 0.03, capCol);
          if (total <= 180 && Math.abs(nextTop - curTop) >= 0.24) {
            blocks.box(wx + 0.08, Math.min(curTop, nextTop), wz + 0.08, 0.09, Math.abs(nextTop - curTop), 0.09, rimCol);
          }
        }
      }
      if (blocks.positions.length) this.preview.add(blocks.mesh(this.previewMat));
      return;
    }

    const ports = new Set(plan.points.map((p) => tileKey(p.gx, p.gz)));
    const first = plan.points[0],
      last = plan.points.at(-1);
    const grade =
      tool?.kind === "bridge" && first && last ? bridgeGrade(state, plan.points, tool.height ?? 2) : undefined;
    const ductHeights = tool?.kind === "aqueduct" ? conduitProfile(state, plan.points, tool) : [];
    for (const [n, p] of plan.points.entries()) {
      const c = getTerrainCell(state, p.gx, p.gz),
        x = p.gx * 4,
        z = p.gz * 4;
      const y = (c.depth ? c.waterLevel : c.elevation) + 0.06;
      blocks.box(x + 0.08, y, z + 0.08, 3.84, 0.035, 3.84, col);
      if (tool?.kind === "aqueduct") {
        const h = ductHeights[n] ?? conduitHeight(state, p, tool);
        blocks.box(x + 1.61, h, z + 1.61, 0.78, 0.09, 0.78, col);
        // Ghost the supports so the arch height reads before building.
        blocks.box(x + 1.86, y, z + 1.86, 0.28, Math.max(0.05, h - y), 0.28, col);
        for (const [dx, dz] of DIRECTIONS) {
          const k = tileKey(p.gx + dx, p.gz + dz);
          if (!ports.has(k) && !state.infrastructure?.conduits[k]) continue;
          blocks.box(
            x + 2 + (dx < 0 ? -2 : dx > 0 ? 0 : -0.39),
            h,
            z + 2 + (dz < 0 ? -2 : dz > 0 ? 0 : -0.39),
            dx ? 2 : 0.78,
            0.09,
            dz ? 2 : 0.78,
            col,
          );
        }
      } else if (grade && first && last) {
        const horizontal = first.gz === last.gz,
          forward = horizontal ? last.gx >= first.gx : last.gz >= first.gz;
        const start = grade.heightAt(forward ? n : n + 1) + 0.1,
          end = grade.heightAt(forward ? n + 1 : n) + 0.1;
        const width =
          tool?.mode === "foot"
            ? 1.95
            : tool?.mode === "rail"
              ? 2.45
              : tool?.mode === "highway"
                ? 8
                : tool?.mode === "freeway"
                  ? 12
                  : 2.8;
        const a = 2 - width / 2,
          b = 2 + width / 2;
        if (horizontal)
          blocks.face([x, start, z + a], [x + 4, end, z + a], [x + 4, end, z + b], [x, start, z + b], col);
        else blocks.face([x + a, start, z], [x + b, start, z], [x + b, end, z + 4], [x + a, end, z + 4], col);
      }
    }
    if (blocks.positions.length) this.preview.add(blocks.mesh(this.previewMat));
  }

  /** Outline the selected channel arms. Bulk outlines sit above the highest stone gantries. */
  showAqueductSelection(state: GameState, keys: readonly string[], bulk = false): void {
    const stamp = `${state.islandId}/${state.infrastructure?.stamp ?? state.infrastructure?.revision}/${bulk}/${keys.join(";")}`;
    if (stamp === this.aqueductSelectionStamp) return;
    this.aqueductSelectionStamp = stamp;
    this.clear(this.preview);
    const ducts = state.infrastructure?.conduits;
    if (!ducts) return;
    const blocks = new Blocks(), color = bulk ? 0xff5a5f : 0xffdb83;
    const half = bulk ? .75 : .54;
    const line = bulk ? .21 : .12;
    const roof = bulk ? 1.46 : .62;
    for (const key of keys) {
      const duct = ducts[key];
      if (!duct) continue;
      const [gx, gz] = key.split(",").map(Number);
      const x = (gx + .5) * TILE_SIZE, z = (gz + .5) * TILE_SIZE;
      const height = duct.height + roof;
      const ports = aqueductPorts(ducts, gx, gz);
      for (const [side, [dx, dz]] of DIRECTIONS.entries()) {
        if (!(ports & (1 << side))) {
          blocks.box(x + dx * half - (dx ? line / 2 : half), height, z + dz * half - (dz ? line / 2 : half),
            dx ? line : 2 * half, .04, dz ? line : 2 * half, color);
          continue;
        }
        const neighbor = ducts[tileKey(gx + dx, gz + dz)];
        const edgeHeight = neighbor ? (height + neighbor.height + roof) * .5 : height;
        for (const lateral of [-half, half]) {
          const sx = x - dz * lateral, sz = z + dx * lateral;
          const ex = sx + dx * TILE_SIZE / 2, ez = sz + dz * TILE_SIZE / 2;
          blocks.face([sx - dz * line, height, sz + dx * line], [ex - dz * line, edgeHeight, ez + dx * line],
            [ex, edgeHeight, ez], [sx, height, sz], color);
        }
      }
    }
    if (blocks.positions.length) this.preview.add(blocks.mesh(this.previewMat));
  }
  dispose() {
    this.endSculptPreview();
    this.discardTerrainUpdate();
    if (this.streamMarks) {
      (this.streamMarks.material as THREE.Material).dispose();
      this.streamMarks.dispose();
    }
    for (const m of this.lights.values()) (m.material as THREE.Material).dispose();
    this.clear(this.group);
    this.clear(this.preview);
    this.material.dispose();
    this.terrainMaterial.dispose();
    this.waterMaterial.dispose();
    this.previewMat.dispose();
    this.mask.dispose();
    this.oceanColumns.texture.dispose();
  }
}
