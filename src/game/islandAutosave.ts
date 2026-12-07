import { flushDevice, prepareDeviceCheckpoint, scope, writePlayerItems, type WorkerDeviceCheckpoint } from "./deviceSaves";
import {
  autosaveKey, checkpointBatch, encodeIslandCheckpoint, IslandCheckpointEncoder,
  type AutosaveSnapshot, type AutosaveWorkerRequest, type AutosaveWorkerResponse, type SaveWorkerRequest,
} from "./islandAutosaveProtocol";
import type { DeviceWriteReceipt } from "./deviceCheckpoint";

interface SaveJob {
  sequence: number;
  target: string;
  key: string;
  strict: boolean;
  entries: ReturnType<IslandCheckpointEncoder["prepare"]>["next"];
  storage?: WorkerDeviceCheckpoint;
  cancelled?: boolean;
}

const targetOf = (snapshot: AutosaveSnapshot) => JSON.stringify([scope(), autosaveKey(snapshot), snapshot.state.islandId]);

/** Checkpoints follow the rendered edit. Explicit saves still acquire the current island synchronously. */
export class IslandAutosave {
  private worker?: Worker;
  private workerTarget?: string;
  private encoder = new IslandCheckpointEncoder();
  private requested = false;
  private urgent = false;
  private idle?: number;
  private startTimer?: number;
  private replyTimeout?: number;
  private workerFailed = false;
  private sequence = 0;
  private job?: SaveJob;
  private localWrite?: ReturnType<typeof writePlayerItems>;
  private retryTarget?: string;
  private retryAt = 0;
  private failures = 0;

  constructor(private snapshot: () => AutosaveSnapshot, private finished: (ok: boolean) => void) {}

  queue(urgent = false) {
    this.requested = true;
    this.retryTarget = undefined;
    if (urgent && !this.urgent && !this.job) this.cancelIdle();
    this.urgent ||= urgent;
    this.schedule();
  }

  private cancelIdle() {
    if (this.idle === undefined) return;
    if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(this.idle);
    else window.clearTimeout(this.idle);
    this.idle = undefined;
  }

  private clearReplyTimeout() {
    if (this.replyTimeout !== undefined) window.clearTimeout(this.replyTimeout);
    this.replyTimeout = undefined;
  }

  cancel() {
    this.requested = false;
    this.urgent = false;
    this.retryTarget = undefined;
    this.retryAt = this.failures = 0;
    this.cancelIdle();
    if (this.startTimer !== undefined) window.clearTimeout(this.startTimer);
    this.startTimer = undefined;
    this.localWrite = undefined;
    if (this.job?.storage) {
      // The native transaction may already have committed. A subsequent explicit save will
      // supersede its ticket transactionally, even when its reply has not arrived yet.
      this.job.cancelled = true;
      return;
    }
    this.clearReplyTimeout();
    if (this.job) this.closeWorker();
    this.job = undefined;
  }

  dispose() {
    this.cancel();
    if (!this.job?.storage) this.closeWorker();
  }

  private closeWorker() {
    this.worker?.terminate();
    this.worker = undefined;
    this.workerTarget = undefined;
    this.encoder = new IslandCheckpointEncoder();
  }

  private afterPaint(run: () => void, timeout: number, timer: number) {
    this.idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(run, { timeout })
      : window.setTimeout(run, timer);
  }

  private schedule() {
    if (!this.requested || this.job || this.localWrite || this.startTimer !== undefined || this.idle !== undefined) return;
    const retryDelay = this.retryAt - performance.now();
    if (this.urgent || retryDelay > 0) {
      this.startTimer = window.setTimeout(() => {
        this.startTimer = undefined;
        this.start();
      }, Math.max(0, retryDelay));
    } else this.afterPaint(() => this.start(), 500, 48);
  }

  private start() {
    this.idle = undefined;
    if (!this.requested) return;
    this.requested = false;
    const strict = this.urgent || this.failures > 0;
    this.urgent = false;
    let target: string | undefined;
    try {
      const snapshot = this.snapshot();
      target = targetOf(snapshot);
      if (this.retryTarget && this.retryTarget !== target) return;
      this.retryTarget = undefined;
      if (this.workerFailed || typeof Worker === "undefined") {
        this.persist(encodeIslandCheckpoint(snapshot), target);
        return;
      }
      if (this.workerTarget !== target) this.closeWorker();
      const worker = this.worker ?? this.createWorker(target);
      const checkpoint = this.encoder.prepare(snapshot);
      const sequence = ++this.sequence;
      this.job = { sequence, target, key: autosaveKey(snapshot), strict, entries: checkpoint.next };
      worker.postMessage({ kind: "begin", sequence, base: this.encoder.base, header: checkpoint.header } satisfies SaveWorkerRequest);
      const send = (offset: number) => {
        this.idle = undefined;
        if (worker !== this.worker || this.job?.sequence !== sequence) return;
        try {
          const { end, entries } = checkpointBatch(checkpoint.delta, offset);
          if (end > offset) {
            worker.postMessage({ kind: "entries", sequence, entries } satisfies SaveWorkerRequest);
          }
          if (end < checkpoint.delta.length) {
            // Reusable entries travel in bounded chunks, leaving a frame between large copies.
            this.afterPaint(() => send(end), 60, 16);
          } else {
            worker.postMessage({ kind: "encode", sequence } satisfies SaveWorkerRequest);
            this.replyTimeout = window.setTimeout(() => this.fallback(target!), 15_000);
          }
        } catch {
          this.fallback(target!);
        }
      };
      send(0);
    } catch {
      if (target) this.fallback(target);
      else this.persist();
    }
  }

