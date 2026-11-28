// Run after npm run build: node scripts/review/voxel-exit.mjs (set CHROME_PATH if needed).
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "./ui-lib.mjs";

const dist = new URL("../../dist/", import.meta.url);
await access(new URL("index.html", dist));
const host = "pixel-civilization.fuzzymedia.workers.dev";
const origin = "https://" + host + ":49443";
const user = { id: "opening-review", email: "opening@example.test" };
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--no-proxy-server", "--host-resolver-rules=MAP " + host + " 127.0.0.1", "--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  let holdArtwork, releaseArtwork, syncDelay = 0;
  const saves = new Map();
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = url.pathname;
    if (!name.startsWith("/api/")) {
      if (holdArtwork && name.startsWith("/opening/")) await holdArtwork;
      return route.fulfill({ path: fileURLToPath(new URL(name === "/" ? "index.html" : "." + name, dist)) });
    }
    if (name === "/api/account/me") return route.fulfill({ json: { user } });
    if (name === "/api/account/saves") {
      if (syncDelay) await new Promise(resolve => setTimeout(resolve, syncDelay));
      const list = [...saves.values()].map(({key, version}) => ({key, version}));
      return route.fulfill({ json: { saves: list } });
    }
    if (name.startsWith("/api/account/saves/")) {
      const key = decodeURIComponent(name.slice("/api/account/saves/".length));
      if (route.request().method() === "PUT") {
        const { data, baseVersion } = route.request().postDataJSON();
        saves.set(key, { key, data, version: baseVersion + 1 });
      }
      return route.fulfill({ json: saves.get(key) });
    }
    if (name === "/api/commerce/access") return route.fulfill({ json: {
      accountId: user.id, owned: [], providers: [], readyStores: [], plan: null, validUntil: 0,
      usage: { messages: 0, spendMicros: 0, limit: 0, budgetMicros: 0, periodEnd: 0 },
    } });
    throw new Error("Unexpected fixture request " + name);
  });
  await page.addInitScript(() => {
    const trace = window.exitReview = { sawOpening: false, sawAccount: false, firstFrame: 0, shatter: 0, removed: 0 };
    window.addEventListener("pixelciv:first-frame", () => {
      trace.firstFrame = performance.now();
    }, { once: true });
    const observer = new MutationObserver(() => {
      const opening = document.querySelector("#pc-opening");
      trace.sawOpening ||= !!opening;
      trace.sawAccount ||= !!document.querySelector(".player-entry-card");
      if (opening?.querySelector(".op-voxel-exit")) trace.shatter ||= performance.now();
      if (trace.sawOpening && !opening) {
        trace.removed = performance.now();
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });

  // The first hosted boot establishes the real IndexedDB profile. Every case below reloads it.
  await page.goto(origin);
  const waitForExit = () => page.waitForFunction(() => window.exitReview.removed > 0, null, { timeout: 60000 });
  await waitForExit();
  for (const [scenario, width, height] of [
    ["slow", 390, 844], ["resize", 360, 740], ["desktop", 1280, 800],
    ["early", 390, 844], ["reduced", 360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: scenario === "reduced" ? "reduce" : "no-preference" });
    syncDelay = scenario === "early" ? 0 : 1200;
    holdArtwork = scenario === "early" ? new Promise(resolve => { releaseArtwork = resolve; }) : null;
    await page.reload({ waitUntil: "domcontentloaded" });
    if (scenario === "resize") {
      await page.waitForFunction(() => window.exitReview.shatter > 0);
      await page.setViewportSize({ width: height, height: width });
    }
    await waitForExit();
    releaseArtwork?.();
    const trace = await page.evaluate(() => ({
      ...window.exitReview,
      uncovered: !!document.elementFromPoint(innerWidth/2, innerHeight/2)?.closest(".island-app"),
      leftover: !!document.querySelector("#pc-opening, .op-voxel-exit"),
    }));
    assert.ok(trace.firstFrame && trace.firstFrame <= trace.removed, scenario + " removed the opening before the island");
    assert.ok(trace.removed - trace.firstFrame < 4000, scenario + " left the opening over an already drawn island");
    assert.equal(trace.sawAccount, false, scenario + " flashed account entry");
    assert.ok(trace.uncovered && !trace.leftover, scenario + " left an overlay over the game");
    if (scenario === "early" || scenario === "reduced") assert.equal(trace.shatter, 0, scenario);
    else assert.ok(trace.shatter >= trace.firstFrame && trace.shatter <= trace.removed, scenario + " missed the voxel exit");
    const frame = await page.evaluate(() => window.__pixelWorld?.renderer.info.render.frame);
    assert.ok(Number.isInteger(frame), scenario + " did not start the 3D renderer");
    await page.waitForFunction(previous => window.__pixelWorld.renderer.info.render.frame > previous, frame);
    console.log(scenario, Math.round(trace.removed - trace.firstFrame), "ms from first game frame to uncovered island");
    releaseArtwork = undefined;
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
