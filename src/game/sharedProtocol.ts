import type { GameState } from "./simulation";
import type { IslandRole, SharedMode } from "./sharedIsland";
import type { SharedPatch } from "./sharedPatch";

export const SHARED_PROTOCOL = 1;
export type SharedAccess = { id: string; name: string; mode: SharedMode; role: IslandRole; era?: string; lastActivity?: number };
export type SharedMember = { id: string; name: string; color: string; role: IslandRole };
export type SharedGoal = "population" | "waterSupply" | "jobs";
export type SharedProject = {
  id: string; title: string; gx: number; gz: number; createdAt: number; createdBy: string;
  completedAt?: number; completedBy?: string; goal?: SharedGoal; target?: number; progress?: number;
};
export type SharedRoom = SharedAccess & { members: SharedMember[]; self: string; away: boolean; projects: SharedProject[] };
export type SharedInvitation = {
  id: string; name: string; mode: SharedMode; host: string; role: Exclude<IslandRole, "owner">; expires: number; era?: string;
};
export type SharedActivity = { label: string; actor: string; by: string; at: number; undoable: boolean };
export type SharedUndoKind = import("./islandHistory").IslandUndoKind;
export type SharedSnapshot = {
  revision: number; world: GameState; history: SharedActivity[]; undoActor: string | null; redoActor?: string | null;
  undoKind?: SharedUndoKind | null; redoKind?: SharedUndoKind | null;
  undoAqueductTiles?: string[];
};
export type SharedMessage =
  | ({ type: "welcome"; protocol: number; room: SharedRoom } & SharedSnapshot)
  | ({ type: "snapshot" } & SharedSnapshot)
  | ({ type: "delta"; base: number; patch: SharedPatch } & Omit<SharedSnapshot, "world">)
  | { type: "room"; room: SharedRoom }
  | { type: "presence"; ids: string[] }
  | { type: "cursor"; user: string; gx: number; gz: number }
  | { type: "ping"; user: string; gx: number; gz: number }
  | { type: "ack"; request: string; label: string; revision: number }
  | { type: "terminated"; message: string }
  | { type: "error"; request?: string; message: string };

export type SharedProjectCommand =
  | { kind: "project"; action: "create"; title: string; gx: number; gz: number; goal?: SharedGoal; target?: number }
  | { kind: "project"; action: "remove" | "complete"; id: string };
