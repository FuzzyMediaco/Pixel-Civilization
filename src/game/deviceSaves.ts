import {
  openPlayerDatabase, writeDeviceCheckpoint, type DeviceWriteEntry, type DeviceWritePlan, type DeviceWriteReceipt, type DeviceWriteTicket,
} from "./deviceCheckpoint";
import { isWindowsDesktop } from "./desktopPreferences";
import { isGiftDesignKey } from "./giftDesignKeys.mjs";
import { isSaveSlotIndex, INITIAL_SAVE_SLOTS, MAX_SAVE_SLOTS } from "./saveSlotLimits";

/** Large islands live in IndexedDB. A per-profile read cache keeps the simulation's synchronous reads cheap. */
export interface Player {
  id: string;
  email: string;
}
export interface SaveRecord {
  profile: string;
  key: string;
  data: string;
  rev: string;
  version: number;
  dirty: boolean;
  /** Typed game snapshot produced after loading and migration. Older device rows are checked at upload. */
  encodedIsland?: true;
  /** A replacement island can be played locally while the original stays in Recovery copies. */
  recoveryPending?: true;
}
export interface Recovery {
  profile: string;
  key: string;
  label: string;
  data: string;
  saved: number;
  kind?: "unreadable-island";
}
const GUEST = "guest";
const LEGACY_SLOTS = "pixel_civ_saved_slots_v1";
export const slotKey = (i: number) => "pixel_civ_slot_" + i;
export const isPlayerKey = (key: string) => {
  if (isGiftDesignKey(key)) return true;
  const slot = /^pixel_civ_slot_(0|[1-9]\d*)$/.exec(key);
  return slot ? isSaveSlotIndex(Number(slot[1])) :
    /^pixel_civ_(save_v1_[a-z0-9-]+|lab_snapshot|last_mode|example_origin|place_hints|pix_custom_elements_v1|playbook_checks_v1|course_checks_v1|build_habits_v1|quick_drawer_(habits|prefs)_v1|quick_build_mode_v1|quick_menu_prefs_v1)$/.test(key);
};
let db: IDBDatabase | undefined, boot: Promise<void> | undefined;
let player: Player | null = null,
  frozen = false,
  usedAccount = false,
  issue = "";
const cache = new Map<string, SaveRecord>();
const unreadable = new Map<string, Recovery>();
const pending = new Set<Promise<void>>();
const blocked = new Set<string>();
const listeners = new Set<() => void>();
const errors = new Map<string, string>();
const revisionId = () =>
  globalThis.crypto?.randomUUID?.() ??
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const tabId = () => (sessionId ??= revisionId());
let sessionId: string | undefined;
let profileChanges: BroadcastChannel | undefined;
export const currentPlayer = () => player;
export const hasUsedAccount = () => usedAccount;
export const hasGuestData = () => !player && cache.size > 0;
export const scope = () => player?.id ?? GUEST;
export const deviceReady = () => !!db;
export const hasUnreadableIslands = () => unreadable.size > 0;
export const deviceIssue = () => {
  if (errors.size || (issue && (db || !hasUnreadableIslands()))) return [...errors.values()][0] || issue;
  if (hasUnreadableIslands()) return db
    ? "An island couldn't be opened. You can download the original in Account → Recovery copies."
    : "An island couldn't be opened. Download the original in Account → Recovery copies. Save a new island in a named slot.";
  if ([...cache.values()].some(row => row.recoveryPending)) return player
    ? "The original island is in Account → Recovery copies. Open Account to review cloud sync for its replacement."
    : "The original island is in Account → Recovery copies. Its replacement is saved on this device.";
  return "";
};
export function onDeviceChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  for (const fn of listeners) fn();
}
function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function complete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? Error("Device storage transaction cancelled."));
  });
}
function collect<T>(s: string, who: string): Promise<T[]> {
  return request(
    db!.transaction(s).objectStore(s).index("profile").getAll(who),
  );
}
const newRow = (profile: string, key: string, data: string): SaveRecord => ({
  profile,
  key,
  data,
  rev: revisionId(),
  version: 0,
  dirty: true,
});

