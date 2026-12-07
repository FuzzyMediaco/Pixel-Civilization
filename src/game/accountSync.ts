import { MAX_SAVE_SLOTS } from "./saveSlotLimits";
import { newIslandId, isIslandSaveKey } from "./islandGifts.mjs";
import { pendingReferral } from "./operationsClient";
import { desktopPreferences, desktopSyncAllowed, isWindowsDesktop } from "./desktopPreferences";
import { modeSaveName, validSavedFootprints } from "./islandSnapshot";
import {
  acceptCloud,
  acknowledgeUpload,
  backupCloudCopy,
  copyGuestIslands,
  currentPlayer,
  deviceReady,
  deviceWriteFailed,
  flushDevice,
  settleDeviceWrites,
  freezeWrites,
  isPlayerKey,
  isDeviceSlotEmpty,
  readRecords,
  reportUnreadableIsland,
  slotKey,
  splitCloudConflict,
  rememberPlayer,
  activateEntryProfile,
  reopenSavedIsland,
  pendingSignout,
  readPlayerItem,
  setPendingSignout,
  type Player,
  type SaveRecord,
} from "./deviceSaves";

import { fetchStoreAccess } from "./storeAccess";
import { migrateLegacyTutorialProgress } from "./tutorialProgress";
import { StartupIssue } from "../startupIssue";
import { isGiftDesignKey } from "./giftDesignKeys.mjs";
import type { IslandGiftTotal } from "./islandGifts.mjs";

let giftInbox: { accountId: string; totals: IslandGiftTotal[] } | undefined;
export function islandGiftFor(accountId: string, key: string, islandId: string) {
  return giftInbox?.accountId === accountId ? giftInbox.totals.find(g => g.key === key && g.islandId === islandId) : undefined;
}

export interface GiftIsland { key: string; islandId: string; name: string; mode: string; active: boolean }
export interface GiftRecipient { recipientId: string; islands: GiftIsland[] }
export const giftAccess = (who: string) => api<{ canGive: boolean; canManageAccounts?: boolean }>("/island-gifts/access", "GET", undefined, who);
export const findGiftIslands = (who: string, email: string) => api<GiftRecipient>("/island-gifts/islands", "POST", { email }, who);
export const sendIslandGift = (who: string, recipientId: string, island: GiftIsland, amount: number, requestId: string) =>
  api<{ amount: number; requestId: string }>("/island-gifts/send", "POST", { recipientId, saveKey: island.key, islandId: island.islandId, amount, requestId }, who);

export interface DirectoryPlayer { id:string; email:string }
export type RewardKind = "product" | "design";
export interface PlayerRewards {
  player:DirectoryPlayer; owned:string[]; plan:string | null;
  rewards:{ kind:RewardKind; itemId:string; label:string; expiresAt:number | null }[];
}
export const directoryPage = (who:string, query:string, after = "") =>
  api<{players:DirectoryPlayer[]; next:string | null}>("/controls/directory", "POST", {query, after}, who);
export const playerRewards = (who:string, recipientId:string) =>
  api<PlayerRewards>("/controls/player", "POST", {recipientId}, who);
export const playerIslands = (who:string, recipientId:string) =>
  api<GiftRecipient>("/controls/islands", "POST", {recipientId}, who);
export const ownerDesigns = (who:string) =>
  api<{ designs:{id:string; name:string}[] }>("/controls/designs", "POST", {}, who);
export const giveReward = (who:string, recipientId:string, kind:RewardKind, itemId:string, requestId:string) =>
  api<{label:string; expiresAt:number | null; alreadyGiven:boolean}>("/controls/give", "POST", {recipientId, kind, itemId, requestId}, who);

