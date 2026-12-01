export type StaffRole = "owner" | "support" | "developer" | "senior" | "affiliate";
export async function operations<T>(action: string, account: string, body?: object): Promise<T> {
  const response = await fetch("/api/account/operations/" + action, {
    method: body ? "POST" : "GET", cache: "no-store", credentials: "same-origin", redirect: "error",
    headers: { "X-Game-Account": account, ...(body ? {"Content-Type":"application/json"} : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const reply = await response.json().catch(() => null);
  if (!response.ok || !reply) throw Error(reply?.error || "The dashboard could not complete this request. Try again.");
  return reply;
}
const referralKey = "pixelciv-referral";
export function captureReferral() {
  const ref = new URL(location.href).searchParams.get("ref");
  if (!ref || !/^[a-z0-9-]{22,50}$/.test(ref)) return;
  try { localStorage.setItem(referralKey, JSON.stringify({ref,expires:Date.now()+30*86400000})); } catch {}
}
export function pendingReferral() {
  try {
    const saved = JSON.parse(localStorage.getItem(referralKey) ?? "null");
    if (saved?.expires > Date.now() && /^[a-z0-9-]{22,50}$/.test(saved.ref)) return String(saved.ref);
  } catch {}
  return "";
}