async function importLegacy() {
  const legacy = new Map<string, string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (isPlayerKey(k) || k === LEGACY_SLOTS)) {
        const value = localStorage.getItem(k);
        if (value !== null) legacy.set(k, value);
      }
    }
  } catch {
    return;
  }
  if (!legacy.size) return;
  const rows = new Map(legacy),
    slots = rows.get(LEGACY_SLOTS);
  rows.delete(LEGACY_SLOTS);
  if (slots) {
    try {
      const parsed = JSON.parse(slots);
      if (!Array.isArray(parsed)) throw Error();
      parsed.slice(0, MAX_SAVE_SLOTS).forEach((s, i) => {
        if (!rows.has(slotKey(i)) && (s || i >= INITIAL_SAVE_SLOTS)) rows.set(slotKey(i), JSON.stringify(s));
      });
    } catch {
      legacy.delete(LEGACY_SLOTS);
    } // leave unreadable originals available for recovery
  }
  const tx = db!.transaction(["saves", "backups"], "readwrite"),
    done = complete(tx),
    store = tx.objectStore("saves");
  for (const [key, data] of rows) {
    const check = store.get([GUEST, key]);
    check.onsuccess = () => {
      if (check.result === undefined) store.put(newRow(GUEST, key, data));
      else if (check.result.data !== data)
        tx.objectStore("backups").put({
          profile: GUEST,
          key,
          label: "Previous browser copy",
          data,
          saved: Date.now(),
        });
    };
  }
  await done;
  for (const [key, data] of legacy) {
    try {
      if (localStorage.getItem(key) === data) localStorage.removeItem(key);
    } catch {
      /* imported successfully */
    }
  }
}
export function openDeviceSaves(): Promise<void> {
  return (boot ??= (async () => {
    try {
      db = await openPlayerDatabase();
      db.onversionchange = () => {
        db?.close();
        location.reload();
      };
      if (typeof BroadcastChannel !== "undefined") {
        profileChanges = new BroadcastChannel("pixel-civilization-player");
        profileChanges.onmessage = async () => {
          const selected = await request<Player | null | undefined>(
            db!.transaction("meta").objectStore("meta").get("player"),
          );
          if ((selected?.id ?? GUEST) === scope()) return;
          window.dispatchEvent(new Event("pixel-save-before-switch"));
          freezeWrites(true);
          try {
            await flushDevice();
          } finally {
            reopenSavedIsland();
          }
        };
      }
      await importLegacy();
      player =
        (await request(
          db.transaction("meta").objectStore("meta").get("player"),
        )) ?? null;
      const rows = await collect<SaveRecord>("saves", scope());
      for (const row of rows)
        cache.set(row.key, row);
      usedAccount = !!player || !!(await request(db.transaction("meta").objectStore("meta").get("usedAccount")));
      if (!usedAccount) {
        // Older signed-out devices already have their account islands alongside the guest rows.
        usedAccount = (await request(db.transaction("saves").objectStore("saves").count())) > rows.length;
      }
    } catch {
      db?.close();
      db = undefined;
      issue =
        "Device database unavailable. This session uses limited browser storage.";
    }
  })());
}
export const isCloudSavePending = (key: string) => cache.get(key)?.dirty === true;

export function cachedGiftDesigns() {
  return [...cache.values()].filter(row => isGiftDesignKey(row.key) && !row.dirty);
}
export function readPlayerItem(key: string): string | null {
  return db ? (cache.get(key)?.data ?? null) : localStorage.getItem(key);
}
export function isDeviceSlotEmpty(index: number): boolean {
  try {
    const value = readPlayerItem(slotKey(index));
    return value === null || value === "null";
  } catch {
    return false;
  }
}
export function reportUnreadableIsland(key: string, data: string) {
  const profile = scope();
  const previous = unreadable.get(key);
  if (previous?.profile === profile && previous.data === data) return;
  unreadable.set(key, { profile, key, label: "Unreadable island", data, saved: Date.now(), kind: "unreadable-island" });
  queueMicrotask(notify);
}
export function writePlayerItem(key: string, data: string) {
  writePlayerItems([[key, data]]);
}
interface PendingCheckpoint {
  profile: string;
  keys: Set<string>;
  plan: DeviceWritePlan;
}
const workerCheckpoints = new Map<string, PendingCheckpoint>();
type PreparedEntry = DeviceWriteEntry & { previous?: SaveRecord };
export type DeviceSaveStatus = "saved" | "recovery" | "failed";
const uncommitted = new WeakMap<SaveRecord, { expected: DeviceWriteEntry["expected"]; failed: boolean }>();

