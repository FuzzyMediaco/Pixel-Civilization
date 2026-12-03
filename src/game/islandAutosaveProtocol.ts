import { islandSaveKey, modeSaveRecords } from "./activeIsland";
import type { DeviceWritePlan, DeviceWriteReceipt } from "./deviceCheckpoint";
import { slotKey } from "./deviceSaves";
import { namedIslandSaveRecords } from "./saveSlots";
import type { GameState, PlacedElement } from "./simulation";
import type { Infrastructure } from "./terrain";
import type { VoxelTilePatch } from "./voxelTerrain";

export interface AutosaveSnapshot {
  state: GameState;
  named?: { index: number; name: string } | null;
}

export const autosaveKey = ({ state, named }: AutosaveSnapshot) => named ? slotKey(named.index) : islandSaveKey(state);

export function encodeIslandCheckpoint({ state, named }: AutosaveSnapshot) {
  const { key, value, pointers } = named
    ? namedIslandSaveRecords(named.index, named.name, state)
    : modeSaveRecords(state);
  return { key, data: JSON.stringify(value), pointers };
}

type Entry = PlacedElement | VoxelTilePatch | Infrastructure["undo"][number] |
  NonNullable<GameState["constructionHistory"]>[number] | NonNullable<GameState["cityHistory"]>[number];
type Entries = Map<string, Entry>;
type EntryBatch = [string, Entry][];

interface CheckpointIndex {
  elements: number;
  voxels?: string[];
  construction?: string[];
  city?: string[];
  undo?: string[];
  redo?: string[];
}

interface CheckpointHeader {
  snapshot: AutosaveSnapshot;
  index: CheckpointIndex;
  mutableEntries: EntryBatch;
}

export type SaveWorkerRequest = { sequence: number } & (
  { kind: "begin"; base: number; header: CheckpointHeader } |
  { kind: "entries"; entries: EntryBatch } |
  { kind: "encode" }
);

export type SaveWorkerResponse = { sequence: number } & (
  { kind: "saved"; key: string; data: string; pointers: [string, string][] } |
  { kind: "failed" }
);

export type AutosaveWorkerRequest = SaveWorkerRequest | { kind: "persist"; sequence: number; plan: DeviceWritePlan };
export type AutosaveWorkerResponse = SaveWorkerResponse | { kind: "durable"; sequence: number; receipt?: DeviceWriteReceipt };

const elementKey = (index: number) => `element/${index}`;
const voxelKey = (key: string) => `voxel/${key}`;

/** Compare flat rows and the usual list of synergy tags against a captured value. Other nested
 * records can mutate in place and travel in the header's synchronous copy. */
function captureElement(element: PlacedElement, previous: PlacedElement | undefined): PlacedElement | undefined {
  const keys = Object.keys(element) as (keyof PlacedElement)[];
  let same = previous !== undefined && Object.keys(previous).length === keys.length;
  for (const key of keys) {
    const value = element[key];
    if (value === null || typeof value !== "object") {
      if (same && (!Object.is(value, previous![key]) || value === undefined && !Object.hasOwn(previous!, key))) same = false;
      continue;
    }
    if (key !== "synergies" || !Array.isArray(value)) return;
    const tags = previous?.synergies;
    if (same && (!tags || tags.length !== value.length)) same = false;
    for (let index = 0; index < value.length; index++) {
      if (typeof value[index] !== "string") return;
      if (same && value[index] !== tags![index]) same = false;
    }
  }
  return same ? previous : { ...element, ...(Array.isArray(element.synergies) && { synergies: element.synergies.slice() }) };
}

export function checkpointBatch(entries: EntryBatch, start: number) {
  let end = start;
  let weight = 0;
  while (end < entries.length && weight < 256) {
    const [key] = entries[end++];
    weight += key.startsWith("element/") ? 1 : key.startsWith("voxel/") ? 16 : 128;
  }
  return { end, entries: entries.slice(start, end) };
}

export class IslandCheckpointEncoder {
  private journalKeys = new WeakMap<object, string>();
  private nextJournalKey = 0;
  private acknowledged: Entries = new Map();
  base = 0;