type CloudSave = {
  key: string;
  version: number;
  updatedAt?: number;
  deleted?: boolean;
};
type SyncState = {
  message: string;
  busy: boolean;
  conflicts: string[];
  recoveryChoices: string[];
  unreadableChoices: string[];
  failures: { key: string; message: string }[];
  updates: boolean;
  lastSync: number;
};
let state: SyncState = {
  message: "",
  busy: false,
  conflicts: [],
  recoveryChoices: [],
  unreadableChoices: [],
  failures: [],
  updates: false,
  lastSync: 0,
};
const watchers = new Set<() => void>();
const update = (value: Partial<SyncState>) => {
  state = { ...state, ...value };
  for (const fn of watchers) fn();
};
export const syncState = () => state;
export function watchSync(fn: () => void) {
  watchers.add(fn);
  return () => {
    watchers.delete(fn);
  };
}
export const cloudAvailable = () =>
  deviceReady() && /^https?:$/.test(location.protocol) && location.hostname !== "pixel-civilization-rome-preview.fuzzymedia.workers.dev";
class AccountError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}
async function api<T>(
  url: string,
  method = "GET",
  body?: unknown,
  who?: string,
  signal?: AbortSignal,
): Promise<T> {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const response = await fetch("/api/account" + url, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(who ? { "X-Game-Account": who } : {}),
    },
    body: payload,
    keepalive: url === "/saves" || (method === "PUT" && payload !== undefined &&
      payload.length < 48000 && new TextEncoder().encode(payload).length < 60000),
    signal: signal ?? AbortSignal.timeout(30000),
  });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value)
    throw new AccountError(
      value?.error ?? "Account service is unavailable.",
      value?.code ?? String(response.status),
    );
  return value;
}
function base64(bytes: Uint8Array) {
  let str = "";
  for (let i = 0; i < bytes.length; i += 16384)
    str += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(str);
}
export async function encodeSave(data: string): Promise<string> {
  if (data.length < 16000 || typeof CompressionStream === "undefined")
    return data;
  const zipped = new Blob([data])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return (
    "pcgz1:" + base64(new Uint8Array(await new Response(zipped).arrayBuffer()))
  );
}
export async function decodeSave(value: string): Promise<string> {
  if (!value.startsWith("pcgz1:")) return value;
  const raw = atob(value.slice(6)),
    bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const decoded = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(decoded).text();
}
const pathFor = (key: string) => "/saves/" + encodeURIComponent(key);
async function remote(who: string, meta: CloudSave, signal?: AbortSignal, stored = false) {
  if (meta.deleted) return { version: meta.version, data: "null" };
  const v = await api<CloudSave & { data: string | null }>(
    pathFor(meta.key) + (stored ? "?stored=1" : ""),
    "GET",
    undefined,
    who,
    signal,
  );
  return {
    version: v.version,
    data: v.data === null ? "null" : await decodeSave(v.data),
  };
}
async function send(
  who: string,
  row: SaveRecord,
  baseVersion: number,
  signal?: AbortSignal,
) {
  const res = await api<CloudSave>(
    pathFor(row.key),
    "PUT",
    { baseVersion, data: await encodeSave(row.data) },
    who,
    signal,
  );
  await acknowledgeUpload(row, res.version);
}

function canUpload(row: SaveRecord) {
  if (row.encodedIsland || row.data === "null" || !isIslandSaveKey(row.key)) return true;
  try {
    const saved = JSON.parse(row.data);
    if (row.key.startsWith("pixel_civ_slot_")) return validSavedFootprints(saved?.state?.elements);
    if (!validSavedFootprints(saved?.elements) ||
        !["god", "real", "survival", "idle", "manager"].includes(saved.mode)) return false;
    if (saved.exampleWorldId !== undefined &&
        (typeof saved.exampleWorldId !== "string" || !saved.exampleWorldId || !["god", "real"].includes(saved.mode))) return false;
    return row.key === "pixel_civ_save_v1_" + modeSaveName(saved.mode, saved.exampleWorldId);
  } catch {
    return false;
  }
}

