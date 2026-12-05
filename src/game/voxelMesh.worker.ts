import "./designs/index";
import { ELEMENT_BY_ID } from "./catalog";
import { loadEraArt } from "./eraArtLoader";
import { buildDesignTemplate, placedRoadAsset } from "./voxelAssetBuilder";
import { packVoxelAsset } from "./voxelAssetBuffers";
import { meshAppearance, unpackCustomModel, type VoxelMeshJob, type VoxelMeshReply } from "./voxelMeshProtocol";

const thread = self as unknown as {
  onmessage: ((event: MessageEvent<VoxelMeshJob>) => void) | null;
  postMessage: (reply: VoxelMeshReply, transfer?: Transferable[]) => void;
};

thread.onmessage = async ({ data: job }) => {
  try {
    const def = job.custom?.def ?? ELEMENT_BY_ID[job.id];
    if (!def) throw new Error(`No worker model for ${job.id}`);
    await loadEraArt(job.appearance.era);
    const start = performance.now();
    const appearance = meshAppearance(job);
    const template = buildDesignTemplate(def, job.level, job.variant, job.spanX, job.spanZ, job.connMask, appearance, job.studioEdits, unpackCustomModel(job));
    const asset = placedRoadAsset(template, appearance, false);
    const { buffers, transfer } = packVoxelAsset(asset, job.compact);
    thread.postMessage({ buffers, buildMs: performance.now() - start }, transfer);
  } catch (error) {
    thread.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
