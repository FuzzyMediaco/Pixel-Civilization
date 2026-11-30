// Things that must never glitch: two-finger pan, taps, undo and redo, Real mode money and locks, mouse dragging.
import { open } from "./h.mjs";
const port = +(process.argv[2] ?? 4303);
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass, detail }); console.log(pass ? "PASS" : "FAIL", name, detail); };
const snap = (t) => t.ev(() => {
  const world = window.__pixelWorld, state = world.gameState, infrastructure = state.infrastructure ?? {};
  let cols = 0, maxY = 0, spans = 0, strata = 0;
  for (const patch of Object.values(infrastructure.voxels ?? {})) {
    for (const column of Object.values(patch.cols)) {
      cols++;
      maxY = Math.max(maxY, column.y);
      if (column.o) spans++;
      if (column.s) strata++;
    }
  }
  return { islandId: state.islandId, cols, maxY, spans, strata, undo: infrastructure.undo?.length ?? 0,
    redo: infrastructure.redo?.length ?? 0, money: state.money, preview: !!world.sculptSession, view: world.getCameraView() };
});
const unchangedGround = (a, b) => b.cols === a.cols && b.undo === a.undo && b.money === a.money && !b.preview;

{ // God mode, touch
  const t = await open({ port, W: Number(process.env.SCULPT_CHECK_WIDTH ?? 390), H: Number(process.env.SCULPT_CHECK_HEIGHT ?? 844) });
  try {
    const cdp = await t.page.context().newCDPSession(t.page);
    await t.focus(-12, 0, 68);
    await t.press(/^Sculpt \(S\)$/);
    const a = await snap(t);
    // Two fingers land 30 ms apart and drag together: that is a pan, never a brush stroke.
    const two = (pts) => pts.map((p, i) => ({ x: p[0], y: p[1], id: 50 + i, radiusX: 8, radiusY: 8, force: 1 }));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[150, 300]]) });
    await t.page.waitForTimeout(30);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[150, 300], [240, 320]]) });
    for (let k = 1; k <= 12; k++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two([[150 + k * 6, 300 + k * 5], [240 + k * 6, 320 + k * 5]]) }); await t.page.waitForTimeout(25); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await t.page.waitForTimeout(500);
    const b = await snap(t);
    ok("two-finger pan with Sculpt armed changes no ground", b.cols === a.cols && b.undo === a.undo, `columns ${a.cols}→${b.cols}`);
    ok("two-finger pan moves the map", Math.hypot(b.view.target[0] - a.view.target[0], b.view.target[2] - a.view.target[2]) > 0.5);
    // A second finger must hand control to the camera even after the brush preview has been visible.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[190, 340]]) });
    await t.page.waitForFunction(() => !!window.__pixelWorld.sculptSession);
    await t.page.waitForTimeout(450);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[190, 340], [260, 360]]) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two([[157, 330], [286, 380]]) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await t.page.waitForTimeout(600);
    const c = await snap(t);
    ok("a pinch after the preview cancels the entire stroke", unchangedGround(b, c), `columns ${b.cols}→${c.cols}`);
    ok("the late pinch hands control to camera zoom", Math.abs(c.view.radius - b.view.radius) > 0.5);

    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[195, 330]]) });
    await t.page.waitForFunction(() => !!window.__pixelWorld.sculptSession);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    ok("an OS touch cancellation discards the preview", unchangedGround(c, await snap(t)));

    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[195, 330]]) });
    await t.page.waitForFunction(() => !!window.__pixelWorld.sculptSession);
    await t.page.keyboard.press("Escape");
    await t.page.getByRole("toolbar", { name: "Sculpt" }).waitFor({ state: "hidden" });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    ok("leaving Sculpt discards a held edit", unchangedGround(c, await snap(t)));
    await t.press(/^Sculpt \(S\)$/);
    await t.focus(-12, 0, 68);
    // A quick tap with Raise nudges the ground.
    await t.tap(195, 330);
    await t.page.waitForTimeout(600);
    const d = await snap(t);
    ok("a quick tap with Raise changes the ground", d.cols > c.cols && d.undo === c.undo + 1, `max ${d.maxY} m`);
    // Hold builds more.
    await t.touchPath([[195, 330]], { holdMs: 2000 });
    await t.page.waitForTimeout(600);
    const e = await snap(t);
    ok("holding Raise builds a hill", e.maxY >= 1.5 && e.undo === d.undo + 1, `max ${e.maxY} m`);
    await t.press(/^Undo$/); await t.page.waitForTimeout(700);
    const f = await snap(t);
    ok("Undo takes back the whole stroke", f.maxY === d.maxY && f.redo === 1, `max ${f.maxY} m`);
    await t.press(/^Redo$/); await t.page.waitForTimeout(700);
    const g = await snap(t);
    ok("Redo brings it back", g.maxY === e.maxY, `max ${g.maxY} m`);
    // One tap of Mountain.
    await t.press(/^Shapes$/); await t.press(/^Mountain$/);
    await t.tap(110, 420); await t.page.waitForTimeout(900);
    const h = await snap(t);
    ok("one tap of Mountain makes a peak", h.maxY >= 4, `max ${h.maxY} m`);
    // Every tool in both drawers is on screen (nothing scrolled out of reach).
    for (const [drawer, names] of [["Shapes", ["Mountain", "Hill", "Valley", "Canyon", "Cliff", "Terrace", "Arch", "Roughen", "Coast"]], ["Water", ["Pond", "Lake", "River", "Canal", "Inlet", "Spring"]]]) {
      await t.press(new RegExp(`^${drawer}$`));
      const off = [];
      for (const n of names) { const box = await t.page.getByRole("button", { name: new RegExp(`^${n}$`) }).first().boundingBox(); if (!box || box.x < 0 || box.x + box.width > t.W || box.y < 0) off.push(n); }
      ok(`every ${drawer} tool is on screen`, off.length === 0, off.join(","));
      await t.press(new RegExp(`^${drawer}$`));
    }

    await t.press(/^Shapes$/); await t.press(/^Arch$/);
    await t.touchPath(t.line([132, 365], [245, 371], 12), { holdMs: 130 });
    const arch = await snap(t);
    ok("an Arch drag creates raised rock and strata", arch.spans > 0 && arch.strata > 0 && arch.undo === h.undo + 1,
      `${arch.spans} spans, ${arch.strata} layered columns`);
    const durableArch = () => t.ev(async (expected) => {
      const request = indexedDB.open("pixel-civilization-player-data", 1);
      const db = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        const query = db.transaction("saves").objectStore("saves").get(["guest", "pixel_civ_save_v1_god"]);
        const row = await new Promise((resolve, reject) => {
          query.onsuccess = () => resolve(query.result);
          query.onerror = () => reject(query.error);
        });
        if (!row) return false;
        const saved = JSON.parse(row.data);
        const columns = Object.values(saved.infrastructure?.voxels ?? {}).flatMap(patch => Object.values(patch.cols));
        return saved.islandId === expected.islandId
          && saved.infrastructure?.undo.length === expected.undo
          && columns.length === expected.cols
          && columns.filter(column => column.o).length === expected.spans
          && columns.filter(column => column.s).length === expected.strata;
      } finally {
        db.close();
      }
    }, arch);
    const deadline = Date.now() + 15000;
    // Playwright treats an async waitForFunction predicate's Promise as immediately truthy.
    while (!(await durableArch())) {
      if (Date.now() >= deadline) throw new Error("The complete Sculpt edit did not reach device storage");
      await t.page.waitForTimeout(120);
    }
    await t.page.reload();
    await t.page.waitForFunction(() => !!window.__pixelWorld?.firstFrameAnnounced);
    const reloaded = await snap(t);
    ok("device autosave and page reload preserve the arch and strata", reloaded.islandId === arch.islandId
      && reloaded.cols === arch.cols && reloaded.undo === arch.undo
      && reloaded.spans === arch.spans && reloaded.strata === arch.strata, `${reloaded.spans} spans, ${reloaded.strata} layered columns`);
    ok("no errors in the page (God mode)", t.errs.length === 0, t.errs.slice(0, 2).join(" | "));
  } finally { await t.browser.close(); }
}
{ // Real mode, Stage 1: small Raise works and costs money; Mountain is locked with a clear message.
  const t = await open({ port, query: "realtest" });
  await t.focus(-12, 0, 68);
  const nav = t.page.getByRole("button", { name: /^Sculpt \(S\)$/ });
  if (!(await nav.count())) { ok("Sculpt is in the nav at Stage 1 (Real mode)", false, "no Sculpt button"); }
  else {
    await t.press(/^Sculpt \(S\)$/);
    const a = await snap(t);
    await t.touchPath([[195, 330]], { holdMs: 1200 });
    await t.page.waitForTimeout(700);
    const b = await snap(t);
    ok("Real mode: small Raise works at Stage 1", b.cols > a.cols, `max ${b.maxY} m`);
    ok("Real mode: sculpting costs money", b.money < a.money, `$${a.money} → $${b.money}`);
    await t.press(/^Shapes/);
    await t.press(/^Mountain, locked$/);
    await t.page.waitForTimeout(300);
    const note = await t.page.locator(".ui-sb-hint").first().textContent().catch(() => "");
    ok("Real mode: a locked tool says when it unlocks", /Stage/.test(note ?? ""), note ?? "");
  }
  ok("no errors in the page (Real mode)", t.errs.length === 0, t.errs.slice(0, 2).join(" | "));
  await t.browser.close();
}
{ // Desktop mouse
  const t = await open({ port, W: 1280, H: 800, touch: false });
  await t.page.getByRole("button", { name: /^Sculpt \(S\)$/ }).click();
  const a = await snap(t);
  await t.page.mouse.move(600, 380); await t.page.mouse.down();
  for (let i = 0; i <= 20; i++) { await t.page.mouse.move(600 + i * 6, 380 + i * 2); await t.page.waitForTimeout(40); }
  await t.page.mouse.up(); await t.page.waitForTimeout(700);
  const b = await snap(t);
  ok("desktop: dragging the mouse sculpts", b.cols > a.cols && b.undo === a.undo + 1, `max ${b.maxY} m`);
  ok("no errors in the page (desktop)", t.errs.length === 0, t.errs.slice(0, 2).join(" | "));
  await t.browser.close();
}
const fails = results.filter((r) => !r.pass);
console.log(`\n${results.length - fails.length}/${results.length} passed`);
(await import("node:fs")).writeFileSync(".sculpt-check/robust.json", JSON.stringify(results, null, 1));
if (fails.length) process.exitCode = 1;
