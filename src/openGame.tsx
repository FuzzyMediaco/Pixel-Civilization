import { cacheStudioForNextLaunch } from "./game/studioClient";
import React from "react";
import type { Root } from "react-dom/client";
import "./game/designs/index";
import { App } from "./App";
import { IslandFirstFrame } from "./game/firstFrame";
import { startWindowsLifecycle } from "./game/windowsLifecycle";
import { autosync } from "./game/accountSync";
import { hydrateCustomElements } from "./game/customElements";
import { currentPlayer } from "./game/deviceSaves";
import { preserveExistingDeviceModes } from "./game/islandLicenses";
import { fetchStoreAccess } from "./game/storeAccess";

export async function openGame(root: Root, firstFrame: () => Promise<void>) {
  preserveExistingDeviceModes();
  startWindowsLifecycle();
  if (navigator.onLine) void cacheStudioForNextLaunch();
  if (currentPlayer()) await fetchStoreAccess();
  else void fetchStoreAccess();
  hydrateCustomElements();
  window.addEventListener("online", fetchStoreAccess);
  window.addEventListener("focus", fetchStoreAccess);
  window.addEventListener("online", autosync);
  document.addEventListener("visibilitychange", autosync);
  window.setInterval(() => {
    if (!document.hidden) void autosync();
  }, 30000);

  window.addEventListener("pixelciv:first-frame", event => {
    const reveal = firstFrame();
    if (event instanceof IslandFirstFrame) event.reveal = reveal;
  }, { once: true });
  root.render(<React.StrictMode><App /></React.StrictMode>);
}
