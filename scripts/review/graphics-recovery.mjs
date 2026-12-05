// Run against the 3D-only build with node --import tsx scripts/review/graphics-recovery.mjs [origin] [outDir].
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "./ui-lib.mjs";
import { createInitialGameState, planConstruction } from "../../src/game/simulation";
import { ELEMENT_BY_ID } from "../../src/game/catalog";

const origin = process.argv[2] ?? "http://localhost:5135";
const out = process.argv[3] ?? "/tmp/pixel-graphics-recovery";
const scenarios = new Set((process.env.GRAPHICS_CASE ?? "startup,native,restart,terminal").split(","));
const windowSizes = [[390, 844], [360, 740]].filter(([width]) => !process.env.GRAPHICS_PHONE || Number(process.env.GRAPHICS_PHONE) === width);
const worldLabel = "Pixel Civilization 3D Voxel Island";
const flatLabel = "Pixel Civilization island map";
const saveKey = "pixel_civ_save_v1_real";
const target = [2, -4];
const initial = createInitialGameState("real");
initial.showOriginalNames = true;
initial.cameraView = {
  mode: "pan", target: [target[0] * 4 + 2, 0, target[1] * 4 + 2],
  radius: 48, theta: .7, phi: .86, walk: [0, 2.3, 18], yaw: Math.PI, pitch: -.08, fov: 44, autoSpin: false,
};
assert.equal(planConstruction(initial, ELEMENT_BY_ID.house, ...target, 1, 0).valid, true);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  ...(origin.startsWith("https:") && process.env.HTTPS_PROXY && { proxy: { server: new URL(process.env.HTTPS_PROXY).origin } }),
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

function island(page) {
  const canvas = page.locator(`canvas[aria-label="${worldLabel}"]`);
  const map = page.locator(`canvas[aria-label="${flatLabel}"]`);
  const reload = page.getByRole("button", { name: "Reload game", exact: true });
  const build = page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", {name:"Build (B)", exact:true});
  const pending = page.getByRole("heading", { name: /restoring 3d/i });
  const failed = page.getByRole("heading", { name: /3d graphics unavailable/i });
  return { canvas, map, reload, pending, failed, build };
}

async function waitForDrawing(page, after = 0) {
  await page.waitForFunction(frame => {
    const w = window.__pixelWorld;
    return Boolean(w?.firstFrameAnnounced && !w.renderer.getContext().isContextLost() && w.renderer.info.render.frame > frame);
  }, after, { timeout: 25_000 });
  assert.equal(await island(page).map.count(), 0);
}

async function placeHouse(page) {
  const { build } = island(page);
  await build.tap();
  const openSearch = page.getByRole("button", { name: "Search elements", exact: true });
  await openSearch.tap();
  await page.getByRole("searchbox", {name:"Search buildable items"}).fill("house");
  await page.getByRole("button", {name:/^House(?:,|$)/}).tap();
  const close = page.getByRole("button", {name:"Stop placing", exact:true});
  await close.waitFor({ state: "visible" });
  const position = await page.evaluate(([gx, gz]) => {
    const w = window.__pixelWorld;
    const r = w.canvas.getBoundingClientRect();
    const p = w.target.clone().set(gx * 4 + 2, 0, gz * 4 + 2).project(w.camera);
    return [r.left + (p.x + 1) * r.width * .5, r.top + (1 - p.y) * r.height * .5];
  }, target);
  await page.touchscreen.tap(...position);
  await page.waitForFunction(([gx,gz]) => window.__pixelWorld.gameState.elements.some(e => e.defId === "house" && e.gx === gx && e.gz === gz), target, { timeout: 7_000 });
  if (await close.isVisible()) await close.tap();
  return page.evaluate(([gx,gz]) => window.__pixelWorld.gameState.elements.find(e => e.defId === "house" && e.gx === gx && e.gz === gz).id, target);
}

async function lose(page, blockNext) {
  return page.evaluate(block => {
    const world = window.__pixelWorld;
    world.focusGrid(5, -6, 48);
    const state = {
      camera: world.getCameraView(),
      ids: world.gameState.elements.map(e => e.id),
      terrain: world.gameState.terrainVersion,
    };
    window.qaBefore = world;
    window.qaFrame = world.renderer.info.render.frame;
    window.qaLoss = world.renderer.getContext().getExtension("WEBGL_lose_context");
    if (!window.qaLoss) throw Error("Chromium WEBGL_lose_context extension unavailable");
    window.qaBlock = block ? "all" : "";
    window.qaLoss.loseContext();
    return state;
  }, blockNext);
}

