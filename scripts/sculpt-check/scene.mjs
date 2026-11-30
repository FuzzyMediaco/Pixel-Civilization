// Build a scene in the real app from a list of brush gestures given in map columns, using real touches on the real UI.
import { open } from "./h.mjs";
export async function startScene({ port = 4303, at = [-12, 0], dist = 110, query = "godtest" } = {}) {
  const t = await open({ port, query });
  await t.focus(at[0], at[1], dist);
  await t.press(/^Sculpt \(S\)$/);
  const state = { tool: "Raise", size: 8, strength: "medium" };
  // Where a map column lands on the screen right now.
  t.screen = (pts, y = 0) => t.ev(([pts, y]) => {
    const w = window.__pixelWorld, v = w.target.clone(), r = w.canvas.getBoundingClientRect();
    return pts.map(([vx, vz], i) => { v.set((vx + 0.5) * 0.25, Array.isArray(y) ? y[i] : y, (vz + 0.5) * 0.25).project(w.camera); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; });
  }, [pts, y]);
  const GROUP = { Mountain: "Shapes", Hill: "Shapes", Valley: "Shapes", Canyon: "Shapes", Cliff: "Shapes", Terrace: "Shapes", Arch: "Shapes", Roughen: "Shapes", Coast: "Shapes", Pond: "Water", Lake: "Water", River: "Water", Canal: "Water", Inlet: "Water", Spring: "Water" };
  t.pick = async ({ tool, size, strength, material, depth }) => {
    if (tool && tool !== state.tool) {
      if (GROUP[tool]) await t.press(new RegExp(`^${GROUP[tool]}$`));
      await t.press(new RegExp(`^${tool}$`));
      state.tool = tool;
    }
    if (size && size !== state.size) { await t.press(new RegExp(`^Brush ${size} metres$`)); state.size = size; }
    if (strength) for (let k = 0; k < 3; k++) {
      const label = await t.page.getByRole("button", { name: /^Strength / }).first().getAttribute("aria-label");
      if (label === "Strength " + strength) break;
      await t.press(/^Strength /);
    }
    if (strength && await t.page.getByRole("button", { name: "Strength " + strength, exact: true }).count() !== 1) {
      throw new Error("Could not set Strength " + strength);
    }
    if (material) await t.press(new RegExp(`^${material}$`));
    if (depth) await t.press(new RegExp(`^${depth}$`));
  };
  /** One finger-down-to-finger-up gesture. pts are map columns; one point is a tap (or a hold for `seconds`). */
  t.gesture = async ({ pts, seconds = 0, y = 0, overhead = false, ground = false, ...pick }) => {
    await t.pick(pick);
    if (overhead) await t.ev(() => {
      const world = window.__pixelWorld;
      world.restoreCameraView({ ...world.getCameraView(), phi: 0.25, radius: 125 });
    });
    const heights = ground ? await t.ev(points => {
      const patches = window.__pixelWorld.gameState.infrastructure?.voxels ?? {};
      return points.map(([vx, vz]) => {
        const x = Math.floor(vx), z = Math.floor(vz), gx = Math.floor(x / 16), gz = Math.floor(z / 16);
        return patches[`${gx},${gz}`]?.cols[(z - gz * 16) * 16 + x - gx * 16]?.y ?? 0;
      });
    }, pts) : y;
    const scr = await t.screen(pts, heights);
    for (const [x, yy] of scr) if (x < 4 || x > t.W - 4 || yy < 60 || yy > t.H - 250) console.log("  ! point off the clear map area", Math.round(x), Math.round(yy), pick.tool);
    if (scr.length === 1) await t.touchPath(scr, { holdMs: Math.max(40, seconds * 1000) });
    else await t.touchPath(scr, { stepMs: Math.max(10, (seconds * 1000) / scr.length), holdMs: 120 });
    await t.page.waitForTimeout(350);
  };
  t.finish = async (path, view) => {
    await t.page.waitForTimeout(600);
    await t.shot(path.replace(".png", "-ui.png"));
    await t.press(/^Done sculpting$/);
    if (view) await t.ev((v) => { const w = window.__pixelWorld, cur = w.getCameraView(); const { look, ...rest } = v; w.restoreCameraView({ ...cur, ...rest, ...(look ? { target: [(look[0] + 0.5) * 0.25, look[2] ?? 0, (look[1] + 0.5) * 0.25] } : {}) }); }, view);
    await t.page.waitForTimeout(1800);
    await t.shot(path);
  };
  return t;
}
export const line = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
export const poly = (pts, n = 24) => pts.slice(1).flatMap((p, i) => line(pts[i], p, n));
