// Record only the ground this feature wrote. Later Sculpt strokes keep ownership of their columns.
import { withinMap } from "./mapBounds";
import type { GameState, PlacedElement } from "./simulation";
import { tileKey, type TerrainCell, type Infrastructure } from "./terrain";
import { cloneVoxelPatch, syncTileCellFromVoxels, voxelToTileLocal, type VoxelColumn, type VoxelTilePatch } from "./voxelTerrain";

type OriginalTile = { v?: VoxelTilePatch; c?: TerrainCell };
type GradedTile = OriginalTile & { claims: string };

export interface LandformGround {
  datum: number;
  level: number;
  origin?: Pick<PlacedElement, "gx" | "gz" | "spanX" | "spanZ">;
  tiles: Record<string, GradedTile>;
}

const columns = 256;

function fingerprint(patch: VoxelTilePatch | undefined, index: number): number {
  const c = patch?.cols[index];
  const sand = patch?.beach?.[index];
  if (!c && sand == null) return 0;
  const value = JSON.stringify(c
    ? [c.y, c.m, c.w, c.wl, c.wet, c.form, c.beach, c.p, c.o, c.s]
    : [sand]);
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0 || 1;
}

function encodeClaims(values: Uint32Array): string {
  return btoa(String.fromCharCode(...new Uint8Array(values.buffer)));
}

function decodeClaims(value: string): Uint32Array | undefined {
  if (typeof value !== "string" || value.length !== 1368) return;
  try {
    const bytes = Uint8Array.from(atob(value), byte => byte.charCodeAt(0));
    if (bytes.length === columns * 4) return new Uint32Array(bytes.buffer);
  } catch { /* Legacy or damaged claim. */ }
}

export const snapshotTerrainTile = (i: Infrastructure, key: string): OriginalTile =>
  ({ v: i.voxels?.[key], c: i.cells[key] });

/** Capture the final columns, including water normalized by the actual terrain transaction. */
export function claimLandformGround(
  infra: Infrastructure, level: number, datum: number,
  tiles: ReadonlyMap<string, { previous: OriginalTile; indices: ReadonlySet<number> }>,
): LandformGround {
  const saved: LandformGround["tiles"] = {};
  for (const [key, { previous, indices }] of tiles) {
    const claims = new Uint32Array(columns);
    for (const index of indices) {
      const actual = fingerprint(infra.voxels?.[key], index);
      if (actual !== fingerprint(previous.v, index)) claims[index] = actual;
    }
    if (claims.some(Boolean)) saved[key] = { ...previous, claims: encodeClaims(claims) };
  }
  return { datum, level, tiles: saved };
}

/** Old sites sometimes still have their real before/after voxel state in the construction journal. */
export function historicLandformGround(state: GameState, el: PlacedElement): LandformGround | undefined {
  const original = state.constructionHistory?.find(edit =>
    edit.sites.length === 1 && edit.sites.some(site => site.id === el.id && !site.before && site.after?.sculptsTerrain));
  if (!original) return;
  const cells = new Map(original.ground.filter(g => g.layer === "cells").map(g => [g.key, g.before as TerrainCell | undefined]));
  const tiles: LandformGround["tiles"] = {};
  for (const g of original.ground) {
    if (g.layer !== "voxels" || !g.after) continue;
    const after = g.after as VoxelTilePatch, before = g.before as VoxelTilePatch | undefined;
    const claims = new Uint32Array(columns);
    for (let index = 0; index < columns; index++) {
      const hash = fingerprint(after, index);
      if (hash !== fingerprint(before, index)) claims[index] = hash;
    }
    if (claims.some(Boolean)) tiles[g.key] = { v: before, c: cells.get(g.key), claims: encodeClaims(claims) };
  }
  const placement = original.sites[0].after!;
  const { gx, gz, spanX, spanZ } = placement;
  if (Object.keys(tiles).length) return { datum: NaN, level: 0, origin: { gx, gz, spanX, spanZ }, tiles };
}

