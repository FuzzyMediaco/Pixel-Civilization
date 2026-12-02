/** Exercise recovery in the compiled game, using a synthetic device and cloud profile. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "./ui-lib.mjs";

const origin = new URL(process.env.PROFILE_ORIGIN ?? "http://127.0.0.1:5451");
assert.ok(["localhost", "127.0.0.1"].includes(origin.hostname), "Use an isolated local build.");
const world = JSON.parse(readFileSync(process.argv[2], "utf8"));
world.mode = "real";
const snapshot = JSON.stringify(world);
const player = { id: "recovery-test-player", email: "island-recovery@example.test" };
const key = "pixel_civ_save_v1_real", lastMode = "pixel_civ_last_mode";
const broken = '{"mode":"real","elements":[{"id":"unreadable-original"';
const version = 7;
const dirty = process.env.ARCH_RECOVERY_CASE !== "clean-outdated";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true,
    isMobile: true, deviceScaleFactor: 1, serviceWorkers: "block", acceptDownloads: true });
  let writes = 0;
  await ctx.route("**/api/**", async route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const reply = payload => route.fulfill({ json: payload });
    if (pathname === "/api/account/me") return reply({ user: player });
    if (pathname === "/api/account/saves" && request.method() === "GET")
      return reply({ saves: [{ key, version }, { key: lastMode, version: 1 }] });
    if (pathname === "/api/account/saves/" + key) {
      if (request.method() === "GET") return reply({ key, version, data: snapshot });
      writes++;
      return route.fulfill({ status: 409, json: { error: "Cloud original must be preserved." } });
    }
    return reply({});
  });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(60000);
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(new URL("/privacy.html", origin).href);
  await page.evaluate(({ player, key, lastMode, broken, version, dirty }) => new Promise((resolve, reject) => {
    const open = indexedDB.open("pixel-civilization-player-data", 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("meta");
      open.result.createObjectStore("saves", { keyPath: ["profile", "key"] }).createIndex("profile", "profile");
      open.result.createObjectStore("backups", { keyPath: ["profile", "key", "label"] }).createIndex("profile", "profile");
    };
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(["saves", "meta"], "readwrite");
      tx.objectStore("meta").put(player, "player");
      tx.objectStore("saves").put({ profile: player.id, key, data: broken, rev: "original", version: dirty ? version : version - 1, dirty });
      tx.objectStore("saves").put({ profile: player.id, key: lastMode, data: "real", rev: "pointer", version: 1, dirty: false });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
    open.onerror = () => reject(open.error);
  }), { player, key, lastMode, broken, version, dirty });

  await ctx.addInitScript(() => {
    window.blockArchiveCommit = !sessionStorage.getItem("archive-can-commit");
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (row, ...args) {
      if (window.blockArchiveCommit && this.name === "saves" && row?.recoveryPending) {
        this.transaction.abort();
        window.archiveAborted = true;
        return;
      }
      return put.call(this, row, ...args);
    };
  });
  const readDisk = (saveKey = key) => page.evaluate(({ player, key }) => new Promise((resolve, reject) => {
    const open = indexedDB.open("pixel-civilization-player-data", 1);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction(["saves", "backups"]);
      const head = tx.objectStore("saves").get([player.id, key]);
      const copies = tx.objectStore("backups").index("profile").getAll(player.id);
      tx.oncomplete = () => { db.close(); resolve({ head: head.result, copies: copies.result }); };
      tx.onabort = () => reject(tx.error);
    };
    open.onerror = () => reject(open.error);
  }), { player, key: saveKey });
  const account = async () => {
    await page.locator('[data-panel-toggle="more"]').click();
    await page.getByRole("button", { name: "Account", exact: true }).click();
  };
  const openGame = () => page.goto(new URL("/?noopening&notutorial", origin).href, { waitUntil: "domcontentloaded" });
  await openGame();
  await page.waitForFunction(() => window.__pixelWorld?.firstFrameAnnounced);
  await page.getByText("An island couldn't be opened.", { exact: false }).waitFor();
  await account();
  await page.getByRole("button", { name: "Sync now", exact: true }).click();
  await page.waitForFunction(() => window.archiveAborted);
  let disk = await readDisk();
  assert.equal(disk.head.data, broken, "An aborted archive must keep the exact original as the head.");
  assert.deepEqual(disk.copies, []);

  await page.evaluate(() => {
    window.blockArchiveCommit = false;
    sessionStorage.setItem("archive-can-commit", "1");
  });
  await page.getByRole("button", { name: "Sync now", exact: true }).click();
  await page.locator(".storage-notice").filter({ hasText: "The original island is in Account" }).waitFor();
  disk = await readDisk();
  assert.equal(disk.head.recoveryPending, true);
  assert.equal(disk.copies.find(copy => copy.kind === "unreadable-island")?.data, broken);
  assert.equal(writes, 0);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__pixelWorld?.firstFrameAnnounced);
  await account();
  await page.getByText("The original device save could not be opened.", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Recovery copies", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download original" }).click();
  assert.equal(readFileSync(await (await download).path(), "utf8"), broken);
  assert.equal(writes, 0);

  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    page.getByRole("button", { name: "Use account save" }).click(),
  ]);
  await page.waitForFunction(id => window.__pixelWorld?.gameState.islandId === id, world.islandId);
  disk = await readDisk();
  assert.equal(disk.head.version, version);
  assert.equal(disk.head.recoveryPending, undefined);
  assert.equal(disk.copies.find(copy => copy.kind === "unreadable-island")?.data, broken);
  assert.ok(disk.copies.some(copy => copy.label === "Before cloud restore"));
  assert.equal(writes, 0);
  // An unreadable named slot still owns its bytes. Import the next island into another slot.
  const namedKey = "pixel_civ_slot_0";
  await page.evaluate(({ player, namedKey, broken }) => new Promise((resolve, reject) => {
    const open = indexedDB.open("pixel-civilization-player-data", 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").put({ profile: player.id, key: namedKey, data: broken, rev: "named-original", version: 0, dirty: false });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), { player, namedKey, broken });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__pixelWorld?.firstFrameAnnounced);
  await page.locator('[data-panel-toggle="more"]').click();
  await page.getByRole("button", { name: /^Saves/ }).click();
  await page.getByText("Island 1 needs recovery").waitFor();
  await page.getByText("Import & export", { exact: true }).click();
  await page.getByLabel("Import JSON backup").setInputFiles({
    name: "test-town.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "pixel_civ_world_v1", name: "Town import", state: world })),
  });
  await page.getByRole("button", { name: "Import island", exact: true }).click();
  await page.getByRole("button", { name: "Open Town import", exact: true }).waitFor();
  assert.equal((await readDisk(namedKey)).head.data, broken);
  assert.equal(JSON.parse((await readDisk("pixel_civ_slot_1")).head.data).name, "Town import");
  assert.deepEqual(errors, []);
  console.log("PASS:", dirty ? "dirty local version" : "clean older version",
    "survived startup sync, interrupted recovery, retry, reload, exact download, account restore, and a separate named import");
} finally {
  await browser.close();
}
