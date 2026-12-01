import type { GameState } from "./simulation";

/** Optional on entries made by older game builds. */
export interface IslandEditOrder {
  order?: number;
  actor?: string;
}

export function nextIslandEditOrder(state: GameState): number {
  const order = 1 + Math.max(state.undoOrder ?? 0, state.constructionHistory?.at(-1)?.order ?? 0,
    state.infrastructure?.undo.at(-1)?.order ?? 0, state.cityHistory?.at(-1)?.order ?? 0);
  state.undoOrder = order;
  return order;
}
