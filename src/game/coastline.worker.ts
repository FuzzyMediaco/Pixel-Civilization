import { beachSurfMask, editedCoastline } from "./coastline";
import type { CoastlineChanges, CoastlineWorkerRequest, CoastlineWorkerResponse } from "./coastlineWorkerClient";
import { GRID_SIZE } from "./mapBounds";
import type { TerrainCell } from "./terrain";
import type { VoxelTilePatch } from "./voxelTerrain";

function patch<T>(table: Record<string, T>, delta: CoastlineChanges<T>) {
  for (const [key, value] of delta) {
    if (value === null) delete table[key];
    else table[key] = value;
  }
}

/** Keep the current terrain tile records between requests. The request header can replace the base geography. */
export function createCoastlineWorker() {
  const cells: Record<string, TerrainCell> = Object.create(null);
  const voxels: Record<string, VoxelTilePatch> = Object.create(null);
  let natural: Extract<CoastlineWorkerRequest, { kind: "begin" }>["natural"];
  let active: Extract<CoastlineWorkerRequest, { kind: "begin" }> | undefined;

  return (request: CoastlineWorkerRequest): CoastlineWorkerResponse | undefined => {
    if (request.kind === "begin") {
      if (active) throw Error("A coastline calculation is already queued.");
      if (request.natural) natural = request.natural;
      active = request;
      return;
    }
    if (active?.sequence !== request.sequence) throw Error("Unexpected coastline request.");
    if (request.kind === "tiles") {
      patch(cells, request.cells);
      patch(voxels, request.voxels);
      return;
    }
    if (!natural) throw Error("Missing natural coastline.");
    const state = {
      terrainVersion: active.terrainVersion,
      elements: active.berths,
      infrastructure: { revision: 0, cells, voxels, spans: {}, conduits: {}, streets: {}, storage: {}, undo: [] },
    };
    active = undefined;
    const edited = editedCoastline(state, natural.natural, natural.naturalTide);
    const coast = edited === natural.natural ? natural.natural.slice() : edited;
    const surf = new Uint8Array(GRID_SIZE ** 2);
    beachSurfMask(state, surf);
    return { kind: "result", sequence: request.sequence, result: { coast, surf } };
  };
}

if (typeof self !== "undefined") {
  const thread = self as unknown as {
    onmessage: (event: MessageEvent<CoastlineWorkerRequest>) => void;
    postMessage: (response: CoastlineWorkerResponse, transfer?: Transferable[]) => void;
  };
  const calculate = createCoastlineWorker();
  thread.onmessage = ({ data }) => {
    try {
      const response = calculate(data);
      if (response?.kind === "result") {
        // Both results own their buffers, including the copied no-edit shoreline.
        thread.postMessage(response, [response.result.coast.buffer as ArrayBuffer, response.result.surf.buffer as ArrayBuffer]);
      }
    } catch {
      thread.postMessage({ kind: "failed", sequence: data.sequence });
    }
  };
}
