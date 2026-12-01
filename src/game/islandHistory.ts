import { rememberBuildingEdit, undoBuildingEdit } from "./constructionHistory";
import { nextIslandEditOrder, type IslandEditOrder } from "./islandEditOrder";
import { recomputeConnectivityAndMetrics, type GameState } from "./simulation";
import { aqueductUndoTiles, markInfrastructureChanged, undoInfrastructure } from "./terrain";

type Segment = string | { id: string };
type RecordValue = Record<string, unknown>;
interface CityPatch {
  path: Segment[];
  previous?: unknown;
  delta?: number;
}
export interface CityEdit extends IslandEditOrder {
  label: string;
  patches: CityPatch[];
}
export type IslandUndoKind = "building" | "terrain" | "city";
export type IslandUndoScope = IslandUndoKind | "aqueduct";

/** These are authored options and operations. Simulation ticks never write the journal. */
const settings = [
  "playSpeed", "appearanceEra", "showOriginalNames", "timeOfDay", "timeLocked", "weather", "weatherLocked",
  "weatherTimerSec", "weatherIntensity", "windSpeed", "taxRate", "autoMaintain", "autoMaintainUtilitiesOnly",
  "godCrimeEnabled", "crimeIncidents", "activeAttack", "raidCooldownSec", "crimeCooldownSec", "railYard", "projectOps",
] as const;
const records = [
  ["infrastructure", "facilities"], ["economy", "holds"], ["economy", "once"], ["economy", "sites"],
  ["mobility", "voyages"], ["mobility", "transfers"], ["mobility", "queues"], ["mobility", "generated"],
] as const;

const asRecord = (value: unknown): RecordValue | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : undefined;
const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const own = (object: unknown, key: string) => {
  const record = asRecord(object);
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
};
const itemId = (value: unknown): string | undefined => {
  const id = own(value, "id");
  return typeof id === "string" ? id : undefined;
};
const permittedKey = (key: string) => key !== "__proto__" && key !== "prototype" && key !== "constructor";

function capture(patches: CityPatch[], path: Segment[], before: unknown, after: unknown) {
  if (before === after) return;
  const old = asRecord(before), current = asRecord(after);
  if (old && current) {
    for (const key of new Set([...Object.keys(old), ...Object.keys(current)])) {
      if (permittedKey(key)) capture(patches, [...path, key], own(old, key), own(current, key));
    }
  } else if (JSON.stringify(before) !== JSON.stringify(after)) {
    patches.push({path, previous: structuredClone(before)});
  }
}

function relative(patches: CityPatch[], path: Segment[], previous = 0, current = 0) {
  const delta = previous - current;
  if (Number.isFinite(delta) && delta !== 0) patches.push({path, delta});
}

function captureList(patches: CityPatch[], path: Segment[], before: unknown, after: unknown) {
  const indexed = (items: unknown) => new Map(asArray(items).flatMap(item => {
    const id = itemId(item);
    return id ? [[id, item] as const] : [];
  }));
  const old = indexed(before), current = indexed(after);
  for (const id of new Set([...old.keys(), ...current.keys()])) {
    capture(patches, [...path, {id}], old.get(id), current.get(id));
  }
}

export function rememberCityEdit(before: GameState, after: GameState, label: string): boolean {
  if (before === after || before.undoOrder !== after.undoOrder) return false;
  const patches: CityPatch[] = [];
  for (const field of settings) capture(patches, [field], before[field], after[field]);
  for (const [section, field] of records) {
    const empty = field === "holds" || field === "once" ? [] : {};
    capture(patches, [section, field], own(before[section], field) ?? empty, own(after[section], field) ?? empty);
  }
  captureList(patches, ["mobility", "lines"], before.mobility?.lines, after.mobility?.lines);
  const sites = new Map(before.elements.map(site => [site.id, site]));
  for (const site of after.elements) {
    const previous = sites.get(site.id);
    if (!previous) continue;
    for (const field of ["onFire", "disrepair", "maintTimerSec"] as const) {
      capture(patches, ["elements", {id: site.id}, field], previous[field], site[field]);
    }
  }
  relative(patches, ["money"], before.money, after.money);
  for (const account of ["households", "businesses"] as const) {
    // Lazy economy initialization supplies opening balances independently of this edit.
    if (!before.economy || !after.economy) continue;
    relative(patches, ["economy", account], before.economy[account], after.economy[account]);
  }
  const startStorage = before.infrastructure?.storage ?? {}, endStorage = after.infrastructure?.storage ?? {};
  for (const id of new Set([...Object.keys(startStorage), ...Object.keys(endStorage)])) {
    if (permittedKey(id)) relative(patches, ["infrastructure", "storage", id], startStorage[id], endStorage[id]);
  }
  for (const field of ["growthPool", "population", "happiness"] as const) {
    relative(patches, [field], before[field], after[field]);
  }
  if (!patches.length) return false;
  const entry = {label, order: nextIslandEditOrder(after), patches};
  after.cityHistory = [...(after.cityHistory ?? []).slice(-23), entry];
  if (after.infrastructure?.redo?.length) after.infrastructure.redo = [];
  return true;
}