let inFlight: Promise<void> | undefined;
let seenRewards: { account:string; version:string } | undefined;
async function reconcile(who: string, download: boolean, signal?: AbortSignal) {
  if (download) await flushDevice();
  else await settleDeviceWrites();
  const { saves, islandGifts = [], rewardVersion } = await api<{ saves: CloudSave[]; islandGifts?: IslandGiftTotal[]; rewardVersion?:string }>(
    "/saves",
    "GET",
    undefined,
    who,
    signal,
  );
  // The entry form can finish downloading before its verified profile becomes active.
  giftInbox = { accountId: who, totals: islandGifts };
  if (rewardVersion !== undefined) {
    if (currentPlayer()?.id === who && seenRewards?.account === who && seenRewards.version !== rewardVersion) void fetchStoreAccess();
    seenRewards = { account:who, version:rewardVersion };
  }
  const local = new Map((await readRecords(who)).map((r) => [r.key, r]));
  const cloud = new Map(
    saves.filter((s) => isPlayerKey(s.key)).map((s) => [s.key, s]),
  );
  const conflicts: string[] = [];
  const recoveryChoices: string[] = [];
  const unreadableChoices: string[] = [];
  const failures: SyncState["failures"] = [];
  let updates = false;
  const keys = new Set([...cloud.keys(), ...local.keys()]);
  const resumeKey = "pixel_civ_last_mode";
  if (keys.delete(resumeKey)) keys.add(resumeKey);
  for (const key of keys) {
    if (deviceWriteFailed(who, key)) {
      failures.push({ key, message: "Waiting for this device to save the latest changes." });
      continue;
    }
    // Keep the existing resume pointer if an island sync could not finish.
    if (key === resumeKey && (failures.some(failure => isIslandSaveKey(failure.key)) || conflicts.some(isIslandSaveKey))) continue;
    try {
      const r = local.get(key),
        c = cloud.get(key);
      // Startup can upload or replace an older device row before the island loader has seen it.
      const replacing = download && c && c.version !== r?.version;
      if (r && (r.dirty || replacing) && !canUpload(r)) {
        if (currentPlayer()?.id === who) reportUnreadableIsland(key, r.data);
        if (c && !c.deleted) {
          conflicts.push(key);
          recoveryChoices.push(key);
          unreadableChoices.push(key);
        }
        continue;
      }
      if (r?.recoveryPending && c && !c.deleted) {
        conflicts.push(key);
        recoveryChoices.push(key);
        continue;
      }
      if (c && c.version !== (r?.version ?? 0)) {
        if (r?.dirty) {
          // A response might have been lost after a successful commit. Identical contents need no conflict dialog.
          const payload = await remote(who, c, signal, true);
          if (payload.data === r.data) {
            await acknowledgeUpload(r, payload.version);
            continue;
          }
          conflicts.push(key);
          continue;
        }
        // New named islands can appear in the saves list without replacing the active island
        // or any device save. Existing records continue through the explicit refresh flow.
        if (!download && (r || (!key.startsWith("pixel_civ_slot_") && !isGiftDesignKey(key)))) {
          updates = true;
          continue;
        }
        const payload = await remote(who, c, signal);
        const keepLocal = Boolean(r && r.data !== "null" && isIslandSaveKey(key));
        if (!(await acceptCloud(who, key, payload.version, payload.data, r?.rev, keepLocal)))
          updates = true;
        continue;
      }
      if (r?.dirty) {
        try {
          await send(who, r, r.version, signal);
        } catch (err) {
          if (err instanceof AccountError && err.code === "conflict") {
            conflicts.push(key);
            continue;
          }
          throw err;
        }
      }
    } catch (error) {
      if (!(error instanceof AccountError) || sessionChanged(error) || signal?.aborted) throw error;
      failures.push({ key, message: error.message });
    }
  }
  update({
    conflicts,
    recoveryChoices,
    unreadableChoices,
    failures,
    updates,
    lastSync: Date.now(),
    message: failures.length
      ? saveLabel(failures[0].key) + " sync paused. " + failures[0].message
      : recoveryChoices.length
        ? "Review replacement islands before syncing them."
        : conflicts.length
          ? "Choose which versions to keep for the saves in conflict."
          : updates
            ? "Account updates are ready to open on this device."
            : "Account saves are up to date.",
  });
  if (download && failures.length) throw Error(failures[0].message);
}
async function sync(who: string, download: boolean, signal?: AbortSignal) {
  while (inFlight) await inFlight.catch(() => {});
  const work = Promise.resolve().then(() => {
    update({ busy: true });
    return reconcile(who, download, signal);
  });
  inFlight = work;
  try {
    await work;
  } finally {
    if (inFlight === work) inFlight = undefined;
    update({ busy: false });
  }
}
function sessionChanged(error: unknown) {
  return error instanceof AccountError && ["unauthorized", "401", "account_changed"].includes(error.code);
}
function errorText(e: unknown) {
  if (sessionChanged(e))
    return "Sign in again to sync. Your local islands are available.";
  if (
    e instanceof TypeError ||
    (e instanceof DOMException &&
      ["TimeoutError", "AbortError"].includes(e.name))
  )
    return "Offline or unable to reach your account. Changes stay on this device.";
  return e instanceof Error
    ? e.message
    : "Could not sync. Changes stay on this device.";
}
/** False while an explicitly signed-out device still has a cookie awaiting revocation. */
async function finishSignout(): Promise<boolean> {
  if (!cloudAvailable() || !navigator.onLine || currentPlayer()) return true;
  const id = await pendingSignout();
  if (!id) return true;
  try {
    await api("/logout", "POST", {}, id, AbortSignal.timeout(3000));
  } catch (e) {
    if (!sessionChanged(e)) return false;
  }
  await setPendingSignout(null);
  return true;
}
export async function bootAccountSync(requireAccount = false): Promise<boolean> {
  const local = currentPlayer();
  migrateLegacyTutorialProgress();
  if (!cloudAvailable()) {
    if (requireAccount) throw new StartupIssue("Allow this site to use device storage, then try again to open your islands.");
    return true;
  }
  if (!(await finishSignout())) return !requireAccount;
  function useDeviceCopy() {
    const last = readPlayerItem("pixel_civ_last_mode") ?? "god";
    const key = last.startsWith("slot-") ? "pixel_civ_slot_" + last.slice(5) : "pixel_civ_save_v1_" + last;
    const saved = readPlayerItem(key);
    if (currentPlayer() && saved && saved !== "null") return true;
    throw new StartupIssue("Connect to the internet and try again to open your account and islands on this device.");
  }
  if (!navigator.onLine) return !requireAccount || useDeviceCopy();

  let user = local;
  if (requireAccount) {
    try {
      ({ user } = await api<{ user: Player | null }>("/me", "GET", undefined, undefined, AbortSignal.timeout(4500)));
    } catch (error) {
      update({ message: errorText(error) });
      if (sessionChanged(error)) return false;
      return useDeviceCopy();
    }
    if (!user) return false;
    if (isWindowsDesktop() && local?.id !== user.id &&
      !(await api<{ eligible: boolean }>("/desktop/access", "GET", undefined, user.id)).eligible) return false;
    if (local?.id !== user.id) {
      // A valid cookie can outlive the local profile selection. Select its cache before
      // reconciling saves so a returning player goes straight into their own island.
      await activateEntryProfile(user);
    }
  }
  if (user && !isWindowsDesktop()) {
    try {
      await sync(user.id, true, AbortSignal.timeout(12000));
    } catch (error) {
      update({ message: errorText(error) });
      if (requireAccount) {
        if (sessionChanged(error)) return false;
        return useDeviceCopy();
      }
    }
  }
  return true;
}
let switchInProgress = false;
let scheduledSync: ReturnType<typeof setTimeout> | undefined;
let desktopLastAttempt = Date.now();

