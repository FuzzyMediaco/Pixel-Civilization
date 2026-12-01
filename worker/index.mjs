import { studioEdition } from "./owner-studio.mjs";
import { serveGameAsset } from "./installer-assets.mjs";
import { commerceRequest, maintainCommerce } from "./commerce.mjs";
import pix from "./pix-runtime.mjs";
import { expirePixReports, pixReport } from "./pix-reports.mjs";
import { accountRequest } from "./accounts.mjs";

import { sharedRequest } from "./shared-api.mjs";

export { SharedIsland } from "./shared-island.mjs";
export { PixBudget } from "./pix-runtime.mjs";

export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(Promise.all([maintainCommerce(env), expirePixReports(env)])); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return serveGameAsset(request, env.ASSETS);
    if (url.pathname === "/api/studio/catalog" && request.method === "GET") {
      try { return Response.json(await studioEdition(env.GAME_ACCOUNTS,"live"),{headers:{"Cache-Control":"public, max-age=60"}}); }
      catch { return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}}); }
    }
    if (url.pathname === "/api/pix/report") return pixReport(request, env);
    if (url.pathname.startsWith("/api/commerce/")) return commerceRequest(request, env);
    if (url.pathname.startsWith("/api/shared/")) return sharedRequest(request, env);
    if (url.pathname.startsWith("/api/account/")) {
      return accountRequest(request, env);
    }
    return pix.fetch(request, env, ctx);
  },
};
