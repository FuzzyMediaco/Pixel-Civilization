import { AccountError, json, readJson } from "./account-http.mjs";
import { SHARED_ID, SHARED_INVITE, sharedEnabled } from "./shared-access.mjs";
import { regionTimetable } from "../src/game/sharedRegion.ts";

const validRoom = id => typeof id === "string" && SHARED_ID.test(id);
const validTerminal = id => typeof id === "string" && id.length > 0 && id.length <= 100;
const problem = (status, message, code) => { throw new AccountError(status, message, code); };
const live = "closed_at IS NULL AND (active_at IS NOT NULL OR expires_at>?)";
const roomMatch = "(source_room=? OR destination_room=?)";
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
const hashOffer = async code => hex(await crypto.subtle.digest("SHA-256", encoder.encode(code)));

export const regionEnabled = env => sharedEnabled(env) && env.SHARED_REGIONS_ENABLED === "true";

const status = (env, roomId, user, ids) => env.SHARED_ISLANDS.getByName(roomId).regionStatus(user, ids);

async function ownTerminal(env, roomId, user, terminal) {
  if (!validTerminal(terminal)) problem(400, "Choose a ferry landing.", "terminal_required");
  const island = await status(env, roomId, user, [terminal]);
  if (!island?.owner) problem(403, "Only an island owner can link a ferry.", "owner_required");
  const berth = island.terminals[0];
  if (!berth) problem(409, "Choose a landing with a clear route to open sea.", "terminal_blocked");
  return { name: island.name, terminal: berth };
}

function savedTerminal(terminal) {
  return JSON.parse(terminal);
}

async function routeView(env, row, roomId, now) {
  const source = roomId === row.source_room;
  const localSaved = savedTerminal(source ? row.source_terminal : row.destination_terminal);
  const otherSaved = source ? row.destination_terminal : row.source_terminal;
  const active = row.active_at !== null;
  const view = {
    id: row.id, status: active ? "active" : row.destination_room ? "pending" : "inviting",
    local: { room: roomId, ...localSaved },
    approved: (source ? row.source_approved : row.destination_approved) !== null,
    remoteApproved: (source ? row.destination_approved : row.source_approved) !== null,
    expiresAt: active ? undefined : row.expires_at,
  };
  if (otherSaved) {
    view.remote = { room: source ? row.destination_room : row.source_room, ...savedTerminal(otherSaved) };
  }
  if (active) {
    const [a, b] = await Promise.all([
      status(env, row.source_room, row.source_owner, [savedTerminal(row.source_terminal).terminal.id]),
      status(env, row.destination_room, row.destination_owner, [savedTerminal(row.destination_terminal).terminal.id]),
    ]);
    if (sameBerth(a, row.source_terminal) && sameBerth(b, row.destination_terminal)) {
      view.timetable = regionTimetable(row.active_at, source, now);
    } else view.status = "blocked";
  }
  return view;
}

function sameBerth(island, saved) {
  const current = island?.terminals[0], original = savedTerminal(saved).terminal;
  return island?.owner && current?.id === original.id && current.gx === original.gx && current.gz === original.gz;
}

