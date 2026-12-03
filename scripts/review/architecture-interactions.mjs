import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { availableParallelism, cpus } from "node:os";
import { basename, join } from "node:path";
import { TILE_SIZE } from "../../src/game/voxelCore.ts";
import { chromium } from "./ui-lib.mjs";
import { actions, exerciseInteractions } from "./architecture-interaction-actions.mjs";
import { installCommitProbe, installInteractionProbe } from "./architecture-interaction-probe.mjs";
import { interactionSites, seedBenchmarkIsland } from "./architecture-interaction-sites.mjs";

const choices = (name, defaults, allowed) => {
  const values = (process.env[name] || defaults).split(",");
  assert.ok(values.every(value => allowed.includes(value)), `${name} accepts ${allowed.join(", ")}.`);
  return [...new Set(values)];
};
const rounded = value => Math.round(value * 100) / 100;
const sha = data => createHash("sha256").update(data).digest("hex");
const subtract = (end, start) => end === null || start === null ? null : rounded(end - start);
const percentile = (values, p) => {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted.length ? rounded(sorted[Math.ceil(sorted.length * p) - 1]) : null;
};
const stats = values => ({ n: values.length, p50Ms: percentile(values, .5), p95Ms: percentile(values, .95), p99Ms: percentile(values, .99) });
const phaseLatency = phase => ({
  action: phase.label,
  inputToHandlerMs: subtract(phase.processingStart, phase.input),
  inputToFirstFeedbackMs: subtract(phase.feedback, phase.input),
  inputToOutcomeDrawMs: subtract(phase.submitted, phase.input),
  gestureToReleaseMs: subtract(phase.release, phase.input),
  releaseToOutcomeDrawMs: phase.release !== null && phase.submitted >= phase.release ? subtract(phase.submitted, phase.release) : null,
  inputToSculptPreviewMs: subtract(phase.preview, phase.input),
  inputToFollowingRafMs: subtract(phase.followingFrame, phase.input),
  inputToFeedbackCompositorPresentMs: phase.feedbackCompositorMs ?? null,
  outcomeToCompositorPresentMs: phase.compositor?.drawToPresentMs ?? null,
  inputToCompositorPresentMs: phase.compositor?.inputToPresentMs ?? null,
  trustedEvents: phase.events.length,
  pointerTypes: [...new Set(phase.events.map(e => e.pointerType).filter(Boolean))],
  frames: stats(phase.frames),
  framesPerSecond: phase.frames.length ? rounded(1000 * phase.frames.length / phase.frames.reduce((sum, n) => sum + n, 0)) : null,
  mainDrawCpu: stats(phase.drawCpu), gpuDrawQuery: stats(phase.gpu), stateSync: stats(phase.sync),
  longTasks: stats(phase.longTasks.map(([, duration]) => duration)),
  paintEvents: stats(phase.eventTiming.map(e => e.duration)),
  reactCommitCount: phase.reactCommits.length,
  reactCommitDuration: stats(phase.reactCommits.map(([, ms]) => ms).filter(ms => ms !== null)),
  drawCallsP50: percentile(phase.drawCalls, .5), trianglesP50: percentile(phase.triangles, .5),
  heapBytes: phase.heapBytes, scene: phase.scene,
});

function summarizeInteractionSamples(records) {
  const cases = new Map();
  for (const { report, phases } of records) {
    if (report.status !== "pass") continue;
    const { build, fixture, device, temperature, simulation, shadow, dimensions } = report;
    const key = [build, fixture, device, temperature, simulation, shadow].join("/");
    if (!cases.has(key)) cases.set(key, { build, fixture, device, temperature, simulation, shadow, dimensions, reports: [], phases: new Map() });
    const group = cases.get(key);
    group.reports.push(report);
    for (const phase of phases) {
      if (!group.phases.has(phase.label)) group.phases.set(phase.label, []);
      group.phases.get(phase.label).push(phase);
    }
  }
  return [...cases.values()].map(({ reports, phases, ...group }) => ({
    ...group, sampleCount: reports.length,
    firstFrame: stats(reports.map(report => report.startup.firstFrameObservedMs)),
    sceneSettled: stats(reports.map(report => report.startup.settledObservedMs)),
    phases: [...phases.entries()].map(([action, rows]) => ({ action,
      inputToOutcomeDraw: stats(rows.map(row => subtract(row.submitted, row.input)).filter(ms => ms !== null)),
      inputToFirstFeedback: stats(rows.map(row => subtract(row.feedback, row.input)).filter(ms => ms !== null)),
      feedbackCompositorPresentation: stats(rows.map(row => row.feedbackCompositorMs).filter(ms => ms !== undefined)),
      releaseToOutcomeDraw: stats(rows.filter(row => row.release !== null && row.submitted >= row.release)
        .map(row => subtract(row.submitted, row.release))),
      sculptPreview: stats(rows.map(row => subtract(row.preview, row.input)).filter(ms => ms !== null)),
      compositorPresentation: stats(rows.map(row => row.compositor?.inputToPresentMs).filter(ms => ms !== undefined)),
      submittedFrameIntervals: stats(rows.flatMap(row => row.frames)),
      longTasks: stats(rows.flatMap(row => row.longTasks.map(([, ms]) => ms))),
    })),
  }));
}

