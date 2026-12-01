import type { GameState, PlacedElement } from "./simulation";
import type { Infrastructure } from "./terrain";

type RecordPatch<T> = { set: Record<string, T>; remove: string[] };
type InfrastructureTables = Pick<Infrastructure, "cells" | "spans" | "conduits" | "streets" | "storage" | "voxels" | "outdoors">;
type TableKey = keyof InfrastructureTables;
type TablesPatch = { [Key in TableKey]?: null | RecordPatch<NonNullable<InfrastructureTables[Key]>[string]> };

const TABLES = ["cells", "spans", "conduits", "streets", "storage", "voxels", "outdoors"] as const satisfies readonly TableKey[];
const INFRASTRUCTURE_FIELDS = new Set<string>([...TABLES, "undo", "redo"]);
const WORLD_FIELDS = new Set<string>(["elements", "infrastructure", "constructionHistory", "cityHistory", "undoOrder"]);

export interface SharedPatch {
  set: Partial<GameState>;
  remove: (keyof GameState)[];
  elements?: RecordPatch<PlacedElement> & { order?: string[] };
  infrastructure?: null | {
    set: Partial<Infrastructure>;
    remove: (keyof Infrastructure)[];
    tables: TablesPatch;
  };
}

const same = (a: unknown, b: unknown) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

function changes<T extends object>(before: T, after: T, ignore: Set<string>) {
  const set: Partial<T> = {};
  const remove: (keyof T)[] = [];
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (!ignore.has(String(key)) && after[key] !== undefined && !same(before[key], after[key])) set[key] = after[key];
  }
  for (const key of Object.keys(before) as (keyof T)[]) {
    if (!ignore.has(String(key)) && after[key] === undefined && before[key] !== undefined) remove.push(key);
  }
  return { set, remove };
}

function patchRecord<T>(before: Record<string, T> = {}, after: Record<string, T> = {}): RecordPatch<T> | undefined {
  if (before === after) return;
  const set = Object.create(null) as Record<string, T>;
  const remove = Object.keys(before).filter(key => !Object.hasOwn(after, key));
  const updated = Object.entries(after).filter(([key, value]) => !Object.hasOwn(before, key) || !same(before[key], value));
  if (!remove.length && !updated.length) return;
  for (const [key, value] of updated) set[key] = value;
  return { set, remove };
}

function setAndRemove<T extends object>(before: T, set: Partial<T>, remove: (keyof T)[]): T {
  const next = { ...before, ...set };
  const editable: Partial<T> = next;
  for (const key of remove) delete editable[key];
  return next;
}

function patchInfrastructure(before: Infrastructure | undefined, after: Infrastructure | undefined): SharedPatch["infrastructure"] {
  if (before === after) return;
  if (!after) return null;
  const previous = before ?? {} as Infrastructure;
  const { set, remove } = changes(previous, after, INFRASTRUCTURE_FIELDS);
  const tables = Object.fromEntries(TABLES.flatMap<[TableKey, RecordPatch<unknown> | null]>(key => {
    const a = previous[key], b = after[key];
    if (a === b) return [];
    if (!b) return [[key, null]];
    const change = patchRecord<unknown>(a, b);
    return change || !a ? [[key, change ?? { set: {}, remove: [] }]] : [];
  })) as TablesPatch;
  if (!Object.keys(set).length && !remove.length && !Object.keys(tables).length && before) return;
  return { set, remove, tables };
}

/** Create a bounded delta between public snapshots. Subtile terrain tables are updated by tile key. */
export function makeSharedPatch(before: GameState, after: GameState): SharedPatch {
  const patch: SharedPatch = changes(before, after, WORLD_FIELDS);
  const oldElements = Object.fromEntries(before.elements.map(element => [element.id, element]));
  const newElements = Object.fromEntries(after.elements.map(element => [element.id, element]));
  const elements = patchRecord(oldElements, newElements);
  const reordered = before.elements.length !== after.elements.length || after.elements.some((el, index) => el.id !== before.elements[index]?.id);
  if (elements || reordered) {
    patch.elements = {
      ...(elements ?? { set: {}, remove: [] }),
      ...(reordered && { order: after.elements.map(element => element.id) }),
    };
  }
  patch.infrastructure = patchInfrastructure(before.infrastructure, after.infrastructure);
  return patch;
}

function applyRecordPatch<T>(base: Record<string, T> = {}, patch: RecordPatch<T>): Record<string, T> {
  const next = { ...base, ...patch.set };
  for (const key of patch.remove) delete next[key];
  return next;
}

export function applySharedPatch(world: GameState, patch: SharedPatch): GameState {
  const next = setAndRemove(world, patch.set, patch.remove);
  if (patch.elements) {
    const byId = applyRecordPatch(Object.fromEntries(world.elements.map(el => [el.id, el])), patch.elements);
    const order = patch.elements.order ?? world.elements.map(el => el.id);
    next.elements = order.map(id => byId[id]);
  }
  if (patch.infrastructure === null) {
    delete next.infrastructure;
  } else if (patch.infrastructure) {
    const { set, remove, tables } = patch.infrastructure;
    const base = world.infrastructure ?? { revision: 0, cells: {}, spans: {}, conduits: {}, streets: {}, storage: {}, undo: [] };
    const infrastructure = setAndRemove(base, set, remove);
    for (const key of TABLES) {
      const delta = tables[key];
      if (delta === null) delete infrastructure[key];
      else if (delta) Object.assign(infrastructure, { [key]: applyRecordPatch<unknown>(base[key], delta) });
    }
    next.infrastructure = infrastructure;
  }
  return next;
}
