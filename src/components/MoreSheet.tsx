import { studioLabel } from "../game/studioClient";
import { loadTutorialProgress } from "../game/tutorialProgress";
import React from "react";
import { islandProductAvailable } from "../game/islandLicenses";
import { productForMode } from "../game/storeCatalog.mjs";
import { PlayerAccount } from "./PlayerAccount";
import { currentPlayer } from "../game/deviceSaves";
import {
  BookOpen,
  UserRound,
  ChevronLeft,
  Cloud,
  Download,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Map,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
} from "lucide-react";
import { type GameMode, STAGES } from "../game/catalog";
import type { GameState } from "../game/simulation";
import { PWAInstallRow } from "./PWAInstallRow";
import { BottomSheet, Button, ListRow } from "./ui";

export type CursorBehavior = "auto" | "select" | "place";
export type MorePage = "view" | "mode" | "god" | "settings" | "account" | "tutorial" | "downloads" | "islands" | null;

const MODES: { id: GameMode; title: string; desc: string }[] = [
  { id: "god", title: "God", desc: "Sandbox: free building, terrain sculpting, weather & clock." },
  { id: "real", title: "Real", desc: "Grow Stage 1 → 100 on a live treasury and balanced services." },
  { id: "survival", title: "Survival", desc: "Keep people happy, maintain services for free, and grow a resilient city." },
  { id: "idle", title: "Idle", desc: "Autonomous algorithmic planner grows a Stage 1–100 island." },
  { id: "manager", title: "Manager", desc: "Executive Yes/No decisions while customizing architectural styles." },
];
const TITLES: Record<Exclude<MorePage, null>, string> = {
  view: "View",
  mode: "Game Mode",
  god: "God Tools",
  settings: "Settings",
  account: studioLabel("account-title","Account"),
  tutorial: "Tutorial",
  downloads: studioLabel("downloads-title","Downloads"),
  islands: "Islands",
};

