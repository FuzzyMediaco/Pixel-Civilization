import { meshJobTransfers, type VoxelMeshJob, type VoxelMeshReply } from "./voxelMeshProtocol";

export type MeshPriority = "interactive" | "background";
type BuildOnWorker = (job: VoxelMeshJob) => Promise<VoxelMeshReply>;
interface QueuedJob {
  priority: MeshPriority;
  signal: AbortSignal;
  run: (slot: WorkerSlot) => Promise<void>;
  abort: () => void;
}
interface WorkerSlot { worker?: Worker; active: boolean }

export class VoxelWorkerUnavailable extends Error {}

function defaultWorkerCount() {
  return typeof navigator !== "undefined" && navigator.hardwareConcurrency >= 6 ? 2 : 1;
}

/** A small fixed pool gives selections precedence over warm-up work. Sampling also uses a slot. */
export class VoxelMeshPool {
  private readonly slots: WorkerSlot[];
  private readonly queue: QueuedJob[] = [];
  private scheduled = false;

  constructor(
    count = defaultWorkerCount(),
    private readonly spawn = () => new Worker(new URL("./voxelMesh.worker.ts", import.meta.url), { type: "module" }),
  ) {
    this.slots = Array.from({ length: Math.max(1, Math.min(2, count)) }, () => ({ active: false }));
  }

  schedule<T>(run: (build: BuildOnWorker) => Promise<T>, signal: AbortSignal, priority: MeshPriority) {
    let task: QueuedJob | undefined;
    const promise = new Promise<T>((resolve, reject) => {
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      const queued: QueuedJob = {
        signal, priority,
        run: async (slot) => {
          try {
            signal.throwIfAborted();
            resolve(await run(job => this.build(slot, job)));
          } catch (error) { reject(error); }
        },
        abort: () => {
          const index = this.queue.indexOf(queued);
          if (index >= 0) this.queue.splice(index, 1);
          reject(signal.reason);
        },
      };
      task = queued;
      signal.addEventListener("abort", queued.abort, { once: true });
      this.queue.push(queued);
      this.start();
    });
    return {
      promise,
      promote: () => { if (task) task.priority = "interactive"; },
    };
  }

  get pending() { return this.queue.length; }
  get active() { return this.slots.filter(slot => slot.active).length; }

  private start() {
    if (this.scheduled || !this.queue.length || this.slots.every(slot => slot.active)) return;
    this.scheduled = true;
    setTimeout(() => {
      this.scheduled = false;
      for (const slot of this.slots) {
        if (slot.active || !this.queue.length) continue;
        const first = this.queue.findIndex(task => task.priority === "interactive");
        const [task] = this.queue.splice(Math.max(0, first), 1);
        task.signal.removeEventListener("abort", task.abort);
        slot.active = true;
        void task.run(slot).finally(() => {
          slot.active = false;
          this.start();
        });
      }
    });
  }

  private build(slot: WorkerSlot, job: VoxelMeshJob): Promise<VoxelMeshReply> {
    let worker: Worker;
    try {
      worker = slot.worker ??= this.spawn();
    } catch (error) {
      return Promise.reject(new VoxelWorkerUnavailable("Voxel worker could not start", { cause: error }));
    }
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
      };
      const fail = (reason: string) => {
        cleanup();
        worker.terminate();
        slot.worker = undefined;
        reject(new VoxelWorkerUnavailable(reason));
      };
      const timer = setTimeout(() => fail("Voxel worker timed out"), 30_000);
      worker.onmessage = ({ data }: MessageEvent<VoxelMeshReply>) => { cleanup(); resolve(data); };
      worker.onerror = (event) => {
        event.preventDefault();
        fail(event.message || "Voxel worker failed to load");
      };
      worker.onmessageerror = () => fail("Voxel worker response could not be decoded");
      try { worker.postMessage(job, meshJobTransfers(job)); }
      catch (error) { cleanup(); reject(error); }
    });
  }
}
