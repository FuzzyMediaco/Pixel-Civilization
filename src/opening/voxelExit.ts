// The live island is already painted underneath. Keep the original opening artwork intact
// until each tile lifts off, then fly a shaded cube sampled from that exact tile.
const DURATION = 900;
const SPRITE = 16;
type Box = { x: number; y: number; width: number; height: number };
type Source = HTMLImageElement | HTMLCanvasElement;

interface Piece {
  x: number; y: number; dx: number; dy: number; arc: number;
  size: number; yaw: number; launch: number; colorIndex: number;
  layer: number; eraseX: number; eraseY: number; eraseW: number; eraseH: number;
}
interface Layer {
  box: Box;
  ink: CanvasRenderingContext2D;
}

function surface(width: number, height: number, readback = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: readback });
}

const thumbnails = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
const atlases = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

/** Prepare sampling textures independently of the full-resolution opening and game readiness. */
export function warmVoxelSource(image: HTMLImageElement): void {
  if (typeof createImageBitmap !== "function") return;
  const width = 160, height = Math.max(1, Math.round(width * image.naturalHeight / image.naturalWidth));
  void createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: "low" })
    .then(bitmap => {
      try {
        if (!image.isConnected) return;
        const ctx = surface(width, height, true);
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0);
          thumbnails.set(image, ctx.canvas);
        }
        if (image.closest(".op-title")) {
          const warmAtlas = () => {
            if (!image.isConnected || atlases.has(image)) return;
            try {
              const atlas = cubeAtlas();
              if (atlas) atlases.set(image, atlas);
            } catch { /* Startup also works without Canvas readback. */ }
          };
          if (typeof requestIdleCallback === "function") requestIdleCallback(warmAtlas, { timeout: 500 });
          else window.setTimeout(warmAtlas, 0);
        }
      } finally { bitmap.close(); }
    }).catch(() => {}); // Cold captures can sample directly from the displayed artwork.
}

function paintSource(ctx: CanvasRenderingContext2D, source: Source, origin: DOMRect, texture: Source = source) {
  const rect = source.getBoundingClientRect();
  ctx.drawImage(texture, rect.left - origin.left, rect.top - origin.top, rect.width, rect.height);
}

// Each color gets three angles of the same little isometric block. During flight,
// each particle is a single atlas blit; no per-frame voxel paths or DOM transforms.
function cubeAtlas() {
  const columns = 32;
  const ctx = surface(columns * SPRITE * 3, 32 * SPRITE);
  if (!ctx) return null;
  const mask = surface(SPRITE * 3, SPRITE, true);
  if (!mask) return null;
  for (let angle = 0; angle < 3; angle++) {
    const seam = 5 + angle * 3;
    mask.setTransform(1, 0, 0, 1, angle * SPRITE, 0);
    mask.fillStyle = "#cecece";
    mask.beginPath(); mask.moveTo(0, 4); mask.lineTo(seam, 8); mask.lineTo(seam, 16); mask.lineTo(0, 12); mask.fill();
    mask.fillStyle = "#969696";
    mask.beginPath(); mask.moveTo(seam, 8); mask.lineTo(16, 4); mask.lineTo(16, 12); mask.lineTo(seam, 16); mask.fill();
    mask.fillStyle = "white";
    mask.beginPath(); mask.moveTo(0, 4); mask.lineTo(16 - seam, 0); mask.lineTo(16, 4); mask.lineTo(seam, 8); mask.fill();
  }
  const faces = mask.getImageData(0, 0, SPRITE * 3, SPRITE).data;
  const atlas = ctx.createImageData(ctx.canvas.width, ctx.canvas.height);
  for (let index = 0; index < 1024; index++) {
    const red = (index >> 7) * 255 / 7, green = ((index >> 3) & 15) * 17, blue = (index & 7) * 255 / 7;
    const x = (index % columns) * SPRITE * 3, y = Math.floor(index / columns) * SPRITE;
    let face = 0;
    for (let row = 0; row < SPRITE; row++) {
      let to = ((y + row) * atlas.width + x) * 4;
      for (let col = 0; col < SPRITE * 3; col++, to += 4, face += 4) {
        const shade = faces[face] * (1.16 / 255);
        atlas.data[to] = red * shade;
        atlas.data[to + 1] = green * shade;
        atlas.data[to + 2] = blue * shade;
        atlas.data[to + 3] = faces[face + 3];
      }
    }
  }
  ctx.putImageData(atlas, 0, 0);
  return ctx.canvas;
}

