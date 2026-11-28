import type { GameMode } from "./catalog";
import { scope } from "./deviceSaves";

/** Saved tutorial progress so players can leave and come back to the same step. */
export interface TutorialProgress {
  mode: GameMode;
  stepIndex: number;
  status: "active" | "paused" | "done";
}

const KEY = "pixelciv.tutorial.v2";
const profileKey = (profile: string) => KEY + "." + profile;

/** Claim the old device-wide checkpoint once, before account selection can change at startup. */
export function migrateLegacyTutorialProgress(profile = scope()): void {
  try {
    const legacy = localStorage.getItem(KEY);
    if (legacy === null) return;
    if (localStorage.getItem(profileKey(profile)) === null) localStorage.setItem(profileKey(profile), legacy);
    localStorage.removeItem(KEY);
  } catch { /* Keep the old checkpoint if migration cannot finish. */ }
}

export function loadTutorialProgress(profile = scope()): TutorialProgress | null {
  try {
    const raw = localStorage.getItem(profileKey(profile));
    if (!raw) return null;
    const p = JSON.parse(raw) as TutorialProgress;
    if (!p || !Number.isInteger(p.stepIndex) || p.stepIndex < 0 ||
      !["god", "real", "survival", "idle", "manager"].includes(p.mode) ||
      !["active", "paused", "done"].includes(p.status)) return null;
    return p;
  } catch {
    return null;
  }
}

export function saveTutorialProgress(p: TutorialProgress, profile = scope()): void {
  try { localStorage.setItem(profileKey(profile), JSON.stringify(p)); } catch { /* storage unavailable: progress lives for this session only */ }
}

/** True for a player who has never seen the tutorial and whose island is still empty. */
export function shouldAutoStartTutorial(progress: TutorialProgress | null, placedCount: number, mode: GameMode): boolean {
  if (progress) return progress.mode === mode && progress.status === "active";
  return placedCount === 0 && (mode === "real" || mode === "survival" || mode === "god");
}