function changedRows(items: [string, string][], encodedIslandKey: string | undefined,
  superseding: readonly PendingCheckpoint[] = []): PreparedEntry[] {
  const profile = scope();
  const entries: PreparedEntry[] = [];
  for (const [key, data] of items) {
    if (!isPlayerKey(key)) throw Error("Unknown player data key.");
    const previous = cache.get(key);
    const overlapping = superseding.some(write => write.keys.has(key));
    if (!overlapping && previous?.data === data && !errors.has(key) && !uncommitted.has(previous)) continue;
    const priorWrite = previous && uncommitted.get(previous);
    const expected = priorWrite?.failed ? priorWrite.expected : [previous?.rev, ...(priorWrite?.expected ?? [])];
    const row = { ...newRow(profile, key, data), version: previous?.version ?? 0 };
    if (key === encodedIslandKey) row.encodedIsland = true;
    if (previous?.recoveryPending) row.recoveryPending = true;
    const original = unreadable.get(key);
    entries.push({ row, previous, expected, original: original?.profile === profile ? original : undefined, blocked: blocked.has(key) });
  }
  return entries;
}

function deviceWritePlan(entries: PreparedEntry[], strict: boolean): DeviceWritePlan {
  return {
    entries: entries.map(({ row, expected, original, blocked }) => ({ row, expected, original, blocked })),
    conflictLabel: "Other tab " + tabId(),
    strict: strict || isWindowsDesktop(),
  };
}

function cacheEntries(entries: readonly PreparedEntry[]) {
  for (const { row, expected } of entries) {
    uncommitted.set(row, { expected, failed: false });
    cache.set(row.key, row);
  }
}

function finishDeviceWrite(entries: readonly PreparedEntry[], beforeIssue: string, receipt?: DeviceWriteReceipt): DeviceSaveStatus {
  if (!entries.length || entries[0].row.profile !== scope()) return "failed";
  if (receipt?.kind === "superseded") {
    for (const { row, previous } of entries) {
      if (cache.get(row.key)?.rev !== row.rev) continue;
      if (previous) cache.set(row.key, previous);
      else cache.delete(row.key);
    }
    return "failed";
  }
  if (!receipt) {
    for (const { row } of entries) {
      const write = uncommitted.get(row);
      if (write) write.failed = true;
      if (cache.get(row.key)?.rev === row.rev) {
        errors.set(row.key, "Saving to this device failed. Keep the game open so it can retry.");
      }
    }
    if (beforeIssue !== deviceIssue()) notify();
    return "failed";
  }
  let changedNotice = false;
  for (const outcome of receipt.rows) {
    const entry = entries.find(({ row }) => row.key === outcome.key);
    if (!entry) continue;
    const { row, original } = entry;
    if (outcome.blocked) {
      blocked.add(row.key);
      issue = "Another tab changed this save. Your version is kept in Account → Recovery copies. Reload to open the current version.";
    }
    uncommitted.delete(row);
    const current = cache.get(row.key)?.rev === row.rev;
    if (current) changedNotice = errors.delete(row.key) || changedNotice;
    if (outcome.skipped) {
      if (current) {
        if (outcome.skipped.current) cache.set(row.key, outcome.skipped.current);
        else cache.delete(row.key);
      }
      continue;
    }
    if (current) {
      row.version = Math.max(row.version, outcome.version);
      if (outcome.recoveryPending && row.dirty) row.recoveryPending = true;
      else delete row.recoveryPending;
    }
    if (outcome.archived && original && unreadable.get(row.key) === original) {
      unreadable.delete(row.key);
      changedNotice = true;
    }
  }
  if (changedNotice || beforeIssue !== deviceIssue()) notify();
  return receipt.rows.some(row => row.blocked) ? "recovery" : "saved";
}

export function writePlayerItems(items: [string, string][], encodedIslandKey?: string): Promise<DeviceSaveStatus> {
  if (frozen) return Promise.resolve("failed");
  if (!db) {
    if (items.some(([key]) => unreadable.has(key))) throw Error("The original island stays in device storage.");
    for (const [key, data] of items) localStorage.setItem(key, data);
    return Promise.resolve("saved");
  }
  const superseding = [...workerCheckpoints.values()].filter(write =>
    write.profile === scope() && items.some(([key]) => write.keys.has(key)));
  const entries = changedRows(items, encodedIslandKey, superseding);
  if (!entries.length) return Promise.resolve(items.some(([key]) => blocked.has(key)) ? "recovery" : "saved");
  const beforeIssue = deviceIssue();
  const plan = deviceWritePlan(entries, encodedIslandKey !== undefined);
  plan.supersedes = superseding.map(write => write.plan.ticket!);
  const durable = writeDeviceCheckpoint(db, plan, key => blocked.has(key));
  cacheEntries(entries);
  const result = durable.then(
    receipt => finishDeviceWrite(entries, beforeIssue, receipt),
    () => finishDeviceWrite(entries, beforeIssue),
  );
  const job = result.then(() => {});
  pending.add(job);
  void job.finally(() => pending.delete(job));
  return result;
}

