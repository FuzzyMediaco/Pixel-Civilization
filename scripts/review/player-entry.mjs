// Run after npm run build: node scripts/review/player-entry.mjs (set CHROME_PATH if needed).
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "./ui-lib.mjs";

const dist = new URL("../../dist/", import.meta.url);
await access(new URL("index.html", dist));
// Exercise the hosted account gate. The browser resolves the hostname to loopback and every request
// is intercepted. Assets come from dist and accounts live only for the lifetime of this script.
const host = "pixel-civilization.fuzzymedia.workers.dev";
const origin = "https://" + host + ":49443";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--host-resolver-rules=MAP " + host + " 127.0.0.1", "--no-proxy-server", "--enable-unsafe-swiftshader"],
});

try {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: "block",
  });
  const profiles = new Map();
  const errors = [];
  let user = null;
  await context.route("**/*", async route => {
    const request = route.request();
    const { origin: requestedOrigin, pathname } = new URL(request.url());
    if (requestedOrigin !== origin) return route.abort();
    if (!pathname.startsWith("/api/")) {
      const file = new URL("." + (pathname === "/" ? "/index.html" : pathname), dist);
      return route.fulfill({ path: fileURLToPath(file) });
    }

    const reply = (json, status = 200) => route.fulfill({ json, status });
    if (pathname === "/api/account/me") return reply({ user });
    if (pathname === "/api/account/logout") { user = null; return reply({}); }
    if (pathname === "/api/account/register" || pathname === "/api/account/login") {
      const { email } = request.postDataJSON();
      const registering = pathname.endsWith("/register");
      if (registering === profiles.has(email)) return reply({ error: "Wrong account action" }, 400);
      if (registering) profiles.set(email, new Map());
      user = { id: email, email };
      return reply({ user });
    }
    if (pathname === "/api/commerce/access") return reply({
      accountId: user?.id ?? null, owned: [], providers: [], readyStores: [], plan: null, validUntil: 0,
      usage: { messages: 0, spendMicros: 0, limit: 0, budgetMicros: 0, periodEnd: 0 },
    });
    if (pathname === "/api/account/island-gifts/access") return reply({ canGive: false });
    const saves = profiles.get(user?.id);
    if (saves && pathname === "/api/account/saves") {
      return reply({ saves: [...saves.values()].map(({key, version}) => ({key, version})) });
    }
    if (saves && pathname.startsWith("/api/account/saves/")) {
      const key = decodeURIComponent(pathname.slice("/api/account/saves/".length));
      if (request.method() === "PUT") {
        const { baseVersion, data } = request.postDataJSON();
        if (baseVersion !== (saves.get(key)?.version ?? 0)) return reply({ code: "conflict" }, 409);
        saves.set(key, { key, data, version: baseVersion + 1 });
      }
      return reply(saves.get(key));
    }
    errors.push("Unexpected fixture route " + request.method() + " " + pathname);
    return reply({ error: "Unexpected fixture route" }, 404);
  });

  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  page.on("pageerror", e => errors.push(e.message));
  let documents = 0;
  page.on("request", req => { if (req.resourceType() === "document") documents++; });
  const card = page.locator(".player-entry-card");
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  const tutorial = step => page.getByRole("region", { name: new RegExp("tutorial step " + step + " of") });

  async function enter(email, create) {
    const before = documents;
    await card.getByRole("button", { name: create ? "Create account" : "Sign in", exact: true }).click();
    await card.getByLabel("Email", { exact: true }).fill(email);
    await card.getByLabel("Password", { exact: true }).fill("fixture-password");
    await card.locator("button[type=submit]").click();
    await card.waitFor({ state: "detached" });
    await navigation.waitFor({ state: "attached" });
    await page.locator("#pc-opening").waitFor({ state: "detached" });
    assert.equal(documents, before, "Account entry replayed the opening in a new document");
  }

  async function signOut() {
    await page.getByRole("button", { name: "Pause tutorial and show all menus" }).click();
    await navigation.getByRole("button", { name: /^More/ }).click();
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await card.getByRole("button", { name: "Sign in and play" }).waitFor();
  }

  await page.goto(origin);
  await card.getByRole("button", { name: "Create account and play" }).waitFor();
  await enter("first@example.test", true);
  await tutorial(1).getByRole("button", { name: "Let's go" }).click();
  await tutorial(2).waitFor();
  await page.reload();
  await tutorial(2).waitFor();
  await page.locator("#pc-opening").waitFor({ state: "detached" });
  await signOut();
  await enter("second@example.test", true);
  await tutorial(1).waitFor();
  await signOut();
  await enter("first@example.test", false);
  assert.equal(await page.locator(".ui-tut-card").count(), 0, "The first player's paused tutorial restarted");
  await navigation.getByRole("button", { name: /^More/ }).click();
  await page.getByRole("button", { name: "Tutorial", exact: true }).click();
  await page.getByRole("button", { name: /^Resume tutorial/ }).click();
  await tutorial(2).waitFor();
  assert.deepEqual(errors, []);
  console.log("Signup, refresh, sign-out, account switching, and tutorial resume passed.");
} finally {
  await browser.close();
}
