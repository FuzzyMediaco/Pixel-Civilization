// Ten land formations, made the way a new player would: real UI, real touch gestures on a phone.
import { open } from "./h.mjs";
import fs from "node:fs";
const [port = "4303", tag = "before", only = ""] = process.argv.slice(2);
const OUT = `.sculpt-check/${tag}`; fs.mkdirSync(OUT, { recursive: true });
const C = [195, 370];
const stats = (t) => t.ev(() => {
  const s = window.__pixelWorld.gameState, inf = s.infrastructure ?? {};
  let maxY = -99, minY = 99, maxAt = null, minAt = null, water = 0, cols = 0; const mats = {};
  for (const [k, p] of Object.entries(inf.voxels ?? {})) {
    const [gx, gz] = k.split(",").map(Number);
    for (const [i, c] of Object.entries(p.cols)) {
      cols++; mats[c.m] = (mats[c.m] ?? 0) + 1;
      const vx = gx * 16 + (i % 16), vz = gz * 16 + Math.floor(i / 16);
      if (c.y > maxY) { maxY = c.y; maxAt = [vx, vz]; }
      if (c.y < minY) { minY = c.y; minAt = [vx, vz]; }
      if (c.w && c.w !== "dry") water++;
    }
  }
  return { maxY, maxAt, minY, minAt, water, cols, mats, tiles: Object.keys(inf.voxels ?? {}).length, undo: inf.undo?.length ?? 0, long: window.__long ?? 0, longMax: window.__longMax ?? 0 };
});
const size = (t, m) => t.press(new RegExp(`^Brush ${m} metres$`));
const tool = (t, name) => t.press(new RegExp(`^${name}$`));
const shape = async (t, name) => { await tool(t, "Shapes"); await tool(t, name); };
const water = async (t, name) => { await tool(t, "Water"); await tool(t, name); };
const hold = (t, p, ms) => t.touchPath([p], { holdMs: ms });
const drag = (t, pts, ms = 1400) => t.touchPath(pts, { stepMs: Math.max(8, ms / pts.length) });
const curve = (pts, n = 40) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); out.push(pts.at(-1)); return out; };
const circle = (c, r, turns = 1, n = 48) => Array.from({ length: n * turns + 1 }, (_, i) => [c[0] + Math.cos(i / n * 6.283) * r, c[1] + Math.sin(i / n * 6.283) * r * 0.6]);

const FORMS = {
  "01-hill": { name: "Rolling hill", how: "Raise · M · hold a finger still for 3 seconds", run: async (t) => { await tool(t, "Raise"); await hold(t, C, 3000); } },
  "02-mountain": { name: "Mountain peak", how: "Shapes → Mountain · L · one tap", dist: 110, run: async (t) => { await shape(t, "Mountain"); await size(t, 16); await t.tap(...C); } },
  "03-ridge": { name: "Mountain ridge", how: "Shapes → Mountain · M · one slow drag", dist: 110, run: async (t) => { await shape(t, "Mountain"); await drag(t, t.line([70, 300], [320, 440], 60), 2200); } },
  "04-valley": { name: "Valley", how: "Shapes → Valley · M · one drag", run: async (t) => { await shape(t, "Valley"); await drag(t, t.line([60, 300], [330, 440], 60), 2000); } },
  "05-canyon": { name: "Winding canyon", how: "Shapes → Canyon · M · one S-shaped drag", dist: 110, run: async (t) => { await shape(t, "Canyon"); await drag(t, curve([[70, 260], [250, 310], [140, 400], [320, 470]]), 2600); } },
  "06-plateau": { name: "Plateau", how: "Raise · L · hold 3 s, then Flatten · M · scrub the top", dist: 110, run: async (t) => { await tool(t, "Raise"); await size(t, 16); await hold(t, C, 3000); await tool(t, "Flatten"); await size(t, 8); await drag(t, [C, ...circle(C, 22, 2)], 2600); } },
  "07-terraces": { name: "Terraced hillside", how: "Raise · L · hold 3 s, then Shapes → Terrace · M · scrub across", dist: 110, run: async (t) => { await tool(t, "Raise"); await size(t, 16); await hold(t, C, 3000); await shape(t, "Terrace"); await size(t, 8); await drag(t, curve([[150, 340], [240, 340], [240, 370], [150, 370], [150, 400], [240, 400]], 20), 2600); } },
  "08-lake-island": { name: "Lake with an island", how: "Water → Lake · L · one tap, then Raise · S · hold 3 s in the middle", dist: 110, run: async (t) => { await water(t, "Lake"); await size(t, 16); await t.tap(...C); await tool(t, "Raise"); await size(t, 4); await hold(t, C, 3000); } },
  "09-river": { name: "Winding river", how: "Water → River · S · one winding drag", dist: 110, run: async (t) => { await water(t, "River"); await size(t, 4); await drag(t, curve([[60, 250], [200, 290], [130, 370], [290, 410], [330, 480]]), 3000); } },
  "10-coast": { name: "Peninsula and inlet", how: "Shapes → Coast · M · drag from the shore out to sea, then Water → Inlet · M · drag from the sea inland", dist: 110, at: [30, 0], run: async (t) => {
    // Both drags are given in map columns and turned into screen points, so they cross the shoreline whatever the view.
    const scr = (pts, y) => t.ev(([pts, y]) => { const w = window.__pixelWorld, v = w.target.clone(), r = w.canvas.getBoundingClientRect(); return pts.map(([vx, vz]) => { v.set((vx + 0.5) * 0.25, y, (vz + 0.5) * 0.25).project(w.camera); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }); }, [pts, y]);
    const cols = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    await shape(t, "Coast"); await drag(t, await scr(cols([452, -40], [560, -28]), -0.3), 1800);
    await water(t, "Inlet"); await drag(t, await scr(cols([530, 46], [415, 34]), -0.3), 1800);
  } },
};
const report = {};
for (const [id, f] of Object.entries(FORMS)) {
  if (only && !id.includes(only)) continue;
  const t = await open({ port: +port });
  await t.ev(() => { window.__long = 0; window.__longMax = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__long += e.duration; window.__longMax = Math.max(window.__longMax, e.duration); } }).observe({ entryTypes: ["longtask"] }); });
  const [gx, gz] = f.at ?? [-12, 0];
  await t.focus(gx, gz, f.dist ?? 68);
  await t.press(/^Sculpt \(S\)$/);
  let err = "";
  const t0 = Date.now();
  try { await f.run(t); } catch (e) { err = String(e.message ?? e).slice(0, 200); }
  await t.page.waitForTimeout(900);
  await t.shot(`${OUT}/${id}.png`);
  const st = await stats(t);
  // A second look from lower and closer, UI closed, to judge the shape itself.
  await t.press(/^Done sculpting$/).catch(() => {});
  await t.ev(([gx, gz, d]) => { const w = window.__pixelWorld; const v = w.getCameraView(); w.restoreCameraView({ ...v, radius: d * 0.72, phi: 1.12, theta: v.theta + 0.5 }); }, [gx, gz, f.dist ?? 68]);
  await t.page.waitForTimeout(1500);
  await t.shot(`${OUT}/${id}-side.png`);
  report[id] = { name: f.name, how: f.how, ms: Date.now() - t0, err, errs: t.errs.slice(0, 3), ...st };
  console.log(id, JSON.stringify(report[id]));
  await t.browser.close();
}
fs.writeFileSync(`${OUT}/report${only ? "-" + only : ""}.json`, JSON.stringify(report, null, 1));
if (!Object.keys(report).length || Object.values(report).some(result => result.err || result.errs.length)) {
  process.exitCode = 1;
}
