import { AccountError } from "./account-http.mjs";
import { activeGrants } from "./store-data.mjs";
import { canUseProduct, productForEra, productForMode } from "../src/game/storeCatalog.mjs";

export const sharedEnabled = env => env.SHARED_ISLANDS_ENABLED === "true" && Boolean(env.SHARED_ISLANDS && env.GAME_ACCOUNTS);
export const MAX_SHARED_WORLD_BYTES = 4 * 1024 * 1024;
export const SHARED_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const SHARED_INVITE = /^[0-9a-f]{48}$/;

export async function requireSharedProducts(db, user, mode, era) {
  const modeProduct = productForMode(mode), eraProduct = productForEra(era);
  if (!modeProduct && !eraProduct) return;
  const { owned, plan } = await activeGrants(db, user);
  const access = { accountId: user, owned, plan: plan?.product_id, validUntil: Date.now() + 60_000 };
  if (!canUseProduct(access, modeProduct)) {
    throw new AccountError(403, "Unlock this game mode to build on this shared island.", "mode_locked");
  }
  if (!canUseProduct(access, eraProduct)) {
    throw new AccountError(403, "Unlock this time period before applying it to a shared island.", "era_locked");
  }
}