function viewport(device) {
  const key = device === "desktop" ? "ARCH_DESKTOP" : "ARCH_PHONE";
  const setting = process.env[key] || (device === "desktop" ? "1050x690" : "390x844");
  const [width, height] = setting.split("x").map(Number);
  assert.ok(Number.isInteger(width) && width >= 320 && Number.isInteger(height) && height >= 320, `Invalid ${key}.`);
  return { width, height };
}
function localOrigins() {
  return (process.env.ARCH_ORIGINS || `local=${process.env.PROFILE_ORIGIN || "http://127.0.0.1:5450"}`)
    .split(",").map(item => {
      const [name, address] = item.split("=");
      const url = new URL(address);
      assert.ok(/^[\w-]+$/.test(name) && ["127.0.0.1", "localhost"].includes(url.hostname),
        "Use named loopback sample origins and synthetic saves.");
      return { name, url };
    });
}

async function tracing(cdp, enabled) {
  await cdp.send("Performance.enable");
  if (enabled) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    await cdp.send("Tracing.start", { transferMode: "ReturnAsStream", categories: ["devtools.timeline", "blink.user_timing",
      "input", "latencyInfo", "cc", "gpu", "v8", "disabled-by-default-devtools.timeline.frame", "disabled-by-default-v8.gc"].join(",") });
    await cdp.send("Profiler.start");
  }
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics
    .filter(item => /Duration|^(JSHeap|Nodes|LayoutCount|RecalcStyleCount)/.test(item.name)).map(item => [item.name, item.value]));
  const first = await metrics();
  return async () => {
    const after = await metrics();
    const delta = Object.fromEntries(Object.entries(after).map(([key, value]) => [key, value - (first[key] ?? 0)]));
    if (!enabled) return { delta, profile: null, trace: null };
    const { profile } = await cdp.send("Profiler.stop");
    const completion = new Promise(resolve => cdp.once("Tracing.tracingComplete", resolve));
    await cdp.send("Tracing.end");
    const { stream } = await completion;
    let trace = "";
    for (;;) {
      const chunk = await cdp.send("IO.read", { handle: stream });
      trace += chunk.base64Encoded ? Buffer.from(chunk.data, "base64").toString("utf8") : chunk.data;
      if (chunk.eof) break;
    }
    await cdp.send("IO.close", { handle: stream });
    return { delta, profile, trace };
  };
}

/** A presentation is attributed only when the main commit span contains the verified scene draw
 * and a matching presentation record exists. A compositor trace is distinct from physical display time. */
