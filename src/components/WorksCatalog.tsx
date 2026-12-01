import { Fragment } from "react";
import { Construction, Eraser, GitFork, Landmark, Lock, Shield, SlidersHorizontal, TrainFront, Waypoints, type LucideIcon } from "lucide-react";
import { buildingCharges } from "../game/cityEconomy";
import { WORKS_TOOLS, worksToolFor, type LandKind } from "../game/sculptTools";
import type { GameState } from "../game/simulation";
import { AQUEDUCT_TILE_COST, toolStageAccess } from "../game/terrain";

const ICONS: Record<string, LucideIcon> = { Waypoints, Landmark, SlidersHorizontal, GitFork, Lock, Shield, Eraser };

export function WorksCatalog({ state, onPick, onTransit }: { state: GameState; onPick: (kind: LandKind) => void; onTransit: () => void }) {
  const charges = buildingCharges(state);
  return (
    <div className="ui-cards is-compact ui-works-cards" role="group" aria-label="Works tools">
      {WORKS_TOOLS.map(tool => {
        const Icon = ICONS[tool.icon] ?? Construction;
        const stage = toolStageAccess(state, worksToolFor(tool.kind));
        const locked = stage > 0;
        const caption = locked ? "Stage " + stage : tool.kind === "aqueduct" && charges
          ? "$" + AQUEDUCT_TILE_COST.toLocaleString() + " / tile" : tool.desc;
        return (
          <Fragment key={tool.kind}>
          {tool.kind === "erase" && <button type="button" className="ui-card is-compact" onClick={onTransit}>
            <span className="ui-works-ico" aria-hidden="true"><TrainFront size={20} /></span>
            <b>Transit</b><small>Lines, rail &amp; harbor</small>
          </button>}
          <button type="button" className="ui-card is-compact" disabled={locked}
            aria-label={tool.label + ", " + (locked ? "unlocks at " + caption : caption)} onClick={() => onPick(tool.kind)}>
            <span className="ui-works-ico" aria-hidden="true"><Icon size={20} /></span>
            <b>{tool.label}</b>
            <small>{caption}</small>
          </button>
          </Fragment>
        );
      })}
    </div>
  );
}
