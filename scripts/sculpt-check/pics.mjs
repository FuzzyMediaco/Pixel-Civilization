// The twelve landforms from the reference picture, each built in the real app with real touches.
import fs from "node:fs";
import { startScene, line, poly } from "./scene.mjs";
const [port = "4303", tag = "pics", only = ""] = process.argv.slice(2);
const OUT = `.sculpt-check/${tag}`; fs.mkdirSync(OUT, { recursive: true });
const C = [-200, 0];
const rows = (x0, x1, zs) => poly(zs.flatMap((z, i) => (i % 2 ? [[x1, z], [x0, z]] : [[x0, z], [x1, z]])), 14);
const S = {
  "01-mountain": { name: "Mountain", dist: 112, view: { look: [-200, -2, 5], phi: 1.16, radius: 96, theta: 0.3 }, steps: [
    { tool: "Mountain", size: 16, strength: "strong", pts: poly([[-250, 10], [-215, -18], [-180, 8], [-150, -12]], 14), seconds: 2.4 }],
    how: "Shapes → Mountain · L · Strong · one zig-zag drag" },
  "02-hill": { name: "Hill", dist: 120, view: { look: [-200, 0, 3], phi: 1.16, radius: 82, theta: 0.8 }, steps: [
    { tool: "Hill", size: 32, strength: "strong", pts: [C] }],
    how: "Shapes → Hill · XL · Strong · one tap" },
  "03-plain": { name: "Plain", dist: 130, view: { look: [-200, 0, 0], phi: 1.08, radius: 92, theta: 0.8 }, steps: [
    { tool: "Raise", size: 16, strength: "medium", pts: [[-230, -15]], seconds: 1.4 },
    { tool: "Raise", pts: [[-170, 20]], seconds: 1.1 },
    { tool: "Lower", pts: [[-200, 34]], seconds: 0.9 },
    { tool: "Flatten", size: 32, strength: "strong", pts: [[-292, -52], ...rows(-292, -108, [-52, -18, 18, 52])], seconds: 5 }],
    how: "Rough ground (two Raise holds and a Lower), then Flatten · XL · Strong · scrub across it" },
  "04-plateau": { name: "Plateau", dist: 100, view: { look: [-200, 0, 3], phi: 1.17, radius: 60, theta: 0.75 }, steps: [
    { tool: "Cliff", size: 16, strength: "strong", pts: line([-216, 0], [-184, 0], 16), seconds: 1.2 }],
    how: "Shapes → Cliff · L · Strong · one short drag" },
  "05-valley": { name: "Valley", dist: 128, view: { look: [-200, 0, 2], phi: 1.1, radius: 88, theta: 1.5 }, steps: [
    { tool: "Hill", size: 32, strength: "strong", pts: line([-268, -62], [-132, -50], 30), seconds: 2 },
    { tool: "Hill", pts: line([-268, 52], [-132, 64], 30), seconds: 2 },
    { tool: "River", size: 4, pts: poly([[-285, -4], [-245, 8], [-208, -5], [-166, 9], [-115, 1]], 16), seconds: 3 }],
    how: "Shapes → Hill · XL · Strong · two drags side by side, then Water → River · S · a winding drag between them" },
  "06-canyon": { name: "Canyon", dist: 122, view: { look: [-204, -4, -5], phi: 0.9, radius: 84, theta: 1.62 }, steps: [
    { tool: "Canyon", size: 16, strength: "strong", overhead: true, pts: poly([[-272, -30], [-226, -6], [-180, -18], [-130, 22]], 16), seconds: 3 },
    { tool: "River", size: 4, depth: "Shallow", overhead: true, ground: true, pts: poly([[-266, -27], [-226, -6], [-180, -18], [-136, 18]], 16), seconds: 3 }],
    how: "From overhead, draw a winding Canyon · L · Strong. Switch to River · S · Shallow and trace the visible canyon floor." },
  "07-desert": { name: "Desert", dist: 132, view: { look: [-200, 0, 2], phi: 1.14, radius: 92, theta: 0.9 }, steps: [
    { tool: "Paint", size: 32, material: "Sand", pts: rows(-288, -112, [-66, -22, 22, 66]), seconds: 4 },
    { tool: "Hill", size: 32, strength: "medium", pts: rows(-262, -138, [-40, 0, 40]), seconds: 3 }],
    how: "Paint · Sand · XL · scrub an area, then Shapes → Hill · XL · scrub over the sand (hills on sand come out as dunes)" },
  "08-cliff": { name: "Cliff", at: [29, 0], dist: 122, view: { look: [468, -6, 2], phi: 1.2, radius: 78, theta: 1.35 }, steps: [
    { tool: "Cliff", size: 16, strength: "strong", pts: poly([[438, -84], [457, -30], [467, 28], [470, 72]], 16), seconds: 3 }],
    how: "Shapes → Cliff · L · Strong · one drag along the shore" },
  "09-island": { name: "Island", at: [40, 0], dist: 104, view: { look: [640, 0, 0], phi: 1.1, radius: 66, theta: 0.8 }, steps: [
    { tool: "Coast", size: 16, y: -0.6, pts: line([626, -6], [654, 6], 12), seconds: 1.2 },
    { tool: "Hill", size: 8, strength: "strong", pts: [[640, 0]] }],
    how: "Out at sea: Shapes → Coast · L · one short drag, then Shapes → Hill · M · Strong · one tap on top" },
  "10-peninsula": { name: "Peninsula", at: [33, 0], dist: 136, view: { look: [548, 0, 0], phi: 1.0, radius: 112, theta: 0.35 }, steps: [
    { tool: "Coast", size: 8, y: -0.4, pts: poly([[452, -8], [500, 12], [545, -14], [590, 8], [622, -4]], 14), seconds: 3 },
    { tool: "Coast", size: 16, y: -0.6, pts: [[626, -2]] },
    { tool: "Hill", size: 4, strength: "strong", pts: [[500, 10]] }, { tool: "Hill", pts: [[545, -12]] }, { tool: "Hill", size: 8, pts: [[626, -2]] }],
    how: "Shapes → Coast · M · a wavy drag from the shore out to sea, a Coast · L tap at the tip, then three Hill taps" },
  "11-beach": { name: "Beach", at: [29, 0], dist: 128, view: { look: [470, 0, 0], phi: 1.12, radius: 84, theta: 1.25 }, steps: [
    { tool: "Paint", size: 32, material: "Sand", pts: poly([[410, -84], [432, -30], [442, 28], [444, 78]], 16), seconds: 3 },
    { tool: "Inlet", size: 16, depth: "Shallow", y: -0.6, pts: poly([[486, -62], [462, -22], [464, 30], [488, 70]], 16), seconds: 3 }],
    how: "Paint · Sand · XL · one drag along the shore, then Water → Inlet · L · Shallow · one curved drag at the water's edge" },
  "12-arch": { name: "Natural arch", dist: 96, view: { look: [-200, 0, 4], phi: 1.3, radius: 50, theta: 0.22 }, steps: [
    { tool: "Paint", size: 32, material: "Sand", pts: [C] },
    { tool: "Arch", size: 8, strength: "medium", pts: line([-232, 6], [-168, -6], 20), seconds: 1.5 }],
    how: "Paint · Sand · XL · one tap, then Shapes → Arch · M · drag from one foot to the other" },
};
const report = {};
for (const [id, sc] of Object.entries(S)) {
  if (only && !id.includes(only)) continue;
  const t = await startScene({ port: +port, at: sc.at ?? [-12, 0], dist: sc.dist });
  const t0 = Date.now(); let err = "";
  try { for (const step of sc.steps) await t.gesture(step); } catch (e) { err = String(e.message ?? e).slice(0, 300); }
  await t.finish(`${OUT}/${id}.png`, sc.view);
  const info = await t.ev(() => { const s = window.__pixelWorld.gameState.infrastructure ?? {}; let maxY = -99, minY = 99, spans = 0; for (const p of Object.values(s.voxels ?? {})) for (const c of Object.values(p.cols)) { if (c.y > maxY) maxY = c.y; if (c.y < minY) minY = c.y; if (c.o) spans++; } return { maxY, minY, spans, tiles: Object.keys(s.voxels ?? {}).length, undo: s.undo?.length ?? 0 }; });
  report[id] = { name: sc.name, how: sc.how, ms: Date.now() - t0, err, errs: t.errs.slice(0, 3), ...info };
  console.log(id, JSON.stringify(report[id]));
  await t.browser.close();
}
fs.writeFileSync(`${OUT}/report${only ? "-" + only : ""}.json`, JSON.stringify(report, null, 1));
if (!Object.keys(report).length || Object.values(report).some(result => result.err || result.errs.length || !result.undo)) {
  process.exitCode = 1;
}
