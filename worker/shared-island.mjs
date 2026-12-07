import { DurableObject } from "cloudflare:workers";
import { applySharedCommand, sharedMode, sharedWorld } from "../src/game/sharedIsland.ts";
import { claimIslandEdit, forgetIslandEditActor, latestIslandEdit } from "../src/game/islandHistory.ts";
import { recomputeConnectivityAndMetrics, stepSimulation } from "../src/game/simulation.ts";
import { migrateCompactSiteLots } from "../src/game/compactSiteLots.ts";
import { withinMap } from "../src/game/mapBounds.ts";
import { normalizeEra } from "../src/game/eraStyles.ts";
import { makeSharedPatch } from "../src/game/sharedPatch.ts";
import { SHARED_PROTOCOL } from "../src/game/sharedProtocol.ts";
import { regionalFerryTerminals } from "../src/game/sharedRegion.ts";
import { AccountError, json } from "./account-http.mjs";
import { MAX_SHARED_WORLD_BYTES, SHARED_ID, SHARED_INVITE, requireSharedProducts, sharedEnabled } from "./shared-access.mjs";

const TICK_MS = 2500;
const SAVE_MS = 10000;
const INVITE_MS = 48 * 60 * 60 * 1000;
const INVITE_HISTORY_MS = 7 * 86400000;
const AWAY_MS = 5 * 60 * 1000;
const CHUNK_SIZE = 64 * 1024;
const COLORS = ["#1f6b55", "#285cb6", "#a45220", "#963793"];
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const guestRole = role => role === "builder" || role === "visitor";
const hex = bytes => Array.from(new Uint8Array(bytes), v => v.toString(16).padStart(2, "0")).join("");
const randomInvite = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const inviteHash = async value => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
const problem = (status, code, message) => { throw new AccountError(status, message, code); };
const atSite = p => Number.isInteger(p?.gx) && Number.isInteger(p?.gz) && withinMap(p.gx, p.gz);
const projectMetric = (world, goal) => goal === "population" ? world.population
  : goal === "waterSupply" ? world.metrics.waterSupply : goal === "jobs" ? world.metrics.jobsAvailable : undefined;

