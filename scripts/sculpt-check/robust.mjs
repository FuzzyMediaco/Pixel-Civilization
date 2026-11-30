// Things that must never glitch: two-finger pan, taps, undo and redo, Real mode money and locks, mouse dragging.
import { open } from "./h.mjs";
const port = +(process.argv[2] ?? 4303);
const results = [];
const ok = (name, pass, detail = "") => { results.push({ name, pass, detail }); console.log(pass ? "PASS" : "FAIL", name, detail); };
const snap = (t) => t.ev(() => { const s = window.__pixelWorld.gameState, i = s.infrastructure ?? {}; let cols = 0, maxY = 0; for (const p of Object.values(i.voxels ?? {})) for (const c of Object.values(p.cols)) { cols++; if (c.y > maxY) maxY = c.y; } return { cols, maxY, undo: i.undo?.length ?? 0, redo: i.redo?.length ?? 0, money: s.money, view: window.__pixelWorld.getCameraView() }; });

{ // God mode, touch
  const t = await open({ port });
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
  // A second finger arriving just after the first started sculpting takes the stroke back.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[190, 340]]) });
  await t.page.waitForTimeout(200);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two([[190, 340], [260, 360]]) });
  await t.page.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await t.page.waitForTimeout(600);
  const c = await snap(t);
  ok("a pinch that starts a moment late does not leave a mark", c.cols === b.cols && c.undo === b.undo, `columns ${b.cols}→${c.cols}`);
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
  ok("no errors in the page (God mode)", t.errs.length === 0, t.errs.slice(0, 2).join(" | "));
  await t.browser.close();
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
