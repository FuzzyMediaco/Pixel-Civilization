import { desktopSyncNow } from "./accountSync";
import { currentPlayer, flushDevice, readRecords } from "./deviceSaves";
import { desktopPreferences, isWindowsDesktop } from "./desktopPreferences";

interface WebViewChannel {
  addEventListener(name: "message", callback: (event: MessageEvent) => void): void;
  postMessage(message: string): void;
}

export function startWindowsLifecycle() {
  if (!isWindowsDesktop()) return;
  const channel = (window as Window & {chrome?: {webview?: WebViewChannel}}).chrome?.webview;
  channel?.addEventListener("message", event => {
    if (event.data !== "pixel-prepare-close" && event.data !== "pixel-sync-close") return;
    void (async () => {
      try {
        if (!window.dispatchEvent(new Event("pixel-save-before-switch", { cancelable: true }))) throw Error();
        await flushDevice();
        const account = currentPlayer();
        const pending = account && (await readRecords(account.id)).some(record => record.dirty);
        if (!pending) { channel.postMessage("pixel-close-saved"); return; }
        const mode = desktopPreferences().sync;
        if (mode === "off") { channel.postMessage("pixel-close-local"); return; }
        if (navigator.onLine && (mode === "hourly" || event.data === "pixel-sync-close")) {
          await desktopSyncNow(mode === "hourly" ? "quit" : "manual");
          if (!window.dispatchEvent(new Event("pixel-save-before-switch", { cancelable: true }))) throw Error();
          await flushDevice();
          if (!(await readRecords(account.id)).some(record => record.dirty)) {
            channel.postMessage("pixel-close-saved");
            return;
          }
        }
        channel.postMessage(navigator.onLine && mode === "manual" && event.data === "pixel-prepare-close"
          ? "pixel-close-manual" : "pixel-close-pending");
      } catch {
        channel.postMessage("pixel-close-save-error");
      }
    })();
  });
}
