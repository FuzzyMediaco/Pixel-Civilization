import type { Recovery, SaveRecord } from "./deviceSaves";

export interface DeviceWriteEntry {
  row: SaveRecord;
  /** Local revisions this write is allowed to replace, including an absent record. */
  expected: (string | undefined)[];
  original?: Recovery;
  blocked: boolean;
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
  skipped?: { current?: SaveRecord };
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

/** Keep the compare, Recovery copy, and final write in one native transaction in either realm. */
export function writeDeviceCheckpoint(
  db: IDBDatabase, plan: DeviceWritePlan,
  isBlocked?: (key: string) => boolean,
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
    // Island checkpoints put their primary row before the navigation pointers.
    let islandArchived = false;
    for (const entry of entries) {
      const { row, original } = entry;
      const { key, profile, data } = row;
      const stored = saves.get([profile, key]);
      stored.onsuccess = () => {
        try {
          const disk = stored.result as SaveRecord | undefined;
          const blocked = isBlocked?.(key) ?? entry.blocked;
          const navigation = key === "pixel_civ_last_mode" || key === "pixel_civ_example_origin";
          const expected = entry.expected.includes(disk?.rev) || disk?.data === data;
          const outcome: DeviceWriteOutcome = { key, version: disk?.version ?? 0 };
          if (navigation && islandArchived) {
            outcome.skipped = { current: disk };
          } else if (!navigation && (blocked || !expected || original && disk?.data !== original.data && !disk?.recoveryPending)) {
            backups.put({ profile, key, label: conflictLabel, data, saved: Date.now() } satisfies Recovery);
            outcome.blocked = true;
            islandArchived ||= row.encodedIsland === true;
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
