import assert from "node:assert/strict";
import { open } from "./h.mjs";

const t = await open({ port: Number(process.argv[2] ?? 4303) });
const cdp = await t.page.context().newCDPSession(t.page);
const touches = (type, points = []) => cdp.send("Input.dispatchTouchEvent", {
  type,
  touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })),
});
const preview = t.page.getByRole("toolbar", { name: "Confirm works" });

try {
  await t.focus(-12, 0, 68);
  await t.press(/^Sculpt \(S\)$/);
  await touches("touchStart", [[180, 335]]);
  await t.page.waitForFunction(() => !!window.__pixelWorld?.sculptSession);
  await t.ev(() => {
    const context = window.__pixelWorld.renderer.getContext();
    context.getExtension("WEBGL_lose_context").loseContext();
  });
  const map = t.page.locator('canvas[aria-label="Pixel Civilization island map"]');
  await map.waitFor({ state: "visible" });
  await touches("touchEnd");
  assert.equal(await preview.count(), 0, "Losing 3D during a stroke must not submit the brush");

  const initialMap = await map.evaluate(canvas => canvas.toDataURL());
  await touches("touchStart", [[180, 335]]);
  await touches("touchMove", [[195, 344]]);
  await touches("touchStart", [[195, 344], [235, 388]]);
  await touches("touchMove", [[135, 328], [301, 404]]);
  await touches("touchEnd");
  await t.page.waitForFunction(before => document.querySelector('canvas[aria-label="Pixel Civilization island map"]').toDataURL() !== before, initialMap);
  assert.equal(await preview.count(), 0, "A second finger must discard the pending map brush");

  await touches("touchStart", [[176, 344]]);
  await touches("touchMove", [[224, 365]]);
  await t.page.keyboard.press("Escape");
  await t.page.getByRole("toolbar", { name: "Sculpt" }).waitFor({ state: "hidden" });
  await touches("touchEnd");
  assert.equal(await preview.count(), 0, "Changing the tool while dragging must discard the map brush");
  await t.press(/^Sculpt \(S\)$/);

  await t.touchPath(t.line([164, 344], [230, 367], 8));
  await preview.getByRole("button", { name: "Apply", exact: true }).waitFor();
  await preview.getByRole("button", { name: "Apply", exact: true }).click();
  await t.page.getByRole("button", { name: "Retry 3D", exact: true }).click();
  await map.waitFor({ state: "hidden", timeout: 30_000 });
  await t.page.waitForFunction(() => !!window.__pixelWorld?.gameState);
  const undo = await t.ev(() => window.__pixelWorld.gameState.infrastructure?.undo.length);
  assert.equal(undo, 1, "After recovery only the explicitly applied 2D brush is saved");
  assert.deepEqual(t.errs, []);
  console.log("PASS context loss, two-finger 2D camera, tool cancellation, 2D Apply, and Retry 3D");
} finally {
  await t.browser.close();
}
