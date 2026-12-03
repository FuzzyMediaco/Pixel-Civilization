import { ELEMENT_BY_ID } from "./catalog";
import { scope } from "./deviceSaves";
import { checkpointBatch, IslandCheckpointEncoder, type SaveWorkerRequest } from "./islandAutosaveProtocol";
import { registerIslandEditDelta } from "./islandEdit";
import type { IslandPlayerCommand, IslandPlayerCommandResult } from "./islandPlayerCommand";
import {
  applySimulationPatch, runSimulationEdit, type SimulationAdvance, type SimulationResponse,
  type SimulationStep, type SimulationWireMessage, type SimulationWork,
} from "./simulationWorkerProtocol";
import type { GameState } from "./simulation";

type Completion = (result: IslandPlayerCommandResult | undefined) => void;
type Operation = { kind: "tick"; step: SimulationStep } |
  { kind: "edit"; edit: IslandPlayerCommand; complete: Completion };

interface InFlight {
  command: SimulationAdvance;
  operations: Operation[];
  before: GameState;
  transport?: ReturnType<IslandCheckpointEncoder["prepare"]>["next"];
  batchTimer?: ReturnType<typeof setTimeout>;
}

interface SimulationWorkerOptions {
  publishEdit?: (state: GameState, result: IslandPlayerCommandResult) => void;
  createWorker?: () => Worker;
  eligible?: (state: GameState) => boolean;
}

const islandIdentity = (state: GameState) => JSON.stringify([scope(), state.islandId, state.mode, state.exampleWorldId]);
const createSimulationWorker = () => new Worker(new URL("./simulation.worker.ts", import.meta.url), { type: "module" });
const catalogAdmission = new WeakMap<GameState["elements"], boolean>();

function stockCatalog(state: GameState): boolean {
  const cached = catalogAdmission.get(state.elements);
  if (cached !== undefined) return cached;
  const supported = state.elements.every(el => ELEMENT_BY_ID[el.defId] && !el.defId.startsWith("custom_") &&
    (!el.waterUnderlay || (ELEMENT_BY_ID[el.waterUnderlay.defId] && !el.waterUnderlay.defId.startsWith("custom_"))));
  catalogAdmission.set(state.elements, supported);
  return supported;
}

/** Custom definitions live in the page's runtime catalog. Built-in large islands can run in the worker. */
export function canBackgroundSimulate(state: GameState): boolean {
  return typeof Worker !== "undefined" && state.elements.length >= 400 && stockCatalog(state);
}

function canBackgroundEdit(state: GameState, command: IslandPlayerCommand): boolean {
  return typeof Worker !== "undefined" && stockCatalog(state) && (
    state.elements.length >= 400 || Object.keys(state.infrastructure?.voxels ?? {}).length > 64 ||
    command.kind === "network" && command.points.length >= 32 ||
    command.kind === "sculpt" && (command.replay.locks.length >= 8 || command.replay.dabs.length >= 8)
  );
}

function takeWork(queue: Operation[], maxTicks = 4): { operations: Operation[]; work: SimulationWork } | undefined {
  const first = queue.shift();
  if (!first) return;
  const operations = [first];
  if (first.kind === "edit") return { operations, work: { edit: first.edit } };
  const steps = [first.step];
  while (steps.length < maxTicks && queue[0]?.kind === "tick") {
    const next = queue[0];
    queue.shift();
    operations.push(next);
    steps.push(next.step);
  }
  return { operations, work: { steps } };
}

