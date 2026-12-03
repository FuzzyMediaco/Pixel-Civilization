import assert from "node:assert/strict";
import test from "node:test";
import { createInitialGameState, stepSimulation, type GameState } from "../src/game/simulation";
import { SimulationWorkerClient } from "../src/game/simulationWorkerClient";
import {
  applySimulationPatch, type SimulationAdvance, type SimulationResponse, type SimulationStep, type SimulationWireMessage,
} from "../src/game/simulationWorkerProtocol";
import { SimulationWorkerRuntime } from "../src/game/simulationWorkerRuntime";
import { ensureInfrastructure } from "../src/game/terrain";

const syntheticStep = (state: GameState, elapsed: number, visible: boolean) => {
  if (!visible) return false;
  state.activePlaySec += elapsed;
  state.money += elapsed * 100;
  return true;
};

class ManualWorker {
  onmessage?: (event: { data: SimulationResponse }) => void;
  onerror?: () => void;
  onmessageerror?: () => void;
  private runtime = new SimulationWorkerRuntime(syntheticStep);
  sent: SimulationWireMessage[] = [];
  closed = false;
  postMessage(command: SimulationWireMessage) { this.sent.push(structuredClone(command)); }
  reply(index: number) {
    const data = this.runtime.receiveWire(this.sent[index]);
    if (data) this.onmessage?.({ data: structuredClone(data) });
  }
  command(index: number): SimulationAdvance {
    const command = this.sent[index];
    assert(!("checkpoint" in command));
    return command;
  }
  terminate() { this.closed = true; }
}

function fixture() {
  let view = createInitialGameState("god");
  const workers: ManualWorker[] = [];
  const local: SimulationStep[] = [];
  const published: GameState[] = [];
  const publish = (next: GameState) => {
    published.push(next);
    view = next;
  };
  const client = new SimulationWorkerClient(() => view, publish, steps => {
    local.push(...steps);
    for (const step of steps) syntheticStep(view, step.elapsed, step.visible);
  }, {
    createWorker: () => {
      const worker = new ManualWorker();
      workers.push(worker);
      return worker as unknown as Worker;
    },
    eligible: () => true,
    publishEdit: publish,
  });
  return { client, workers, local, published, read: () => view, replace(next: GameState) { view = next; } };
}

test("simulation authority advances in order and the next request acknowledges each candidate", () => {
  const f = fixture();
  assert(f.client.advance(.25));
  assert(f.client.advance(.5));
  assert.equal(f.workers[0].sent.length, 1);
  f.workers[0].reply(0);
  assert.equal(f.read().activePlaySec, .25);
  assert.equal(f.workers[0].command(1).snapshot, undefined);
  assert.equal(f.workers[0].sent[1].revision, 1);
  f.workers[0].reply(1);
  assert.equal(f.read().activePlaySec, .75);
  assert.equal(f.published.length, 2);
  assert.equal(f.local.length, 0);
  f.client.dispose();
});

test("a synchronous edit fences a stale candidate and replays elapsed time once on the edited revision", () => {
  const f = fixture();
  f.client.advance(.25);
  f.client.advance(.5);
  const initial = f.workers[0].sent[0];
  f.replace({ ...f.read(), money: 700, undoOrder: 7 });
  f.workers[0].reply(0);
  assert.equal(f.published.length, 0);
  const next = f.workers[0].command(1);
  assert(next.generation > initial.generation);
  assert.equal(next.snapshot?.money, 700);
  assert.equal(next.snapshot?.undoOrder, 7);
  assert.deepEqual(next.steps?.map(step => step.elapsed), [.25, .5]);
  f.workers[0].reply(1);
  assert.equal(f.read().activePlaySec, .75);
  assert.equal(f.read().money, 775);
  assert.equal(f.read().undoOrder, 7);
  f.client.dispose();
});

test("an island swap fences the old worker and its elapsed time", () => {
  const f = fixture();
  f.client.advance(.25);
  f.replace(createInitialGameState("real"));
  f.client.advance(.5);
  assert(f.workers[0].closed);
  f.workers[0].reply(0);
  f.workers[1].reply(0);
  assert.equal(f.read().activePlaySec, .5);
  assert.equal(f.read().mode, "real");
  assert.equal(f.published.length, 1);
  f.client.dispose();
});

