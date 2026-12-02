import { modeSaveRecords } from "./activeIsland";
import { namedIslandSaveRecords, type CivilizationSaveSlot } from "./saveSlots";
import { writePlayerItems } from "./deviceSaves";
import type { GameState } from "./simulation";
import type { VoxelTilePatch } from "./voxelTerrain";

export interface SaveEncoding {
  value: GameState | CivilizationSaveSlot;
  removed: string[];
  withVoxels: boolean;
}

export type SaveWorkerRequest = { patches: [string, VoxelTilePatch][] } | SaveEncoding;

type SaveRecords = ReturnType<typeof modeSaveRecords> | ReturnType<typeof namedIslandSaveRecords>;

/** Queue checkpoints after the edit has rendered. Explicit saves still flush synchronously
 * before changing islands/profiles or closing the page. */
export class IslandAutosave {
  private worker?: Worker;
  private busy = false;
  private requested = false;
  private idle?: number;
  private workerFailed = false;
  private patchRefs: Record<string, VoxelTilePatch> = {};
  private job?: SaveRecords;

  constructor(private snapshot: () => SaveRecords, private finished: (ok: boolean) => void) {}

  queue() {
    this.requested = true;
    this.schedule();
  }

  cancel() {
    this.requested = false;
    if (this.idle !== undefined) {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(this.idle);
      else window.clearTimeout(this.idle);
      this.idle = undefined;
    }
    if (this.busy) this.closeWorker();
    this.job = undefined;
    this.busy = false;
  }

  dispose() {
    this.cancel();
    this.closeWorker();
  }

  private closeWorker() {
    this.worker?.terminate();
    this.worker = undefined;
    this.patchRefs = {};
  }

  private schedule() {
    if (!this.requested || this.busy || this.idle !== undefined) return;
    this.idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(() => this.start(), { timeout: 500 })
      : window.setTimeout(() => this.start(), 48);
  }

  private start() {
    this.idle = undefined;
    if (!this.requested) return;
    this.requested = false;
    try {
      const job = this.snapshot();
      this.job = job;
      this.busy = true;
      if (this.workerFailed || typeof Worker === "undefined") {
        this.finish(JSON.stringify(job.value));
        return;
      }
      const worker = this.worker ?? new Worker(new URL("./islandAutosave.worker.ts", import.meta.url), { type: "module" });
      if (!this.worker) {
        this.worker = worker;
        worker.onmessage = (event: MessageEvent<string>) => {
          if (worker !== this.worker) return;
          this.finish(event.data);
        };
        worker.onerror = worker.onmessageerror = () => {
          if (worker === this.worker) this.fallback();
        };
      }
      const state = "state" in job.value ? job.value.state : job.value;
      const voxels = state.infrastructure?.voxels;
      // Voxel patches use copy-on-write. Send only amended terrain across the thread boundary.
      const changed = Object.entries(voxels ?? {}).filter(([key, patch]) => this.patchRefs[key] !== patch);
      const removed = Object.keys(this.patchRefs).filter(key => !voxels?.[key]);
      const stripped = state.infrastructure ? { ...state, infrastructure: { ...state.infrastructure, voxels: undefined } } : state;
      const payload: SaveEncoding = {
        value: "state" in job.value ? { ...job.value, state: stripped } : stripped,
        removed, withVoxels: voxels !== undefined,
      };

      const send = (offset: number) => {
        this.idle = undefined;
        try {
          const batch = changed.slice(offset, offset + 24);
          if (batch.length) worker.postMessage({ patches: batch } satisfies SaveWorkerRequest);
          if (offset + batch.length < changed.length) {
            // Loading an old save or grading an entire estate can introduce hundreds of
            // patches at once. Leave an opportunity to paint between structured copies.
            const next = () => send(offset + batch.length);
            this.idle = typeof window.requestIdleCallback === "function"
              ? window.requestIdleCallback(next, { timeout: 60 })
              : window.setTimeout(next, 16);
          } else {
            worker.postMessage(payload satisfies SaveWorkerRequest);
            this.patchRefs = { ...voxels };
          }
        } catch {
          this.fallback();
        }
      };
      send(0);
    } catch {
      this.fallback();
    }
  }

  private fallback() {
    // A worker failure may arrive while a terrain batch is waiting for idle time.
    const job = this.job, requested = this.requested;
    this.cancel();
    this.closeWorker();
    this.job = job;
    this.requested = requested;
    this.workerFailed = true;
    let data: string | undefined;
    try {
      if (this.job) data = JSON.stringify(this.job.value);
    } catch {
      // Surface a failed autosave through the same notification as an explicit save.
    }
    this.finish(data);
  }

  private finish(data?: string) {
    const job = this.job;
    this.job = undefined;
    this.busy = false;
    let ok = false;
    try {
      if (job && data !== undefined) {
        writePlayerItems([[job.key, data], ...job.pointers], job.key);
        ok = true;
      }
    } catch {
      // A quota or device storage failure is reported by the existing save UI.
    }
    this.finished(ok);
    this.schedule();
  }
}
