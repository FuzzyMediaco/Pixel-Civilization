import { AccountError, json } from "./account-http.mjs";
const installer = "Pixel-Civilization-Windows-Setup-x64.exe";

export async function desktopPilot(request, env, user, action) {
  if (request.method !== "GET") throw new AccountError(405, "Unsupported method.", "method");
  const owner = user && await env.GAME_ACCOUNTS.prepare("SELECT 1 AS ok FROM game_account_owner WHERE user_id=?").bind(user.id).first();
  if (action === "access") {
    const file = owner && env.DESKTOP_DOWNLOADS ? await env.DESKTOP_DOWNLOADS.head(installer) : null;
    return json({ eligible: Boolean(owner), ready: Boolean(file), bytes: file?.size ?? null });
  }
  if (action !== "download") throw new AccountError(404,"Unknown desktop action.","not_found");
  if (!owner) throw new AccountError(403,"The desktop pilot is available to the game owner.","forbidden");
  const file = await env.DESKTOP_DOWNLOADS?.get(installer);
  if (!file) throw new AccountError(404,"The Windows pilot is being prepared.","not_found");
  return new Response(file.body, {headers:{
    "Content-Type":"application/octet-stream",
    "Content-Disposition":'attachment; filename="' + installer + '"',
    "Content-Length":String(file.size),
    "Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff",
    "Vary":"Cookie",
  }});
}
