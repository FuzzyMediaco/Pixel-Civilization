import { captureReferral } from "./game/operationsClient";
import { isWindowsDesktop } from "./game/desktopPreferences";
import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import "./components/ui/ui.css";
import { PlayerAccount } from "./components/PlayerAccount";
import { bootAccountSync } from "./game/accountSync";
import { openDeviceSaves } from "./game/deviceSaves";
import { prepareOfflineShell } from "./offlineShell";
import type { OpeningController } from "./opening/opening";

interface StartupFeedback {
  ready(): void;
  loading(): void;
  failed(error: unknown): void;
}

export async function boot(opening: OpeningController, feedback: StartupFeedback) {
  captureReferral();
  const root = createRoot(document.getElementById("root")!, { onUncaughtError: feedback.failed });
  void prepareOfflineShell();

  const hosted = ["pixelcivilization.app", "pixel-civilization.fuzzymedia.workers.dev"].includes(location.hostname);
  let needsAccount = hosted && !navigator.userAgent.includes("PixelCivilizationOffline");
  if (needsAccount && new URLSearchParams(location.hash.slice(1)).has("world")) {
    const { readExampleRoute } = await import("./game/activeIsland");
    needsAccount = !readExampleRoute(location.hash);
  }

  async function startIsland() {
    // Fetch game code only after choosing the player who owns this island.
    const { openGame } = await import("./openGame");
    await openGame(root, () => {
      feedback.ready();
      return opening.finish();
    });
  }

  await openDeviceSaves();
  needsAccount ||= isWindowsDesktop();
  if (!(await bootAccountSync(needsAccount))) {
    opening.showAccount();
    root.render(
      <main className="player-entry">
        <div className="player-entry-card">
          <h1>Pixel Civilization</h1>
          <PlayerAccount entry saveNow={() => true} onEntryReady={() => {
            root.render(null);
            opening.showGame();
            feedback.loading();
            void startIsland().catch(feedback.failed);
          }} />
        </div>
      </main>,
    );
    feedback.ready();
    return;
  }

  await startIsland();
}