export interface WorkerDeviceCheckpoint {
  plan: DeviceWritePlan;
  ready: Promise<void>;
  finish(receipt?: DeviceWriteReceipt): Promise<boolean>;
}

/** Reserve revisions on the page, where sync reads and explicit saves see the latest local data. */
export function prepareDeviceCheckpoint(items: [string, string][], encodedIslandKey: string, strict = false): WorkerDeviceCheckpoint | "unchanged" | undefined {
  if (frozen) return;
  if (!db) return;
  if ([...workerCheckpoints.values()].some(write =>
    write.profile === scope() && items.some(([key]) => write.keys.has(key)))) return;
  const entries = changedRows(items, encodedIslandKey);
  if (!entries.length) return "unchanged";
  const beforeIssue = deviceIssue();
  const database = db;
  const ticket = "autosave/" + revisionId();
  const plan = { ...deviceWritePlan(entries, strict), ticket };
  const profile = scope();
  const reserve = database.transaction("meta", "readwrite");
  reserve.objectStore("meta").put({ kind: "reserved" } satisfies DeviceWriteTicket, ticket);
  const ready = complete(reserve);
  workerCheckpoints.set(ticket, { profile, plan, keys: new Set(items.map(([key]) => key)) });
  cacheEntries(entries);
  let settle!: () => void;
  const job = new Promise<void>(resolve => { settle = resolve; });
  pending.add(job);
  let finished: Promise<boolean> | undefined;
  return {
    plan,
    ready,
    finish(receipt) {
      return (finished ??= (async () => {
        let result = receipt;
        try {
          // Read and remove the permit atomically after a lost reply. A late worker with no
          // remaining permit cannot write, and a committed worker has already left its receipt.
          const cleanup = database.transaction("meta", "readwrite");
          const done = complete(cleanup);
          const meta = cleanup.objectStore("meta");
          if (result) meta.delete(ticket);
          else {
            const read = meta.get(ticket);
            read.onsuccess = () => {
              const marker = read.result as DeviceWriteTicket | undefined;
              if (marker && marker.kind !== "reserved") result = marker;
              meta.delete(ticket);
            };
          }
          await done;
        } catch {
          // A confirmed save remains valid if its receipt cannot be deleted at close.
        }
        try {
          return finishDeviceWrite(entries, beforeIssue, result) !== "failed";
        } finally {
          workerCheckpoints.delete(ticket);
          pending.delete(job);
          settle();
        }
      })());
    },
  };
}
/** Install an imported slot and any new design definitions as one operation. */
export async function insertPlayerSlot(index: number, data: string, custom?: [string, string]) {
  if (!isSaveSlotIndex(index)) throw Error("This slot number is unavailable.");
  await flushDevice();
  if (frozen) throw Error("Wait for the account switch to finish, then try again.");
  const key = slotKey(index);
  const who = scope();
  const items: [string, string][] = [[key, data]];
  if (custom) items.push(custom);
  if (!db) {
    const disk = localStorage.getItem(key);
    if (disk !== null && disk !== "null") throw Error("This slot is already occupied.");
    // A storage quota error must leave the original save and library intact.
    const previous = custom && localStorage.getItem(custom[0]);
    if (custom) localStorage.setItem(...custom);
    try {
      localStorage.setItem(key, data);
    } catch (error) {
      if (custom) {
        if (previous == null) localStorage.removeItem(custom[0]);
        else localStorage.setItem(custom[0], previous);
      }
      throw error;
    }
    return;
  }

  const tx = db.transaction("saves", "readwrite");
  const done = complete(tx);
  const store = tx.objectStore("saves");
  let conflict = false;
  const rows: SaveRecord[] = [];
  // Read and write in callbacks of the same transaction, including on Safari.
  for (const [itemKey, value] of items) {
    const expected = cache.get(itemKey);
    const get = store.get([who, itemKey]);
    get.onsuccess = () => {
      const disk = get.result as SaveRecord | undefined;
      if (itemKey === key ? disk && disk.data !== "null" : disk?.rev !== expected?.rev) {
        conflict = true;
        tx.abort();
        return;
      }
      const row = { ...newRow(who, itemKey, value), version: disk?.version ?? 0 };
      rows.push(row);
      store.put(row);
    };
  }
  const work = done.then(() => {
    if (scope() === who) {
      for (const row of rows) cache.set(row.key, row);
      notify();
    }
  });
  // Account switches and cloud sync flush any transfer already in flight.
  const tracked = work.catch(() => {});
  pending.add(tracked);
  try {
    await work;
  } catch (error) {
    if (conflict) throw Error("This slot or its Pix designs changed on another device. Reload and try again.");
    throw error;
  } finally {
    pending.delete(tracked);
  }
}
export async function settleDeviceWrites() {
  await Promise.all([...pending]);
}
export const deviceWriteFailed = (who: string, key: string) => who === scope() && errors.has(key);
export async function flushDevice() {
  await settleDeviceWrites();
  if (errors.size) throw Error(deviceIssue());
}
export const freezeWrites = (value: boolean) => {
  frozen = value;
};
export const readRecords = (who: string) => collect<SaveRecord>("saves", who);
export async function listRecovery() {
  const profile = scope();
  const archived = db ? await collect<Recovery>("backups", profile) : [];
  if (profile !== scope()) return [];
  return [...archived, ...[...unreadable.values()].filter(copy =>
    copy.profile === profile && !archived.some(row => row.key === copy.key && row.kind === copy.kind && row.data === copy.data),
  )];
}
function clearIslandRoute() {
  const u = new URL(location.href);
  const hash = new URLSearchParams(u.hash.slice(1));
  if (!["world", "mode", "view"].some(k => hash.has(k))) return;
  for (const k of ["world", "mode", "view"]) hash.delete(k);
  u.hash = hash.toString();
  history.replaceState(history.state, "", u);
}
export function reopenSavedIsland() {
  clearIslandRoute();
  location.reload();
}
export async function rememberPlayer(next: Player | null) {
  const tx = db!.transaction("meta", "readwrite");
  tx.objectStore("meta").put(next, "player");
  tx.objectStore("meta").put(true, "usedAccount");
  await complete(tx);
  profileChanges?.postMessage("changed");
}

