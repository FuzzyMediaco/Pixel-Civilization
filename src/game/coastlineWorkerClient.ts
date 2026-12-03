import { isShorelineBerth } from "./beachTerraces";
import type { GameState, PlacedElement } from "./simulation";
import type { TerrainCell } from "./terrain";
import type { VoxelTilePatch } from "./voxelTerrain";

export type CoastlineChanges<T> = [string, T | null][];
export interface CoastlineWorkerResult { coast: Uint8Array; surf: Uint8Array }

interface NaturalCoast {
  natural: Uint8Array<ArrayBuffer>;
  naturalTide?: Uint8Array<ArrayBuffer>;
}

export type CoastlineWorkerRequest = { sequence: number } & (
  { kind: "begin"; terrainVersion: GameState["terrainVersion"]; berths: PlacedElement[]; natural?: NaturalCoast } |
  { kind: "tiles"; cells: CoastlineChanges<TerrainCell>; voxels: CoastlineChanges<VoxelTilePatch> } |
  { kind: "calculate" }
);

export type CoastlineWorkerResponse = { sequence: number } & (
  { kind: "result"; result: CoastlineWorkerResult } | { kind: "failed" }
);

interface Snapshot {
  sequence: number;
  terrainVersion: GameState["terrainVersion"];
  elements: GameState["elements"];
  cells?: Record<string, TerrainCell>;
  voxels?: Record<string, VoxelTilePatch>;
  natural: Uint8Array;
  naturalTide?: Uint8Array;
}

function changes<T>(before?: Record<string, T>, after?: Record<string, T>): CoastlineChanges<T> {
  if (before === after) return [];
  const delta: CoastlineChanges<T> = [];
  for (const [key, value] of Object.entries(after ?? {})) {
    if (before?.[key] !== value) delta.push([key, value]);
  }
  for (const key of Object.keys(before ?? {})) {
    if (!after || !Object.hasOwn(after, key)) delta.push([key, null]);
  }
  return delta;
}

/** Sends immutable edit snapshots in bounded batches and publishes only the current shoreline. */
export class CoastlineWorkerClient {
  failed = typeof Worker === "undefined";
  private worker?: Worker;
  private sequence = 0;
  private basis?: Snapshot;
  private active?: Snapshot;
  private queued?: Snapshot;
  private result?: CoastlineWorkerResult;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private onReady: () => void) {}

  enqueue(state: Pick<GameState, "terrainVersion" | "elements" | "infrastructure">, natural: Uint8Array, naturalTide?: Uint8Array) {
    if (this.failed) return;
    this.result = undefined;
    this.queued = {
      sequence: ++this.sequence,
      terrainVersion: state.terrainVersion,
      elements: state.elements,
      cells: state.infrastructure?.cells,
      voxels: state.infrastructure?.voxels,
      natural,
      naturalTide,
    };
    this.dispatch();
  }

  take() {
    const result = this.result;
    this.result = undefined;
    return result;
  }

  reset() {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.worker?.terminate();
    this.worker = undefined;
    this.basis = this.active = this.queued = undefined;
    this.result = undefined;
    this.failed = typeof Worker === "undefined";
  }

  private fail() {
    this.reset();
    this.failed = true;
    this.onReady();
  }

  private open() {
    const worker = new Worker(new URL("./coastline.worker.ts", import.meta.url), { type: "module" });
    this.worker = worker;
    worker.onmessage = ({ data }: MessageEvent<CoastlineWorkerResponse>) => {
      const active = this.active;
      if (this.worker !== worker || !active || data.sequence !== active.sequence) return;
      if (data.kind === "failed") return this.fail();
      this.basis = active;
      this.active = undefined;
      if (active.sequence === this.sequence) {
        this.result = data.result;
        this.onReady();
      } else this.dispatch();
    };
    worker.onerror = worker.onmessageerror = () => {
      if (this.worker === worker) this.fail();
    };
    return worker;
  }

  private dispatch() {
    if (this.active || this.failed || !this.queued) return;
    const active = this.active = this.queued;
    this.queued = undefined;
    const { sequence, terrainVersion, elements } = active;
    try {
      const worker = this.worker ?? this.open();
      const cells = changes(this.basis?.cells, active.cells);
      const voxels = changes(this.basis?.voxels, active.voxels);
      const transfer: Transferable[] = [];
      let natural: NaturalCoast | undefined;
      if (this.basis?.natural !== active.natural || this.basis?.naturalTide !== active.naturalTide) {
        natural = { natural: active.natural.slice(), naturalTide: active.naturalTide?.slice() };
        transfer.push(natural.natural.buffer);
        if (natural.naturalTide) transfer.push(natural.naturalTide.buffer);
      }
      worker.postMessage({ kind: "begin", sequence, terrainVersion, berths: elements.filter(isShorelineBerth), natural } satisfies CoastlineWorkerRequest, transfer);
      const send = (c: number, v: number) => {
        if (worker !== this.worker || active !== this.active) return;
        this.timer = undefined;
        try {
          const cellEnd = Math.min(c + 192, cells.length), voxelEnd = Math.min(v + 8, voxels.length);
          if (cellEnd > c || voxelEnd > v) {
            worker.postMessage({ kind: "tiles", sequence, cells: cells.slice(c, cellEnd), voxels: voxels.slice(v, voxelEnd) } satisfies CoastlineWorkerRequest);
          }
          if (cellEnd < cells.length || voxelEnd < voxels.length) {
            this.timer = setTimeout(() => send(cellEnd, voxelEnd), 0);
          } else worker.postMessage({ kind: "calculate", sequence } satisfies CoastlineWorkerRequest);
        } catch {
          this.fail();
        }
      };
      send(0, 0);
    } catch {
      this.fail();
    }
  }
}
