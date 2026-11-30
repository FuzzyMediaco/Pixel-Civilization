// Shared harness: real app, phone viewport, real touch events through CDP.
import { createRequire } from "module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright");
export async function open({ W = 390, H = 844, port = 4303, query = "godtest", touch = true } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] });
  try {
    return await openScene(browser, { W, H, port, query, touch });
  } catch (error) {
    await browser.close();
    throw error;
  }
}

async function openScene(browser, { W, H, port, query, touch }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.SCULPT_CHECK_DPR ?? 2), hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?noopening&notutorial&${query}`);
  await page.waitForFunction(() => window.__pixelWorld?.gameState, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(page);
  let id = 0;
  const t = {
    page, browser, errs, W, H,
    async touchPath(points, { stepMs = 16, holdMs = 0, endHoldMs = 0 } = {}) {
      const pid = ++id;
      const pt = (p) => [{ x: p[0], y: p[1], id: pid, radiusX: 8, radiusY: 8, force: 1 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(points[0]) });
      if (holdMs) await page.waitForTimeout(holdMs);
      for (let i = 1; i < points.length; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(points[i]) });
        await page.waitForTimeout(stepMs);
      }
      if (endHoldMs) await page.waitForTimeout(endHoldMs);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(120);
    },
    async tap(x, y, holdMs = 40) { await t.touchPath([[x, y]], { holdMs }); },
    line(a, b, n = 24) { return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); },
    async press(name) {
      const b = page.getByRole("button", { name }).first();
      const box = await b.boundingBox();
      if (!box) throw new Error("no button " + name);
      if (box.x < 0 || box.x + box.width > t.W + 1 || box.y < 0 || box.y + box.height > t.H + 1) throw new Error("button off screen: " + name);
      await t.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(250);
    },
    async shot(path) { await page.screenshot({ path }); },
    async focus(gx, gz, dist = 21) { await page.evaluate(([x, z, d]) => window.__pixelWorld.focusGrid(x, z, d), [gx, gz, dist]); await page.waitForTimeout(1500); },
    ev: (fn, arg) => page.evaluate(fn, arg),
  };
  return t;
}
