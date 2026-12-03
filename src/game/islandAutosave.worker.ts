import { IslandCheckpointDecoder, type SaveWorkerRequest } from "./islandAutosaveProtocol";

const checkpoint = new IslandCheckpointDecoder();
self.onmessage = ({ data }: MessageEvent<SaveWorkerRequest>) => {
  const result = checkpoint.receive(data);
  if (result) self.postMessage(result);
};
