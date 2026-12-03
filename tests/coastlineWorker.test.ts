import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { beachSurfMask, editedCoastline } from "../src/game/coastline";
import { createCoastlineWorker } from "../src/game/coastline.worker";
import { CoastlineWorkerClient, type CoastlineWorkerRequest, type CoastlineWorkerResponse } from "../src/game/coastlineWorkerClient";
import { cellIndex, GRID_SIZE } from "../src/game/mapBounds";
import { createInitialGameState, type GameState, type PlacedElement } from "../src/game/simulation";
import { ensureInfrastructure, getTerrainCell, SEA } from "../src/game/terrain";
import type { VoxelTilePatch } from "../src/game/voxelTerrain";

function useWorker(t: TestContext) {
  const workers: WorkerDouble[] = [];
  class WorkerDouble {
    requests: CoastlineWorkerRequest[] = [];
    onmessage?: (event: { data: CoastlineWorkerResponse }) => void;
    onerror?: () => void;
    stopped = false;
    private calculate = createCoastlineWorker();

    constructor() { workers.push(this); }

    postMessage(request: CoastlineWorkerRequest, transfer: ArrayBuffer[] = []) {
      assert.equal(this.stopped, false);
      this.requests.push(structuredClone(request, { transfer }));
    }

    terminate() { this.stopped = true; }

    async prepare() {
      for (let attempt = 0; attempt < 150 && this.requests.at(-1)?.kind !== "calculate"; attempt++) await delay(2);
      const submitted = this.requests.splice(0);
      assert.equal(submitted.at(-1)?.kind, "calculate", "The staged transport must reach its calculation.");
      let response: CoastlineWorkerResponse | undefined;
      for (const part of submitted) response = this.calculate(part);
      assert.equal(response?.kind, "result");
      assert.ok(response?.kind === "result");
      const transferred = structuredClone(response, {
        transfer: [response.result.coast.buffer as ArrayBuffer, response.result.surf.buffer as ArrayBuffer],
      });
      assert.equal(response.result.coast.byteLength, 0);
      assert.equal(response.result.surf.byteLength, 0);
      return { submitted, deliver: () => this.onmessage?.({ data: transferred }) };
    }
  }

  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "Worker");
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: WorkerDouble });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "Worker", descriptor);
    else Reflect.deleteProperty(globalThis, "Worker");
  });
  return workers;
}

function element(defId: string, gx: number, gz: number): PlacedElement {
  return { id: defId, defId, gx, gz, spanX: 1, spanZ: 1, level: 1, rotation: 0, variant: 0, placedAt: 0,
    connected: true, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
    maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 0, animKind: "place" };
}

function populatedShore() {
  const state = createInitialGameState("god");
  state.elements = [element("ferry_landings", -5, 24), element("boardwalks", -4, 24)];
  const infra = ensureInfrastructure(state);
  const voxels: Record<string, VoxelTilePatch> = {};
  for (let gx = -10; gx < 10; gx++) {
    voxels[`${gx},24`] = { v: 1, cols: { 34: { y: 1, w: "dry" } } };
  }
  voxels["-5,24"] = { v: 1, cols: {}, beach: Array(256).fill(-35) };
  infra.voxels = voxels;
  infra.cells["1,25"] = { ...getTerrainCell(state, 1, 25), water: "fresh", waterLevel: SEA, depth: 1, elevation: SEA - 1 };
  const natural = new Uint8Array((GRID_SIZE * 4) ** 2).fill(86);
  const tide = new Uint8Array(natural.length).fill(1);
  return { state, natural, tide };
}

function exactResult(client: CoastlineWorkerClient, state: GameState, natural: Uint8Array, tide?: Uint8Array) {
  const actual = client.take();
  assert.ok(actual);
  const surf = new Uint8Array(GRID_SIZE ** 2);
  beachSurfMask(state, surf);
  assert.deepEqual(actual.coast, editedCoastline(state, natural, tide));
  assert.deepEqual(actual.surf, surf);
  assert.equal(client.take(), undefined);
  return actual;
}