export function MoreSheet({
  saveNow,
  state,
  page,
  onPage,
  onClose,
  savedCount,
  slotCount,
  onSaves,
  onExamples,
  onSharedIslands,
  onOpenHandbook,
  onShop,
  onOpenPixBuilder,
  onChangeMode,
  onCopyIsland,
  onReset,
  viewTabs,
  view,
  godTools,
  tutorialMode,
  onStartTutorial,
  onResumeTutorial,
}: {
  saveNow: () => boolean;
  state: GameState;
  page: MorePage;
  onPage: (p: MorePage) => void;
  onClose: () => void;
  savedCount: number;
  slotCount: number;
  onSaves: () => void;
  onExamples: () => void;
  onSharedIslands?: () => void;
  onOpenHandbook: () => void;
  onShop:()=>void;
  onOpenPixBuilder?: () => void;
  onChangeMode: (m: GameMode) => void;
  onCopyIsland: () => void;
  onReset: () => void;
  viewTabs: React.ReactNode;
  view: React.ReactNode;
  godTools: React.ReactNode;
  tutorialMode?: GameMode | null;
  onStartTutorial?: (m: GameMode) => void;
  onResumeTutorial: () => void;
}) {
  const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, state.currentStage - 1))];
  const modeName = MODES.find((m) => m.id === state.mode)?.title ?? state.mode;
  const progress = page === "tutorial" ? loadTutorialProgress() : null;
  const resumable = !tutorialMode && progress?.mode === state.mode && progress.status === "paused";
  const back = page ? () => onPage(null) : undefined;

  return (
    <BottomSheet
      id="sheet-more"
      title={page ? TITLES[page] : "More"}
      height="content"
      onClose={onClose}
      onBack={back}
      scrollKey={page ?? "more"}
      closeLabel={page === "view" ? "Close View" : "Close More"}
      dock={page === "view" ? <div className="ui-sheet-dock">{viewTabs}</div> : undefined}
      subtitle={page ? undefined : modeName + (state.mode === "god" ? "" : " · Stg " + stage.stage)}
      headerLead={
        back && (
          <button
            type="button"
            className="ui-sheet-icon-btn"
            aria-label="Back to More"
            title="Back to More"
            onClick={back}
          >
            <ChevronLeft size={16} />
          </button>
        )
      }
    >
      {!page && (
        <div className="ui-more-grid" role="group" aria-label="More actions">
          <button type="button" className="ui-more-tile" onClick={() => onPage("account")} title={currentPlayer()?.email ?? "Create an account or sign in"}>
            <UserRound size={18} aria-hidden="true"/><span>Account</span>
          </button>
          <button type="button" className="ui-more-tile" onClick={() => onPage("settings")} title="Settings, Quick Menus & controls">
            <Settings size={18} aria-hidden="true" />
            <span>Settings</span>
          </button>
          <button type="button" className="ui-more-tile" onClick={onShop}><BookOpen size={18} aria-hidden="true"/><span>Island Store</span></button>
          <button type="button" className="ui-more-tile" onClick={() => onPage("tutorial")} title="Tutorial and Handbook">
            <GraduationCap size={18} aria-hidden="true"/><span>Tutorial</span>
          </button>
          {onOpenPixBuilder && (
            <button type="button" className="ui-more-tile is-accent" onClick={onOpenPixBuilder} title="PixBuilder Studio & Advisor">
              <Sparkles size={18} aria-hidden="true" />
              <span>Pix</span>
            </button>
          )}
          <button type="button" className="ui-more-tile" onClick={() => onPage("view")} title="Camera, weather, time & defense">
            <Cloud size={18} aria-hidden="true" />
            <span>View</span>
          </button>
          <button type="button" className="ui-more-tile" onClick={onSaves} title={`${savedCount} of ${slotCount} save slots used`}>
            <Save size={18} aria-hidden="true" />
            <span>Saves</span>
            {savedCount > 0 && <em className="ui-more-badge">{savedCount}</em>}
          </button>
          <button type="button" className="ui-more-tile" onClick={() => onPage("mode")} title={`Current: ${modeName} mode`}>
            <Gamepad2 size={18} aria-hidden="true" />
            <span>{modeName}</span>
          </button>
          <button type="button" className="ui-more-tile" onClick={onSharedIslands ? () => onPage("islands") : onExamples} title="Find islands">
            <Map size={18} aria-hidden="true" />
            <span>Islands</span>
          </button>
          <button type="button" className="ui-more-tile" onClick={() => onPage("downloads")}>
            <Download size={18} aria-hidden="true" />
            <span>Downloads</span>
          </button>
          {state.mode === "god" && (
            <button type="button" className="ui-more-tile" onClick={() => onPage("god")} title="God tools: clock, snapshots & crime">
              <FlaskConical size={18} aria-hidden="true" />
              <span>God Tools</span>
            </button>
          )}
          <button type="button" className="ui-more-tile is-danger" onClick={onReset} title="Reset this island">
            <RotateCcw size={18} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      )}

      {page === "islands" && (
        <div className="ui-list">
          <ListRow icon={<Map size={18} />} title="Example islands" onClick={onExamples} />
          {onSharedIslands && <ListRow icon={<UserRound size={18} />} title="Shared Islands" onClick={onSharedIslands} />}
        </div>
      )}

      {page === "tutorial" && (
        <div className="ui-list">
          <ListRow icon={<GraduationCap size={18} />} title={resumable ? "Resume tutorial" : "Play tutorial"}
            subtitle={resumable ? `Continue at step ${progress.stepIndex + 1}` : "Learn to play step by step"}
            onClick={onResumeTutorial} />
          <ListRow icon={<BookOpen size={18} />} title="Handbook" subtitle="Playbook, search & 3D Atlas"
            onClick={onOpenHandbook} />
        </div>
      )}

      <div hidden={page !== "downloads"}>
        <div className="ui-list">
          {page === "downloads" && <a className="ui-btn is-small" href={location.protocol === "file:" ? "https://pixelcivilization.app/downloads.html" : "./downloads.html"}>
            <Download size={18} aria-hidden="true" /><span>Download editions</span>
          </a>}
          <PWAInstallRow />
        </div>
      </div>

      {page === "account" && <PlayerAccount saveNow={saveNow}/>}
      {page === "view" && view}

      {page === "god" && godTools}

      {page === "mode" && (
        <div className="ui-modes">
          {MODES.map((m) => (
            <div key={m.id} className={"ui-mode-card" + (state.mode === m.id ? " is-active" : "")}>
              <div className="ui-mode-row">
                <button
                  type="button"
                  className="ui-mode"
                  aria-pressed={state.mode === m.id}
                  onClick={() => onChangeMode(m.id)}
                >
                  <b>
                    {m.title}
                    {state.mode === m.id ? " · active" : islandProductAvailable(productForMode(m.id)) ? "" : " · paid mode"}
                  </b>
                  <small>{m.desc}</small>
                </button>
                {onStartTutorial && (
                  <button
                    type="button"
                    className={"ui-row-action-icon" + (tutorialMode === m.id ? " is-active" : "")}
                    aria-label={tutorialMode === m.id ? "Restart " + m.title + " tutorial" : "Play " + m.title + " tutorial"}
                    title={tutorialMode === m.id ? "Restart tutorial" : "Play tutorial"}
                    onClick={() => onStartTutorial(m.id)}
                  >
                    <GraduationCap size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {state.mode !== "god" && (
            <Button
              small
              block
              label="Copy into God mode"
              icon={<FlaskConical size={15} />}
              onClick={onCopyIsland}
            />
          )}
        </div>
      )}
    </BottomSheet>
  );
}
