import type { Recovery, SaveRecord } from "./deviceSaves";

export interface DeviceWriteEntry {
  row: SaveRecord;
  previous?: SaveRecord;
  /** The earlier durable revision if an explicit save overtakes a local worker checkpoint. */
  predecessor?: { previous?: SaveRecord };
  original?: Recovery;
  blocked: boolean;
  retry: boolean;
}

export interface DeviceWritePlan {
  entries: DeviceWriteEntry[];
  conflictLabel: string;
  strict: boolean;
  ticket?: string;
  supersedes?: string[];
}

export interface DeviceWriteOutcome {
  key: string;
  version: number;
  blocked?: true;
  archived?: true;
  recoveryPending?: true;
}

export type DeviceWriteReceipt = { kind: "written"; rows: DeviceWriteOutcome[] } | { kind: "superseded" };
export type DeviceWriteTicket = DeviceWriteReceipt | { kind: "reserved" };

export function openPlayerDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("pixel-civilization-player-data", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("meta");
      r.result.createObjectStore("saves", { keyPath: ["profile", "key"] }).createIndex("profile", "profile");
      r.result.createObjectStore("backups", { keyPath: ["profile", "key", "label"] }).createIndex("profile", "profile");
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

const sameRevision = (disk: SaveRecord | undefined, previous: SaveRecord | undefined) =>
  disk?.rev === previous?.rev || disk?.data === previous?.data;

/** Keep the compare, Recovery copy, and final write in one native transaction in either realm. */
export function writeDeviceCheckpoint(
  db: IDBDatabase, plan: DeviceWritePlan,
  status?: (key: string) => Pick<DeviceWriteEntry, "blocked" | "retry">,
): Promise<DeviceWriteReceipt> {
  const { entries, ticket, supersedes, conflictLabel } = plan;
  const scoped = Boolean(ticket || supersedes?.length);
  const tx = db.transaction(scoped ? ["saves", "backups", "meta"] : ["saves", "backups"], "readwrite",
    plan.strict ? { durability: "strict" } : undefined);
  const saves = tx.objectStore("saves");
  const backups = tx.objectStore("backups");
  const meta = scoped ? tx.objectStore("meta") : undefined;
  const rows: DeviceWriteOutcome[] = [];
  let receipt: DeviceWriteReceipt = { kind: "written", rows };
  const done = new Promise<DeviceWriteReceipt>((resolve, reject) => {
    tx.oncomplete = () => resolve(receipt);
    tx.onabort = () => reject(tx.error ?? Error("Device storage transaction cancelled."));
  });
  const record = () => {
    if (ticket && rows.length === entries.length) meta!.put(receipt, ticket);
  };
  const write = () => {
    for (const entry of entries) {
      const { row, previous, predecessor, original } = entry;
      const { key, profile, data } = row;
      const stored = saves.get([profile, key]);
      stored.onsuccess = () => {
        try {
          const disk = stored.result as SaveRecord | undefined;
          const { blocked, retry } = status?.(key) ?? entry;
          const navigation = key === "pixel_civ_last_mode" || key === "pixel_civ_example_origin";
          const expected = sameRevision(disk, previous) || Boolean(predecessor && sameRevision(disk, predecessor.previous));
          const outcome: DeviceWriteOutcome = { key, version: disk?.version ?? 0 };
          if (!navigation && (blocked || !expected && !retry || original && disk?.data !== original.data && !disk?.recoveryPending)) {
            backups.put({ profile, key, label: conflictLabel, data, saved: Date.now() } satisfies Recovery);
            outcome.blocked = true;
          } else {
            if (original && disk?.data === original.data) {
              backups.put({ ...original, label: "Unreadable island " + disk.rev });
              outcome.archived = true;
            }
            if (outcome.archived || disk?.recoveryPending) outcome.recoveryPending = true;
            const storedRow = { ...row, version: outcome.version };
            if (outcome.recoveryPending) storedRow.recoveryPending = true;
            else delete storedRow.recoveryPending;
            saves.put(storedRow);
          }
          rows.push(outcome);
          record();
        } catch {
          tx.abort();
        }
      };
    }
    record();
  };
  if (ticket) {
    const marker = meta!.get(ticket);
    marker.onsuccess = () => {
      const state = marker.result as DeviceWriteTicket | undefined;
      if (state?.kind === "reserved") write();
      else receipt = state ?? { kind: "superseded" };
    };
  } else {
    for (const older of supersedes ?? []) {
      const marker = meta!.get(older);
      marker.onsuccess = () => {
        if (marker.result?.kind === "reserved") meta!.put({ kind: "superseded" } satisfies DeviceWriteReceipt, older);
      };
    }
    write();
  }
  return done;
}
