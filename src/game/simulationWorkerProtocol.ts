import { applySharedPatch, makeSharedPatch, type SharedPatch } from "./sharedPatch";
import { editIsland, unchangedIslandEditDelta } from "./islandEdit";
import {
  applyIslandPlayerCommand, journalIslandPlayerCommand, type IslandPlayerCommand, type IslandPlayerCommandResult,
} from "./islandPlayerCommand";
import type { SaveWorkerRequest } from "./islandAutosaveProtocol";
import type { IslandEditDelta } from "./islandEdit";
import type { GameState } from "./simulation";
import type { Infrastructure } from "./terrain";

export interface SimulationStep {
  elapsed: number;
  visible: boolean;
}

interface SimulationRevision {
  generation: number;
  request: number;
  revision: number;
  /** Sent on opening, or when a synchronous edit replaces the last published revision. */
  snapshot?: GameState;
}

export type SimulationWork = { steps: SimulationStep[]; edit?: never } | { edit: IslandPlayerCommand; steps?: never };
export type SimulationAdvance = SimulationRevision & SimulationWork;

export type SimulationWireMessage = SimulationAdvance | Omit<SimulationRevision, "snapshot"> & {
  checkpoint: SaveWorkerRequest;
  work?: SimulationWork;
};

type JournalChange<T> = { value: T | undefined };
interface SimulationPatch {
  world: SharedPatch;
  construction?: JournalChange<GameState["constructionHistory"]>;
  city?: JournalChange<GameState["cityHistory"]>;
  order?: JournalChange<GameState["undoOrder"]>;
  undo?: JournalChange<Infrastructure["undo"]>;
  redo?: JournalChange<Infrastructure["redo"]>;
}

interface SimulationCandidate {
  patch: SimulationPatch;
  delta: IslandEditDelta;
}

export type SimulationResponse = { generation: number; request: number; revision: number } & (
  (SimulationCandidate & { kind: "advanced"; changed: boolean }) |
  (SimulationCandidate & { kind: "edited"; result: IslandPlayerCommandResult }) |
  { kind: "rejected" }
);

/** Apply the same transaction policy in the worker and in the failure/closing fallback. */
export function runSimulationEdit(before: GameState, command: IslandPlayerCommand) {
  const rejected = (result: IslandPlayerCommandResult) => ({
    state: before,
    delta: { ...unchangedIslandEditDelta, terrainRevision: before.infrastructure?.revision ?? 0 },
    result,
  });
  if (before.gameOver && command.kind !== "undo") return rejected({ ok: false });
  let result!: IslandPlayerCommandResult;
  const transaction = editIsland(before, draft => {
    result = applyIslandPlayerCommand(draft, command);
  }, { journal: (base, next) => journalIslandPlayerCommand(base, next, result) });
  return result.ok ? { ...transaction, result } : rejected(result);
}

const journalChange = <T>(before: T | undefined, after: T | undefined): JournalChange<T> | undefined => {
  if (Object.is(before, after)) return;
  if (Array.isArray(before) && Array.isArray(after) && before.length === after.length &&
      before.every((entry, index) => Object.is(entry, after[index]))) return;
  return { value: after };
};

export function makeSimulationPatch(before: GameState, after: GameState): SimulationPatch {
  return {
    world: makeSharedPatch(before, after),
    construction: journalChange(before.constructionHistory, after.constructionHistory),
    city: journalChange(before.cityHistory, after.cityHistory),
    order: journalChange(before.undoOrder, after.undoOrder),
    undo: journalChange(before.infrastructure?.undo, after.infrastructure?.undo),
    redo: journalChange(before.infrastructure?.redo, after.infrastructure?.redo),
  };
}

export function applySimulationPatch(before: GameState, patch: SimulationPatch): GameState {
  const next = applySharedPatch(before, patch.world);
  if (patch.construction) next.constructionHistory = patch.construction.value;
  if (patch.city) next.cityHistory = patch.city.value;
  if (patch.order) next.undoOrder = patch.order.value;
  if (next.infrastructure && (patch.undo || patch.redo)) {
    next.infrastructure = { ...next.infrastructure };
    if (patch.undo) next.infrastructure.undo = patch.undo.value ?? [];
    if (patch.redo) next.infrastructure.redo = patch.redo.value;
  }
  return next;
}