export class SharedIsland extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.lastSave = 0;
    this.lastStep = Date.now();
    this.queue = Promise.resolve();
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS shared_room (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS shared_state (part INTEGER PRIMARY KEY, data BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS shared_receipts (player TEXT NOT NULL, request TEXT NOT NULL,
        label TEXT NOT NULL, revision INTEGER NOT NULL, PRIMARY KEY (player, request))`);
    const room = this.sql.exec("SELECT data FROM shared_room WHERE id=1").toArray()[0];
    this.room = room ? JSON.parse(room.data) : undefined;
    const pieces = this.sql.exec("SELECT data FROM shared_state ORDER BY part").toArray();
    if (pieces.length) {
      const text = pieces.map(({ data }, n) => decoder.decode(data, { stream: n < pieces.length - 1 })).join("");
      const { world, revision, history, undoActor, redoActor, undoKind, undoFloor } = JSON.parse(text);
      Object.assign(this, { world, revision, history, undoActor, redoActor, undoKind, undoFloor });
      if (migrateCompactSiteLots(world)) {
        recomputeConnectivityAndMetrics(world);
        this.commit(this.prepared(world, { revision: revision + 1 }));
        this.broadcast({ type: "snapshot", ...this.snapshot() });
      }
    }
  }

  serialize(action) {
    const result = this.queue.then(action);
    this.queue = result.catch(() => {});
    return result;
  }

  prepared(world, change = {}) {
    const next = {
      world, revision: this.revision ?? 0, history: this.history ?? [],
      undoActor: this.undoActor ?? null, redoActor: this.redoActor ?? null, undoKind: this.undoKind ?? null,
      undoFloor: this.undoFloor ?? 0, ...change,
    };
    const bytes = encoder.encode(JSON.stringify(next));
    if (bytes.byteLength > MAX_SHARED_WORLD_BYTES) problem(413, "world_limit", "This shared island exceeds the 4 MiB shared save limit.");
    return { next, bytes };
  }

  writeState({ bytes }) {
    this.sql.exec("DELETE FROM shared_state");
    for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_SIZE) {
      this.sql.exec("INSERT INTO shared_state(part,data) VALUES(?,?)", offset / CHUNK_SIZE, bytes.slice(offset, offset + CHUNK_SIZE));
    }
  }

  writeRoom(room) {
    this.sql.exec("INSERT OR REPLACE INTO shared_room(id,data) VALUES(1,?)", JSON.stringify(room));
  }

  commit(prepared, room, receipt, forgetPlayer) {
    this.ctx.storage.transactionSync(() => {
      if (prepared) this.writeState(prepared);
      if (room) this.writeRoom(room);
      if (receipt) this.sql.exec("INSERT INTO shared_receipts(player,request,label,revision) VALUES(?,?,?,?)",
        receipt.player, receipt.request, receipt.label, receipt.revision);
      if (forgetPlayer) this.sql.exec("DELETE FROM shared_receipts WHERE player=?", forgetPlayer);
    });
    if (prepared) {
      Object.assign(this, prepared.next);
      this.lastSave = Date.now();
    }
    if (room) this.room = room;
  }

  member(user) {
    return Object.hasOwn(this.room?.members ?? {}, user) ? this.room.members[user] : undefined;
  }

  roomFor(user) {
    return {
      id: this.room.id, name: this.room.name, mode: this.world.mode, role: this.member(user).role, self: user,
      away: this.room.away, members: Object.values(this.room.members), era: normalizeEra(this.world.appearanceEra),
      lastActivity: this.history?.at(-1)?.at ?? this.room.createdAt,
      projects: this.room.projects.map(project => ({
        ...project, progress: projectMetric(this.world, project.goal),
      })),
    };
  }

  async index(user, room = this.room, world = this.world) {
    const member = Object.hasOwn(room.members, user) ? room.members[user] : undefined;
    const db = this.env.GAME_ACCOUNTS;
    if (!member) {
      await db.prepare("DELETE FROM game_shared_islands WHERE room_id=? AND user_id=?").bind(room.id, user).run();
      return;
    }
    const { meta } = await db.prepare(`INSERT INTO game_shared_islands(room_id,user_id,name,mode,role,joined_at,last_activity,era)
      SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM game_users WHERE id=?)
        AND NOT EXISTS(SELECT 1 FROM game_shared_account_closures WHERE user_id=?)
      ON CONFLICT(room_id,user_id) DO UPDATE SET role=excluded.role, last_activity=excluded.last_activity, era=excluded.era`)
      .bind(room.id, user, room.name, world.mode, member.role, Date.now(), Date.now(), normalizeEra(world.appearanceEra), user, user).run();
    if (!meta.changes) problem(409, "account_closing", "This account is unavailable.");
  }

  async repairIndex(user) {
    try { await this.index(user); }
    catch { console.error("Shared island membership index update delayed", this.room.id); }
  }

  async canJoinOrCreate(actor, creating) {
    const { total, owned } = await this.env.GAME_ACCOUNTS.prepare(`SELECT COUNT(*) AS total,
      COUNT(CASE WHEN role='owner' THEN 1 END) AS owned FROM game_shared_islands WHERE user_id=?`).bind(actor.user).first();
    if (total >= 30 || (creating && owned >= 10)) {
      problem(409, "limit", creating ? "You can own up to ten shared islands." : "You have reached the shared island limit.");
    }
  }

  async invitation(token) {
    if (typeof token !== "string" || !SHARED_INVITE.test(token)) problem(403, "invalid_invite", "Ask the owner for a new invite.");
    const hash = await inviteHash(token);
    const invite = this.room.invites[hash];
    if (!invite) problem(403, "invalid_invite", "This invite is invalid. Ask the owner for a fresh link.");
    if (invite.status === "used") problem(403, "used", "This invite has already been used.");
    if (invite.status === "revoked") problem(403, "revoked", "The owner revoked this invite.");
    if (invite.expires <= Date.now()) problem(403, "expired", "This invite has expired.");
    if (Object.keys(this.room.members).length >= 4) problem(409, "full", "This island already has four members.");
    return { hash, invite };
  }

  regionStatus(user, ids) {
    return this.serialize(() => {
      const member = this.member(user);
      if (!member || !this.world) return null;
      const owner = this.room.owner === user;
      return {
        name: this.room.name, owner,
        terminals: owner ? regionalFerryTerminals(this.world, ids) : [],
      };
    });
  }

  async manage(actor, action, body) {
    try { return await this.serialize(() => this.manageRoom(actor, action, body)); }
    catch (error) {
      if (error instanceof AccountError) return json({ error: error.message, code: error.code }, error.status);
      throw error;
    }
  }

  async manageRoom(actor, action, body) {
    const { user, profile, roomId } = actor;
    if (!sharedEnabled(this.env)) problem(503, "unavailable", "Shared Islands are unavailable on this edition.");
    if (action === "create") {
      if (!this.room) {
        await this.canJoinOrCreate(actor, true);
        if (!sharedMode(body.mode)) problem(400, "mode", "Choose God, Real or Survival mode.");
        let world;
        try { world = sharedWorld(body.mode, body.world, body.starter); }
        catch (error) { problem(422, "incompatible_world", error.message ?? "Could not copy that world."); }
        await requireSharedProducts(this.env.GAME_ACCOUNTS, user, world.mode, normalizeEra(world.appearanceEra));
        const room = {
          id: roomId, name: typeof body.name === "string" ? body.name.trim().slice(0, 36) || "Shared island" : "Shared island",
          owner: user, away: false, createdAt: Date.now(), projects: [],
          members: { [user]: { id: user, name: profile, role: "owner", color: COLORS[0] } }, invites: {},
        };
        const prepared = this.prepared(world);
        await this.index(user, room, world);
        this.commit(prepared, room);
      } else {
        if (this.room.owner !== user) problem(404, "not_found", "Island unavailable.");
        await this.repairIndex(user);
      }
      return json({ room: this.roomFor(user) }, 201);
    }
    if (!this.room || !this.world) problem(404, "not_found", "Island unavailable.");
    const member = this.member(user);
    if (action === "invitation") {
      const { invite } = await this.invitation(body.token);
      if (invite.role === "builder") await requireSharedProducts(this.env.GAME_ACCOUNTS, user, this.world.mode);
      return json({ invitation: {
        id: this.room.id, name: this.room.name, mode: this.world.mode, host: this.member(this.room.owner).name,
        role: invite.role, expires: invite.expires, era: normalizeEra(this.world.appearanceEra),
      } });
    }
    if (action === "join") {
      if (!member) {
        await this.canJoinOrCreate(actor, false);
        const { hash, invite } = await this.invitation(body.token);
        if (invite.role === "builder") await requireSharedProducts(this.env.GAME_ACCOUNTS, user, this.world.mode);
        const used = new Set(Object.values(this.room.members).map(item => item.color));
        const room = structuredClone(this.room);
        room.members[user] = { id: user, name: profile, role: invite.role, color: COLORS.find(c => !used.has(c)) };
        room.invites[hash].status = "used";
        await this.index(user, room);
        this.commit(undefined, room);
      } else await this.repairIndex(user);
      this.broadcastRooms();
      return json({ room: this.roomFor(user) });
    }
    if (!member) problem(403, "invite_required", "You need an invite to enter this island.");
    if (action === "room") {
      await this.repairIndex(user);
      return json({ room: this.roomFor(user) });
    }
    if (member.role !== "owner") problem(403, "owner_required", "Only the owner can change invitations or roles and export a world.");
    if (action === "export") return json({ format: "pixel_civ_world_v1", name: this.room.name, state: this.publicWorld(), customElements: [] });
    if (action === "invite") {
      const room = structuredClone(this.room);
      if (body.revoke !== undefined) {
        const hash = typeof body.revoke === "string" && SHARED_INVITE.test(body.revoke) ? await inviteHash(body.revoke) : "";
        if (room.invites[hash]?.status !== "active") problem(404, "invalid_invite", "This invite is no longer active.");
        room.invites[hash].status = "revoked";
        this.commit(undefined, room);
        return json({ revoked: true });
      }
      if (!guestRole(body.role)) problem(400, "invalid_role", "Choose Builder or Visitor.");
      const token = randomInvite(), now = Date.now(), expires = now + INVITE_MS;
      room.invites = Object.fromEntries(Object.entries(room.invites).filter(([, value]) => value.expires > now - INVITE_HISTORY_MS).slice(-63));
      for (const invite of Object.values(room.invites)) {
        if (invite.status === "active" && invite.role === body.role) invite.status = "revoked";
      }
      room.invites[await inviteHash(token)] = { role: body.role, expires, status: "active" };
      this.commit(undefined, room);
      return json({ token, expires }, 201);
    }
    if (action === "member") {
      const room = structuredClone(this.room);
      if (typeof body.away === "boolean") {
        room.away = body.away;
        if (!body.away) delete room.awayUntil;
      } else {
        const target = typeof body.user === "string" && this.member(body.user);
        if (!target || target.role === "owner" || (!guestRole(body.role) && body.role !== "remove")) {
          problem(400, "invalid_role", "Choose a guest and a valid role.");
        }
        if (body.role === "builder") await requireSharedProducts(this.env.GAME_ACCOUNTS, body.user, this.world.mode);
        if (body.role === "remove") delete room.members[body.user];
        else room.members[body.user].role = body.role;
      }
      this.commit(undefined, room);
      if (typeof body.away !== "boolean") await this.repairIndex(body.user);
      if (body.role === "remove") {
        for (const ws of this.ctx.getWebSockets(body.user)) this.terminateSocket(ws, "Access removed.");
        this.broadcastPresence();
      }
      this.broadcastRooms();
      return json({ room: this.roomFor(user) });
    }
    problem(404, "not_found", "Shared island action unavailable.");
  }

  forgetAccount(user) {
    return this.serialize(async () => {
      if (!this.member(user)) return;
      if (this.room.owner === user) {
        const sockets = Object.keys(this.room.members).flatMap(member => this.ctx.getWebSockets(member));
        this.ctx.storage.transactionSync(() => {
          this.sql.exec("DELETE FROM shared_state; DELETE FROM shared_room; DELETE FROM shared_receipts");
        });
        this.room = undefined;
        this.world = undefined;
        this.history = undefined;
        this.revision = undefined;
        this.undoActor = this.redoActor = this.undoKind = null;
        this.undoFloor = 0;
        await this.ctx.storage.deleteAlarm();
        for (const ws of sockets) this.terminateSocket(ws, "The island was deleted.");
        return;
      }
      const room = structuredClone(this.room);
      delete room.members[user];
      for (const project of room.projects) {
        if (project.createdBy === user) project.createdBy = "former-player";
        if (project.completedBy === user) project.completedBy = "former-player";
      }
      const history = this.history.map(item => item.actor === user ? { ...item, actor: "former-player", by: "Former player", undoable: false } : item);
      const undoActor = this.undoActor === user ? null : this.undoActor;
      const redoActor = this.redoActor === user ? null : this.redoActor;
      const world = structuredClone(this.world);
      forgetIslandEditActor(world, user);
      this.commit(this.prepared(world, { history, undoActor, redoActor }), room, undefined, user);
      for (const ws of this.ctx.getWebSockets(user)) this.terminateSocket(ws, "Access removed.");
      this.broadcastRooms();
      this.broadcastPresence();
    });
  }

  fetch(request) {
    return this.serialize(async () => {
      if (!sharedEnabled(this.env) || request.headers.get("Upgrade") !== "websocket") {
        return json({ error: "Open a live connection." }, 426);
      }
      const actor = JSON.parse(request.headers.get("X-Shared-Actor") || "null");
      if (!actor || !this.member(actor.user)) return json({ error: "You need an invite to enter this island." }, 403);
      if (this.ctx.getWebSockets().filter(ws => ws.readyState === 1).length >= 12) {
        return json({ error: "Too many tabs are connected." }, 429);
      }
      const [client, server] = Object.values(new WebSocketPair());
      if (!this.activeSockets().length) this.lastStep = Date.now();
      this.ctx.acceptWebSocket(server, [actor.user]);
      server.serializeAttachment({ user: actor.user, session: actor.session, expiry: actor.expiry, lastCursor: 0, lastEdit: 0,
        delta: request.headers.get("X-Shared-Delta") === "1" });
      this.send(server, { type: "welcome", protocol: SHARED_PROTOCOL, room: this.roomFor(actor.user), ...this.snapshot() });
      this.broadcastPresence();
      await this.schedule();
      return new Response(null, { status: 101, webSocket: client });
    });
  }

  publicWorld() {
    const { constructionHistory, cityHistory, undoOrder, ...world } = this.world;
    const infra = world.infrastructure;
    if (infra) {
      const { undo, redo, ...publicInfrastructure } = infra;
      world.infrastructure = { ...publicInfrastructure, undo: [] };
    }
    return world;
  }

  snapshot() {
    return { revision: this.revision, world: this.publicWorld(), history: this.history,
      undoActor: this.undoActor, redoActor: this.redoActor,
      undoKind: this.undoActor ? this.undoKind : null, redoKind: this.redoActor ? "terrain" : null,
      undoAqueductTiles: this.undoActor && this.undoKind === "terrain" ? latestIslandEdit(this.world, "terrain")?.aqueductTiles : undefined };
  }

  send(ws, data) {
    if (ws.readyState !== 1) return;
    try { ws.send(typeof data === "string" ? data : JSON.stringify(data)); }
    catch { /* Reconnect recovers the latest committed revision. */ }
  }

  terminateSocket(ws, message) {
    if (ws.readyState !== 1) return;
    this.send(ws, { type: "terminated", message });
    ws.close(1008, message);
  }

  broadcast(data, except) {
    const message = JSON.stringify(data);
    for (const ws of this.activeSockets()) if (ws !== except) this.send(ws, message);
  }

  broadcastState(previous) {
    const sockets = this.activeSockets();
    if (!sockets.length) return;
    const next = this.snapshot();
    let fullWire, deltaWire;
    for (const ws of sockets) {
      if (ws.deserializeAttachment().delta) {
        if (!deltaWire) {
          const { world, ...fields } = next;
          deltaWire = JSON.stringify({ type: "delta", base: previous.revision, patch: makeSharedPatch(previous.world, world), ...fields });
        }
        this.send(ws, deltaWire);
      } else {
        fullWire ??= JSON.stringify({ type: "snapshot", ...next });
        this.send(ws, fullWire);
      }
    }
  }

  broadcastRooms() {
    for (const ws of this.activeSockets()) this.send(ws, { type: "room", room: this.roomFor(ws.deserializeAttachment().user) });
  }

  activeSockets() {
    return this.ctx.getWebSockets().filter(ws => {
      const actor = ws.deserializeAttachment();
      return ws.readyState === 1 && actor?.expiry > Date.now() && this.member(actor?.user);
    });
  }

  broadcastPresence(except) {
    this.broadcast({ type: "presence", ids: [...new Set(this.activeSockets().filter(ws => ws !== except).map(ws => ws.deserializeAttachment().user))] }, except);
  }

  async schedule() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
  }

  async sessionValid(player) {
    return Boolean(player && player.expiry > Date.now() && await this.env.GAME_ACCOUNTS
      .prepare(`SELECT 1 FROM game_sessions WHERE token_hash=? AND user_id=? AND expires_at>?
        AND NOT EXISTS(SELECT 1 FROM game_shared_account_closures WHERE user_id=?)`)
      .bind(player.session, player.user, Date.now(), player.user).first());
  }

  changeProject(command, actor, now) {
    const room = structuredClone(this.room);
    if (command.action === "create") {
      const title = typeof command.title === "string" ? command.title.trim().slice(0, 80) : "";
      if (!title || !atSite(command) || room.projects.length >= 12) problem(400, "project", "Choose a location and name, up to twelve active projects.");
      const goal = command.goal;
      if (goal !== undefined && (projectMetric(this.world, goal) === undefined ||
        !Number.isSafeInteger(command.target) || command.target < 1 || command.target > 10_000_000)) {
        problem(400, "project_goal", "Choose a valid metric and target.");
      }
      room.projects.push({
        id: crypto.randomUUID(), title, gx: command.gx, gz: command.gz, createdAt: now, createdBy: actor,
        ...(goal && { goal, target: command.target }),
      });
      return { room, label: "Started " + title };
    }
    const project = room.projects.find(item => item.id === command.id);
    if (!project) problem(404, "project", "That project is unavailable.");
    if (command.action === "remove") {
      room.projects = room.projects.filter(item => item !== project);
      return { room, label: "Removed " + project.title };
    }
    if (command.action !== "complete" || project.completedAt ||
      (project.goal && (projectMetric(this.world, project.goal) ?? 0) < project.target)) {
      problem(409, "project_goal", "This project has not met its goal.");
    }
    project.completedAt = now;
    project.completedBy = actor;
    return { room, label: "Completed " + project.title };
  }

  webSocketMessage(ws, raw) {
    return this.serialize(async () => {
      if (!sharedEnabled(this.env)) return this.terminateSocket(ws, "Shared Islands unavailable.");
      if (typeof raw !== "string" || raw.length > 120_000) return ws.close(1009, "Message too large");
      let data;
      try { data = JSON.parse(raw); } catch { return this.send(ws, { type: "error", message: "Invalid island message." }); }
      const player = ws.deserializeAttachment();
      const member = this.member(player?.user);
      const now = Date.now();
      if (!member || player.expiry <= now) return ws.close(1008, "Sign in again");
      if (data?.type === "cursor" || data?.type === "ping") {
        if (now - player.lastCursor < (data.type === "ping" ? 1000 : 160) || !atSite(data)) return;
        player.lastCursor = now;
        ws.serializeAttachment(player);
        this.broadcast({ type: data.type, user: player.user, gx: data.gx, gz: data.gz }, ws);
        return;
      }
      if (data?.type !== "edit" || typeof data.request !== "string" || !SHARED_ID.test(data.request)) return;
      const reply = message => this.send(ws, { type: "error", request: data.request, message });
      if (!await this.sessionValid(player)) return ws.close(1008, "Sign in again");
      const receipt = this.sql.exec("SELECT label,revision FROM shared_receipts WHERE player=? AND request=?", player.user, data.request).toArray()[0];
      if (receipt) return this.send(ws, { type: "ack", request: data.request, ...receipt });
      if (member.role === "visitor") return reply("You have view-only access.");
      if (now - player.lastEdit < 120) return reply("Give the island a moment before editing again.");
      player.lastEdit = now;
      ws.serializeAttachment(player);
      const command = data.command;
      if (!command || typeof command.kind !== "string") return reply("Unknown edit.");
      const ownerOnly = ["speed", "era", "weather"].includes(command.kind) || (command.kind === "project" && command.action !== "complete");
      if (ownerOnly && member.role !== "owner") return reply("Only the owner controls those settings.");
      if (!Number.isSafeInteger(data.base) || data.base < 0 || data.base > this.revision ||
        ((command.kind !== "place" || command.reviewedRoute === true) && data.base !== this.revision)) {
        return reply("The island changed while you were editing. Try again on the updated map.");
      }
      if (command.kind === "undo" && this.undoActor !== player.user) return reply("Undo is available for your latest edit if nobody has changed the island since.");
      if (command.kind === "redo" && this.redoActor !== player.user) return reply("Redo is no longer available on this island.");
      const aqueductUndo = command.scope === "aqueduct" && this.undoKind === "terrain" && !!latestIslandEdit(this.world, "terrain")?.aqueductTiles.length;
      if (command.scope !== undefined && ((command.kind === "undo" && command.scope !== this.undoKind && !aqueductUndo) ||
        (command.kind === "redo" && command.scope !== "terrain"))) {
        return reply("The latest edit is in a different undo history.");
      }

      try {
        await requireSharedProducts(this.env.GAME_ACCOUNTS, player.user, this.world.mode, command.kind === "era" ? command.era : undefined);
        const edit = command.kind === "undo" ? { ...command, scope: this.undoKind } :
          command.kind === "redo" ? { ...command, scope: "terrain" } : command;
        const project = command.kind === "project" ? this.changeProject(command, player.user, now) : null;
        const result = project ? { state: this.world, label: project.label, undoable: false } : applySharedCommand(this.world, edit);
        if (!project && result.state === this.world) {
          const receipt = { label: result.label, revision: this.revision };
          this.commit(undefined, undefined, { player: player.user, request: data.request, ...receipt });
          this.send(ws, { type: "ack", request: data.request, ...receipt });
          return;
        }
        const history = [...this.history.slice(-39), { label: result.label, actor: player.user, by: member.name, at: now, undoable: result.undoable }];
        const revision = this.revision + 1;
        if (result.undoable) claimIslandEdit(result.state, result.undoKind, player.user);
        const undoFloor = !result.undoable && command.kind !== "undo" ? result.state.undoOrder ?? 0 : this.undoFloor ?? 0;
        const previousEdit = command.kind === "undo" ? latestIslandEdit(result.state) : undefined;
        const previousOwner = previousEdit && previousEdit.order > undoFloor && previousEdit.actor && this.member(previousEdit.actor) ? previousEdit.actor : null;
        const undoActor = result.undoable ? player.user : previousOwner;
        const hasNewRedo = (result.state.infrastructure?.redo?.length ?? 0) > (this.world.infrastructure?.redo?.length ?? 0);
        const redoActor = command.kind === "undo" && this.undoKind === "terrain" && hasNewRedo ? player.user : null;
        const undoKind = result.undoable ? result.undoKind : previousOwner ? previousEdit.kind : null;
        const previous = this.snapshot();
        const saved = this.prepared(result.state, { revision, history, undoActor, redoActor, undoKind, undoFloor });
        this.commit(saved, project?.room, { player: player.user, request: data.request, label: result.label, revision });
        this.send(ws, { type: "ack", request: data.request, label: result.label, revision });
        this.broadcastState(previous);
        if (project || command.kind === "era" || this.room.projects.some(item => item.goal && !item.completedAt)) this.broadcastRooms();
        if (command.kind === "era") {
          for (const user of Object.keys(this.room.members)) await this.repairIndex(user);
        } else await this.repairIndex(player.user);
        await this.schedule();
      } catch (error) { reply(error?.message?.slice(0, 180) || "The edit could not be saved."); }
    });
  }

  webSocketClose(ws, code, reason) {
    // Hibernating sockets require an explicit acknowledgement to finish a peer-initiated close.
    if (ws.readyState === 2 && code !== 1006) {
      if (code >= 1000 && code < 5000 && ![1004, 1005, 1015].includes(code)) ws.close(code, reason);
      else ws.close();
    }
    return this.serialize(async () => {
      if (!this.room || !this.world) return;
      this.broadcastPresence(ws);
      if (!this.activeSockets().some(other => other !== ws)) {
        this.commit(this.prepared(this.world), this.room.away && (this.world.playSpeed ?? 1) > 0 ?
          { ...this.room, awayUntil: Date.now() + AWAY_MS } : undefined);
        if (this.room.away && (this.world.playSpeed ?? 1) > 0) await this.schedule();
        else await this.ctx.storage.deleteAlarm();
      }
    });
  }

  webSocketError(ws) { return this.webSocketClose(ws); }

  alarm() {
    return this.serialize(async () => {
      if (!this.world) return;
      if (!sharedEnabled(this.env)) {
        for (const ws of this.activeSockets()) this.terminateSocket(ws, "Shared Islands unavailable.");
        return;
      }
      const now = Date.now();
      for (const ws of this.ctx.getWebSockets()) {
        if (ws.readyState === 1 && !await this.sessionValid(ws.deserializeAttachment())) ws.close(1008, "Sign in again");
      }
      const connected = this.activeSockets().length > 0;
      if (!connected && (!this.room.away || (this.room.awayUntil ?? 0) < now)) {
        this.commit(this.prepared(this.world));
        return;
      }
      const elapsed = Math.max(0, Math.min((now - this.lastStep) / 1000, 4));
      this.lastStep = now;
      const speed = this.world.playSpeed ?? 1;
      if (speed > 0 && !this.world.gameOver) {
        const previous = connected ? this.snapshot() : null;
        const next = structuredClone(this.world);
        for (let left = elapsed * speed; left > 0; left -= 0.5) stepSimulation(next, Math.min(left, 0.5), connected);
        try {
          const saved = this.prepared(next);
          if (now - this.lastSave >= SAVE_MS) this.commit(saved);
          else this.world = next;
        } catch (error) {
          if (error.code !== "world_limit") throw error;
          this.commit(this.prepared({ ...this.world, playSpeed: 0 }));
        }
        if (connected) {
          this.broadcastState(previous);
          if (this.room.projects.some(project => project.goal && !project.completedAt)) this.broadcastRooms();
        }
      }
      await this.ctx.storage.setAlarm(now + (speed > 0 ? TICK_MS : 15000));
    });
  }
}