export function startVoxelExit(root: HTMLElement, onComplete: () => void): (() => void) | null {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || document.hidden) return null;
  const title = root.querySelector<HTMLImageElement>(".op-title img.ready");
  const island = root.querySelector<HTMLImageElement>(".op-island > img.ready");
  const house = root.querySelector<HTMLCanvasElement>(".op-island > canvas");
  if (!title?.naturalWidth || !island?.naturalWidth) return null;

  const origin = root.getBoundingClientRect();
  const { width, height } = origin;
  if (width < 1 || height < 1) return null;
  // Bound both pixel memory and draw calls on large, high-DPI screens.
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1_600_000 / (width * height)));
  const view = surface(Math.ceil(width * scale), Math.ceil(height * scale));
  if (!view) return null;

  const pieces: Piece[] = [];
  const layers: Layer[] = [];
  const tile = Math.max(5, Math.sqrt(width * height / 6200));
  let seed = 6193;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function capture(image: HTMLImageElement, isTitle: boolean) {
    const rect = image.getBoundingClientRect();
    const x = Math.max(0, rect.left - origin.left), y = Math.max(0, rect.top - origin.top);
    const w = Math.min(width, rect.right - origin.left) - x, h = Math.min(height, rect.bottom - origin.top) - y;
    if (w <= 0 || h <= 0) return false;
    const ink = surface(Math.ceil(w * scale), Math.ceil(h * scale));
    const columns = Math.ceil(w / tile), rows = Math.ceil(h / tile);
    const sample = surface(columns, rows, true);
    if (!ink || !sample) return false;

    const sx = ink.canvas.width / w, sy = ink.canvas.height / h;
    // Render the tiny color grid directly from the sources. Copying the full ink canvas
    // into a readback context forces a synchronous full-size GPU readback in Chromium.
    for (const [ctx, ax, ay] of [[ink, sx, sy], [sample, columns / w, rows / h]] as const) {
      ctx.setTransform(ax, 0, 0, ay, -x * ax, -y * ay);
      paintSource(ctx, image, origin, (ctx === sample && thumbnails.get(image)) || image);
      if (!isTitle && house?.width && house.height) paintSource(ctx, house, origin);
      ctx.resetTransform();
    }
    const pixels = sample.getImageData(0, 0, columns, rows).data;
    const layer = layers.length;
    layers.push({ box: { x, y, width: w, height: h }, ink });
    let hasInk = false;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const offset = (row * columns + col) * 4;
        // Erase every tile, including clear samples. A very thin dark stroke can land
        // between thumbnail samples and must still release with its neighbors.
        if (pixels[offset + 3] > 32) hasInk = true;
        const colorIndex = Math.round(pixels[offset] * 7 / 255) << 7 |
          Math.round(pixels[offset + 1] / 17) << 3 | Math.round(pixels[offset + 2] * 7 / 255);
        const cx = x + (col + .5) * w / columns, cy = y + (row + .5) * h / rows;
        const lateral = 2 * cx / width - 1;
        // The facing edges release first, opening a gap between the title and the waterfront.
        const wave = isTitle ? 1 - row / rows : row / rows;
        const launch = .22 * wave + .06 * Math.abs(lateral) + .055 * noise();
        const eraseX = Math.round(col * ink.canvas.width / columns);
        const eraseY = Math.round(row * ink.canvas.height / rows);
        pieces.push({
          x: cx, y: cy, launch, layer, colorIndex,
          dx: (lateral * (.56 + noise() * .5) + (noise() - .5) * .88) * width,
          dy: (isTitle ? -1 : 1) * (height * (.29 + noise() * .40) + (isTitle ? cy : height - cy)),
          arc: (isTitle ? .03 : .15) * height * (.4 + noise()),
          size: Math.min(w / columns, h / rows) * (.65 + noise() * .54) * Math.sqrt(pixels[offset + 3] / 255),
          yaw: noise() * 4,
          eraseX, eraseY,
          eraseW: Math.round((col + 1) * ink.canvas.width / columns) - eraseX,
          eraseH: Math.round((row + 1) * ink.canvas.height / rows) - eraseY,
        });
      }
    }
    return hasInk;
  }

  let atlas: HTMLCanvasElement | null;
  try {
    if (!capture(island, false) || !capture(title, true)) return null;
    atlas = atlases.get(title) ?? cubeAtlas();
  } catch {
    // A discarded or unreadable bitmap still gets the normal short exit.
    return null;
  }
  if (!atlas) return null;
  pieces.sort((a, b) => a.launch - b.launch);
  const canvas = view.canvas;
  canvas.className = "op-voxel-exit";
  canvas.setAttribute("aria-hidden", "true");
  view.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

  // Keep the unbroken pixels in place on the compositor. Drawing these full-size
  // mutable canvases into the particle canvas every frame forces costly GPU copies.
  for (const { box, ink } of layers) {
    ink.canvas.className = "op-voxel-ink";
    ink.canvas.setAttribute("aria-hidden", "true");
    Object.assign(ink.canvas.style, {
      position: "absolute", pointerEvents: "none", zIndex: "2",
      left: box.x + "px", top: box.y + "px", width: box.width + "px", height: box.height + "px",
    });
    root.append(ink.canvas);
  }
  root.append(canvas);
  root.classList.add("voxel-exit", "voxel-exit-painting");
  let launched = 0, raf = 0, cancelled = false;
  let start: number | undefined;
  function cancel() {
    if (cancelled) return;
    cancelled = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", complete);
    document.removeEventListener("visibilitychange", complete);
    motion.removeEventListener("change", complete);
    canvas.remove();
    for (const {ink} of layers) ink.canvas.remove();
    root.classList.remove("voxel-exit", "voxel-exit-painting");
  }
  function complete() { cancel(); onComplete(); }

  function frame(now: number) {
    start ??= now;
    const elapsed = Math.max(0, (now - start) / DURATION);
    if (elapsed >= 1) { complete(); return; }
    while (launched < pieces.length && pieces[launched].launch <= elapsed) {
      const p = pieces[launched++];
      layers[p.layer].ink.clearRect(p.eraseX, p.eraseY, p.eraseW, p.eraseH);
    }

    view!.clearRect(0, 0, width, height);
    for (let i = 0; i < launched; i++) {
      const p = pieces[i];
      if (p.size < .5) continue;
      const t = (elapsed - p.launch) / (1 - p.launch);
      const travel = t * (.22 + .78 * t);
      const x = p.x + travel * p.dx, y = p.y + travel * p.dy - 4 * t * (1 - t) * p.arc;
      const size = p.size * (1 - .76 * t);
      if (x < -size || y < -size || x > width + size || y > height + size) continue;
      const turn = Math.floor(p.yaw + t * 5) % 4;
      const angle = turn === 3 ? 1 : turn;
      view!.drawImage(atlas!, ((p.colorIndex % 32) * 3 + angle) * SPRITE, Math.floor(p.colorIndex / 32) * SPRITE,
        SPRITE, SPRITE, x - size / 2, y - size / 2, size, size);
    }
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener("resize", complete);
  document.addEventListener("visibilitychange", complete);
  motion.addEventListener("change", complete);
  raf = requestAnimationFrame(frame);
  return cancel;
}