function summarizeTrace(trace, phases, profile) {
  if (!trace || !profile) return null;
  const entries = JSON.parse(trace).traceEvents;
  const timing = new Map(), pipelines = new Map(), presented = [], garbage = [], raster = [];
  for (const event of entries) {
    if (event.name.startsWith("pc-architecture:")) timing.set(event.name, event.ts);
    if (event.ph === "X" && /^V8\.(?:GCScavenger|GCCompactor|GCFinalizeMC|MajorGC|MinorGC)$/.test(event.name)) garbage.push(event.dur / 1000);
    if (event.name === "RasterTask" && event.ph === "X") raster.push(event.dur / 1000);
    if (!event.id2?.local) continue;
    const key = `${event.pid}:${event.tid}:${event.id2.local}`;
    if (event.name === "PipelineReporter" && event.ph === "b") {
      pipelines.set(key, { accepted: event.args?.frame_reporter?.state === "STATE_PRESENTED_ALL" });
    }
    const frame = pipelines.get(key);
    if (!frame?.accepted) continue;
    if (event.name === "SendBeginMainFrameToCommit") {
      if (event.ph === "b") frame.mainStart = event.ts;
      if (event.ph === "e") frame.mainEnd = event.ts;
    }
    if (event.name === "SubmitCompositorFrameToPresentationCompositorFrame" && event.ph === "e" && frame.mainEnd) {
      presented.push({ ...frame, time: event.ts });
    }
  }
  for (const phase of phases) {
    const input = timing.get(`pc-architecture:${phase.label}:input`);
    if (input === undefined) continue;
    const forDraw = suffix => {
      const draw = timing.get(`pc-architecture:${phase.label}:${suffix}`);
      const hit = presented.find(frame => frame.mainStart <= draw && draw <= frame.mainEnd && frame.time >= draw);
      return hit && { drawToPresentMs: rounded((hit.time - draw) / 1000), inputToPresentMs: rounded((hit.time - input) / 1000) };
    };
    const feedback = forDraw("first-feedback");
    if (feedback) phase.feedbackCompositorMs = feedback.inputToPresentMs;
    phase.compositor = forDraw("outcome-draw");
  }
  const self = new Map();
  const frames = new Map(profile.nodes.map(node => [node.id, node.callFrame]));
  for (const [i, id] of (profile.samples ?? []).entries()) {
    const frame = frames.get(id);
    const key = `${frame.functionName || "anonymous"} ${basename(frame.url)}:${frame.lineNumber + 1}:${frame.columnNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  }
  return { gcSlices: stats(garbage), gcWallMs: rounded(garbage.reduce((sum, value) => sum + value, 0)),
    rasterTasks: stats(raster), matchedPresentations: phases.filter(phase => phase.compositor).length,
    mainSelfMs: [...self].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([label, ms]) => [label, rounded(ms)]) };
}

const processes = async session => (await session.send("SystemInfo.getProcessInfo").catch(() => ({ processInfo: [] }))).processInfo;
const processesDelta = (start, end) => {
  const rows = {};
  for (const next of end) {
    const prev = start.find(before => before.id === next.id && before.type === next.type);
    if (prev) rows[next.type] = (rows[next.type] ?? 0) + (next.cpuTime - prev.cpuTime) * 1000;
  }
  return Object.fromEntries(Object.entries(rows).map(([key, value]) => [key, rounded(value)]));
};

export async function benchmarkInteractions({ fixtures, read, samples }) {
  const devices = choices("ARCH_DEVICES", "desktop,phone", ["desktop", "phone"]);
  const stages = choices("ARCH_TEMPERATURES", "cold", ["cold", "warm"]);
  const simulations = choices("ARCH_SIMULATIONS", "active", ["active", "paused"]);
  const shadows = choices("ARCH_SHADOWS", "default", ["default", "off", "on"]);
  const selectedActions = choices("ARCH_ACTIONS", actions.join(","), actions);
  const fullActionCases = new Set(process.env.ARCH_FULL_ACTIONS_ON?.split(",") ?? []);
  const [adapter] = choices("ARCH_GRAPHICS", "software", ["software", "auto", "hardware"]);
  const [traceMode] = choices("ARCH_TRACE", "off", ["off", "first", "all"]);
  const output = process.env.ARCH_OUTPUT;
  assert.ok(traceMode === "off" || output, "Set ARCH_OUTPUT when writing CDP traces.");
  if (output) await mkdir(output, { recursive: true });
  const idleMs = Number(process.env.ARCH_IDLE_MS || 2200), timeout = Number(process.env.ARCH_TIMEOUT_MS || 180000);
  const progressMs = Number(process.env.ARCH_PROGRESS_MS || 0);
  const sessionMs = Number(process.env.ARCH_SESSION_MS || 0);
  assert.ok(Number.isInteger(idleMs) && idleMs > 0 && Number.isInteger(timeout) && timeout > 0);
  assert.ok(Number.isInteger(progressMs) && progressMs >= 0);
  assert.ok(Number.isInteger(sessionMs) && sessionMs >= 0);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: [...(adapter === "software" ? ["--use-gl=angle", "--use-angle=swiftshader"] : []),
      "--enable-unsafe-swiftshader", "--enable-precise-memory-info"] });
  try {
    const records = [];
    const quota = process.platform === "linux" ? await readFile("/sys/fs/cgroup/cpu.max", "utf8").catch(() => null) : null;
    const host = { platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model ?? null,
      availableCpus: availableParallelism(), cpuQuota: quota?.trim() ?? null };
    const system = await browser.newBrowserCDPSession();
    const hardware = await system.send("SystemInfo.getInfo").then(r => r.gpu.devices).catch(() => null);
    const builds = await Promise.all(localOrigins().map(async item => {
      const [response, index] = await Promise.all([fetch(new URL("/sw.js", item.url)).catch(() => null),
        fetch(new URL("/offline-index.json", item.url)).then(response => response.ok ? response.json() : null).catch(() => null)]);
      const worker = response?.ok ? await response.text() : "";
      return { ...item, release: index?.release ?? null, edition: worker.match(/pixel-civ-shell-[0-9a-f]{16}/)?.[0] ?? null };
    }));
    for (const fixture of fixtures) {
      const original = read(fixture);
      const sites = interactionSites(JSON.parse(original));
      for (const device of devices) for (const temperature of stages) for (const simulation of simulations) {
        const touch = device === "phone", dimensions = viewport(device);
        const speed = simulation === "paused" ? 0 : 1;
        const world = { ...JSON.parse(original), playSpeed: speed };
        const snapshot = JSON.stringify(world);
        const identity = e => [e.id, e.defId, e.gx, e.gz, e.spanX, e.spanZ, e.level, e.variant, e.rotation];
        const layout = world.elements.map(identity);
        for (const shadow of shadows) for (let run = 1; run <= samples; run++) {
          // Rotate build order across repetitions so GPU warm-up is not assigned to one version.
          const offset = (run - 1) % builds.length;
          for (const build of [...builds.slice(offset), ...builds.slice(0, offset)]) {
            const label = [build.name, fixture, device, temperature, simulation, shadow, run].join("-");
            console.error(`Starting ${label} (${layout.length} sites, ${build.edition ?? "development build"}).`);
            const ctx = await browser.newContext({ viewport: dimensions, hasTouch: touch, isMobile: touch,
              deviceScaleFactor: Number(process.env.ARCH_DPR || 1), serviceWorkers: "block" });
            await ctx.addInitScript(installCommitProbe);
            try {
              const page = await ctx.newPage();
              page.setDefaultTimeout(timeout);
              const errors = [];
              page.on("pageerror", error => errors.push(error.message));
              const enter = async () => {
                await seedBenchmarkIsland(page, build.url, snapshot);
                let busy = false;
                const progress = async () => {
                  if (busy) return;
                  busy = true;
                  try {
                    const scene = await page.evaluate(() => {
                      const world = window.__pixelWorld;
                      if (!world) return { ms: performance.now(), loading: true, url: location.pathname };
                      const stat = world.getPerformanceMetrics?.();
                      return { ms: performance.now(), firstFrame: world.firstFrameAnnounced, settled: world.isSceneSettled?.(),
                        expectedSites: world.gameState.elements.length, installed: world.placedEntries.size,
                        dirty: world.dirtyParcelIds?.size, urgent: world.urgentParcelIds?.size, requests: world.parcelRequests?.size,
                        ready: world.parcelRequests && [...world.parcelRequests.values()].filter(r => r.ready).length,
                        pendingState: Boolean(world.pendingSceneState), farmsDirty: world.farmsDirty,
                        paused: world.graphicsPaused, era: world.appearanceEra, terrainVersion: world.gameState.terrainVersion,
                        terrainChunks: world.engineering?.terrainChunks?.size, render: stat?.render ?? world.renderer.info.render,
                        assetCache: stat?.assetCache, sceneSyncMs: stat?.sceneSyncMs };
                    });
                    console.error(JSON.stringify({ startupProgress: label, ...scene, errors }));
                  } catch {
                    // The navigation can discard the old JavaScript realm while progress is sampled.
                  } finally {
                    busy = false;
                  }
                };
                const monitor = progressMs ? setInterval(() => void progress(), progressMs) : null;
                try {
                  await page.goto(new URL("/?noopening&notutorial", build.url).href, { waitUntil: "domcontentloaded" });
                  await page.waitForFunction(n => window.__pixelWorld?.firstFrameAnnounced && window.__pixelWorld.gameState.elements.length === n, layout.length);
                  const ready = await page.evaluate(() => performance.now());
                  if (await page.evaluate(() => typeof window.__pixelWorld.isSceneSettled === "function")) {
                    console.error(`${label} first frame at ${rounded(ready)} ms. Waiting for installed scene art.`);
                    await page.waitForFunction(() => window.__pixelWorld.isSceneSettled());
                  }
                  return { firstFrameObservedMs: rounded(ready), settledObservedMs: rounded(await page.evaluate(() => performance.now())) };
                } catch (error) {
                  if (progressMs) await progress();
                  throw error;
                } finally {
                  clearInterval(monitor);
                }
              };
              if (temperature === "warm") await enter();
              const startup = await enter();
              const actual = await page.evaluate(() => ({ speed: window.__pixelWorld.gameState.playSpeed,
                layout: window.__pixelWorld.gameState.elements.map(e => [e.id, e.defId, e.gx, e.gz, e.spanX, e.spanZ, e.level, e.variant, e.rotation]) }));
              assert.deepEqual(actual.layout, layout, "The compiled build must load the exact saved layout.");
              assert.equal(actual.speed, speed, "Simulation speed differs from the fixture axis.");
              if (shadow !== "default") {
                await page.evaluate(on => {
                  const w = window.__pixelWorld, sun = w.sunLight;
                  w.renderer.shadowMap.enabled = on;
                  sun.castShadow = on;
                  if (on) {
                    sun.shadow.mapSize.set(2048, 2048);
                    Object.assign(sun.shadow.camera, { left: -135, right: 135, top: 135, bottom: -135, near: 15, far: 340 });
                    sun.shadow.camera.updateProjectionMatrix();
                    sun.shadow.bias = -.0005;
                  }
                  w.renderer.shadowMap.needsUpdate = on;
                }, shadow === "on");
              }
              const capture = traceMode === "all" || (traceMode === "first" && run === 1);
              await page.evaluate(installInteractionProbe, { mark: capture, gpuTimers: process.env.ARCH_GPU_TIMERS === "1", tileSize: TILE_SIZE });
              const graphics = await page.evaluate(() => window.__architectureProbe.graphics);
              if (adapter === "hardware") assert.ok(!/swiftshader|llvmpipe|software/i.test(graphics.adapter), "Hardware was requested, but Chrome reported a software renderer.");
              const cdp = await ctx.newCDPSession(page);
              const taskStart = await processes(system);
              const endTrace = await tracing(cdp, capture);
              const phases = [];
              const measure = async (label, expected, config, operation) => {
                await page.evaluate(spec => window.__architectureProbe.arm(spec), { label, expected, triggers: [], ...config });
                try {
                  await operation();
                  if (expected.kind !== "idle") {
                    await page.waitForFunction(() => window.__architectureProbe.rendered());
                    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
                  }
                } finally {
                  const sample = await page.evaluate(() => window.__architectureProbe.finish());
                  phases.push(sample);
                }
              };
              let error = null;
              const runActions = fullActionCases.has(`${build.name}/${fixture}`) ? actions : selectedActions;
              try { await exerciseInteractions(page, cdp, { touch, sites, selectedActions: runActions, measure, idleMs, sessionMs }); }
              catch (failure) { error = failure; }
              const taskEnd = await processes(system);
              const timed = await endTrace();
              const traceReport = summarizeTrace(timed.trace, phases, timed.profile);
              const result = { engine: "interaction", status: error || errors.length ? "fail" : "pass", build: build.name,
                origin: build.url.origin, edition: build.edition, release: build.release, fixture, sites: layout.length, fixtureSha256: sha(original),
                layoutSha256: sha(JSON.stringify(layout)), run, dimensions, device, temperature, simulation, shadow, startup,
                browser: browser.version(), host, graphics, hardware, actionSites: sites, cdpMetrics: timed.delta,
                browserProcessCpuMs: processesDelta(taskStart, taskEnd), trace: traceReport,
                phases: phases.map(phaseLatency), errors: [...errors, ...(error ? [error.message] : [])] };
              records.push({ report: result, phases });
              console.log(JSON.stringify(result));
              if (output) {
                await writeFile(join(output, label + ".json"), JSON.stringify({ ...result, samples: phases }, null, 2) + "\n");
                if (timed.trace) await writeFile(join(output, label + ".trace.json"), timed.trace);
                if (timed.profile) await writeFile(join(output, label + ".cpuprofile"), JSON.stringify(timed.profile));
                if (error) await page.screenshot({ path: join(output, label + ".failure.png") }).catch(() => {});
              }
              if (error) throw error;
              assert.deepEqual(errors, []);
            } finally {
              await ctx.close();
            }
          }
        }
      }
    }
    const summary = { engine: "interaction-summary", cases: summarizeInteractionSamples(records) };
    console.log(JSON.stringify(summary));
    if (output) await writeFile(join(output, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}