export function validLandformGround(record: LandformGround): boolean {
  if (!record || !Number.isFinite(record.datum) || !Number.isInteger(record.level) ||
      record.level < 1 || record.level > 5 || !record.tiles || typeof record.tiles !== "object") return false;
  if (record.origin) {
    const { gx, gz, spanX, spanZ } = record.origin;
    if (!Number.isInteger(gx) || !Number.isInteger(gz) || !Number.isInteger(spanX) || !Number.isInteger(spanZ) ||
        spanX < 1 || spanZ < 1 || spanX > 4 || spanZ > 4 || !withinMap(gx, gz) || !withinMap(gx + spanX - 1, gz + spanZ - 1)) return false;
  }
  const entries = Object.entries(record.tiles);
  return entries.length <= 196 && entries.every(([key, value]) => {
    if (!/^-?\d+,-?\d+$/.test(key) || !value || !decodeClaims(value.claims)) return false;
    const [gx, gz] = key.split(",").map(Number);
    return withinMap(gx, gz) && (!value.v || value.v.v === 1 && Boolean(value.v.cols));
  });
}

/** Recreate the affected ground in the draft. Retain any later terrain edits and engineered lots. */
export function releaseLandformGround(
  state: GameState, record: LandformGround | undefined,
  protectedGround: (gx: number, gz: number) => boolean,
) {
  const later = new Set<string>();
  const restored = new Set<string>();
  const i = state.infrastructure;
  if (!i || !record?.tiles) return { later, restored };
  const voxels = i.voxels ??= {};
  for (const [key, original] of Object.entries(record.tiles)) {
    const [gx, gz] = key.split(",").map(Number);
    if (!withinMap(gx, gz) || protectedGround(gx, gz)) continue;
    const applied = decodeClaims(original.claims);
    const live = voxels[key];
    if (!applied || !live) continue;
    const next = cloneVoxelPatch(live)!;
    let any = false;
    let all = true;
    for (let idx = 0; idx < columns; idx++) {
      const current = fingerprint(live, idx);
      if (!applied[idx]) {
        if (current !== fingerprint(original.v, idx)) {
          all = false;
          later.add(key + ":" + idx);
        }
        continue;
      }
      if (current !== applied[idx]) {
        all = false;
        later.add(key + ":" + idx);
        continue;
      }
      any = true;
      if (original.v?.cols[idx]) next.cols[idx] = original.v.cols[idx];
      else delete next.cols[idx];
      if (next.beach?.[idx] != null || original.v?.beach?.[idx] != null) {
        (next.beach ??= [])[idx] = original.v?.beach?.[idx] ?? null;
      }
    }
    if (!any) continue;
    restored.add(key);
    if (all) {
      if (original.v) voxels[key] = original.v;
      else delete voxels[key];
      if (original.c) i.cells[key] = original.c;
      else delete i.cells[key];
    } else {
      voxels[key] = next;
      syncTileCellFromVoxels(state, gx, gz);
    }
  }
  return { later, restored };
}

export function landformTileGuard(
  state: GameState, el: PlacedElement, extra?: (gx: number, gz: number) => boolean,
): (gx: number, gz: number) => boolean {
  const occupied = new Set<string>();
  for (const site of state.elements) {
    if (site.id === el.id || site.gx > el.gx + el.spanX || site.gz > el.gz + el.spanZ ||
        site.gx + site.spanX < el.gx || site.gz + site.spanZ < el.gz) continue;
    for (let x = site.gx; x < site.gx + site.spanX; x++) {
      for (let z = site.gz; z < site.gz + site.spanZ; z++) occupied.add(tileKey(x, z));
    }
  }
  const i = state.infrastructure;
  return (gx, gz) => {
    const key = tileKey(gx, gz);
    return Boolean(extra?.(gx, gz) || occupied.has(key) || i?.spans[key] || i?.conduits[key] ||
      i?.streets[key] || i?.cells[key]?.gateKind);
  };
}

export function changedLandformColumn(state: GameState, original: LandformGround | undefined,
  later: ReadonlySet<string>, vx: number, vz: number): boolean {
  const loc = voxelToTileLocal(vx, vz);
  const key = tileKey(loc.gx, loc.gz);
  if (later.has(key + ":" + loc.idx)) return true;
  if (original?.tiles[key]) return false;
  const patch = state.infrastructure?.voxels?.[key];
  return Boolean(patch?.cols[loc.idx] || patch?.beach?.[loc.idx] != null);
}
