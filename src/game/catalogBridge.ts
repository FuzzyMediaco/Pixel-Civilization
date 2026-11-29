import { ELEMENT_BY_ID, styleCount } from "./catalog";
import {
  bridgeGrade,
  ensureInfrastructure,
  getTerrainCell,
  markInfrastructureChanged,
  tileKey,
  type Crossing,
} from "./terrain";
import type { GameState, PlacedElement } from "./simulation";
import { crossingPieces } from "./bridgeWorks";

const forms: Record<string, Crossing["shape"]> = {
  bridges: "truss",
  stone_bridges: "arch",
  suspension_bridges: "suspension",
};

const stone = "stone_bridges";
const keyFor = (e: PlacedElement) => tileKey(e.gx, e.gz);
const runFor = (group: PlacedElement[]) => "catalog-" + group[0].id + "-" + group.at(-1)!.id;

function wetStretches(state: GameState, group: PlacedElement[]) {
  const stretches: PlacedElement[][] = [];
  let current: PlacedElement[] = [];
  for (const e of group) {
    if (e.overWater || getTerrainCell(state, e.gx, e.gz).depth > 0.12) {
      if (!current.length) stretches.push(current = []);
      current.push(e);
    } else current = [];
  }
  return stretches;
}

/** Complete straight brush crossings use the shared engineered deck and its two dry approaches. */
export function syncCatalogBridges(state: GameState) {
  const core = state.elements.filter((e) => forms[e.defId] || (e.defId === "train_tracks" && e.overWater));
  const prior = state.infrastructure?.spans;
  if (!core.length && !Object.values(prior ?? {}).some((s) => s.catalog)) return;
  const map = new Map(
    state.elements.filter((e) => ELEMENT_BY_ID[e.defId]?.isNetwork).map((e) => [keyFor(e), e]),
  );
  const seen = new Set<string>(), keep = new Set<string>();
  let dirty = false;
  for (const seed of core) {
    if (seen.has(seed.id)) continue;
    const rail = seed.defId === "train_tracks";
    const group = [seed];
    seen.add(seed.id);
    for (let i = 0; i < group.length; i++) {
      for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const e = map.get(tileKey(group[i].gx + dx, group[i].gz + dz));
        const eligible = e && (rail ? e.defId === "train_tracks" && e.overWater : !!forms[e.defId]);
        if (eligible && e && !seen.has(e.id)) {
          seen.add(e.id);
          group.push(e);
        }
      }
    }
    for (const axis of ["x", "z"] as const) {
      const x = axis === "x" ? 1 : 0, z = 1 - x;
      if (!group.every((e) => (axis === "x" ? e.gz === seed.gz : e.gx === seed.gx))) continue;
      group.sort((a, b) => x * (a.gx - b.gx) + z * (a.gz - b.gz));
      // Existing continuous decks may include dry interior tiles. Keep their paid grade.
      // New stone strokes can use their own dry end tiles as approaches.
      const legacy = prior?.[keyFor(group[0])]?.run === runFor(group);
      const candidates = !legacy && group.every(e => e.defId === stone) ? wetStretches(state, group) : [group];
      let joined = false;
      for (const interior of candidates) {
        const first = interior[0], last = interior.at(-1)!;
        const a = map.get(tileKey(first.gx - x, first.gz - z));
        const b = map.get(tileKey(last.gx + x, last.gz + z));
        if (!a || !b || [a, b].some((e) => rail ? !ELEMENT_BY_ID[e.defId]?.isRailNetwork : !ELEMENT_BY_ID[e.defId]?.isRoadNetwork)) continue;
        if ([a, b].some((e) => getTerrainCell(state, e.gx, e.gz).depth > 0.12 || e.overWater)) continue;
        if (!interior.some((e) => e.overWater || getTerrainCell(state, e.gx, e.gz).depth > 0.1)) continue;
        const pieces = [a, ...interior, b], run = runFor(interior), keys = pieces.map(keyFor);
        if (keys.some((k) => keep.has(k) || (prior?.[k] && !prior[k].catalog))) continue;
        joined = true;
        keys.forEach((k) => keep.add(k));
        if (keys.every((k) => prior?.[k]?.run === run)) continue;

        const i = ensureInfrastructure(state);
        const shape = rail ? "truss" : forms[interior[Math.floor(interior.length / 2)].defId];
        const level = Math.max(1, ...interior.map((e) => e.level));
        const mode = rail ? "rail" : interior.every((e) => e.pedestrianDeck) ? "foot" : "road";
        const rise = (rail ? 1.6 : shape === "suspension" ? 2 : shape === "arch" ? 1.45 : 1.65) + 0.125 * (level - 1);
        const { deck } = bridgeGrade(state, pieces, rise);
        for (const [n, k] of keys.entries()) {
          const bank = n === 0 || n === pieces.length - 1;
          i.spans[k] = {
            catalog: true, run, axis, mode, shape, tier: level, deck, direction: 1, end: bank, ramp: bank, lift: "closed",
            railType: rail ? "steel" : undefined,
            startHeight: n === 0 ? getTerrainCell(state, a.gx, a.gz).elevation : deck,
            endHeight: n === pieces.length - 1 ? getTerrainCell(state, b.gx, b.gz).elevation : deck,
          };
        }
        dirty = true;
      }
      if (joined) break;
    }
  }
  if (prior) {
    for (const [k, s] of Object.entries(prior)) {
      if (s.catalog && !keep.has(k)) {
        delete prior[k];
        dirty = true;
      }
    }
  }
  if (dirty) markInfrastructureChanged(ensureInfrastructure(state));
}

function stoneCrossing(state: GameState, el: PlacedElement) {
  const spans = state.infrastructure?.spans;
  const span = spans?.[keyFor(el)];
  if (el.defId !== stone || !span?.catalog || span.shape !== "arch") return;
  const pieces = crossingPieces(state, el);
  const keys = new Set(pieces.map(([key]) => key));
  const members = state.elements.filter(e => ELEMENT_BY_ID[e.defId]?.isNetwork && keys.has(keyFor(e)));
  const interior = members.filter(e => !spans?.[keyFor(e)]?.end);
  if (interior.length !== pieces.filter(([, part]) => !part.end).length || !interior.length || interior.some(e => e.defId !== stone)) return;
  interior.sort((a, b) => span.axis === "x" ? a.gx - b.gx : a.gz - b.gz);
  return { members: members.filter(e => e.defId === stone), variant: interior[Math.floor(interior.length / 2)].variant };
}

/** Legacy mixed styles read from the middle until the player edits the joined span. */
export function catalogBridgeStyle(state: GameState, el: PlacedElement) {
  return stoneCrossing(state, el)?.variant ?? el.variant;
}

export function restyleCatalogBridge(state: GameState, el: PlacedElement, variant?: number) {
  const crossing = stoneCrossing(state, el);
  const next = variant ?? ((crossing?.variant ?? el.variant) + 1) % styleCount(el.defId);
  for (const member of crossing?.members ?? [el]) member.variant = next;
}