  private createWorker(target: string) {
    const worker = new Worker(new URL("./islandAutosave.worker.ts", import.meta.url), { type: "module" });
    this.worker = worker;
    this.workerTarget = target;
    worker.onmessage = async ({ data }: MessageEvent<AutosaveWorkerResponse>) => {
      const job = this.job;
      if (worker !== this.worker || !job || data.sequence !== job.sequence) return;
      if (data.kind === "durable") {
        this.clearReplyTimeout();
        void this.completeStorage(job, worker, data.receipt);
        return;
      }
      if (job.storage) return;
      if (data.kind === "failed" || data.key !== job.key) {
        this.fallback(target);
        return;
      }
      this.clearReplyTimeout();
      // Let a preceding explicit transaction settle before capturing its expected revisions.
      // A failed prior write is eligible for the same retry on this newer checkpoint.
      await flushDevice().catch(() => {});
      if (worker !== this.worker || job !== this.job) return;
      // An account switch can freeze or replace the device cache before this response arrives.
      let current: string | undefined;
      try { current = targetOf(this.snapshot()); } catch { /* The current island is unavailable. */ }
      if (current !== job.target) {
        this.job = undefined;
        this.closeWorker();
        this.schedule();
        return;
      }
      this.encoder.accept(job.sequence, job.entries);
      try {
        const reservation = prepareDeviceCheckpoint([[data.key, data.data], ...data.pointers], data.key, job.strict);
        if (reservation && reservation !== "unchanged") {
          job.storage = reservation;
          void this.permitStorage(job, worker, reservation);
          return;
        }
        this.job = undefined;
        if (reservation === "unchanged") this.finish(true, target);
        else this.persist(data, target);
      } catch {
        if (job.storage) this.storageError(job, worker);
        else this.fallback(target);
      }
    };
    worker.onerror = worker.onmessageerror = () => {
      if (worker !== this.worker) return;
      if (this.job?.storage) this.storageError(this.job, worker);
      else if (this.job) this.fallback(target);
      else this.closeWorker();
    };
    return worker;
  }

  private async permitStorage(job: SaveJob, worker: Worker, reservation: WorkerDeviceCheckpoint) {
    try {
      await reservation.ready;
      if (this.job !== job || worker !== this.worker) return;
      if (job.cancelled) {
        void this.completeStorage(job, worker, { kind: "superseded" });
        return;
      }
      const plan = { ...reservation.plan, entries: reservation.plan.entries.map(entry =>
        entry.row.key === job.key ? { ...entry, row: { ...entry.row, data: "" } } : entry) };
      worker.postMessage({ kind: "persist", sequence: job.sequence, plan } satisfies AutosaveWorkerRequest);
      this.replyTimeout = window.setTimeout(() => this.storageError(job, worker, false), 30_000);
    } catch {
      if (this.job === job && worker === this.worker) this.storageError(job, worker);
    }
  }

  private storageError(job: SaveJob, worker: Worker, transportFailed = true) {
    this.clearReplyTimeout();
    if (transportFailed) this.workerFailed = true;
    this.closeWorker();
    void this.completeStorage(job, worker);
  }

  private async completeStorage(job: SaveJob, worker: Worker, receipt?: DeviceWriteReceipt) {
    if (!job.storage) return;
    const ok = await job.storage.finish(receipt);
    if (this.job !== job) return;
    this.job = undefined;
    if (job.cancelled) {
      if (worker === this.worker) this.closeWorker();
      this.schedule();
    } else this.finish(ok, job.target);
  }

  private fallback(target: string) {
    // A worker failure can arrive between two terrain batches. Re-read the latest state on this
    // destination and reject a response for an island or profile that has since been replaced.
    this.cancelIdle();
    this.clearReplyTimeout();
    this.closeWorker();
    this.job = undefined;
    this.workerFailed = true;
    let encoded: ReturnType<typeof encodeIslandCheckpoint> | undefined;
    try {
      const snapshot = this.snapshot();
      if (targetOf(snapshot) !== target) {
        this.schedule();
        return;
      }
      encoded = encodeIslandCheckpoint(snapshot);
    } catch { /* A device storage error is surfaced through the normal save UI. */ }
    this.persist(encoded, target);
  }

  private persist(encoded?: ReturnType<typeof encodeIslandCheckpoint>, target?: string) {
    let write: ReturnType<typeof writePlayerItems> | undefined;
    try {
      if (encoded) {
        const { key, data, pointers } = encoded;
        write = writePlayerItems([[key, data], ...pointers], key);
      }
    } catch { /* A quota or device failure is surfaced through the normal save UI. */ }
    if (!write) {
      this.finish(false, target);
      return;
    }
    this.localWrite = write;
    void write.then(status => {
      if (this.localWrite !== write) return;
      this.localWrite = undefined;
      this.finish(status !== "failed", target);
    });
  }

  private finish(ok: boolean, target?: string) {
    if (ok) {
      this.retryAt = this.failures = 0;
    } else if (target) {
      if (!this.requested) this.retryTarget = target;
      this.requested = true;
      this.retryAt = performance.now() + Math.min(30_000, 1000 * 2 ** this.failures);
      this.failures = Math.min(this.failures + 1, 5);
    }
    this.finished(ok);
    this.schedule();
  }
}
