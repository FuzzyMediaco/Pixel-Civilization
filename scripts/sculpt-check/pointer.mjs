import assert from "node:assert/strict";
import { open } from "./h.mjs";

const t = await open({ port: Number(process.argv[2] ?? 4303) });
const cdp = await t.page.context().newCDPSession(t.page);
const touch = (type, points = []) => cdp.send("Input.dispatchTouchEvent", {
  type, touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })),
});

try {
  await t.focus(-12, 0, 34);
  await t.press(/^Sculpt \(S\)$/);
  await t.ev(() => {
    const trace = window.sculptFrameTrace = { running: true, intervals: [] };
    let last;
    const next = now => {
      if (!trace.running) return;
      if (last !== undefined) trace.intervals.push(now - last);
      last = now;
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  const errors = [];
  const hit = async (x, y) => {
    await t.page.waitForFunction(([x, y]) => {
      const world = window.__pixelWorld;
      const pointer = world?.sculptPointer;
      return world?.brushRing?.visible && pointer && Math.hypot(pointer.x - x, pointer.y - y) < 1;
    }, [x, y]);
    const sample = await t.ev(() => {
      const world = window.__pixelWorld, { x, y } = world.sculptPointer;
      const ring = world.brushRing.position.clone().project(world.camera);
      const bounds = world.canvas.getBoundingClientRect();
      const sx = bounds.left + (ring.x + 1) * bounds.width / 2;
      const sy = bounds.top + (1 - ring.y) * bounds.height / 2;
      return { error: Math.hypot(x - sx, y - sy), elevation: world.brushRing.position.y,
        last: world.liveGesture?.last, undo: world.gameState.infrastructure?.undo.length ?? 0 };
    });
    errors.push(sample.error);
    return sample;
  };
  await touch("touchStart", [[183, 327]]);
  assert.ok((await hit(183, 327)).error < 0.1, "first contact should show the footprint");
  await touch("touchMove", [[186, 330]]);
  assert.ok((await hit(186, 330)).error < 0.1, "small movement during the touch delay should show");
  await t.page.waitForFunction(() => !!window.__pixelWorld.sculptSession);
  const before = await hit(186, 330);
  await t.page.waitForTimeout(900);
  const raised = await hit(186, 330);
  assert.ok(raised.elevation > before.elevation && raised.error < 0.1);
  assert.deepEqual(raised.last, before.last, "holding still keeps the earth brush on one voxel");
  for (const [x, y] of [[192, 349], [222, 354], [265, 420], [205, 435]]) {
    await touch("touchMove", [[x, y]]);
    assert.ok((await hit(x, y)).error < 0.1, "the footprint should reproject over live terrain");
  }
  await touch("touchStart", [[205, 435], [266, 481]]);
  await touch("touchEnd");
  assert.equal(await t.ev(() => window.__pixelWorld.gameState.infrastructure?.undo.length ?? 0), before.undo);
  assert.equal(await t.ev(() => window.__pixelWorld.brushRing.visible), false);
  const trace = await t.ev(() => {
    const frames = window.sculptFrameTrace;
    frames.running = false;
    return { intervals: frames.intervals, softwareGL: window.__pixelWorld.isSoftwareGl === true };
  });
  const frames = trace.intervals.sort((a, b) => a - b);
  console.log(JSON.stringify({ samples: errors.length, maxAlignmentErrorPx: Math.max(...errors),
    viewport: [t.W, t.H], softwareGL: trace.softwareGL, frames: frames.length,
    medianFrameIntervalMs: frames[Math.floor(frames.length / 2)],
    p95FrameIntervalMs: frames[Math.floor((frames.length - 1) * 0.95)],
    maxFrameIntervalMs: frames.at(-1) }));
  console.log("PASS exact 3D cursor, sub-threshold motion, stationary live projection, and pinch cancellation");

  assert.deepEqual(t.errs, []);
} finally {
  await t.browser.close();
}