test("failure replays the incomplete time locally once, even after a late worker reply", async () => {
  const f = fixture();
  f.client.advance(.25);
  f.workers[0].reply(0);
  f.client.advance(.5);
  f.client.advance(.75);
  f.workers[0].onerror?.();
  assert.equal(f.local.length, 0);
  const deadline = Date.now() + 3000;
  while (f.local.length < 2) {
    assert(Date.now() < deadline, "ordered local recovery did not finish");
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.deepEqual(f.local.map(step => step.elapsed), [.5, .75]);
  assert.equal(f.read().activePlaySec, 1.5);
  f.workers[0].reply(1);
  assert.equal(f.published.length, 1);
  assert.equal(f.client.advance(.25), false);
  f.client.dispose();
});

test("worker and canonical simulation agree across the same locked-clock steps", () => {
  const original = createInitialGameState("real");
  original.timeLocked = original.weatherLocked = true;
  let mirror = structuredClone(original);
  const local = structuredClone(original);
  const runtime = new SimulationWorkerRuntime();
  const serialized = (value: GameState) => JSON.parse(JSON.stringify(value));
  for (let number = 1; number <= 28; number++) {
    const steps = [{ elapsed: .25, visible: true }];
    const expected = stepSimulation(local, .25, true);
    const response = runtime.receive({ generation: 1, request: number, revision: number - 1,
      snapshot: number === 1 ? structuredClone(original) : undefined, steps });
    assert(response.kind === "advanced");
    assert.equal(response.changed, expected);
    mirror = applySimulationPatch(mirror, structuredClone(response.patch));
    assert.deepEqual(serialized(mirror), serialized(local));
  }
  const stale = runtime.receive({ generation: 1, request: 29, revision: 27, steps: [{ elapsed: .25, visible: true }] });
  assert.equal(stale.kind, "rejected");
});

const place = { kind: "place", id: "test-new-shop", defId: "shops", gx: 0, gz: 0, level: 1,
  rotation: 0, variant: 1, label: "Place shop" } as const;

test("a slow healthy simulation tick stays on the worker and keeps later work ordered", context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const f = fixture();
  assert(f.client.advance(.25));
  let completed = 0;
  assert(f.client.enqueueEdit(place, result => {
    assert(result?.ok);
    assert.equal(f.read().activePlaySec, .25);
    completed++;
  }));
  assert(f.client.advance(.5));
  context.mock.timers.tick(60_000);
  context.mock.timers.tick(40);
  const worker = f.workers[0];
  assert.equal(worker.closed, false);
  assert.equal(worker.sent.length, 1);
  assert.equal(f.local.length, 0);
  assert.equal(f.read().activePlaySec, 0);
  assert.equal(completed, 0);

  worker.reply(0);
  worker.reply(1);
  worker.reply(2);
  assert.equal(f.read().activePlaySec, .75);
  assert.equal(f.read().elements.length, 1);
  assert.equal(completed, 1);
  assert.equal(f.local.length, 0);
  f.client.dispose();
});

test("a streamed player edit may finish after its former watchdog deadline", context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const f = fixture();
  const works = ensureInfrastructure(f.read());
  works.voxels = Object.fromEntries(Array.from({ length: 66 }, (_, i) => [`${i},0`, { v: 1, cols: {} }]));
  let completed = 0;
  assert(f.client.enqueueEdit(place, result => { if (result?.ok) completed++; }));
  assert(f.client.advance(.5));
  const worker = f.workers[0];
  // Allow the staged terrain slices to be sent, then simulate an expensive edit on the worker.
  for (let batch = 0; batch < 6; batch++) context.mock.timers.tick(12);
  const commit = worker.sent.findIndex(message => "checkpoint" in message && message.checkpoint.kind === "encode");
  assert(commit > 0);
  context.mock.timers.tick(60_000);
  context.mock.timers.tick(40);
  assert.equal(worker.closed, false);
  assert.equal(completed, 0);
  assert.equal(f.local.length, 0);
  assert(f.client.hasPendingEdits());

  for (let packet = 0; packet <= commit + 1; packet++) worker.reply(packet);
  assert.equal(completed, 1);
  assert.equal(f.read().activePlaySec, .5);
  assert.equal(f.read().constructionHistory?.length, 1);
  assert.equal(f.local.length, 0);
  f.client.dispose();
});

