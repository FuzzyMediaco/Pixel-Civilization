import { openPlayerDatabase, writeDeviceCheckpoint } from "./deviceCheckpoint";
import {
  IslandCheckpointDecoder, type AutosaveWorkerRequest, type AutosaveWorkerResponse, type SaveWorkerResponse,
} from "./islandAutosaveProtocol";

const checkpoint = new IslandCheckpointDecoder();
let encoded: Extract<SaveWorkerResponse, { kind: "saved" }> | undefined;
let connection: Promise<IDBDatabase> | undefined;

function database() {
  return (connection ??= openPlayerDatabase().then(db => {
    db.onversionchange = () => {
      db.close();
      connection = undefined;
    };
    return db;
  }, error => {
    connection = undefined;
    throw error;
  }));
}

self.onmessage = async ({ data }: MessageEvent<AutosaveWorkerRequest>) => {
  if (data.kind !== "persist") {
    const result = checkpoint.receive(data);
    if (result?.kind === "saved") encoded = result;
    if (result) self.postMessage(result);
    return;
  }
  const { sequence, plan } = data;
  const source = encoded;
  encoded = undefined;
  try {
    if (!source || source.sequence !== sequence) throw Error("Missing encoded autosave");
    // The JSON string is already here. The page only returns the expected old data and metadata.
    for (const { row } of plan.entries) if (row.key === source.key) row.data = source.data;
    const receipt = await writeDeviceCheckpoint(await database(), plan);
    self.postMessage({ kind: "durable", sequence, receipt } satisfies AutosaveWorkerResponse);
  } catch {
    self.postMessage({ kind: "durable", sequence } satisfies AutosaveWorkerResponse);
  }
};
