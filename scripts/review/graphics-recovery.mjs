// Run against the built game with node --import tsx scripts/review/graphics-recovery.mjs [origin] [outDir].
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "./ui-lib.mjs";
import { ELEMENT_BY_ID } from "../../src/game/catalog";
import { createExampleWorld } from "../../src/game/exampleWorlds";
import { planConstruction } from "../../src/game/simulation";

const origin = process.argv[2] ?? "http://localhost:5262";
const out = process.argv[3] ?? "/tmp/pixel-graphics-recovery";
const baseline = process.env.GRAPHICS_BASELINE === "1";
const initial = createExampleWorld("rome-skyline", "god");
initial.showOriginalNames = true;
// Leave room for the in-browser save checkpoint. The scenario keeps its terrain cells and buildings.
delete initial.infrastructure?.voxels;
const size = initial.elements.length;
const target = [2, -12];
assert.equal(planConstruction(initial, ELEMENT_BY_ID.roads, ...target, 1, 0).valid, true);
initial.cameraView = {
  mode: "pan", target: [target[0] * 4 + 2, .6, target[1] * 4 + 2],
  radius: 50, theta: .7, phi: .86, walk: [0, 2.3, 18], yaw: Math.PI, pitch: -.08, fov: 44, autoSpin: false,
};
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  ...(origin.startsWith("https:") && process.env.HTTPS_PROXY && { proxy: { server: new URL(process.env.HTTPS_PROXY).origin } }),
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

try {
  for (const [width,height] of baseline ? [[390,844]] : [[390,844],[360,740]]) {
    const ctx = await browser.newContext({ viewport:{width,height}, deviceScaleFactor:2, isMobile:true, hasTouch:true, serviceWorkers:"block" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(35_000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if(message.type()==="error"||message.type()==="warning") console.log("browser",message.text().slice(0,250));
    });
    await page.addInitScript(state => {
      const key = "pixel_civ_save_v1_example-rome-skyline";
      if (!sessionStorage.getItem("graphics-fixture-seeded")) {
        localStorage.setItem(key, JSON.stringify(state));
        sessionStorage.setItem("graphics-fixture-seeded", "1");
      }
      window.blockIslandWebGL = true;
      window.test3DCanvases = new Set();
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type === "webgl2" && this.ariaLabel === "Pixel Civilization 3D Voxel Island") {
          window.test3DCanvases.add(this);
          if (window.blockIslandWebGL) return null;
        }
        return getContext.call(this, type, ...args);
      };
    }, initial);

    const url = origin + "/?notutorial#world=rome-skyline";
    assert.equal((await page.goto(url,{waitUntil:"domcontentloaded"})).status(),200);
    const map = page.getByLabel("Pixel Civilization island map");
    const three = page.getByLabel("Pixel Civilization 3D Voxel Island");
    const retry = page.getByRole("button",{name:"Retry 3D",exact:true});
    await map.waitFor({timeout:16000}).catch(async error => {
      console.log(await page.evaluate(()=>({text: document.body.innerText.slice(0,650),canvases:[...document.querySelectorAll("canvas")].map(c=>c.getAttribute("aria-label")),recorded:window.test3DCanvases?.size})),errors);
      await page.screenshot({path:out+"/debug-"+width+".png"}); throw error;
    });
    await page.locator("#pc-opening").waitFor({state:"detached"});
    await page.screenshot({path:out+"/"+(baseline?"before-":"map-")+width+".png"});
    if (baseline) {
      assert.equal(await retry.count(),0);
      await ctx.close();
      continue;
    }

    await retry.tap();
    await page.getByText("3D is still unavailable",{exact:true}).waitFor();
    await retry.waitFor();
    assert.equal(await map.isVisible(),true);
    console.log(width + "px: the 2D map remains available after a failed retry");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Build (B)",exact:true}).tap();
    await page.getByRole("button",{name:"Search elements",exact:true}).tap();
    await page.getByRole("searchbox",{name:"Search buildable items"}).fill("roads");
    await page.getByRole("button",{name:"Roads",exact:true}).tap();
    const stop = page.getByRole("button",{name:"Stop placing",exact:true});
    await stop.waitFor();
    const rect = await map.boundingBox();
    await page.touchscreen.tap(rect.x + rect.width/2, rect.y + rect.height/2);
    await stop.tap();

    await page.evaluate(() => { window.blockIslandWebGL = false; });
    await retry.tap();
    await three.waitFor();
    console.log(width + "px: the recovered 3D canvas has rendered");
    await page.waitForFunction(expected => {
      const world=window.__pixelWorld;
      return world?.firstFrameAnnounced && world.gameState.elements.length === expected + 1;
    }, size);
    assert.equal(await map.count(),0);
    const facts = await page.evaluate(() => {
      const world=window.__pixelWorld;
      return {
        antialias:world.renderer.getContext().getContextAttributes().antialias,
        shadows:world.renderer.shadowMap.enabled,
        pixelRatio:world.renderer.getPixelRatio(),
        terrainVersion:world.gameState.terrainVersion,
        ids:world.gameState.elements.map(e=>e.id),
        canvases:window.test3DCanvases.size,
      };
    });
    assert.equal(facts.antialias,false);
    assert.equal(facts.shadows,false);
    assert.ok(facts.pixelRatio<=1);
    assert.equal(facts.terrainVersion,initial.terrainVersion);
    assert.equal(facts.canvases,3);
    assert.deepEqual(facts.ids.slice(0,-1),initial.elements.map(e=>e.id));
    const road = facts.ids.at(-1);
    await page.screenshot({path:out+"/restored-"+width+".png"});

    const camera = await page.evaluate(() => {
      const world=window.__pixelWorld;
      world.focusGrid(6,1,80);
      const view=world.getCameraView();
      const extension = world.renderer.getContext().getExtension("WEBGL_lose_context");
      if (!extension) throw Error("Need WEBGL_lose_context for this browser test");
      extension.loseContext();
      return view;
    });
    await map.waitFor();
    await page.getByText("3D paused",{exact:true}).waitFor();
    await retry.tap();
    await three.waitFor();
    assert.equal(await page.evaluate(id => window.__pixelWorld.gameState.elements.some(e=>e.id===id),road),true);
    assert.deepEqual(await page.evaluate(()=>window.__pixelWorld.getCameraView().target),camera.target);
    await page.waitForFunction(async id => {
      const read = request => new Promise((resolve,reject) => {
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      const db = await read(indexedDB.open("pixel-civilization-player-data",1));
      try {
        const saved = await read(db.transaction("saves").objectStore("saves").get(["guest","pixel_civ_save_v1_example-rome-skyline"]));
        return saved && JSON.parse(saved.data).elements.some(e=>e.id===id);
      } finally {
        db.close();
      }
    },road,{polling:250});
    await page.reload({waitUntil:"domcontentloaded"});
    await map.waitFor();
    await page.evaluate(()=>{window.blockIslandWebGL = false;});
    await retry.tap();
    await three.waitFor();
    assert.equal(await page.evaluate(id => window.__pixelWorld.gameState.elements.some(e=>e.id===id),road),true);
    assert.deepEqual(errors,[]);
    console.log(width+"×"+height, "blocked startup, failed retry, 2D edit, lower-memory 3D recovery, real WebGL loss, camera restore and saved road after reload");
    await ctx.close();
  }
} finally {
  await browser.close();
}
