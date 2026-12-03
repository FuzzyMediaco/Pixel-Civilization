import { ELEMENT_BY_ID, getStandardFootprintForLevel } from "./catalog";
import { bridgeTier } from "./bridgeWorks";
import { restyleGroup, type StyleChoice } from "./bulkStyle";
import { restyleCatalogBridge } from "./catalogBridge";
import { transfer } from "./cityEconomy";
import { rememberBuildingEdit } from "./constructionHistory";
import { rememberCityEdit, undoIslandEdit, type IslandUndoScope } from "./islandHistory";
import { eraElementName, type EraKey } from "./eraStyles";
import { applyNetworkStroke } from "./roadConstruction";
import {
  planConstruction, planRelocation, pushToast, randomVariant, recomputeConnectivityAndMetrics,
  relocateGroup, relocatePlacedElement, removePlacedElements, resizeCrossing, resizeElementForLevel,
  upgradeElementDirect, upgradeGroup, type GameState, type PlacedElement,
} from "./simulation";
import { settleStreetFacing } from "./streetFacing";
import type { SculptReplay } from "./sculptEngine";
import { applyLandformPlacement, commitSculptReplay, type GridPoint } from "./terrain";

type BuildSettings = { level: number; rotation: number; faceManually?: boolean; variant?: number };

export type IslandPlayerCommand = (
  | ({ kind: "place"; id: string; defId: string; gx: number; gz: number } & BuildSettings)
  | ({ kind: "network"; id: string; defId: string; points: GridPoint[]; maxSpend?: number } & BuildSettings)
  | { kind: "move"; id: string; gx: number; gz: number }
  | { kind: "group-move"; ids: readonly string[]; gx: number; gz: number }
  | { kind: "upgrade"; id: string }
  | { kind: "group-upgrade"; ids: readonly string[] }
  | { kind: "restyle"; ids: readonly string[]; choice: StyleChoice }
  | { kind: "god-model"; id: string; level?: number; variant?: number | "next" }
  | { kind: "remove"; ids: readonly string[] }
  | { kind: "sculpt"; replay: SculptReplay }
  | { kind: "undo"; scope?: IslandUndoScope }
) & { label: string; displayEra?: EraKey };

export interface IslandPlayerCommandResult {
  ok: boolean;
  undoLabel?: string;
  reason?: string;
  editLabel?: string;
  placements?: { id: string; defId: string; gx: number; gz: number }[];
  cost?: number;
  count?: number;
  skipped?: [string, number][];
}

/** The identical validation, costs, and journals run in the worker and the local fallback. */
export function applyIslandPlayerCommand(draft: GameState, command: IslandPlayerCommand): IslandPlayerCommandResult {
  const result = applyCommand(draft, command);
  if (result.ok && command.kind !== "sculpt" && command.kind !== "undo") result.undoLabel = command.label;
  return result;
}

export function journalIslandPlayerCommand(before: GameState, after: GameState, result: IslandPlayerCommandResult) {
  if (!result.ok || !result.undoLabel) return;
  rememberBuildingEdit(before, after, result.undoLabel);
  rememberCityEdit(before, after, result.undoLabel);
}