export class SimulationWorkerClient {
  private worker?: Worker;
  private active?: InFlight;
  private queue: Operation[] = [];
  private failed = false;
  private generation = 0;
  private sequence = 0;
  private revision = 0;
  private world?: GameState;
  private island?: string;
  private encoder = new IslandCheckpointEncoder();
  private localTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private current: () => GameState,
    private publish: (state: GameState, changed: boolean) => void,
    private runLocal: (steps: SimulationStep[]) => void,
    private options: SimulationWorkerOptions = {},
  ) {}

  /** True transfers this elapsed time to the ordered queue. False leaves it to the caller. */
  advance(elapsed: number, visible = true): boolean {
    if (!Number.isFinite(elapsed) || elapsed <= 0 || !this.admit()) return false;
    this.queue.push({ kind: "tick", step: { elapsed, visible } });
    this.dispatch();
    return true;
  }

  /** Only an accepted result for the current island reaches the completion callback. */
  enqueueEdit(edit: IslandPlayerCommand, complete: Completion): boolean {
    if (!this.options.publishEdit || !this.admit(edit)) return false;
    if ("defId" in edit && (!ELEMENT_BY_ID[edit.defId] || edit.defId.startsWith("custom_"))) {
      this.flush();
      return false;
    }
    let command: IslandPlayerCommand;
    try { command = structuredClone(edit); } catch { return false; }
    this.queue.push({ kind: "edit", edit: command, complete });
    this.dispatch();
    return true;
  }

  hasPendingEdits() { return this.active?.operations[0]?.kind === "edit" || this.queue.some(item => item.kind === "edit"); }

  private eligible(state: GameState, edit?: IslandPlayerCommand) {
    return this.options.eligible ? this.options.eligible(state) :
      edit ? canBackgroundEdit(state, edit) : canBackgroundSimulate(state);
  }

  private admit(edit?: IslandPlayerCommand) {
    const state = this.current();
    const island = islandIdentity(state);
    if (this.island !== island) {
      this.reset();
      this.island = island;
    }
    if (this.failed && this.queue.length) return true;
    // A cheap clock step still belongs behind an expensive, already queued terrain edit.
    if (!this.failed && !edit && (this.active || this.queue.length)) return true;
    if (this.failed || !this.eligible(state, edit)) {
      this.flush();
      return false;
    }
    return true;
  }

  /** Settle the current queue locally before a synchronous save or dependent player action. */
  flush() {
    if (!this.active && !this.queue.length) return;
    const island = this.island;
    const pending = this.takePending();
    for (let next = takeWork(pending); next; next = takeWork(pending)) {
      const { operations, work } = next;
      if (island !== islandIdentity(this.current())) {
        this.cancelOperations([...operations, ...pending]);
        return;
      }
      this.applyLocally(operations[0], work);
    }
  }

  /** An island replacement cancels its old queue and fences every late response. */
  reset() { this.cancelOperations(this.takePending()); }

  dispose() { this.reset(); }

  private cancelOperations(pending: Operation[]) {
    for (const operation of pending) if (operation.kind === "edit") operation.complete(undefined);
  }

  private takePending() {
    const pending = [...(this.active?.operations ?? []), ...this.queue];
    if (this.localTimer !== undefined) clearTimeout(this.localTimer);
    this.localTimer = undefined;
    this.generation++;
    this.revision = 0;
    this.queue = [];
    this.cancelInFlight();
    this.worker?.terminate();
    this.worker = undefined;
    this.world = undefined;
    this.island = undefined;
    this.encoder = new IslandCheckpointEncoder();
    return pending;
  }

  private cancelInFlight() {
    if (this.active?.batchTimer !== undefined) clearTimeout(this.active.batchTimer);
    this.active = undefined;
  }

  private dispatch() {
    if (this.active || !this.queue.length) return;
    if (this.failed) {
      this.scheduleLocalReplay();
      return;
    }
    const before = this.current();
    if (this.island !== islandIdentity(before)) {
      this.reset();
      return;
    }
    const first = this.queue[0];
    if (!this.eligible(before, first.kind === "edit" ? first.edit : undefined)) {
      if (first.kind === "tick") {
        const { work } = takeWork(this.queue)!;
        this.runLocal(work.steps!);
        this.dispatch();
      } else this.flush();
      return;
    }
    const replacement = this.world !== before;
    if (replacement) this.generation++;
    const { operations, work } = takeWork(this.queue)!;
    const command: SimulationAdvance = {
      generation: this.generation,
      request: ++this.sequence,
      revision: this.revision,
      snapshot: replacement ? before : undefined,
      ...work,
    };
    const staged = replacement && (this.encoder.base !== 0 || before.elements.length >= 1200 ||
      Object.keys(before.infrastructure?.voxels ?? {}).length > 64);
    // A CPU-bound worker cannot answer a heartbeat until its calculation finishes. Keep ownership
    // until it replies or reports an actual error to avoid repeating that work on the page.
    const flight = this.active = { command, operations, before };
    try {
      const worker = this.getWorker();
      if (staged) this.transmitSnapshot(worker, flight, work);
      else worker.postMessage(command satisfies SimulationWireMessage);
    } catch {
      this.fail();
    }
  }

  private transmitSnapshot(worker: Worker, flight: InFlight, work: SimulationWork) {
    const { generation, request, revision } = flight.command;
    const { next, header, delta } = this.encoder.prepare({ state: flight.before }, true);
    flight.transport = next;
    const post = (checkpoint: SaveWorkerRequest, final = false) => {
      worker.postMessage({ generation, request, revision, checkpoint, work: final ? work : undefined } satisfies SimulationWireMessage);
    };
    post({ kind: "begin", sequence: request, base: this.encoder.base, header });
    const send = (offset: number) => {
      if (this.active !== flight || this.worker !== worker) return;
      try {
        const batch = checkpointBatch(delta, offset);
        if (batch.entries.length) post({ kind: "entries", sequence: request, entries: batch.entries });
        if (batch.end < delta.length) flight.batchTimer = setTimeout(() => send(batch.end), 12);
        else post({ kind: "encode", sequence: request }, true);
      } catch {
        this.fail();
      }
    };
    send(0);
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = (this.options.createWorker ?? createSimulationWorker)();
    this.worker = worker;
    worker.onmessage = ({ data }: MessageEvent<SimulationResponse>) => {
      if (this.worker === worker) this.receive(data);
    };
    worker.onerror = worker.onmessageerror = () => {
      if (this.worker === worker) this.fail();
    };
    return worker;
  }

  private receive(response: SimulationResponse) {
    const active = this.active;
    if (!active || response.generation !== active.command.generation || response.request !== active.command.request) return;
    const operation = active.operations[0];
    if (response.revision !== active.command.revision + 1 ||
        (operation.kind === "edit" ? response.kind !== "edited" : response.kind !== "advanced")) {
      this.fail();
      return;
    }
    if (this.island !== islandIdentity(this.current())) {
      this.reset();
      return;
    }
    if (active.transport) this.encoder.accept(active.command.request, active.transport);
    if (this.current() !== active.before) {
      // A synchronous island edit committed first. Retry all unacknowledged work once against it.
      this.queue.unshift(...active.operations);
      this.cancelInFlight();
      this.dispatch();
      return;
    }
    if (response.kind === "rejected") return;
    let next: GameState;
    try {
      next = applySimulationPatch(active.before, response.patch);
      registerIslandEditDelta(next, active.before, response.delta);
    } catch {
      this.fail();
      return;
    }
    this.cancelInFlight();
    this.revision = response.revision;
    this.world = next;
    try {
      if (response.kind === "edited" && operation.kind === "edit") {
        this.options.publishEdit?.(next, response.result);
        operation.complete(response.result);
      } else if (response.kind === "advanced") this.publish(next, response.changed);
    } finally {
      this.dispatch();
    }
  }

  private fail() {
    this.failed = true;
    const island = this.island;
    const pending = this.takePending();
    if (island !== islandIdentity(this.current())) {
      this.cancelOperations(pending);
      return;
    }
    this.island = island;
    this.queue = pending;
    this.scheduleLocalReplay();
  }

  private scheduleLocalReplay() {
    if (this.localTimer !== undefined || !this.queue.length) return;
    this.localTimer = setTimeout(() => {
      this.localTimer = undefined;
      if (this.island !== islandIdentity(this.current())) {
        this.reset();
        return;
      }
      const next = takeWork(this.queue, 1);
      if (!next) return;
      try { this.applyLocally(next.operations[0], next.work); }
      finally { this.scheduleLocalReplay(); }
    }, 16);
  }

  private applyLocally(operation: Operation, work: SimulationWork) {
    if (operation.kind === "tick") {
      this.runLocal(work.steps!);
      return;
    }
    let completed;
    try { completed = runSimulationEdit(this.current(), operation.edit); } catch {
      operation.complete({ ok: false, reason: "This edit could not be applied." });
      return;
    }
    this.options.publishEdit?.(completed.state, completed.result);
    operation.complete(completed.result);
  }
}