async function assertState(page, before) {
  const state = await page.evaluate(() => {
    const w = window.__pixelWorld;
    return {camera: w.getCameraView(), ids: w.gameState.elements.map(e => e.id), terrain: w.gameState.terrainVersion};
  });
  assert.deepEqual(state.ids, before.ids);
  assert.equal(state.terrain, before.terrain);
  assert.deepEqual(state.camera.target, before.camera.target);
  assert.equal(state.camera.radius, before.camera.radius);
  assert.equal(state.camera.mode, before.camera.mode);
}

async function saveContains(page, id) {
  const readCheckpoint = () => page.evaluate(async ({id,key}) => {
    const read = request => new Promise((resolve,reject) => {
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    const db = await read(indexedDB.open("pixel-civilization-player-data",1));
    try {
      const saved = await read(db.transaction("saves").objectStore("saves").get(["guest", key]));
      return Boolean(saved && JSON.parse(saved.data).elements.some(e=>e.id===id));
    } finally {
      db.close();
    }
  }, {id,key:saveKey});
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (await readCheckpoint()) return;
    await page.waitForTimeout(250);
  }
  assert.fail("The placed house did not reach the durable device checkpoint");
}

async function assertBlocked(page) {
  const {canvas, map, failed, reload} = island(page);
  await failed.waitFor({state:"visible",timeout:18_000});
  assert.equal(await canvas.count(), 0);
  assert.equal(await map.count(), 0);
  await reload.waitFor({state:"visible"});
  assert.equal(await reload.isEnabled(), true);
  assert.equal(await page.getByRole("button", {name:"Retry 3D",exact:true}).count(), 0);
  assert.equal(await page.locator("main.island-app").evaluate(main => main.inert), true);
  await page.keyboard.press("b");
  assert.equal(await page.getByRole("button",{name:"Search elements",exact:true}).count(), 0);
  await reload.focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.querySelector("main.island-app").contains(document.activeElement)), false);
  const buttonBox = await reload.boundingBox();
  assert.ok(buttonBox.height >= 44 && buttonBox.width >= 44);
}

async function reloadHealthy(page, id) {
  const {reload} = island(page);
  await page.evaluate(() => sessionStorage.removeItem("qa-block-webgl"));
  const navigation = page.waitForEvent("framenavigated", {predicate: frame => frame === page.mainFrame()});
  await reload.tap();
  await navigation;
  await waitForDrawing(page);
  if (id) assert.equal(await page.evaluate(id => window.__pixelWorld.gameState.elements.some(e => e.id === id), id), true);
}

