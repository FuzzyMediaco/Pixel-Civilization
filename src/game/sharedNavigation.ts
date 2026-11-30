export type SharedRoute = { id: string; token?: string };

export function readSharedRoute(value: string): SharedRoute | null {
  const params = new URLSearchParams(value.replace(/^#/, ""));
  const id = params.get("island");
  const token = params.get("invite") ?? undefined;
  if (!id || !/^[a-z0-9-]{6,80}$/i.test(id) || (token && !/^[a-z0-9_-]{12,160}$/i.test(token))) return null;
  return { id, token };
}

export function sharedDestination(route: SharedRoute) {
  const args = new URLSearchParams({ island: route.id });
  if (route.token) args.set("invite", route.token);
  return "#" + args.toString();
}

export function readSharedInvitation(value: string) {
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed, location.href);
    if (url.origin === location.origin && url.hash) {
      const route = readSharedRoute(url.hash);
      if (route?.token) return route;
    }
  } catch { /* An invitation can also be entered as a room ID and token. */ }
  const [id, token, extra] = trimmed.split(/[\s:]+/);
  return id && token && !extra ? readSharedRoute(sharedDestination({ id, token })) : null;
}