/** Generic City panels can edit a parcel as well as policy and operations. */
export function rememberIslandEdit(before: GameState, after: GameState, label: string) {
  if (before.undoOrder !== after.undoOrder) return;
  rememberBuildingEdit(before, after, label);
  rememberCityEdit(before, after, label);
}

function resolvePatch(state: GameState, patch: CityPatch): (() => void) | undefined {
  if (!Array.isArray(patch.path) || !patch.path.length || typeof patch.path[0] !== "string") return;
  const [first] = patch.path;
  if (!settings.some(field => field === first) &&
      !["infrastructure", "economy", "mobility", "elements", "money", "growthPool", "population", "happiness"].includes(first)) return;
  if (patch.path.some(part => typeof part === "string" ? !permittedKey(part) : typeof part?.id !== "string")) return;
  const parent = patch.path.slice(0, -1).reduce<unknown>((value, key) =>
    typeof key === "string" ? own(value, key) : asArray(value).find(item => itemId(item) === key.id), state);
  const key = patch.path.at(-1)!;
  if (typeof key !== "string") {
    if (!Array.isArray(parent)) return;
    const previous = structuredClone(patch.previous);
    return () => {
      const index = parent.findIndex(item => itemId(item) === key.id);
      if (previous === undefined) {
        if (index >= 0) parent.splice(index, 1);
      } else if (index >= 0) parent[index] = previous;
      else parent.push(previous);
    };
  }
  const target = asRecord(parent);
  if (!target) return;
  if (patch.delta !== undefined) {
    const value = Number(own(parent, key) ?? 0) + patch.delta;
    if (!Number.isFinite(value)) return;
    const requiresBalance = first === "money" || first === "economy";
    if (requiresBalance && value < 0 && patch.delta < 0) return;
    return () => { target[key] = first === "infrastructure" ? Math.max(0, value) : value; };
  }
  const previous = structuredClone(patch.previous);
  return () => {
    if (previous === undefined) delete target[key];
    else target[key] = previous;
  };
}

interface UndoEntry {
  kind: IslandUndoKind;
  label: string;
  order: number;
  actor?: string;
  aqueductTiles: string[];
}

export function latestIslandEdit(state: GameState, scope?: IslandUndoScope): UndoEntry | undefined {
  const building = state.constructionHistory?.at(-1);
  const terrain = state.infrastructure?.undo.at(-1);
  const city = state.cityHistory?.at(-1);
  // Original saves recorded order within each journal. In a tie, surface the terrain journal first.
  const choices = [
    terrain && {kind: "terrain" as const, edit: terrain, label: terrain.label ?? "Edit public works"},
    building && {kind: "building" as const, edit: building, label: building.label},
    city && {kind: "city" as const, edit: city, label: city.label},
  ].filter(item => item !== undefined).filter(item => !scope || scope === "aqueduct" || item.kind === scope);
  const latest = choices.sort((a, b) => (b.edit.order ?? 0) - (a.edit.order ?? 0))[0];
  if (!latest) return;
  const aqueductTiles = latest.kind === "terrain" ? aqueductUndoTiles(terrain) : [];
  if (scope === "aqueduct" && !aqueductTiles.length) return;
  return {kind: latest.kind, label: latest.label, order: latest.edit.order ?? 0, actor: latest.edit.actor, aqueductTiles};
}

export function claimIslandEdit(state: GameState, kind: IslandUndoKind, actor: string) {
  const claim = <T extends IslandEditOrder>(history: T[] | undefined) => {
    const latest = history?.at(-1);
    if (latest && history) history[history.length - 1] = {...latest, actor};
  };
  if (kind === "terrain") claim(state.infrastructure?.undo);
  else if (kind === "building") claim(state.constructionHistory);
  else claim(state.cityHistory);
}

export function forgetIslandEditActor(state: GameState, actor: string) {
  for (const history of [state.constructionHistory, state.infrastructure?.undo, state.infrastructure?.redo, state.cityHistory]) {
    if (!history) continue;
    for (const entry of history) if (entry.actor === actor) delete entry.actor;
  }
}

export function undoIslandEdit(state: GameState, scope?: IslandUndoScope) {
  const entry = latestIslandEdit(state, scope);
  if (!entry) return {ok: false, reason: scope === "aqueduct" ? "The latest change is in a different tool." : "There are no island edits to undo yet."};
  if (entry.kind === "building") return undoBuildingEdit(state);
  if (entry.kind === "terrain") {
    if (!undoInfrastructure(state)) return {ok: false, reason: "A building or crossing now uses the edited ground."};
  } else {
    const edit = state.cityHistory!.at(-1)!;
    const restores = edit.patches.map(patch => resolvePatch(state, patch));
    if (restores.some(apply => !apply)) return {ok: false, reason: "Part of this edit changed or its funds have been spent."};
    for (const apply of restores) apply!();
    state.cityHistory!.pop();
    if (state.infrastructure && edit.patches.some(patch => patch.path[0] === "infrastructure"))
      markInfrastructureChanged(state.infrastructure);
  }
  recomputeConnectivityAndMetrics(state);
  return {ok: true, label: entry.label};
}