test("staged coastline requests publish the newest exact masks and reverse voxel and legacy cell edits", async t => {
  const workers = useWorker(t);
  let ready = 0;
  const client = new CoastlineWorkerClient(() => ready++);
  t.after(() => client.reset());
  const { state, natural, tide } = populatedShore();
  const newer = { ...state, elements: [element("docks", 31, 24)], infrastructure: {
    ...state.infrastructure!, cells: {}, voxels: { ...state.infrastructure!.voxels },
  } };
  delete newer.infrastructure.voxels["-7,24"];
  newer.infrastructure.voxels["3,24"] = { v: 1, cols: { 34: { y: -1, w: "salt", wl: SEA } } };

  client.enqueue(state, natural, tide);
  const worker = workers[0];
  client.enqueue({ ...state, elements: [] }, natural, tide);
  client.enqueue(newer, natural, tide);
  const first = await worker.prepare();
  const firstHeader = first.submitted[0];
  assert.ok(firstHeader.kind === "begin");
  assert.deepEqual(firstHeader.berths.map(e => e.defId), ["ferry_landings"]);
  const batches = first.submitted.filter(part => part.kind === "tiles");
  assert.equal(batches.length, 3);
  assert.ok(batches.every(batch => batch.voxels.length <= 8));
  assert.equal(natural.byteLength, (GRID_SIZE * 4) ** 2);
  assert.equal(tide.byteLength, natural.byteLength);
  first.deliver();
  assert.equal(ready, 0);
  assert.equal(client.take(), undefined);

  const latest = await worker.prepare();
  const latestHeader = latest.submitted[0];
  assert.ok(latestHeader.kind === "begin");
  assert.equal(latestHeader.sequence, firstHeader.sequence + 2);
  assert.equal(latestHeader.natural, undefined);
  const [delta] = latest.submitted.filter(part => part.kind === "tiles");
  assert.deepEqual(delta.cells, [["1,25", null]]);
  assert.deepEqual(delta.voxels.map(([key, tile]) => [key, tile === null]), [["3,24", false], ["-7,24", true]]);
  latest.deliver();
  assert.equal(ready, 1);
  assert.equal(exactResult(client, newer, natural, tide).surf[cellIndex(-5, 24)], 255);

  const undone = { ...newer, elements: [], infrastructure: undefined };
  client.enqueue(undone, natural, tide);
  (await worker.prepare()).deliver();
  assert.deepEqual(exactResult(client, undone, natural, tide).coast, natural);
  client.enqueue(state, natural, tide);
  (await worker.prepare()).deliver();
  assert.equal(exactResult(client, state, natural, tide).surf[cellIndex(-5, 24)], 0);
  assert.equal(ready, 3);
});

test("an island reset fences late coastline results and worker failure permits synchronous fallback", async t => {
  const workers = useWorker(t);
  let ready = 0;
  const client = new CoastlineWorkerClient(() => ready++);
  t.after(() => client.reset());
  const { state, natural, tide } = populatedShore();
  client.enqueue(state, natural, tide);
  const old = workers[0];
  const stale = await old.prepare();
  client.reset();
  assert.equal(old.stopped, true);
  stale.deliver();
  assert.equal(ready, 0);
  assert.equal(client.take(), undefined);

  const legacy = { ...state, terrainVersion: 1 as const, infrastructure: { ...state.infrastructure!, voxels: undefined } };
  const coarse = new Uint8Array(GRID_SIZE ** 2).fill(86);
  client.enqueue(legacy, coarse);
  const current = workers[1];
  (await current.prepare()).deliver();
  exactResult(client, legacy, coarse);
  assert.equal(ready, 1);

  client.enqueue(state, natural, tide);
  current.onerror?.();
  assert.equal(client.failed, true);
  assert.equal(current.stopped, true);
  assert.equal(ready, 2);
  assert.equal(client.take(), undefined);
});
