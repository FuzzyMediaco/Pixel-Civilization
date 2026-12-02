/** Browser and Node release benchmarks. Run sequentially on an idle host with synthetic worlds. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "./ui-lib.mjs";

const [engine, fixtureDirectory, ...names] = process.argv.slice(2);
const fixtures = names.length ? names : ["town", "city", "developed", "stress"];
if (!fixtureDirectory || !["node", "browser"].includes(engine)) throw Error("Use node|browser FIXTURE_DIR [FIXTURE ...].");
const read = name => readFileSync(resolve(fixtureDirectory, name + ".json"), "utf8");
const samples = Number(process.env.ARCH_SAMPLES || 3);
const source = resolve(process.env.PROFILE_SOURCE || ".");
const fromSource = name => import(pathToFileURL(resolve(source, "src/game", name + ".ts")));
const pct = (times, p) => {
  if (!times.length) return null;
  const sorted = times.toSorted((a, b) => a - b);
  return Math.round(sorted[Math.ceil(p * sorted.length) - 1] * 100) / 100;
};
const summary = times => ({
  n: times.length, p50Ms: pct(times, .5), p95Ms: pct(times, .95), p99Ms: pct(times, .99),
});
const print = record => console.log(JSON.stringify(record));

async function benchmarkSimulation() {
  const { recomputeConnectivityAndMetrics, stepSimulation } = await fromSource("simulation");
  const { encodeSave, decodeSave } = await fromSource("accountSync");
  let t = 1800000000000, seed = 0x50495845;
  Date.now = () => t;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const measure = (times, run) => {
    const start = performance.now();
    const result = run();
    times.push(performance.now() - start);
    return result;
  };
  for (const name of fixtures) {
    const text = read(name), steps = [], edits = [], json = [], encode = [], decode = [];
    let world, compressed = "";
    for (let run = 0; run < samples; run++) {
      world = JSON.parse(text);
      recomputeConnectivityAndMetrics(world);
      for (let step = 0; step < 10; step++) {
        t += 250;
        stepSimulation(world, .25, true);
      }
      for (let step = 0; step < 40; step++) {
        t += 250;
        measure(steps, () => stepSimulation(world, .25, true));
      }
      const home = world.elements.find(e => e.defId === "house") ?? world.elements[0];
      for (let cycle = 0; cycle < 4; cycle++) {
        home.onFire = !home.onFire;
        measure(edits, () => recomputeConnectivityAndMetrics(world));
      }
      const snapshot = measure(json, () => JSON.stringify(world));
      let started = performance.now();
      compressed = await encodeSave(snapshot);
      encode.push(performance.now() - started);
      started = performance.now();
      const restored = await decodeSave(compressed);
      decode.push(performance.now() - started);
      assert.equal(restored, snapshot);
    }
    print({ engine, fixture: name, sites: world.elements.length, steps: summary(steps),
      stepsPerSec: Math.round(steps.length * 1000 / steps.reduce((n, ms) => n + ms, 0)),
      edit: summary(edits), localJSON: summary(json), cloudEncode: summary(encode), cloudDecode: summary(decode),
      sourceBytes: Buffer.byteLength(text), compressedBytes: Buffer.byteLength(compressed) });
  }
}

async function benchmarkBrowser() {
  const origin = new URL(process.env.PROFILE_ORIGIN || "http://127.0.0.1:5450");
  assert.ok(["127.0.0.1", "localhost"].includes(origin.hostname), "Use a local build and synthetic saves.");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
  });
  const dimensions = (process.env.ARCH_VIEWPORT || "1050x690").split("x").map(Number);
  try {
    for (const name of fixtures) {
      const text = read(name), elements = JSON.parse(text).elements, sites = elements.length;
      const focus = ["gx", "gz"].map(axis => elements.map(site => site[axis]).sort((a, b) => a - b)[sites >> 1]);
      for (let run = 1; run <= samples; run++) {
        const ctx = await browser.newContext({ viewport: { width: dimensions[0], height: dimensions[1] },
          deviceScaleFactor: 1, serviceWorkers: "block", hasTouch: dimensions[0] < 560, isMobile: dimensions[0] < 560 });
        try {
          const page = await ctx.newPage();
          page.setDefaultTimeout(120000);
          // Seed the existing v1 browser storage format first so landscapes can exceed Local Storage's quota.
          await page.goto(new URL("/privacy.html", origin).href);
          await page.evaluate(snapshot => new Promise((resolve, reject) => {
            const request = indexedDB.open("pixel-civilization-player-data", 1);
            request.onupgradeneeded = () => {
              request.result.createObjectStore("meta");
              request.result.createObjectStore("saves", { keyPath: ["profile", "key"] }).createIndex("profile", "profile");
              request.result.createObjectStore("backups", { keyPath: ["profile", "key", "label"] }).createIndex("profile", "profile");
            };
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
              const db = request.result, tx = db.transaction("saves", "readwrite"), saves = tx.objectStore("saves");
              const row = { profile: "guest", rev: "architecture-benchmark", version: 0, dirty: false };
              saves.put({ ...row, key: "pixel_civ_last_mode", data: "god" });
              saves.put({ ...row, key: "pixel_civ_save_v1_god", data: snapshot });
              tx.oncomplete = () => { db.close(); resolve(); };
              tx.onabort = () => { db.close(); reject(tx.error); };
            };
          }), text);
          await ctx.addInitScript(() => {
            window.archLongTasks = [];
            if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
              new PerformanceObserver(list => {
                for (const e of list.getEntries()) window.archLongTasks.push([e.startTime, e.duration]);
              }).observe({ type: "longtask" });
            }
          });
          await page.goto(new URL("/?noopening&notutorial", origin).href, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(n => window.__pixelWorld?.firstFrameAnnounced &&
            window.__pixelWorld.gameState.elements.length === n, sites);
          const startupMs = await page.evaluate(() => performance.now());
          const measure = async () => page.evaluate(async focus => {
            const w = window.__pixelWorld;
            const gl = w.renderer.getContext(), debug = gl.getExtension("WEBGL_debug_renderer_info");
            const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
            w.focusGrid(...focus, 100);
            let last = performance.now(), rendered = w.renderer.info.render.frame;
            const frames = [], sync = [];
            const originalSync = w.syncState.bind(w);
            w.syncState = (...args) => {
              const start = performance.now();
              try { return originalSync(...args); } finally { sync.push(performance.now() - start); }
            };
            const start = last;
            const draws = [], triangles = [];
            do {
              const now = await new Promise(resolve => requestAnimationFrame(resolve));
              if (w.renderer.info.render.frame !== rendered) {
                frames.push(now - last);
                draws.push(w.renderer.info.render.calls);
                triangles.push(w.renderer.info.render.triangles);
                last = now;
                rendered = w.renderer.info.render.frame;
              }
              if (now - start > 24000) break;
            } while (last - start < 5000 || frames.length < 20);
            w.syncState = originalSync;
            return { renderer, frames, sync, draws, triangles, heap: performance.memory?.usedJSHeapSize ?? null,
              pixelRatio: w.renderer.getPixelRatio(),
              longTasks: window.archLongTasks.filter(([time]) => time >= start).map(([, duration]) => duration),
              webgpuExposed: typeof navigator.gpu !== "undefined" };
          }, focus);
          await page.evaluate(async () => {
            await new Promise(resolve => setTimeout(resolve, 1000));
          });
          const measured = await measure();
          print({ engine, fixture: name, sites, run, viewport: dimensions, browser: browser.version(),
            renderer: measured.renderer, webgpuExposed: measured.webgpuExposed, firstFrameObservedMs: Math.round(startupMs), focus,
            frames: summary(measured.frames), renderHz: Math.round(1000 * measured.frames.length / measured.frames.reduce((n, ms) => n + ms, 0) * 100) / 100,
            sync: summary(measured.sync), longTasks: summary(measured.longTasks),
            draws: pct(measured.draws, .5), triangles: pct(measured.triangles, .5), heapBytes: measured.heap,
            pixelRatio: measured.pixelRatio });
        } finally {
          await ctx.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
if (engine === "node") await benchmarkSimulation();
else await benchmarkBrowser();
