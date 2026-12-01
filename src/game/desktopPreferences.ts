export type DesktopSyncMode = "hourly" | "manual" | "off";
export type DesktopGraphics = "balanced" | "low";
export type DesktopClouds = "full" | "simplified" | "off";

export const isWindowsDesktop = () => typeof navigator !== "undefined" &&
  navigator.userAgent.includes("PixelCivilizationWindows/");

const defaults = { sync: "hourly" as DesktopSyncMode, graphics: "balanced" as DesktopGraphics,
  clouds: "simplified" as DesktopClouds, frameCap: 60 as 30 | 60, shadows: true };
export type DesktopPreferences = typeof defaults;
const key = "pixel-civilization-desktop-preferences";
let preferences = defaults;
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  if (saved) preferences = {
    sync: saved.sync === "manual" || saved.sync === "off" ? saved.sync : "hourly",
    graphics: saved.graphics === "low" ? "low" : "balanced",
    clouds: saved.clouds === "full" || saved.clouds === "off" ? saved.clouds : "simplified",
    frameCap: saved.frameCap === 30 ? 30 : 60,
    shadows: saved.shadows !== false,
  };
} catch { /* No preferences are available in this storage context. */ }

const subscribers = new Set<() => void>();
export const desktopPreferences = () => preferences;
export function watchDesktopPreferences(callback: () => void) {
  subscribers.add(callback);
  return () => { subscribers.delete(callback); };
}
export function setDesktopPreferences(patch: Partial<DesktopPreferences>) {
  const next = { ...preferences, ...patch };
  localStorage.setItem(key, JSON.stringify(next));
  preferences = next;
  for (const callback of subscribers) callback();
}
export function desktopSyncAllowed(mode: DesktopSyncMode, intent: "auto" | "manual" | "quit",
  now: number, lastAttempt: number) {
  if (mode === "off") return false;
  if (intent === "manual") return true;
  return mode === "hourly" && (intent === "quit" || now - lastAttempt >= 60 * 60 * 1000);
}
