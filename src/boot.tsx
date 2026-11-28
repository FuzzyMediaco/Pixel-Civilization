import React from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import "./game/designs/index";
import { App } from "./App";
import { PlayerAccount } from "./components/PlayerAccount";
import { prepareOfflineShell } from "./offlineShell";
import type { OpeningController } from "./opening/opening";

import {currentPlayer,openDeviceSaves} from "./game/deviceSaves";
import {autosync, bootAccountSync} from "./game/accountSync";
import { readExampleRoute } from "./game/activeIsland";
import { preserveExistingDeviceModes } from "./game/islandLicenses";
import { fetchStoreAccess } from "./game/storeAccess";
import {hydrateCustomElements} from "./game/customElements";

export function boot(opening: OpeningController) {
const rootEl = document.getElementById("root");
if (rootEl) {
  const root = createRoot(rootEl);
  const hosted = ["pixelcivilization.app", "pixel-civilization.fuzzymedia.workers.dev"].includes(location.hostname);
  const needsAccount = hosted && !readExampleRoute(location.hash) && !navigator.userAgent.includes("PixelCivilizationOffline");
  const readyToSave = () => true;
  const renderAccount = () => { opening.showAccount(); root.render(
    <main className="player-entry">
      <div className="player-entry-card">
        <h1>Pixel Civilization</h1>
        <PlayerAccount entry saveNow={readyToSave} />
      </div>
    </main>,
  ); };

  void (async () => {
    await openDeviceSaves();
    if (!(await bootAccountSync(needsAccount))) {
      renderAccount();
      return;
    }
    preserveExistingDeviceModes();
    if (currentPlayer()) await fetchStoreAccess();
    else void fetchStoreAccess();
    window.addEventListener("online",fetchStoreAccess);
    window.addEventListener("focus",fetchStoreAccess);
    hydrateCustomElements();
    window.addEventListener("online", autosync);
    document.addEventListener("visibilitychange", autosync);
    window.setInterval(() => {
      if (!document.hidden) void autosync();
    }, 30000);
    // The opening scene stays up until the island has drawn its first frame (or 15s, whichever is first).
    const done = () => { window.clearTimeout(fallback); void opening.finish(); };
    const fallback = window.setTimeout(done, 15000);
    window.addEventListener("pixelciv:first-frame", done, { once: true });
    root.render(<React.StrictMode><App /></React.StrictMode>);
  })().catch(() => {
    if (needsAccount) renderAccount();
    else void opening.finish();
  });
}

void prepareOfflineShell();
}