async function withPage(name, width, height, task) {
  const ctx = await browser.newContext({ viewport:{width,height}, deviceScaleFactor:2, isMobile:true, hasTouch:true, serviceWorkers:"block" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(18_000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({state, blocked, key, label}) => {
    if (!sessionStorage.getItem("qa-graphics-seeded")) {
      localStorage.setItem(key, JSON.stringify(state));
      localStorage.setItem("pixel_civ_last_mode", state.mode);
      sessionStorage.setItem("qa-graphics-seeded", "1");
      if (blocked) sessionStorage.setItem("qa-block-webgl", "all");
    }
    window.qaBlock = sessionStorage.getItem("qa-block-webgl") ?? "";
    window.qaCanvasAttempts = new Set();
    window.qaContextCalls = [];
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      if (["webgl", "webgl2", "experimental-webgl"].includes(type) && this.getAttribute("aria-label") === label) {
        window.qaCanvasAttempts.add(this);
        const blocked = window.qaBlock === "all";
        window.qaContextCalls.push({type, blocked, index: window.qaCanvasAttempts.size});
        if (blocked) return null;
      }
      return getContext.call(this, type, ...args);
    };
  }, {state:initial, blocked:name==="startup", key:saveKey, label:worldLabel});
  try {
    const response = await page.goto(origin + "/?noopening&notutorial", {waitUntil:"domcontentloaded"});
    assert.equal(response.status(), 200);
    await task(page, `${out}/${name}-${width}`);
    assert.deepEqual(errors, []);
    console.log(`${width}×${height} ${name} passed`);
  } catch (error) {
    console.log(name, width, errors, await page.evaluate(() => ({
      text:document.body.innerText.slice(0,800),
      canvases:[...document.querySelectorAll("canvas")].map(c=>c.getAttribute("aria-label")),
      attempts:window.qaContextCalls,
    })));
    await page.screenshot({path:`${out}/error-${name}-${width}.png`,timeout:5000}).catch(() => {});
    throw error;
  } finally {
    await ctx.close();
  }
}

try {
  for (const [width, height] of windowSizes) {
    if (scenarios.has("healthy")) await withPage("healthy", width, height, async page => {
      await waitForDrawing(page);
      const id = await placeHouse(page);
      await saveContains(page, id);
      await page.reload({waitUntil:"domcontentloaded"});
      await waitForDrawing(page);
      assert.equal(await page.evaluate(id => window.__pixelWorld.gameState.elements.some(e => e.id === id), id), true);
    });

    if (scenarios.has("startup")) await withPage("startup", width, height, async (page, prefix) => {
      await assertBlocked(page);
      const attempts = await page.evaluate(() => window.qaCanvasAttempts.size);
      assert.ok(attempts >= 1 && attempts <= 2, `Expected one or two startup canvases, got ${attempts}`);
      await page.screenshot({path:prefix+".png"});
      await reloadHealthy(page);
    });

    if (scenarios.has("native")) await withPage("native", width, height, async (page, prefix) => {
      await waitForDrawing(page);
      const id = await placeHouse(page);
      const before = await lose(page, false);
      const {pending, map, canvas} = island(page);
      await pending.waitFor({state:"visible", timeout:4000});
      assert.equal(await map.count(), 0);
      assert.equal(await canvas.count(), 1);
      const resumingFrame = await page.evaluate(() => {
        assertSameRenderer();
        window.qaLoss.restoreContext();
        return window.qaFrame;
        function assertSameRenderer() {
          if (window.qaBefore !== window.__pixelWorld || window.qaCanvasAttempts.size !== 1)
            throw Error("Canvas replaced before the browser had a chance to restore its own context");
        }
      });
      await waitForDrawing(page, resumingFrame);
      await pending.waitFor({state:"hidden", timeout:5000});
      assert.equal(await page.evaluate(() => window.qaBefore === window.__pixelWorld && window.qaCanvasAttempts.size === 1), true);
      assert.ok(await page.evaluate(() => window.__pixelWorld.renderer.getPixelRatio() <= .9));
      await assertState(page, before);
      await saveContains(page, id);
      await page.screenshot({path:prefix+".png"});
      await page.reload({waitUntil:"domcontentloaded"});
      await waitForDrawing(page);
      await assertState(page, before);
    });

    if (scenarios.has("restart")) await withPage("restart", width, height, async (page, prefix) => {
      await waitForDrawing(page);
      const before = await lose(page, false);
      const {pending, map} = island(page);
      await pending.waitFor({state:"visible",timeout:4000});
      assert.equal(await map.count(), 0);
      await page.waitForFunction(() => window.__pixelWorld && window.__pixelWorld !== window.qaBefore, null, {timeout:14000});
      await waitForDrawing(page);
      await pending.waitFor({state:"hidden",timeout:5000});
      await assertState(page, before);
      const facts = await page.evaluate(() => {
        const world = window.__pixelWorld;
        return {canvases:window.qaCanvasAttempts.size, antialias:world.renderer.getContext().getContextAttributes().antialias,
          shadows:world.renderer.shadowMap.enabled, pixelRatio:world.renderer.getPixelRatio()};
      });
      assert.equal(facts.canvases, 2);
      assert.equal(facts.antialias, false);
      assert.equal(facts.shadows, false);
      assert.ok(facts.pixelRatio <= 1);
      await page.screenshot({path:prefix+".png"});
    });

    if (scenarios.has("terminal")) await withPage("terminal", width, height, async (page, prefix) => {
      await waitForDrawing(page);
      const id = await placeHouse(page);
      await lose(page, true);
      await island(page).pending.waitFor({state:"visible",timeout:4000});
      await assertBlocked(page);
      const attempts = await page.evaluate(() => window.qaCanvasAttempts.size);
      assert.equal(attempts, 2);
      // Allow the next recovery poll to fire. Failed startup must stay steady.
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => window.qaCanvasAttempts.size), attempts);
      await saveContains(page, id);
      await page.screenshot({path:prefix+".png"});
      await reloadHealthy(page, id);
    });
  }
} finally {
  await browser.close();
}
