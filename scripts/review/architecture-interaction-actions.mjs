import assert from "node:assert/strict";

export const actions = ["idle", "pan", "orbit", "pinch", "place", "select", "upgrade", "move", "bulk", "road", "sculpt"];

/** All edits go through trusted input on the canvas or real controls. The renderer probe positions
 * the camera outside timing windows and verifies each visible outcome. */
export async function exerciseInteractions(page, cdp, { touch, sites, selectedActions, measure, idleMs, sessionMs }) {
  const chosen = name => selectedActions.includes(name);
  const focus = (point, distance = 42) => page.evaluate(([x, z, distance]) => {
    window.__pixelWorld.focusGrid(x, z, distance);
  }, [...point, distance]);
  const ground = ([gx, gz]) => page.evaluate(([gx, gz]) => {
    const world = window.__pixelWorld;
    world.camera.updateMatrixWorld();
    const rect = world.canvas.getBoundingClientRect();
    const checked = [];
    for (const elevation of [undefined, 0]) {
      const point = world.projectSharedTile(gx, gz, elevation);
      if (!point) continue;
      const x = Math.round(point.x + rect.left), y = Math.round(point.y + rect.top);
      const offsets = [[0, 0], [0, 4], [0, -4], [4, 0], [-4, 0], [0, 10], [0, -10]];
      for (const [dx, dy] of offsets) {
        const hit = document.elementFromPoint(x + dx, y + dy);
        if (hit !== world.canvas) { checked.push([x + dx, y + dy, hit?.tagName]); continue; }
        const cell = world.computePointerGrid(x + dx, y + dy);
        if (cell?.[0] === gx && cell[1] === gz) return { point: { x: x + dx, y: y + dy } };
        checked.push([x + dx, y + dy, cell]);
      }
    }
    return { checked };
  }, [gx, gz]);
  const project = async point => {
    let result = await ground(point);
    for (let attempt = 0; !result.point && attempt < 10; attempt++) {
      // The just-dismissed Build sheet can still intercept pointer hits during its exit transition.
      await page.waitForTimeout(180);
      result = await ground(point);
    }
    assert.ok(result.point, `Expected a visible and pickable map tile at ${point.join(",")}. Checked ${JSON.stringify(result.checked)}.`);
    return result.point;
  };
  const building = async site => {
    const point = await page.evaluate(({ id, gx, gz }) => {
      const world = window.__pixelWorld;
      const entry = world.placedEntries.get(id);
      if (!entry) return null;
      world.camera.updateMatrixWorld();
      const rect = world.canvas.getBoundingClientRect();
      const offsets = [[0, 0], [0, -5], [5, 0], [-5, 0], [0, 5]];
      for (const part of [.5, .75, .25, 1]) {
        const projected = world.projectSharedTile(gx, gz, entry.baseY + entry.topY * part);
        if (!projected) continue;
        const x = Math.round(projected.x + rect.left), y = Math.round(projected.y + rect.top);
        for (const [dx, dy] of offsets) {
          if (document.elementFromPoint(x + dx, y + dy) === world.canvas && world.raycastPlacedElement(x + dx, y + dy) === id) {
            return { x: x + dx, y: y + dy };
          }
        }
      }
      return null;
    }, site);
    assert.ok(point, `Could not locate visible selection pixels for ${site.id}.`);
    return point;
  };

  const tap = point => touch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y);
  const pointAt = ([x, y]) => ({ x: Math.round(x), y: Math.round(y) });
  const touchEvent = (type, points) => cdp.send("Input.dispatchTouchEvent", {
    type, touchPoints: points.map((point, index) => ({ ...point, id: index })) });
  const drag = async (points, button = "left") => {
    const first = points[0];
    if (touch) {
      await touchEvent("touchStart", [first]);
      for (const point of points.slice(1)) await touchEvent("touchMove", [point]);
      await touchEvent("touchEnd", []);
    } else {
      await page.mouse.move(first.x, first.y);
      await page.mouse.down({ button });
      for (const point of points.slice(1)) await page.mouse.move(point.x, point.y);
      await page.mouse.up({ button });
    }
  };
  const camera = async (name, first, transform, indices, button, second) => {
    await focus(sites.focus, 100);
    const frames = Array.from({ length: 13 }, (_, index) => transform(index / 12));
    for (const point of [first, second].filter(Boolean)) {
      assert.ok(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y) === window.__pixelWorld.canvas, point),
        `The ${name} gesture must start on the canvas.`);
    }
    await measure(name, { kind: "pose", indices }, { triggers: ["pointermove"], canvasOnly: true, gesture: true }, async () => {
      if (!second) return drag([first, ...frames.slice(1)], button);
      await touchEvent("touchStart", [first, second]);
      for (const frame of frames.slice(1)) await touchEvent("touchMove", frame);
      await touchEvent("touchEnd", []);
    });
  };
  const { width, height } = page.viewportSize();
  const center = [Math.round(width * .51), Math.round(height * .56)];
  const line = (from, to, steps = 12) => Array.from({ length: steps + 1 }, (_, i) => pointAt([
    from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps,
  ]));
  if (chosen("idle")) {
    await focus(sites.focus, 100);
    await measure("idle", { kind: "idle" }, {}, () => page.waitForTimeout(idleMs));
  }
  if (chosen("pan")) {
    await camera("pan", pointAt(center), t => pointAt([center[0] + width * .16 * t, center[1] + height * .075 * t]), [0, 1], "middle");
  }
  if (chosen("orbit")) {
    if (touch) {
      const radius = 55;
      const rotate = t => [-1, 1].map(side => pointAt([
        center[0] + Math.cos(t * .72) * radius * side, center[1] + Math.sin(t * .72) * radius * side,
      ]));
      await camera("orbit", rotate(0)[0], rotate, [2], undefined, rotate(0)[1]);
    } else {
      await camera("orbit", pointAt(center), t => pointAt([center[0] + width * .16 * t, center[1] + height * .075 * t]), [2], "right");
    }
  }
  if (chosen("pinch")) {
    if (touch) {
      const pinch = t => [-1, 1].map(side => pointAt([center[0] + (42 + 49 * t) * side, center[1]]));
      await camera("pinch", pinch(0)[0], pinch, [4], undefined, pinch(0)[1]);
    } else {
      await focus(sites.focus, 100);
      await page.mouse.move(...center);
      await measure("wheel-zoom", { kind: "pose", indices: [4] }, { triggers: ["wheel"], canvasOnly: true },
        () => page.mouse.wheel(0, -360));
    }
  }

  const close = () => page.keyboard.press("Escape");
  const btn = (name, container = page) => container.getByRole("button", { name, exact: typeof name === "string" });
  const activate = button => touch ? button.tap() : button.click();
  const choose = async (name, id) => {
    await close();
    await activate(btn(/^Build \(B\)$/));
    await activate(btn("Search elements"));
    await page.getByRole("searchbox", { name: "Search buildable items" }).fill(name);
    await activate(btn(new RegExp(`^${name}(?:$|, )`)));
    await page.waitForFunction(id => window.__pixelWorld.brush.defId === id, id);
  };
  const siteAt = ([gx, gz]) => page.evaluate(([gx, gz]) => window.__pixelWorld.gameState.elements.find(
    e => e.defId === "house" && e.gx === gx && e.gz === gz), [gx, gz]);
  const apply = (name, expected, config, operation) => chosen(name)
    ? measure(name, expected, config, operation)
    : operation();
  const tapCanvas = { triggers: ["pointerup"], canvasOnly: true };
  const clickControl = { triggers: ["pointerup"] };
  const stopPlacing = async () => {
    const button = btn("Stop placing");
    if (await button.isVisible()) await activate(button);
    await close();
  };
  const placeHouse = async (tile, timed) => {
    await focus(tile);
    await choose("House", "house");
    const point = await project(tile);
    const criterion = { defId: "house", gx: tile[0], gz: tile[1], level: 1 };
    if (timed) await apply("place", { kind: "sites", sites: [criterion] }, tapCanvas, () => tap(point));
    else await tap(point);
    await page.waitForFunction(([x, z]) => window.__pixelWorld.gameState.elements.some(
      e => e.defId === "house" && e.gx === x && e.gz === z), tile);
    await stopPlacing();
    return siteAt(tile);
  };
  const select = async (site, timed) => {
    await focus([site.gx, site.gz]);
    const point = await building(site);
    if (timed) await apply("select", { kind: "selection", ids: [site.id] }, tapCanvas, () => tap(point));
    else await tap(point);
    await page.waitForFunction(id => window.__pixelWorld.selectedIds.includes(id), site.id);
    await btn("Move House").waitFor({ state: "visible" });
  };
  if (selectedActions.some(name => ["place", "select", "upgrade", "move", "bulk"].includes(name))) {
    const [first, destination, second] = sites.homes;
    let home = await placeHouse(first, true);
    if (selectedActions.some(name => ["select", "upgrade", "move", "bulk"].includes(name))) await select(home, true);
    if (chosen("upgrade")) {
      await measure("upgrade", { kind: "sites", sites: [{ id: home.id, level: 2 }] }, clickControl,
        () => activate(btn(/^Upgrade to Lv 2$/)));
      home = await siteAt(first);
      assert.equal(home.level, 2);
    }
    if (chosen("move")) {
      await activate(btn("Move House"));
      await page.waitForFunction(id => window.__pixelWorld.brush.movingElementId === id, home.id);
      await focus(destination);
      const point = await project(destination);
      await measure("move", { kind: "sites", sites: [{ id: home.id, gx: destination[0], gz: destination[1] }] }, tapCanvas,
        () => tap(point));
      const moved = await siteAt(destination);
      assert.equal(moved?.id, home.id);
      home = moved;
    }
    if (chosen("bulk")) {
      const other = await placeHouse(second, false);
      await select(home, false);
      await activate(btn("Select multiple for bulk actions"));
      await page.waitForFunction(() => window.__pixelWorld.bulkSelectMode);
      await focus([other.gx, other.gz]);
      await tap(await building(other));
      const ids = [home.id, other.id];
      await page.waitForFunction(ids => ids.every(id => window.__pixelWorld.selectedIds.includes(id)), ids);
      const bulk = page.getByRole("toolbar", { name: "Bulk actions" });
      await activate(btn("Style", bulk));
      const checks = [home, other].map(site => ({ id: site.id, variant: (site.variant + 1) % 4 }));
      await measure("bulk", { kind: "sites", sites: checks }, clickControl, () => activate(btn("Next", bulk)));
      await activate(btn("Done bulk selecting", bulk));
    }
    await close();
  }
  if (chosen("road")) {
    await focus(sites.roads[2], 55);
    await choose("Roads", "roads");
    const start = await project(sites.roads[0]), end = await project(sites.roads.at(-1));
    await measure("road-preview", { kind: "roadPreview" }, { ...tapCanvas, triggers: ["pointermove"], gesture: true }, () => drag(line(start, end)));
    await page.waitForFunction(() => window.__pixelWorld.pendingNetworkStroke?.plan.valid);
    const expected = { kind: "sites", sites: sites.roads.map(([gx, gz]) => ({ defId: "roads", gx, gz })) };
    await measure("road-commit", expected, clickControl, () => activate(btn(/^Build Roads · \d+ tiles$/)));
    await stopPlacing();
  }
  if (chosen("sculpt")) {
    await focus(sites.sculpt[1], 37);
    await activate(btn(/^Sculpt \(S\)$/));
    const bar = page.getByRole("toolbar", { name: "Sculpt", exact: true });
    await activate(btn("Raise", bar));
    await page.waitForFunction(() => window.__pixelWorld.worksTool?.live && window.__pixelWorld.worksTool.kind === "raise");
    const start = await project(sites.sculpt[0]), end = await project(sites.sculpt.at(-1));
    await measure("sculpt", { kind: "terrain", tiles: sites.sculpt }, { ...tapCanvas, triggers: ["pointerdown"] },
      () => drag(line(start, end, 16)));
    await activate(btn("Done sculpting", bar));
  }
  if (sessionMs) {
    const start = performance.now();
    let cycle = 0;
    do {
      cycle++;
      const direction = cycle % 2 ? 1 : -1;
      await camera(`sustained-pan-${cycle}`, pointAt(center), amount => pointAt([
        center[0] + direction * width * .16 * amount, center[1] + direction * height * .065 * amount,
      ]), [0, 1], "middle");
    } while (cycle < 2 || performance.now() - start < sessionMs);
  }
}