export function scheduleAccountSync() {
  if (isWindowsDesktop() || !currentPlayer() || scheduledSync !== undefined) return;
  scheduledSync = setTimeout(() => {
    scheduledSync = undefined;
    void autosync();
  }, 750);
}
export async function desktopSyncNow(intent: "auto" | "manual" | "quit") {
  const user = currentPlayer();
  if (!isWindowsDesktop() || !desktopSyncAllowed(desktopPreferences().sync, intent, Date.now(), desktopLastAttempt)) return false;
  if (!user || !cloudAvailable() || !navigator.onLine || switchInProgress) return false;
  if (inFlight) return false;
  desktopLastAttempt = Date.now();
  try {
    await sync(user.id, false, AbortSignal.timeout(intent === "quit" ? 3500 : 30000));
    return state.conflicts.length === 0 && state.failures.length === 0;
  } catch (error) {
    update({ message: errorText(error) });
    return false;
  }
}
export async function autosync() {
  if (isWindowsDesktop()) {
    await desktopSyncNow("auto");
    return;
  }
  await finishSignout();
  const user = currentPlayer();
  if (!user || !cloudAvailable() || switchInProgress) return;
  if (inFlight) {
    scheduleAccountSync();
    return;
  }
  clearTimeout(scheduledSync);
  scheduledSync = undefined;
  if (!navigator.onLine) {
    update({ message: "Offline. Changes stay on this device." });
    return;
  }
  try {
    await sync(user.id, false);
  } catch (e) {
    update({ message: errorText(e) });
  }
}
export async function signIn(
  email: string,
  password: string,
  creating: boolean,
  includeGuest: boolean,
  atEntry = false,
) {
  if (!cloudAvailable())
    throw Error("Open the hosted or installed game online to sign in.");
  if (inFlight) await inFlight.catch(() => {});
  const { user } = await api<{ user: Player }>(
    creating ? "/register?ref=" + encodeURIComponent(pendingReferral()) : "/login",
    "POST",
    { email: email.trim(), password },
  );
  if (!user?.id) throw Error("Account response was incomplete.");
  if (isWindowsDesktop() && !(await api<{ eligible: boolean }>("/desktop/access", "GET", undefined, user.id)).eligible) {
    await api("/logout", "POST", {}, user.id);
    throw Error("Sign in with the account invited to the Windows desktop beta.");
  }
  switchInProgress = true;
  freezeWrites(true);
  try {
    await flushDevice();
    // Load existing account records before importing. A guest save never overwrites an account save.
    const automaticSync = !isWindowsDesktop() || desktopPreferences().sync === "hourly";
    if (automaticSync) await sync(user.id, true);
    if (automaticSync && includeGuest && !currentPlayer() && await copyGuestIslands(user.id)) {
      await sync(user.id, true);
    }
    await setPendingSignout(null);
    if (atEntry) {
      await activateEntryProfile(user);
      switchInProgress = false;
      freezeWrites(false);
      return;
    }
    await rememberPlayer(user);
    reopenSavedIsland();
  } catch (e) {
    switchInProgress = false;
    freezeWrites(false);
    throw new StartupIssue("Your account was verified. Sign in again to finish opening your islands. " + errorText(e));
  }
}
export async function signOut() {
  const user = currentPlayer();
  if (!user) return;
  switchInProgress = true;
  freezeWrites(true);
  try {
    if (inFlight) await inFlight.catch(() => {});
    await flushDevice();
    // Give an online sign-out a final chance to send the last edits. Offline saves stay in this profile.
    if (navigator.onLine) {
      try {
        if (!isWindowsDesktop() || desktopPreferences().sync === "hourly") await sync(user.id, false, AbortSignal.timeout(6000));
      } catch {
        /* A device copy remains available on the next sign-in. */
      }
    }
    // Leave a pinned revocation request when offline. Guest mode cannot sync the former profile.
    try {
      if (navigator.onLine) await api("/logout", "POST", {}, user.id);
      else await setPendingSignout(user.id);
    } catch (e) {
      if (e instanceof TypeError || e instanceof DOMException)
        await setPendingSignout(user.id);
      else if (!sessionChanged(e))
        throw e;
    }
    await rememberPlayer(null);
    reopenSavedIsland();
  } catch (e) {
    switchInProgress = false;
    freezeWrites(false);
    throw Error(errorText(e));
  }
}
export async function openCloudChanges() {
  if (isWindowsDesktop() && desktopPreferences().sync === "off") throw Error("Enable cloud sync in Desktop settings.");
  const user = currentPlayer();
  if (!user) return;
  switchInProgress = true;
  freezeWrites(true);
  try {
    await sync(user.id, true);
    reopenSavedIsland();
  } catch (e) {
    switchInProgress = false;
    freezeWrites(false);
    throw Error(errorText(e));
  }
}
export async function resolveSave(key: string, choice: "device" | "account" | "both") {
  if (isWindowsDesktop() && desktopPreferences().sync === "off") throw Error("Enable cloud sync in Desktop settings.");
  const who = currentPlayer()?.id;
  if (!who) return;
  switchInProgress = true;
  freezeWrites(true);
  try {
    if (inFlight) await inFlight.catch(() => {});
    await flushDevice();
    const records = await readRecords(who);
    const row = records.find((r) => r.key === key);
    const { saves } = await api<{ saves: CloudSave[] }>(
      "/saves",
      "GET",
      undefined,
      who,
    );
    const latest = saves.find((s) => s.key === key);
    if (!row || !latest)
      throw Error("The save changed. Sync again to see its current version.");
    if (choice !== "account" && !canUpload(row)) throw Error("This device copy cannot be opened. Download the original in Recovery copies.");
    const cloud = await remote(who, latest);
    if (choice === "both") {
      if (!isIslandSaveKey(key) || row.data === "null" || cloud.data === "null")
        throw Error("Both versions must contain a playable island.");
      const { loadSaveSlots, makeSlot } = await import("./saveSlots");
      const occupiedSlots = loadSaveSlots();
      const slot = Array.from({ length: MAX_SAVE_SLOTS }, (_, index) => index).find(index =>
        !occupiedSlots[index] && isDeviceSlotEmpty(index) && !saves.some(save => save.key === slotKey(index) && !save.deleted));
      if (slot === undefined) throw Error("Free a named island slot before keeping both versions.");
      const copyKey = slotKey(slot);
      const copyVersion = saves.find(save => save.key === copyKey)?.version ?? 0;
      const payload = JSON.parse(row.data);
      const island = payload.state ?? payload;
      if (!Array.isArray(island.elements)) throw Error("The device copy could not be opened.");
      island.islandId = newIslandId();
      delete island.exampleWorldId;
      const name = typeof payload.name === "string" ? payload.name : saveLabel(key);
      const copy = makeSlot(slot, name.slice(0, 22) + " · desktop copy", island);
      if (!await splitCloudConflict(who, key, cloud.version, cloud.data, row.rev, copyKey, copyVersion, JSON.stringify(copy)))
        throw Error("A save changed on this device. Sync again before keeping both.");
    } else if (choice === "account") {
      if (
        !(await acceptCloud(who, key, cloud.version, cloud.data, row.rev, true))
      )
        throw Error("The device save changed. Try again.");
    } else {
      await backupCloudCopy(who, key, cloud.data);
      await send(who, row, cloud.version);
    }
    reopenSavedIsland();
  } catch (e) {
    switchInProgress = false;
    freezeWrites(false);
    throw Error(errorText(e));
  }
}
export function saveLabel(key: string) {
  if (key.startsWith("pixel_civ_slot_"))
    return "Named island " + (Number(key.slice("pixel_civ_slot_".length)) + 1);
  if (key.startsWith("pixel_civ_save_v1_"))
    return (
      key
        .slice(18)
        .replace(/^example-/, "")
        .replaceAll("-", " ") + " island"
    );
  return key
    .replace(/^pixel_civ_/, "")
    .replace(/_v1$/, "")
    .replaceAll("_", " ");
}