/** Select the cache at startup or the entry form, before an island can write to the old profile. */
export async function activateEntryProfile(next: Player) {
  const rows = await readRecords(next.id);
  await rememberPlayer(next);
  player = next;
  usedAccount = true;
  cache.clear();
  unreadable.clear();
  blocked.clear();
  errors.clear();
  issue = "";
  for (const row of rows) cache.set(row.key, row);
  clearIslandRoute();
}
export async function copyGuestIslands(to: string) {
  const guest = await readRecords(GUEST);
  if (!guest.length) return false;
  const tx = db!.transaction(["saves", "backups"], "readwrite"),
    done = complete(tx),
    store = tx.objectStore("saves");
  for (const r of guest) {
    const req = store.get([to, r.key]);
    req.onsuccess = () => {
      if (!req.result) store.put(newRow(to, r.key, r.data));
      else if (req.result.data !== r.data)
        tx.objectStore("backups").put({
          profile: to,
          key: r.key,
          label: "Imported guest copy",
          data: r.data,
          saved: Date.now(),
        });
    };
  }
  await done;
  return true;
}
/** Compare local revisions inside the transaction, since another tab can edit while the network is in flight. */
export async function acceptCloud(
  who: string,
  key: string,
  version: number,
  data: string,
  expectedRev: string | undefined,
  keepLocal = false,
): Promise<boolean> {
  const tx = db!.transaction(["saves", "backups"], "readwrite"),
    done = complete(tx),
    store = tx.objectStore("saves");
  const req = store.get([who, key]);
  let accepted: SaveRecord | undefined;
  let rejected: Recovery | undefined;
  req.onsuccess = () => {
    const local = req.result as SaveRecord | undefined;
    if (local?.rev !== expectedRev) return;
    const original = unreadable.get(key);
    rejected = local && original?.profile === who && original.data === local.data ? original : undefined;
    if (keepLocal && local && local.data !== data)
      tx.objectStore("backups").put({
        profile: who,
        key,
        label: rejected ? "Unreadable island " + local.rev : "Before cloud restore",
        data: local.data,
        saved: Date.now(),
        kind: rejected?.kind,
      });
    accepted = { ...newRow(who, key, data), version, dirty: false };
    store.put(accepted);
  };
  await done;
  if (!accepted) return false;
  // Resume reads the cache as soon as the download returns.
  if (who === scope() && cache.get(key)?.rev === expectedRev) {
    cache.set(key, accepted);
    if (rejected && unreadable.get(key) === rejected) unreadable.delete(key);
    if (rejected || key.startsWith("pixel_civ_slot_") || isGiftDesignKey(key)) notify();
  }
  return true;
}
/** Move the local branch to an empty named slot and accept the remote head atomically. */
export async function splitCloudConflict(
  who: string, key: string, version: number, remote: string, expected: string,
  copyKey: string, copyVersion: number, copy: string,
): Promise<boolean> {
  if (!db || who !== scope() || key === copyKey || !copyKey.startsWith("pixel_civ_slot_") || !isPlayerKey(copyKey))
    return false;
  const tx = db.transaction("saves", "readwrite", isWindowsDesktop() ? { durability: "strict" } : undefined);
  const done = complete(tx);
  const store = tx.objectStore("saves");
  const readHead = store.get([who, key]);
  const readCopy = store.get([who, copyKey]);
  let updated: SaveRecord[] = [];
  readCopy.onsuccess = () => {
    const local = readHead.result as SaveRecord | undefined;
    const occupied = readCopy.result as SaveRecord | undefined;
    if (local?.rev !== expected || (occupied && occupied.data !== "null")) return;
    const duplicate = { ...newRow(who, copyKey, copy), version: copyVersion };
    const account = { ...newRow(who, key, remote), version, dirty: false };
    updated = [duplicate, account];
    for (const row of updated) store.put(row);
  };
  await done;
  if (updated.length && who === scope()) {
    for (const row of updated) cache.set(row.key, row);
    notify();
  }
  return updated.length > 0;
}