test("typed edits share tick ordering and complete after a single accepted journal entry", () => {
  const f = fixture();
  f.client.advance(.25);
  let callbacks = 0;
  assert(f.client.enqueueEdit(place, result => {
    assert(result?.ok);
    assert.equal(f.read().elements[0].id, place.id);
    assert.equal(f.read().activePlaySec, .25);
    assert.equal(f.read().constructionHistory?.length, 1);
    callbacks++;
  }));
  assert(f.client.hasPendingEdits());
  f.client.advance(.5);
  f.workers[0].reply(0);
  assert.equal(f.workers[0].command(1).edit?.kind, "place");
  f.workers[0].reply(1);
  f.workers[0].reply(2);
  assert.equal(callbacks, 1);
  assert.equal(f.read().activePlaySec, .75);
  assert.equal(f.client.hasPendingEdits(), false);
  f.client.dispose();
});

test("a rebased player edit and an explicit flush only commit once", () => {
  const f = fixture();
  let callbacks = 0;
  f.client.enqueueEdit(place, result => { if (result?.ok) callbacks++; });
  f.replace({ ...f.read(), money: 8000 });
  f.workers[0].reply(0);
  assert.equal(callbacks, 0);
  assert(f.workers[0].command(1).snapshot?.money === 8000);
  f.client.flush();
  f.workers[0].reply(1);
  assert.equal(callbacks, 1);
  assert.equal(f.read().elements.length, 1);
  assert.equal(f.read().constructionHistory?.length, 1);
  f.client.dispose();
});

test("a lost worker replays its pending edit before all later elapsed time", async () => {
  const f = fixture();
  let callbacks = 0;
  const completed = new Promise<void>(resolve => {
    f.client.enqueueEdit(place, result => {
      assert(result?.ok);
      assert.equal(f.read().activePlaySec, 0);
      callbacks++;
      resolve();
    });
  });
  f.client.advance(.5);
  f.workers[0].onerror?.();
  await completed;
  f.workers[0].reply(0);
  f.client.flush();
  assert.equal(callbacks, 1);
  assert.equal(f.read().activePlaySec, .5);
  assert.equal(f.read().constructionHistory?.length, 1);
  f.client.dispose();
});

test("a game-over revision rejects player edits and a swapped island cancels completion", () => {
  const f = fixture();
  f.replace({ ...f.read(), gameOver: true });
  let result;
  f.client.enqueueEdit(place, value => { result = value; });
  f.workers[0].reply(0);
  assert.deepEqual(result, { ok: false });
  assert.equal(f.read().elements.length, 0);
  let cancelled = false;
  f.client.enqueueEdit(place, value => { cancelled = value === undefined; });
  f.replace(createInitialGameState("real"));
  f.workers[0].reply(1);
  assert(cancelled);
  assert.equal(f.read().elements.length, 0);
  f.client.dispose();
});

test("terrain-heavy admission stages a checkpoint before running the first requested revision", async () => {
  const f = fixture();
  const works = ensureInfrastructure(f.read());
  works.voxels = Object.fromEntries(Array.from({ length: 66 }, (_, i) => [`${i},0`, { v: 1, cols: {} }]));
  f.client.advance(.25);
  const worker = f.workers[0];
  const deadline = Date.now() + 3000;
  while (!worker.sent.some(message => "checkpoint" in message && message.checkpoint.kind === "encode")) {
    assert(Date.now() < deadline, "checkpoint was never complete");
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert(worker.sent.every(message => "checkpoint" in message));
  worker.sent.forEach((_, index) => worker.reply(index));
  assert.equal(f.read().activePlaySec, .25);
  assert.equal(Object.keys(f.read().infrastructure?.voxels ?? {}).length, 66);
  f.client.dispose();
});