export async function sharedRegionRequest(request, env, user, subpath) {
  if (!regionEnabled(env)) problem(503, "The regional ferry pilot is unavailable.", "unavailable");
  const db = env.GAME_ACCOUNTS;
  const now = Date.now();
  if (subpath === "" && request.method === "GET") {
    const roomId = new URL(request.url).searchParams.get("roomId");
    if (!validRoom(roomId)) problem(400, "Choose a shared island.", "room_required");
    const island = await status(env, roomId, user);
    if (!island) problem(403, "You need access to this shared island.", "not_a_member");
    const { results } = await db.prepare(`SELECT * FROM game_shared_region_ferries WHERE ${roomMatch}
      AND ${live} AND (active_at IS NOT NULL OR ?)`).bind(roomId, roomId, now, island.owner ? 1 : 0).all();
    return json({ terminals: island.terminals, routes: await Promise.all(results.map(row => routeView(env, row, roomId, now))) });
  }
  if (request.method !== "POST" || !["offer", "link", "approve", "close"].includes(subpath)) {
    problem(404, "Ferry action unavailable.", "not_found");
  }
  const body = await readJson(request, 4096);
  const { roomId, terminalId, routeId } = body;
  if (!validRoom(roomId)) problem(400, "Choose a shared island.", "room_required");
  if (subpath === "offer") {
    const terminal = await ownTerminal(env, roomId, user, terminalId);
    const code = hex(crypto.getRandomValues(new Uint8Array(24)));
    const id = crypto.randomUUID();
    const { meta } = await db.prepare(`INSERT INTO game_shared_region_ferries
      (id,offer_hash,source_room,source_owner,source_terminal,expires_at)
      SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM game_shared_region_ferries WHERE ${roomMatch} AND ${live})`)
      .bind(id, await hashOffer(code), roomId, user, JSON.stringify(terminal), now + 48 * 3600 * 1000, roomId, roomId, now).run();
    if (!meta.changes) problem(409, "This island already has a ferry proposal or route.", "route_exists");
    return json({ code, routeId: id }, 201);
  }
  if (subpath === "link") {
    const code = typeof body.code === "string" ? body.code.trim().toLowerCase() : "";
    if (!SHARED_INVITE.test(code)) problem(400, "Enter the regional ferry code.", "invalid_code");
    const terminal = await ownTerminal(env, roomId, user, terminalId);
    const { meta } = await db.prepare(`UPDATE game_shared_region_ferries
      SET destination_room=?, destination_owner=?, destination_terminal=?
      WHERE offer_hash=? AND source_room<>? AND source_owner<>? AND destination_room IS NULL
       AND closed_at IS NULL AND expires_at>?
       AND NOT EXISTS (SELECT 1 FROM game_shared_region_ferries WHERE ${roomMatch} AND ${live})`)
      .bind(roomId, user, JSON.stringify(terminal), await hashOffer(code), roomId, user, now, roomId, roomId, now).run();
    if (!meta.changes) problem(409, "That code is unavailable or one island already has a route.", "link_unavailable");
    return json({ ok: true });
  }

  if (!validRoom(routeId)) problem(400, "Choose a ferry proposal.", "route_required");
  if (!(await status(env, roomId, user, []))?.owner) {
    problem(403, "Only this island’s owner can change the ferry route.", "owner_required");
  }
  const ownerMatch = "((source_room=? AND source_owner=?) OR (destination_room=? AND destination_owner=?))";
  const actor = [roomId, user, roomId, user];
  if (subpath === "close") {
    const { meta } = await db.prepare(`UPDATE game_shared_region_ferries SET closed_at=COALESCE(closed_at,?)
      WHERE id=? AND ${ownerMatch}`).bind(now, routeId, ...actor).run();
    if (!meta.changes) problem(404, "Ferry proposal unavailable.", "not_found");
    return json({ ok: true });
  }

  const row = await db.prepare(`SELECT * FROM game_shared_region_ferries WHERE id=? AND ${ownerMatch} AND ${live}`)
    .bind(routeId, ...actor, now).first();
  if (!row?.destination_room) problem(409, "The other owner must connect a landing first.", "waiting_on_link");
  if (row.active_at !== null) return json({ ok: true });
  const [a, b] = await Promise.all([
    status(env, row.source_room, row.source_owner, [savedTerminal(row.source_terminal).terminal.id]),
    status(env, row.destination_room, row.destination_owner, [savedTerminal(row.destination_terminal).terminal.id]),
  ]);
  if (!sameBerth(a, row.source_terminal) || !sameBerth(b, row.destination_terminal)) {
    problem(409, "A proposed landing moved or lost access to open sea.", "terminal_blocked");
  }
  const source = roomId === row.source_room;
  const approval = source ? "source_approved" : "destination_approved";
  const otherApproval = source ? "destination_approved" : "source_approved";
  const approvedAt = Date.now();
  const { meta } = await db.prepare(`UPDATE game_shared_region_ferries
    SET ${approval}=COALESCE(${approval},?), active_at=CASE WHEN ${otherApproval} IS NOT NULL
      THEN COALESCE(active_at,?) ELSE NULL END
    WHERE id=? AND ${ownerMatch} AND ${live}`).bind(approvedAt, approvedAt, routeId, ...actor, approvedAt).run();
  if (!meta.changes) problem(409, "This proposal was closed or expired.", "proposal_closed");
  return json({ ok: true });
}
