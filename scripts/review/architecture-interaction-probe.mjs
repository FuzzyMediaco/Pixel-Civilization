/** Counts real production React commits even when the optional duration field is stripped. */
export function installCommitProbe() {
  const commits = [];
  window.__architectureCommits = commits;
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) return;
  let rendererCount = 0;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    inject: () => ++rendererCount,
    onCommitFiberRoot(_id, root) {
      const duration = root.current.actualDuration;
      commits.push([performance.now(), Number.isFinite(duration) ? duration : null]);
    },
    onCommitFiberUnmount() {},
  };
}

/** Runs inside the recorded page. The outcome predicate verifies the first usable scene draw. */
export function installInteractionProbe({ mark, gpuTimers, tileSize }) {
  const world = window.__pixelWorld;
  const renderer = world.renderer;
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const extension = gpuTimers && gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const graphics = {
    adapter: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    vendor: gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR),
    webgpuExposed: typeof navigator.gpu !== "undefined",
    gpuTimerQueries: gpuTimers ? Boolean(extension) : null,
  };
  const longTasks = [], eventTiming = [];
  let phase = null, lastRender = null, pendingQuery = null;
  const supported = PerformanceObserver.supportedEntryTypes ?? [];
  if (supported.includes("longtask")) {
    new PerformanceObserver(list => {
      for (const event of list.getEntries()) longTasks.push([event.startTime, event.duration]);
    }).observe({ type: "longtask", buffered: true });
  }
  if (supported.includes("event")) {
    new PerformanceObserver(list => {
      for (const event of list.getEntries()) {
        eventTiming.push({ name: event.name, start: event.startTime, duration: event.duration,
          processingStart: event.processingStart, processingEnd: event.processingEnd, interactionId: event.interactionId });
      }
    }).observe({ type: "event", buffered: true, durationThreshold: 16 });
  }
  const pose = () => [world.target.x, world.target.z, world.spherical.theta, world.spherical.phi, world.spherical.radius];
  const terrain = tile => world.gameState.infrastructure?.voxels?.[tile.join(",")];
  const terrainSettled = () => world.isTerrainPresentationSettled?.() ?? world.engineering?.isTerrainSettled?.();
  const phaseMark = (phase, marker, startTime) => {
    if (mark) performance.mark(`pc-architecture:${phase.label}:${marker}`, startTime === undefined ? undefined : { startTime });
  };
  const matchesSite = test => test.id ? world.sceneSites?.get(test.id) ?? world.gameState.elements.find(e => e.id === test.id) :
    world.renderLayout.occupancy.get(`${test.gx},${test.gz}`);
  function reached(current) {
    const expected = current.expected;
    if (expected.kind === "idle") return false;
    if (expected.kind === "pose") {
      return expected.indices.some(i => Math.abs(pose()[i] - current.beforePose[i]) > .001);
    }
    if (expected.kind === "selection") return expected.ids.every(id => world.selectedIds.includes(id));
    if (expected.kind === "roadPreview") {
      return (world.networkStroke.length >= 2 && world.networkPreviewTiles.size >= 2) ||
        Boolean(world.pendingNetworkStroke?.plan.valid);
    }
    if (expected.kind === "terrain") {
      return (terrainSettled() ?? true) && expected.tiles.some((tile, index) => terrain(tile) !== current.beforeTerrain[index]);
    }
    if (expected.kind === "sites") {
      return expected.sites.every(test => {
        const site = matchesSite(test);
        const entry = site && world.placedEntries.get(site.id);
        if (!entry || (test.level !== undefined && test.level !== entry.lastLevel)) return false;
        if (test.variant !== undefined && current.beforeAssets.get(site.id) === entry.key) return false;
        if (test.gx !== undefined && Math.abs(entry.wx - (site.gx + site.spanX / 2) * tileSize) > .001) return false;
        if (test.gz !== undefined && Math.abs(entry.wz - (site.gz + site.spanZ / 2) * tileSize) > .001) return false;
        return Object.entries(test).every(([key, value]) => site[key] === value);
      });
    }
    return false;
  }
  for (const type of ["pointerdown", "pointermove", "pointerup", "wheel", "click"]) {
    window.addEventListener(type, event => {
      const p = phase;
      if (!p || !event.isTrusted) return;
      const canvasTarget = event.target === world.canvas;
      if (p.canvasOnly && !canvasTarget) return;
      const now = performance.now();
      const stamp = event.timeStamp > performance.timeOrigin ? event.timeStamp - performance.timeOrigin : event.timeStamp;
      const start = Math.max(0, Math.min(stamp, now));
      if (p.events.length < 512) p.events.push({ type, pointerType: event.pointerType || "", time: start, handled: now });
      if (type === "pointerdown") p.gestureDown = true;
      if (p.input === null && p.triggers.includes(type) && (!p.gesture || p.gestureDown)) {
        p.input = start;
        p.processingStart = now;
        phaseMark(p, "input", start);
      }
      if (type === "pointerup" && p.input !== null) p.release = start;
    }, { capture: true, passive: true });
  }
  const syncState = world.syncState;
  world.syncState = function (...args) {
    const current = phase;
    const started = performance.now();
    try { return syncState.apply(this, args); }
    finally { current?.sync.push(performance.now() - started); }
  };
  const draw = renderer.render;
  renderer.render = function (...args) {
    if (args[0] !== world.scene || args[1] !== world.camera) return draw.apply(this, args);
    const p = phase;
    const start = performance.now();
    if (extension && pendingQuery && gl.getQueryParameter(pendingQuery.query, gl.QUERY_RESULT_AVAILABLE)) {
      const measured = gl.getQueryParameter(pendingQuery.query, gl.QUERY_RESULT);
      if (!gl.getParameter(extension.GPU_DISJOINT_EXT)) pendingQuery.phase.gpu.push(measured / 1e6);
      gl.deleteQuery(pendingQuery.query);
      pendingQuery = null;
    }
    let timer = null;
    if (p && extension && !pendingQuery) {
      timer = gl.createQuery();
      if (timer) gl.beginQuery(extension.TIME_ELAPSED_EXT, timer);
    }
    let result;
    try { result = draw.apply(this, args); }
    finally {
      if (timer) {
        gl.endQuery(extension.TIME_ELAPSED_EXT);
        pendingQuery = { query: timer, phase: p };
      }
    }
    const end = performance.now();
    if (p) {
      if (lastRender !== null) p.frames.push(end - lastRender);
      p.drawCpu.push(end - start);
      p.drawCalls.push(renderer.info.render.calls);
      p.triangles.push(renderer.info.render.triangles);
      if (p.expected.kind === "terrain" && p.input !== null && !p.preview && world.sculptSession?.changedTiles.size) {
        p.preview = end;
        phaseMark(p, "preview");
      }
      if (p.input !== null && p.submitted === null) {
        const done = reached(p);
        const pendingOutline = p.expected.kind === "sites" && world.pendingParcelOutlines?.size &&
          p.expected.sites.some(test => world.pendingParcelOutlines.has(matchesSite(test)?.id));
        if (p.feedback === null && (done || p.preview || pendingOutline)) {
          p.feedback = end;
          phaseMark(p, "first-feedback");
        }
        if (done) {
          p.submitted = end;
          phaseMark(p, "outcome-draw");
          requestAnimationFrame(stamp => { p.followingFrame = Math.max(stamp, performance.now()); });
        }
      }
    }
    lastRender = end;
    return result;
  };
  window.__architectureProbe = {
    arm(spec) {
      phase = { ...spec, start: performance.now(), input: null, feedback: null, submitted: null, release: null,
        processingStart: null, followingFrame: null, preview: null, gestureDown: false,
        beforePose: pose(), beforeTerrain: spec.expected.tiles?.map(terrain),
        beforeAssets: new Map(spec.expected.sites?.filter(site => site.id).map(site =>
          [site.id, world.placedEntries.get(site.id)?.key])),
        frames: [], drawCpu: [], drawCalls: [], triangles: [], gpu: [], sync: [], events: [] };
      if (reached(phase)) throw Error(`Outcome already true before trusted ${phase.label} input.`);
      lastRender = null;
      phaseMark(phase, "arm");
    },
    rendered: () => phase?.submitted !== null && phase?.submitted !== undefined,
    finish() {
      const now = performance.now();
      const current = phase;
      phase = null;
      phaseMark(current, "end");
      delete current.beforeTerrain;
      delete current.beforeAssets;
      return {
        ...current, end: now, afterPose: pose(),
        longTasks: longTasks.filter(([start]) => start >= current.start && start <= now),
        eventTiming: eventTiming.filter(event => event.start >= current.start && event.start <= now),
        reactCommits: window.__architectureCommits?.filter(([start]) => start >= current.start && start <= now) ?? [],
        heapBytes: performance.memory?.usedJSHeapSize ?? null,
        scene: { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
          programs: renderer.info.programs?.length ?? null, parcelGroups: world.placedGroup?.children.length ?? null,
          animatedParcels: world.placedGroup?.animated.size ?? null,
          terrainSettled: terrainSettled() ?? null,
          pixelRatio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled },
        native: world.getPerformanceMetrics?.() ?? null,
      };
    },
    graphics,
  };
}
