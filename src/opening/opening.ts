/**
 * Opening screen. It is the first thing main.tsx starts, before the game bundle loads:
 *  - the complete voxel title lands over a baked island,
 *  - the Modernist house grows on the island's empty lot while the game loads,
 *  - new players: showAccount() lifts the title and sinks the island so the real sign-in card sits between them,
 *  - once the game's first frame is drawn, the title and island scatter into voxels.
 * Skip it explicitly with ?noopening.
 */
import "./opening.css";
import { startVoxelExit, warmVoxelSource } from "./voxelExit";

import houseFrames from "./houseFrames.json";
import firstHouseURL from "./houseFirst.webp?inline";

export interface OpeningController {
  /** Move the scene aside so the account card (rendered by React into .player-entry) takes the middle. */
  showAccount(): void;
  /** Keep the scene in place while an authenticated island opens. */
  showGame(): void;
  /** Reveal the game's first frame through the artwork. Resolves when the overlay is gone. */
  finish(): Promise<void>;
  /** Remove the overlay immediately, including when startup needs to show recovery controls. */
  dispose(): void;
}

const BASE = (import.meta.env.BASE_URL || "/") + "opening/";
const NOOP: OpeningController = { showAccount() {}, showGame() {}, finish: () => Promise.resolve(), dispose() {} };

