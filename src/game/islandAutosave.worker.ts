import type { SaveWorkerRequest } from "./islandAutosave";
import type { VoxelTilePatch } from "./voxelTerrain";

const voxels: Record<string, VoxelTilePatch> = {};
self.onmessage = ({ data }: MessageEvent<SaveWorkerRequest>) => {
  if ("patches" in data) {
    for (const [key, patch] of data.patches) voxels[key] = patch;
    return;
  }
  const { value, removed, withVoxels } = data;
  for (const key of removed) delete voxels[key];
  const state = "state" in value ? value.state : value;
  if (withVoxels && state.infrastructure) state.infrastructure.voxels = voxels;
  self.postMessage(JSON.stringify(value));
};