  prepare(snapshot: AutosaveSnapshot, includeToasts = false) {
    const { state } = snapshot;
    const infrastructure = state.infrastructure;
    const index: CheckpointIndex = { elements: state.elements.length };
    const next: Entries = new Map();
    const delta: EntryBatch = [];
    const mutableEntries: EntryBatch = [];
    const capture = (key: string, entry: Entry) => {
      next.set(key, entry);
      if (this.acknowledged.get(key) !== entry) delta.push([key, entry]);
    };
    for (const [n, element] of state.elements.entries()) {
      const key = elementKey(n);
      const entry = captureElement(element, this.acknowledged.get(key) as PlacedElement | undefined);
      if (entry) capture(key, entry);
      else {
        // Clone these with the header, before a later tick can change something nested.
        mutableEntries.push([key, element]);
      }
    }
    if (infrastructure?.voxels) {
      index.voxels = Object.keys(infrastructure.voxels);
      for (const key of index.voxels) capture(voxelKey(key), infrastructure.voxels[key]);
    }
    const journal = (entries?: readonly Entry[]) => entries?.map(entry => {
      let key = this.journalKeys.get(entry);
      if (!key) {
        key = `journal/${this.nextJournalKey++}`;
        this.journalKeys.set(entry, key);
      }
      capture(key, entry);
      return key;
    });
    index.construction = journal(state.constructionHistory);
    index.city = journal(state.cityHistory);
    index.undo = journal(infrastructure?.undo);
    index.redo = journal(infrastructure?.redo);
    const header: CheckpointHeader = {
      snapshot: {
        ...snapshot,
        state: {
          ...state,
          elements: [],
          toasts: includeToasts ? state.toasts : [],
          constructionHistory: undefined,
          cityHistory: undefined,
          infrastructure: infrastructure && { ...infrastructure, voxels: undefined, undo: [], redo: undefined },
        },
      },
      index,
      mutableEntries,
    };
    return { next, delta, header };
  }

  accept(sequence: number, next: Entries) {
    this.base = sequence;
    this.acknowledged = next;
  }
}

/** One incomplete checkpoint is staged at a time. Only a complete, acknowledged index may be reused. */
export class IslandSnapshotDecoder {
  private base = 0;
  private acknowledged: Entries = new Map();
  private staged?: { sequence: number; header: CheckpointHeader; entries: Entries };

  receive(message: SaveWorkerRequest): { kind: "snapshot"; sequence: number; snapshot: AutosaveSnapshot } |
    { kind: "failed"; sequence: number } | undefined {
    const { sequence } = message;
    try {
      if (message.kind === "begin") {
        if (this.staged || message.base !== this.base || sequence <= this.base) throw Error("Unexpected checkpoint revision");
        this.staged = { sequence, header: message.header, entries: new Map(message.header.mutableEntries) };
        return;
      }
      const stage = this.staged;
      if (!stage || stage.sequence !== sequence) throw Error("Checkpoint sequence mismatch");
      if (message.kind === "entries") {
        for (const [key, entry] of message.entries) stage.entries.set(key, entry);
        return;
      }
      const next: Entries = new Map();
      const take = <T extends Entry>(key: string) => {
        const entry = stage.entries.get(key) ?? this.acknowledged.get(key);
        if (!entry) throw Error("Checkpoint entry missing");
        next.set(key, entry);
        return entry as T;
      };
      const { snapshot, index } = stage.header;
      const { state } = snapshot;
      state.elements = Array.from({ length: index.elements }, (_, i) => take<PlacedElement>(elementKey(i)));
      state.constructionHistory = index.construction?.map(key => take<NonNullable<GameState["constructionHistory"]>[number]>(key));
      state.cityHistory = index.city?.map(key => take<NonNullable<GameState["cityHistory"]>[number]>(key));
      if (state.infrastructure) {
        state.infrastructure.voxels = index.voxels && Object.fromEntries(index.voxels.map(key => [key, take<VoxelTilePatch>(voxelKey(key))]));
        if (index.undo) state.infrastructure.undo = index.undo.map(key => take<Infrastructure["undo"][number]>(key));
        else delete (state.infrastructure as Partial<Infrastructure>).undo;
        state.infrastructure.redo = index.redo?.map(key => take<Infrastructure["undo"][number]>(key));
      }
      this.base = sequence;
      this.acknowledged = next;
      this.staged = undefined;
      return { kind: "snapshot", sequence, snapshot };
    } catch {
      this.staged = undefined;
      return { kind: "failed", sequence };
    }
  }
}

export class IslandCheckpointDecoder {
  private decoder = new IslandSnapshotDecoder();

  receive(message: SaveWorkerRequest): SaveWorkerResponse | undefined {
    const result = this.decoder.receive(message);
    if (!result || result.kind === "failed") return result;
    try {
      return { kind: "saved", sequence: result.sequence, ...encodeIslandCheckpoint(result.snapshot) };
    } catch {
      return { kind: "failed", sequence: result.sequence };
    }
  }
}