export function startOpening(): OpeningController {
  if (typeof document === "undefined") return NOOP;
  const q = new URLSearchParams(location.search);
  if (q.has("noopening")) return NOOP;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  const root = document.createElement("div");
  root.id = "pc-opening";
  root.innerHTML = `
    <div class="op-sky"><canvas class="op-cloud"></canvas><canvas class="op-cloud"></canvas><canvas class="op-cloud"></canvas>
      <div class="op-title" role="img" aria-label="Pixel Civilization">
        <img alt="" width="1833" height="691"><span aria-hidden="true">Pixel<br>Civilization</span>
      </div>
      <p class="op-status" role="status">Opening Pixel Civilization…</p></div>
    <div class="op-island"><img alt="" width="1280" height="855"><canvas aria-hidden="true"></canvas></div>`;
  document.body.appendChild(root);
  const title = root.querySelector<HTMLDivElement>(".op-title")!;
  const islandImg = root.querySelector<HTMLImageElement>(".op-island > img")!;
  const cv = root.querySelector<HTMLCanvasElement>(".op-island > canvas")!;
  const ctx = cv.getContext("2d");
  const started = performance.now();
  let gone = false, authShown = false, openingGame = false;
  let finishing: Promise<void> | undefined;
  let resolveFinish: (() => void) | undefined;
  let cancelExit: (() => void) | null = null;
  let accountTimer = 0, exitTimer = 0, exitFrame = 0;

  // The house canvas uses the island's coordinates at half resolution. CSS scales both layers
  // together, so resizing (including a mobile address bar) never clears the current frame.
  cv.width = Math.ceil(houseFrames.islandWidth / 2);
  cv.height = Math.ceil(houseFrames.islandHeight / 2);
  ctx?.setTransform(cv.width / houseFrames.islandWidth, 0, 0, cv.height / houseFrames.islandHeight, 0, 0);
  const atlas = new Image();
  atlas.decoding = "async";
  atlas.fetchPriority = "low";
  let atlasReady = false, houseFrame = -1, houseTimer = 0, houseRAF = 0;
  const lastHouseFrame = houseFrames.upgrades * houseFrames.steps;

  function paintHouse(image: HTMLImageElement, frame: number) {
    if (!ctx || gone || finishing || frame <= houseFrame) return;
    const { x, y, width, height, cellWidth, cellHeight, columns } = houseFrames;
    const left = frame % columns * cellWidth, top = Math.floor(frame / columns) * cellHeight;
    ctx.clearRect(x, y, width, height);
    ctx.drawImage(image, left, top, cellWidth, cellHeight, x, y, width, height);
    houseFrame = frame;
  }
  function stopHouse() {
    clearTimeout(houseTimer);
    cancelAnimationFrame(houseRAF);
    houseTimer = houseRAF = 0;
  }
  function resumeHouse() {
    if (!atlasReady || houseFrame === lastHouseFrame || gone || finishing || motion.matches ||
        (authShown && !openingGame) || houseTimer || houseRAF) return;
    // Model changes happen only on painted frames. A slow device or suspended tab can never
    // skip half a build. A finished level holds its pixels for free, including the final house.
    const hold = houseFrame % houseFrames.steps === 0 ? 420 : 45;
    houseTimer = window.setTimeout(() => {
      houseTimer = 0;
      houseRAF = requestAnimationFrame(() => {
        houseRAF = 0;
        paintHouse(atlas, houseFrame + 1);
        resumeHouse();
      });
    }, hold);
  }

  // ---------- drifting voxel clouds
  root.querySelectorAll<HTMLCanvasElement>(".op-cloud").forEach((c, i) => {
    const g = c.getContext("2d");
    if (!g) return;
    const s = 6, cells: number[][] = []; let r = [9, 5, 13][i];
    const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let x = 0; x < 9; x++) for (let z = 0; z < 5; z++) { const h = Math.max(0, Math.round(2.6 - Math.abs(x - 4) * .5 - Math.abs(z - 2) * .6 + R() * 1.2)); for (let y = 0; y < h; y++) cells.push([x, y, z]); }
    cells.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    c.width = 17 * s; c.height = 11 * s; g.translate(5 * s, 6 * s);
    const P = (x: number, y: number, z: number): [number, number] => [(x - z) * s, (x + z) * s / 2 - y * s * 1.12];
    const q = (col: string, pts: [number, number][]) => { g.fillStyle = col; g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.lineTo(...p)); g.fill(); };
    for (const [x, y, z] of cells) { q("#ffffff", [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)]); q("#e3eef4", [P(x + 1, y + 1, z), P(x + 1, y, z), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1)]); q("#cfdfe8", [P(x, y + 1, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1), P(x, y, z + 1)]); }
    const dur = [90, 130, 160][i];
    Object.assign(c.style, { top: [8, 70, 62][i] + "%", width: c.width / (i === 1 ? 1.6 : 1.2) + "px", animationDuration: dur + "s", animationDelay: -dur * (.2 + i * .3) + "s" });
  });

  // Each picture can appear independently. The complete, readable text title stays on screen
  // until its single voxel image is decoded, even if the network or an optional animation fails.
  function loadImage(img: HTMLImageElement, name: string) {
    img.src = BASE + name;
    return img.decode().then(() => {
      if (gone || finishing) return;
      img.classList.add("ready");
      if (!motion.matches) warmVoxelSource(img);
    }).catch(() => {});
  }
  const titleReady = loadImage(title.querySelector("img")!, "title.webp");
  const islandReady = loadImage(islandImg, "island.webp");
  const artReady = Promise.all([titleReady, islandReady]);
  if (ctx) {
    // The tiny first frame ships with the opening itself. A slow or missing optional atlas
    // leaves the original starter house on the lot. Reduced motion never requests the atlas.
    const first = new Image();
    first.src = firstHouseURL;
    void Promise.all([first.decode(), islandReady]).then(() => {
      if (islandImg.naturalWidth) paintHouse(first, 0);
    }).catch(() => {});
    motion.addEventListener("change", updateHouseMotion);
    updateHouseMotion();
  }

  function updateHouseMotion() {
    if (gone || finishing) return;
    if (motion.matches) { stopHouse(); return; }
    if (atlas.src) { resumeHouse(); return; }
    atlas.src = BASE + "house-frames.webp";
    void Promise.all([atlas.decode(), islandReady]).then(() => {
      if (gone || finishing || !islandImg.naturalWidth) return;
      atlasReady = true;
      paintHouse(atlas, 0);
      resumeHouse();
    }).catch(() => {});
  }

  function dispose() {
    if (gone) return;
    gone = true;
    stopHouse();
    motion.removeEventListener("change", updateHouseMotion);
    atlas.removeAttribute("src");
    clearTimeout(accountTimer);
    clearTimeout(exitTimer);
    cancelAnimationFrame(exitFrame);
    cancelExit?.();
    document.removeEventListener("visibilitychange", finishIfHidden);
    document.body.classList.remove("pc-opening-auth", "pc-opening-ready");
    root.remove();
    resolveFinish?.();
  }

  function finishIfHidden() {
    if (document.hidden) dispose();
  }

  return {
    showAccount() {
      if (gone || finishing || openingGame || authShown) return;
      authShown = true;
      stopHouse();
      document.body.classList.add("pc-opening-auth");
      const show = () => {
        if (gone || finishing || openingGame) return;
        root.classList.add("auth");
        document.body.classList.add("pc-opening-ready");
      };
      // Give a normal first visit a brief view of the complete art. Late or broken artwork
      // must never hold up an available form. Reduced motion skips the presentation delay.
      if (motion.matches) { show(); return; }
      accountTimer = window.setTimeout(show, Math.max(0, started + 1400 - performance.now()));
      void artReady.then(() => {
        if (gone || finishing || openingGame || root.classList.contains("auth")) return;
        clearTimeout(accountTimer);
        accountTimer = window.setTimeout(show, Math.max(0, started + 450 - performance.now()));
      });
    },
    showGame() {
      if (gone || finishing || openingGame) return;
      openingGame = true;
      resumeHouse();
      clearTimeout(accountTimer);
      document.body.classList.remove("pc-opening-auth", "pc-opening-ready");
      root.classList.add("game");
      root.querySelector(".op-status")!.textContent = "Opening your island…";
    },
    finish() {
      if (finishing) return finishing;
      if (gone || document.hidden || motion.matches) {
        dispose();
        return Promise.resolve();
      }
      finishing = new Promise<void>(resolve => { resolveFinish = resolve; });
      clearTimeout(accountTimer);
      stopHouse();
      document.addEventListener("visibilitychange", finishIfHidden);
      // Let the browser present the first game draw while the frozen opening still covers it.
      // A stalled compositor or background tab must still release the overlay.
      exitTimer = window.setTimeout(dispose, 1250);
      exitFrame = requestAnimationFrame(() => {
        cancelExit = startVoxelExit(root, dispose);
        if (!cancelExit) root.classList.add("leave");
        clearTimeout(exitTimer);
        exitTimer = window.setTimeout(dispose, cancelExit ? 1250 : 180);
      });
      return finishing;
    },
    dispose,
  };
}
