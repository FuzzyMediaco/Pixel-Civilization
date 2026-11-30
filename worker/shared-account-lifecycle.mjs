import { AccountError } from "./account-http.mjs";

export async function requireActiveSharedAccount(db, user) {
  const row = await db.prepare("SELECT 1 FROM game_shared_account_closures WHERE user_id=?").bind(user).first();
  if (row) throw new AccountError(409, "This account is being deleted.", "account_closing");
}

/** Account deletion also covers Shared Islands when the public feature flags are disabled. */
export async function removeSharedAccount(env, user) {
  if (!env.SHARED_ISLANDS) return;
  const db = env.GAME_ACCOUNTS;
  await db.prepare("INSERT OR IGNORE INTO game_shared_account_closures(user_id) VALUES(?)").bind(user).run();
  const { results } = await db.prepare("SELECT room_id,role FROM game_shared_islands WHERE user_id=?").bind(user).all();
  for (const index of results) {
    await env.SHARED_ISLANDS.getByName(index.room_id).forgetAccount(user);
    if (index.role === "owner") {
      await db.prepare("DELETE FROM game_shared_islands WHERE room_id=?").bind(index.room_id).run();
    } else {
      await db.prepare("DELETE FROM game_shared_islands WHERE room_id=? AND user_id=?").bind(index.room_id, user).run();
    }
  }
}