function applyCommand(state: GameState, command: IslandPlayerCommand): IslandPlayerCommandResult {
  switch (command.kind) {
    case "place": {
      const selected = ELEMENT_BY_ID[command.defId];
      if (!selected || state.gameOver) return { ok: false };
      const { gx, gz, id } = command;
      const plan = planConstruction(state, selected, gx, gz, command.level, command.rotation, command.faceManually);
      const { def, level, spanX, spanZ, rotation, overWater, replaceId, cost } = plan;
      if (!plan.valid) return { ok: false, reason: plan.reason, cost };
      const variant = command.variant ?? randomVariant(def.id);
      if (cost) transfer(state, "treasury", "outside", cost, "Construction");
      const placed: PlacedElement = {
        id, defId: def.id, gx, gz, spanX, spanZ, rotation, level, variant,
        connected: false, hasPoliceCover: false, hasFireCover: false, nuisancePenalty: 0,
        maintTimerSec: 0, disrepair: false, onFire: false, animProgress: 1, animKind: "place",
        ...(overWater && { overWater: true }),
        ...(plan.roadAxis && { roadAxis: plan.roadAxis }),
        ...(plan.pedestrianDeck && { pedestrianDeck: true }),
      };
      if (replaceId) {
        placed.waterUnderlay = state.elements.find(site => site.id === replaceId);
        state.elements = state.elements.filter(site => site.id !== replaceId);
      }
      state.elements.push(placed);
      applyLandformPlacement(state, placed);
      settleStreetFacing(state, placed, command.faceManually === true);
      describeAutoBridge(state, selected.id, [placed], command.displayEra);
      recomputeConnectivityAndMetrics(state);
      return { ok: true, cost, placements: [placementResult(placed)] };
    }
    case "network": {
      let index = 0;
      const plan = applyNetworkStroke(state, command.defId, command.points, command.level, command.rotation,
        command.faceManually, command.variant, () => command.id + "_" + ++index, { maxSpend: command.maxSpend });
      if (!plan.valid || !plan.placed.length) return { ok: false, reason: plan.reason, cost: plan.cost };
      describeAutoBridge(state, command.defId, plan.placed, command.displayEra);
      recomputeConnectivityAndMetrics(state);
      return { ok: true, placements: plan.placed.map(placementResult), cost: plan.cost };
    }
    case "move": {
      const target = state.elements.find(site => site.id === command.id);
      if (!target || !relocatePlacedElement(state, target, command.gx, command.gz)) return { ok: false };
      if (ELEMENT_BY_ID[target.defId].isRoadNetwork) settleStreetFacing(state, target, false);
      recomputeConnectivityAndMetrics(state);
      return { ok: true };
    }
    case "group-move": {
      const plan = relocateGroup(state, command.ids, command.gx, command.gz);
      return { ok: plan.valid, reason: plan.reason, count: plan.targets.length };
    }
    case "upgrade":
      return upgradeElementDirect(state, command.id);
    case "group-upgrade": {
      const result = upgradeGroup(state, command.ids);
      return { ok: result.upgraded > 0, count: result.upgraded, cost: result.spent, skipped: [...result.skipped] };
    }
    case "restyle": {
      const count = restyleGroup(state, command.ids, command.choice);
      return { ok: count > 0, count };
    }
    case "god-model": {
      const site = state.elements.find(item => item.id === command.id);
      if (!site) return { ok: false };
      if (command.level !== undefined) {
        const crossing = state.infrastructure?.spans[site.gx + "," + site.gz];
        const joined = crossing && !crossing.run.startsWith("junction-");
        const level = joined ? bridgeTier(crossing) : site.level;
        if (command.level !== level && !(joined ? resizeCrossing(state, site, command.level) : resizeElementForLevel(state, site, command.level))) {
          const [width, depth] = getStandardFootprintForLevel(ELEMENT_BY_ID[site.defId], command.level);
          return { ok: false, reason: `Clear a ${width}×${depth} site for this level.` };
        }
      }
      if (command.variant !== undefined) restyleCatalogBridge(state, site, command.variant === "next" ? undefined : command.variant);
      site.animProgress = .75;
      site.animKind = "upgrade";
      recomputeConnectivityAndMetrics(state);
      return { ok: true };
    }
    case "remove": {
      const selected = new Set(command.ids);
      if (!state.elements.some(site => selected.has(site.id))) return { ok: false };
      removePlacedElements(state, selected);
      recomputeConnectivityAndMetrics(state);
      return { ok: true };
    }
    case "sculpt": {
      const result = commitSculptReplay(state, command.replay);
      if (result.ok) recomputeConnectivityAndMetrics(state);
      return result;
    }
    case "undo": {
      const result = undoIslandEdit(state, command.scope);
      return { ok: result.ok, reason: result.reason, editLabel: result.label };
    }
  }
}

function placementResult({ id, defId, gx, gz }: PlacedElement) { return { id, defId, gx, gz }; }

function describeAutoBridge(state: GameState, selectedId: string, placed: readonly PlacedElement[], era?: EraKey): void {
  const bridge = placed.find(site => site.defId !== selectedId);
  if (bridge && !state.achievements?.includes("bridge_builder")) {
    pushToast(state, "merge", "Auto-Bridge: " + eraElementName(bridge.defId, era),
      "Roads dragged across water become bridges automatically.");
  }
}
