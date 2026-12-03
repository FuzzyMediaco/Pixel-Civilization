import { scope, writePlayerItems } from "./deviceSaves";
import {
  autosaveKey, checkpointBatch, encodeIslandCheckpoint, IslandCheckpointEncoder,
  type AutosaveSnapshot, type SaveWorkerRequest, type SaveWorkerResponse,
} from "./islandAutosaveProtocol";

interface SaveJob {
  sequence: number;
  target: string;
  key: string;
  entries: ReturnType<IslandCheckpointEncoder["prepare"]>["next"];
}

const targetOf = (snapshot: AutosaveSnapshot) => JSON.stringify([scope(), autosaveKey(snapshot), snapshot.state.islandId]);

/** Checkpoints follow the rendered edit. Explicit saves still acquire the current island synchronously. */
export class IslandAutosave {
  private worker?: Worker;
  private workerTarget?: string;
  private encoder = new IslandCheckpointEncoder();
  private requested = false;
  private idle?: number;
  private replyTimeout?: number;
  private workerFailed = false;
  private sequence = 0;
  private job?: SaveJob;

  constructor(private snapshot: () => AutosaveSnapshot, private finished: (ok: boolean) => void) {}

  queue() {
    this.requested = true;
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
    this.cancelIdle();
    this.clearReplyTimeout();
    if (this.job) this.closeWorker();
    this.job = undefined;
  }

  dispose() {
    this.cancel();
    this.closeWorker();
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
    if (!this.requested || this.job || this.idle !== undefined) return;
    this.afterPaint(() => this.start(), 500, 48);
  }

  private start() {
    this.idle = undefined;
    if (!this.requested) return;
    this.requested = false;
    let target: string | undefined;
    try {
      const snapshot = this.snapshot();
      target = targetOf(snapshot);
      if (this.workerFailed || typeof Worker === "undefined") {
        this.persist(encodeIslandCheckpoint(snapshot));
        return;
      }
      if (this.workerTarget !== target) this.closeWorker();
      const worker = this.worker ?? this.createWorker(target);
      const checkpoint = this.encoder.prepare(snapshot);
      const sequence = ++this.sequence;
      this.job = { sequence, target, key: autosaveKey(snapshot), entries: checkpoint.next };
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
    worker.onmessage = ({ data }: MessageEvent<SaveWorkerResponse>) => {
      const job = this.job;
      if (worker !== this.worker || !job || data.sequence !== job.sequence) return;
      if (data.kind === "failed" || data.key !== job.key) {
        this.fallback(target);
        return;
      }
      this.clearReplyTimeout();
      this.job = undefined;
      // An account switch can freeze or replace the device cache before this response arrives.
      let current: string | undefined;
      try { current = targetOf(this.snapshot()); } catch { /* The current island is unavailable. */ }
      if (current !== job.target) {
        this.closeWorker();
        this.schedule();
        return;
      }
      this.encoder.accept(job.sequence, job.entries);
      this.persist(data);
    };
    worker.onerror = worker.onmessageerror = () => {
      if (worker !== this.worker) return;
      if (this.job) this.fallback(target);
      else this.closeWorker();
    };
    return worker;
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
    this.persist(encoded);
  }

  private persist(encoded?: ReturnType<typeof encodeIslandCheckpoint>) {
    let ok = false;
    try {
      if (encoded) {
        const { key, data, pointers } = encoded;
        writePlayerItems([[key, data], ...pointers], key);
        ok = true;
      }
    } catch { /* A quota or device failure is surfaced through the normal save UI. */ }
    this.finished(ok);
    this.schedule();
  }
}
