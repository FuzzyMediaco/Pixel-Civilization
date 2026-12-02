/** Play from a fresh island using rendered controls. Camera positioning/state reads only use the game probe. */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "./ui-lib.mjs";

const origin = new URL(process.env.PROFILE_ORIGIN ?? "http://127.0.0.1:5451");
assert.ok(["127.0.0.1", "localhost"].includes(origin.hostname), "Use a local build.");
const output = process.env.PLAYCHECK_OUTPUT;
if (output) mkdirSync(output, { recursive: true });
const args = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function play(mode) {
  const touch = mode !== "god", viewport = touch
    ? mode === "survival" ? { width: 360, height: 740 } : { width: 390, height: 844 }
    : { width: 1050, height: 690 };
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1,
    serviceWorkers: "block" });
  await ctx.addInitScript(mode => {
    // Provide only the entitlements this isolated device starts with. All construction and growth uses normal game rules.
    if (!localStorage.getItem("pixel.civ.pre-store-device-modes.v1")) {
      localStorage.setItem("pixel.civ.pre-store-device-modes.v1", '["mode_god","mode_survival"]');
      localStorage.setItem("pixel_civ_last_mode", mode);
    }
  }, mode);
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(25000);
  const tile = (gx, gz) => page.evaluate(([x, z]) => window.__pixelWorld.projectSharedTile(x, z), [gx, gz]);
  const at = async (gx, gz) => {
    const pt = await tile(gx, gz);
    assert.ok(pt, "Expected a visible tile at " + gx + "," + gz);
    return pt;
  };
  const openBuild = async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Build \(B\)$/ }).click();
  };
  const stop = async () => {
    const exit = page.getByRole("button", { name: "Stop placing", exact: true });
    if (await exit.isVisible()) await exit.click();
  };
  const choose = async (name) => {
    await openBuild();
    await page.getByRole("button", { name: "Search elements", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search buildable items" }).fill(name);
    await page.getByRole("button", { name: new RegExp("^" + name + "(?:$|, )") }).click();
  };
  const place = async (name, id, gx, gz) => {
    await choose(name);
    await page.waitForFunction(id => window.__pixelWorld.brush?.defId === id, id);
    const pt = await at(gx, gz);
    let placed = false;
    for (const dy of [0, 3, 6, -3, -6]) {
      const x = Math.round(pt.x), y = Math.round(pt.y) + dy;
      const cell = await page.evaluate(([x, y]) => window.__pixelWorld.computePointerGrid(x, y), [x, y]);
      if (cell?.[0] !== gx || cell[1] !== gz) continue;
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      try {
        await page.waitForFunction(id => window.__pixelWorld.gameState.elements.some(site => site.defId === id), id, { timeout: 1400 });
        placed = true;
        break;
      } catch (error) {
        if (error.name !== "TimeoutError") throw error;
      }
    }
    assert.ok(placed, name + " at " + gx + "," + gz + ". " + await page.locator("main").innerText());
    await stop();
    await page.keyboard.press("Escape");
  };
  const road = async () => {
    await choose("Roads");
    await page.waitForFunction(() => window.__pixelWorld.brush?.defId === "roads");
    const a = await at(-5, 0), b = await at(5, 0);
    if (touch) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
      for (let i = 1; i <= 12; i++) {
        const p = { x: a.x + (b.x - a.x) * i / 12, y: a.y + (b.y - a.y) * i / 12 };
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
    }
    try {
      await page.getByRole("button", { name: /^Build Roads · \d+ tiles$/ }).click({ timeout: 5000 });
    } catch (error) {
      console.error("Road stroke", a, b, await summary(), await page.locator("main").innerText());
      throw error;
    }
    await page.waitForFunction(() => window.__pixelWorld.gameState.elements.some(site => site.defId === "roads"));
    await stop();
  };
  const summary = () => page.evaluate(() => {
    const s = window.__pixelWorld.gameState;
    return { mode: s.mode, stage: s.highestStageReached, population: s.population, money: Math.round(s.money),
      housing: s.metrics.connectedHouses, power: s.metrics.powerSupply, water: s.metrics.waterSupply,
      sites: s.elements.map(e => [e.defId, e.gx, e.gz, e.connected]) };
  });
  try {
    await page.goto(new URL("/?noopening&notutorial", origin).href, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__pixelWorld?.firstFrameAnnounced);
    assert.equal((await summary()).mode, mode);
    await page.evaluate(touch => window.__pixelWorld.focusGrid(0, 1, touch ? 100 : 74), touch);
    await road();
    await place("House", "house", -3, 1);
    await place("Grocery Store", "grocery_store", 0, 1);
    await place("Solar Panels", "solar_panels", 3, 1);
    await place("Water Plant", "water_treatment_plant", 5, 1);
    await place("Landfill", "landfill", 4, -1);
    console.log(JSON.stringify({ phase: "construction", ...await summary() }));
    await page.waitForFunction(() => window.__pixelWorld.gameState.population > 0, undefined, { timeout: 120000 });
    const built = await summary();
    for (const id of ["house", "grocery_store", "solar_panels", "water_treatment_plant", "landfill"])
      assert.ok(built.sites.some(([type, , , connected]) => type === id && connected), mode + " has a connected " + id);
    assert.ok(built.sites.filter(([type]) => type === "roads").length >= 8);
    await page.locator('[data-panel-toggle="works"]').click();
    await page.locator("#sheet-works").getByRole("button", { name: /transit/i }).click();
    await page.getByText("Public transit", { exact: false }).first().waitFor();
    await page.keyboard.press("Escape");
    await page.locator('[data-panel-toggle="city"]').click();
    await page.getByRole("tab", { name: "Issues" }).waitFor();
    if (output) await page.screenshot({ path: join(output, mode + ".png") });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(n => window.__pixelWorld?.gameState.elements.length === n, built.sites.length);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ mode, viewport, touch, status: "pass", ...built }));
  } finally {
    await ctx.close();
  }
}

try {
  for (const mode of args.length ? args : ["god", "real", "survival"]) await play(mode);
} finally {
  await browser.close();
}
