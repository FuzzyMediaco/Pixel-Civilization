import { currentSession } from "./accounts.mjs";
import { requireActiveSharedAccount } from "./shared-account-lifecycle.mjs";
import { regionEnabled, sharedRegionRequest } from "./shared-region.mjs";
import { AccountError, json, readJson } from "./account-http.mjs";
import { MAX_SHARED_WORLD_BYTES, SHARED_ID, sharedEnabled } from "./shared-access.mjs";

const ACTIONS = {
  create: "POST", join: "POST", invitation: "POST", room: "GET",
  socket: "GET", invite: "POST", member: "POST", export: "GET",
};

async function roomIdFor(user, requestId) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(user + "/" + requestId));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join("-");
}

export async function sharedRequest(request, env) {
  try {
    const url = new URL(request.url);
    const path = url.pathname.slice("/api/shared/".length);
    const enabled = sharedEnabled(env);
    if (path === "status" && request.method === "GET") {
      return json(regionEnabled(env) ? { enabled, regionEnabled: true } : { enabled });
    }
    if (!enabled) throw new AccountError(503, "Shared Islands are unavailable on this edition.", "unavailable");

    const upgrade = request.headers.get("Upgrade")?.toLowerCase() === "websocket";
    const origin = request.headers.get("Origin");
    if ((origin && origin !== url.origin) || (upgrade && origin !== url.origin) ||
        request.headers.get("Sec-Fetch-Site") === "cross-site") {
      throw new AccountError(403, "Open Pixel Civilization to access this island.", "origin");
    }
    const db = env.GAME_ACCOUNTS;
    const session = await currentSession(db, request);
    if (!session) throw new AccountError(401, "Sign in to play together.", "unauthorized");
    const user = session.user.id;
    await requireActiveSharedAccount(db, user);
    const account = request.headers.get("X-Game-Account");
    if (account && user !== account) throw new AccountError(409, "The signed-in account changed.", "account_changed");
    if (path === "region" || path.startsWith("region/")) {
      return await sharedRegionRequest(request, env, user, path.slice(7));
    }
    if (path === "rooms" && request.method === "GET") {
      const { results } = await db.prepare(`SELECT room_id AS id, name, mode, role, era,
        COALESCE(last_activity, joined_at) AS lastActivity FROM game_shared_islands
        WHERE user_id=? ORDER BY lastActivity DESC`).bind(user).all();
      return json({ rooms: results });
    }

    const [scope, id, route, ...rest] = path.split("/");
    let roomId = id;
    let action = route === "create" ? undefined : route;
    let body;
    if (path === "rooms" && request.method === "POST") {
      body = await readJson(request, MAX_SHARED_WORLD_BYTES + 4096);
      if (typeof body.requestId !== "string" || !SHARED_ID.test(body.requestId)) {
        throw new AccountError(400, "Missing request ID.", "input");
      }
      roomId = await roomIdFor(user, body.requestId);
      action = "create";
    }
    if (scope !== "rooms" || rest.length || !SHARED_ID.test(roomId) ||
        !Object.hasOwn(ACTIONS, action) || ACTIONS[action] !== request.method) {
      throw new AccountError(404, "Shared island action unavailable.", "not_found");
    }
    if (action === "socket" && !upgrade) throw new AccountError(426, "Open a live connection.", "upgrade");
    if (!body && request.method === "POST") body = await readJson(request, 4096);
    const requestedName = typeof body?.profile === "string" ? body.profile.trim().slice(0, 22) : "";
    const profile = requestedName.replace(/[^a-zA-Z0-9 _.-]/g, "") || "Player " + user.slice(0, 5);
    const actor = { user, profile, roomId, session: session.tokenHash, expiry: session.expiresAt };
    const stub = env.SHARED_ISLANDS.getByName(roomId);
    if (action === "socket") {
      const headers = new Headers({ Upgrade: "websocket", "X-Shared-Actor": JSON.stringify(actor) });
      if (url.searchParams.get("delta") === "1") headers.set("X-Shared-Delta", "1");
      return await stub.fetch(new Request("https://shared-island.internal/socket", { headers }));
    }
    return await stub.manage(actor, action, body ?? null);
  } catch (error) {
    if (error instanceof AccountError) return json({ error: error.message, code: error.code }, error.status);
    console.error("Shared island request failed", error?.name);
    return json({ error: "The shared island service is temporarily unavailable.", code: "unavailable" }, 503);
  }
}
