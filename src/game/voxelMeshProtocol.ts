import type { VoxelAssetBuffers } from "./voxelAssetBuffers";
import type { CivElementDef } from "./catalog";
import { makeCtx, type Ctx, type RotorSpec } from "./designs/kit";
import type { ParcelAppearance } from "./parcelGeometry";
import type { VoxelEdit } from "./studioClient";
import { packPixelVox, unpackPixelVox, VOXEL_SIZE, VOXELS_PER_TILE, type PackedPixelVox } from "./voxelCore";

export type MeshAppearance = Omit<ParcelAppearance, "roadGround" | "wallGround" | "shoreHeight" | "outdoorGround">;
export interface MeshTerrainSamples {
  halfX: number;
  halfZ: number;
  unit: number;
  shore?: Float64Array;
  outdoor?: Float64Array;
  wall?: Float64Array;
}
export interface VoxelMeshJob {
  id: string;
  level: number;
  variant: number;
  spanX: number;
  spanZ: number;
  connMask: number;
  appearance: MeshAppearance;
  studioEdits: readonly VoxelEdit[];
  compact?: boolean;
  terrain?: MeshTerrainSamples;
  custom?: PackedCustomModel;
}
export type VoxelMeshReply = { buffers: VoxelAssetBuffers; buildMs: number } | { error: string };

// Great Wall grades look twelve grid points outward from each tile edge.
const wallReach = VOXELS_PER_TILE / 2 + 12;
const wallDiameter = 2 * wallReach + 1;

interface PackedCustomModel {
  def: CivElementDef;
  spanX: number;
  spanZ: number;
  vox: PackedPixelVox;
  rotors: (Omit<RotorSpec, "vox"> & { vox: PackedPixelVox })[];
  smoke: Ctx["smokePoints"];
  blinkers: Ctx["blinkers"];
  critters: Ctx["critterPens"];
  floating: boolean;
}

export function packCustomModel(def: CivElementDef, ctx: Ctx): PackedCustomModel {
  return {
    def, spanX: ctx.spanX, spanZ: ctx.spanZ, vox: packPixelVox(ctx.v),
    rotors: ctx.rotors.map(({ vox, ...part }) => ({ ...part, vox: packPixelVox(vox) })),
    smoke: ctx.smokePoints, blinkers: ctx.blinkers, critters: ctx.critterPens, floating: ctx.floating,
  };
}

export function unpackCustomModel(job: VoxelMeshJob): Ctx | undefined {
  const model = job.custom;
  if (!model) return;
  const ctx = makeCtx(job.id, job.level, job.variant, model.spanX, model.spanZ, job.connMask);
  ctx.v = unpackPixelVox(model.vox);
  ctx.rotors = model.rotors.map(({ vox, ...part }) => ({ ...part, vox: unpackPixelVox(vox) }));
  ctx.smokePoints = model.smoke;
  ctx.blinkers = model.blinkers;
  ctx.critterPens = model.critters;
  ctx.floating = model.floating;
  return ctx;
}

export function meshAppearance(job: VoxelMeshJob): ParcelAppearance {
  const { appearance, terrain } = job;
  if (!terrain) return appearance;
  const { halfX, halfZ, unit, shore, outdoor, wall } = terrain;
  const column = (x: number, z: number) =>
    Math.round(z / unit + halfZ - .5) * 2 * halfX + Math.round(x / unit + halfX - .5);
  const wallColumn = (x: number, z: number) =>
    (Math.round(z / VOXEL_SIZE) + wallReach) * wallDiameter + Math.round(x / VOXEL_SIZE) + wallReach;
  return {
    ...appearance,
    shoreHeight: shore && ((x, z) => shore[column(x, z)]),
    outdoorGround: outdoor && ((x, z) => {
      const i = column(x, z) * 2;
      return { ground: outdoor[i], water: outdoor[i + 1] };
    }),
    wallGround: wall && ((x, z) => wall[wallColumn(x, z)]),
  };
}

export async function sampleMeshTerrain(
  appearance: ParcelAppearance, designX: number, designZ: number, spanX: number, spanZ: number, signal: AbortSignal,
  fit = Math.min(1, spanX / designX, spanZ / designZ),
): Promise<MeshTerrainSamples | undefined> {
  const { shoreHeight, outdoorGround, wallGround } = appearance;
  if (!shoreHeight && !outdoorGround && !wallGround) return;
  const halfX = designX * VOXELS_PER_TILE / 2, halfZ = designZ * VOXELS_PER_TILE / 2;
  const unit = VOXEL_SIZE * fit;
  const count = 4 * halfX * halfZ;
  const shore = shoreHeight ? new Float64Array(count) : undefined;
  const outdoor = outdoorGround ? new Float64Array(count * 2) : undefined;
  const wall = wallGround ? new Float64Array(wallDiameter * wallDiameter) : undefined;
  // Terrain lookups use the same source samples as the synchronous builder. Yield between small batches.
  await new Promise<void>(resolve => setTimeout(resolve));
  let start = performance.now();
  const pause = async () => {
    await new Promise<void>(resolve => setTimeout(resolve));
    signal.throwIfAborted();
    start = performance.now();
  };
  signal.throwIfAborted();
  if (shore || outdoor) for (let z = -halfZ; z < halfZ; z++) {
    for (let x = -halfX; x < halfX; x++) {
      const i = (z + halfZ) * 2 * halfX + x + halfX;
      const wx = (x + .5) * unit, wz = (z + .5) * unit;
      if (shore && shoreHeight) shore[i] = shoreHeight(wx, wz);
      if (outdoor && outdoorGround) {
        const contact = outdoorGround(wx, wz);
        outdoor[i * 2] = contact.ground;
        outdoor[i * 2 + 1] = contact.water;
      }
    }
    if (performance.now() - start >= 3) await pause();
  }
  if (wall && wallGround) for (let z = -wallReach; z <= wallReach; z++) {
    for (let x = -wallReach; x <= wallReach; x++) {
      wall[(z + wallReach) * wallDiameter + x + wallReach] = wallGround(x * VOXEL_SIZE, z * VOXEL_SIZE);
    }
    if (performance.now() - start >= 3) await pause();
  }
  return { halfX, halfZ, unit, shore, outdoor, wall };
}

export function meshJobTransfers({ terrain, custom }: VoxelMeshJob): ArrayBuffer[] {
  const result: ArrayBuffer[] = [];
  for (const data of [terrain?.shore, terrain?.outdoor, terrain?.wall, custom?.vox.cells]) {
    if (data?.buffer instanceof ArrayBuffer) result.push(data.buffer);
  }
  for (const { vox } of custom?.rotors ?? []) if (vox.cells.buffer instanceof ArrayBuffer) result.push(vox.cells.buffer);
  return result;
}