export async function acknowledgeUpload(row: SaveRecord, version: number) {
  const tx = db!.transaction("saves", "readwrite"),
    done = complete(tx),
    store = tx.objectStore("saves");
  const req = store.get([row.profile, row.key]);
  let acknowledged: SaveRecord | undefined;
  req.onsuccess = () => {
    const local = req.result as SaveRecord | undefined;
    if (!local || local.version > version) return;
    acknowledged = local;
    const changed = local.rev !== row.rev;
    store.put({ ...local, version, dirty: changed, recoveryPending: changed ? local.recoveryPending : undefined });
  };
  await done;
  const entry = cache.get(row.key);
  if (!acknowledged || !entry || row.profile !== scope() || entry.version > version) return;
  entry.version = version;
  if (entry.rev === row.rev) {
    entry.dirty = false;
    delete entry.recoveryPending;
    if (acknowledged.recoveryPending) notify();
  }
}
export async function backupCloudCopy(who: string, key: string, data: string) {
  const tx = db!.transaction("backups", "readwrite");
  tx.objectStore("backups").put({
    profile: who,
    key,
    label: "Previous cloud version",
    data,
    saved: Date.now(),
  });
  await complete(tx);
}

export async function restoreRecovery(copy: Recovery) {
  if (copy.kind === "unreadable-island") throw Error("Download this original for recovery.");
  if (copy.profile !== scope())
    throw Error("This recovery copy belongs to another player.");
  await flushDevice();
  const tx = db!.transaction(["saves", "backups"], "readwrite"),
    done = complete(tx),
    store = tx.objectStore("saves");
  const req = store.get([copy.profile, copy.key]);
  req.onsuccess = () => {
    const old = req.result as SaveRecord | undefined;
    if (old)
      tx.objectStore("backups").put({
        profile: scope(),
        key: copy.key,
        label: "Before device restore",
        data: old.data,
        saved: Date.now(),
      });
    store.put({
      ...newRow(scope(), copy.key, copy.data),
      version: old?.version ?? 0,
    });
  };
  await done;
}
export async function setPendingSignout(id: string | null) {
  const tx = db!.transaction("meta", "readwrite");
  tx.objectStore("meta").put(id, "pendingSignout");
  await complete(tx);
}
export function pendingSignout(): Promise<string | undefined> {
  return request(
    db!.transaction("meta").objectStore("meta").get("pendingSignout"),
  );
}
