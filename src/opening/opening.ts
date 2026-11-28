/**
 * Opening screen. It is the first thing main.tsx starts, before the game bundle loads:
 *  - the voxel title drops in letter by letter over a baked island,
 *  - the Modernist house grows on the island's empty lot while the game loads,
 *  - new players: showAccount() lifts the title and sinks the island so the real sign-in card sits between them,
 *  - everyone else: finish() lifts the title away and dives into the island as the game's first frame appears.
 * Skip it with ?noopening (automation also skips it unless ?opening is set).
 */
import "./opening.css";

type Level = { pal: string[]; vox: number[] };
type Voxel = { x: number; y: number; z: number; c: string[]; hex: string };
type Item = Voxel & { kind: number; d: number; from?: string[] };
type Meta = { w: number; h: number; s: number; ox: number; oy: number };
type Letters = { w: number; h: number; letters: { x: number; y: number; w: number; h: number }[] };

export interface OpeningController {
  /** Move the scene aside so the account card (rendered by React into .player-entry) takes the middle. */
  showAccount(): void;
  /** Hide the scene once the game has drawn its first frame. Resolves when the overlay is gone. */
  finish(): Promise<void>;
}

const BASE = (import.meta.env.BASE_URL || "/") + "opening/";
const NOOP: OpeningController = { showAccount() {}, finish: () => Promise.resolve() };

export function startOpening(): OpeningController {
  if (typeof document === "undefined") return NOOP;
  const q = new URLSearchParams(location.search);
  if (q.has("noopening") || (navigator.webdriver && !q.has("opening"))) return NOOP;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const root = document.createElement("div");
  root.id = "pc-opening";
  root.innerHTML = `
    <div class="op-sky"><canvas class="op-cloud"></canvas><canvas class="op-cloud"></canvas><canvas class="op-cloud"></canvas>
      <div class="op-title" role="img" aria-label="Pixel Civilization"></div></div>
    <div class="op-island"><img alt="" decoding="async"><canvas aria-hidden="true"></canvas></div>
    <p class="op-status" role="status">Opening Pixel Civilization…</p>`;
  document.body.appendChild(root);
  const title = root.querySelector<HTMLDivElement>(".op-title")!;
  const islandImg = root.querySelector<HTMLImageElement>(".op-island > img")!;
  const cv = root.querySelector<HTMLCanvasElement>(".op-island > canvas")!;
  const ctx = cv.getContext("2d")!;
  const started = performance.now();
  let lettersDoneAt = Infinity, gone = false, raf = 0;
  const timers: number[] = [];
  const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));

  // ---------- house loader (2:1 isometric, same camera and shading as the baked island)
  const HW = 1, HH = .5, VH = 1.12;
  const proj = (x: number, y: number, z: number) => [(x - z) * HW, (x + z) * HH - y * VH];
  const shade = (hex: string, f: number) => { const n = parseInt(hex.slice(1), 16); return `rgb(${Math.min(255, (n >> 16) * f | 0)},${Math.min(255, (n >> 8 & 255) * f | 0)},${Math.min(255, (n & 255) * f | 0)})`; };
  const key = (x: number, y: number, z: number) => ((x + 128) << 16) | ((y + 128) << 8) | (z + 128);
  let levels: Map<number, Voxel>[] = [], meta: Meta | null = null;
  const prep = (L: Level) => { const m = new Map<number, Voxel>(); const sh = L.pal.map(h => [shade(h, 1.04), shade(h, .84), shade(h, .68)]);
    for (let i = 0; i < L.vox.length; i += 4) m.set(key(L.vox[i], L.vox[i + 1], L.vox[i + 2]), { x: L.vox[i], y: L.vox[i + 1], z: L.vox[i + 2], c: sh[L.vox[i + 3]], hex: L.pal[L.vox[i + 3]] });
    return m; };
  function cube(x: number, y: number, z: number, k: number, dy: number, c: string[]) {
    const o = (1 - k) / 2, x0 = x + o, y0 = y + o + dy, z0 = z + o, x1 = x0 + k, y1 = y0 + k, z1 = z0 + k;
    const a = proj(x0, y1, z0), b = proj(x1, y1, z0), cc = proj(x1, y1, z1), d = proj(x0, y1, z1), e = proj(x1, y0, z0), f = proj(x1, y0, z1), g = proj(x0, y0, z1);
    const poly = (col: string, p: number[][]) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); ctx.fill(); };
    poly(c[0], [a, b, cc, d]); poly(c[1], [b, e, f, cc]); poly(c[2], [d, cc, f, g]);
  }
  const HOLD = [1, 1, 1, 1.1, 1.4], GROW = 1.5, RESET = 2, SPEED = .45;
  let cur = 0, phase: "off" | "hold" | "morph" = "off", t0 = 0, morph = GROW, plan: Item[] = [];
  const ease = (t: number) => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const backOut = (t: number) => 1 + 2.9 * Math.pow(t - 1, 3) + 1.9 * Math.pow(t - 1, 2);
  const clamp = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t;
  const hash = (x: number, y: number, z: number) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const depth = (p: Voxel, q: Voxel) => (p.x + p.y + p.z) - (q.x + q.y + q.z);
  function makePlan(A: Map<number, Voxel>, B: Map<number, Voxel>, reset: boolean) {
    const items: Item[] = []; let ya = 0, yb = 0, r = 1;
    for (const v of A.values()) { ya = Math.max(ya, v.y); r = Math.max(r, Math.hypot(v.x, v.z)); }
    for (const v of B.values()) yb = Math.max(yb, v.y);
    for (const [k, a] of A) { const b = B.get(k);
      if (!b) items.push({ ...a, kind: 0, d: reset ? (.6 * (1 - a.y / (ya + 1)) + .4 * (Math.hypot(a.x, a.z) / r)) * .42 + hash(a.x, a.y, a.z) * .08 : (1 - a.y / (ya + 1)) * .28 + hash(a.x, a.y, a.z) * .12 });
      else items.push({ ...b, kind: a.hex === b.hex ? 2 : 3, from: a.c, d: (reset ? .42 : .3) + (b.y / (yb + 1)) * .3 + hash(a.x, a.y, a.z) * .1 }); }
    for (const [k, b] of B) if (!A.has(k)) items.push({ ...b, kind: 1, d: (reset ? .45 : .28) + (b.y / (yb + 1)) * (reset ? .2 : .42) + hash(b.x, b.y, b.z) * .12 });
    return items.sort(depth);
  }
  const sorted = new WeakMap<Map<number, Voxel>, Voxel[]>();
  function frame(now: number) {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    const W = cv.width, H = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (phase === "off" || !meta || !levels.length) return;
    const el = (now - t0) / 1000 / SPEED;
    if (phase === "hold" && el > HOLD[cur]) { const nxt = (cur + 1) % 5; plan = makePlan(levels[cur], levels[nxt], nxt === 0); morph = nxt === 0 ? RESET : GROW; phase = "morph"; t0 = now; cur = nxt; return; }
    if (phase === "morph" && el > morph) { phase = "hold"; t0 = now; }
    const k = W / meta.w, sc = meta.s * k;
    ctx.setTransform(sc, 0, 0, sc, meta.ox * k, meta.oy * k);
    if (phase === "hold") { let arr = sorted.get(levels[cur]); if (!arr) { arr = [...levels[cur].values()].sort(depth); sorted.set(levels[cur], arr); } for (const v of arr) cube(v.x, v.y, v.z, 1.01, 0, v.c); return; }
    const p = clamp(el / morph);
    for (const it of plan) {
      if (it.kind === 2) { cube(it.x, it.y, it.z, 1.01, 0, it.c); continue; }
      const lt = clamp((p - it.d) / (morph === RESET ? .38 : .32));
      if (it.kind === 0) { if (lt < 1) cube(it.x, it.y, it.z, Math.max(.02, 1 - ease(lt)), -lt * 1.2, it.c); }
      else if (it.kind === 1) { if (lt > 0) cube(it.x, it.y, it.z, Math.min(1.12, backOut(lt)), (1 - clamp(lt * 1.4)) * 5, it.c); }
      else cube(it.x, it.y, it.z, 1 + Math.sin(Math.PI * lt) * .18, 0, lt > .5 ? it.c : it.from!);
    }
  }
  function startHouse() { if (!levels.length || phase !== "off") return; cur = 0; plan = makePlan(new Map(), levels[0], false); morph = GROW; phase = "morph"; t0 = performance.now(); }
  const resize = () => { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); };
  addEventListener("resize", resize);

  // ---------- drifting voxel clouds
  root.querySelectorAll<HTMLCanvasElement>(".op-cloud").forEach((c, i) => {
    const g = c.getContext("2d")!, s = 6, cells: number[][] = []; let r = [9, 5, 13][i];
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

  // ---------- assets, then the sequence
  const json = <T,>(name: string) => fetch(BASE + name).then(r => { if (!r.ok) throw Error(name); return r.json() as Promise<T>; });
  const islandReady = new Promise<void>(res => { islandImg.onload = () => res(); islandImg.onerror = () => res(); islandImg.src = BASE + "island.webp"; });
  Promise.all([json<Letters>("letters/letters.json"), json<Level[]>("house.json"), json<Meta>("island.json"), islandReady]).then(([L, house, m]) => {
    if (gone) return;
    meta = m; levels = house.map(prep);
    title.style.aspectRatio = L.w + " / " + L.h;
    const imgs = L.letters.map((l, i) => { const im = new Image(); im.alt = ""; im.decoding = "async"; im.src = BASE + "letters/l" + i + ".webp";
      Object.assign(im.style, { left: l.x / L.w * 100 + "%", top: l.y / L.h * 100 + "%", width: l.w / L.w * 100 + "%" }); title.appendChild(im); return im; });
    resize(); raf = requestAnimationFrame(frame);
    const step = reduced ? 0 : 70, lead = reduced ? 0 : 320;
    at(60, () => root.classList.add("show"));
    imgs.forEach((im, i) => at(lead + i * step + (i >= 5 && !reduced ? 160 : 0), () => im.classList.add("in")));
    lettersDoneAt = performance.now() + lead + imgs.length * step + 160 + (reduced ? 0 : 700);
    at(reduced ? 0 : 1500, startHouse);
  }).catch(() => { lettersDoneAt = 0; root.classList.add("show"); });

  let authShown = false;
  return {
    showAccount() {
      if (gone || authShown) return;
      authShown = true;
      document.body.classList.add("pc-opening-auth");
      const go = () => { root.classList.add("auth"); document.body.classList.add("pc-opening-ready"); };
      const wait = Math.max(0, Math.min(lettersDoneAt, started + 4000) - performance.now());
      wait ? at(wait, go) : go();
    },
    finish() {
      if (gone) return Promise.resolve();
      return new Promise<void>(resolve => {
        const leave = () => {
          root.classList.add("leave");
          document.body.classList.remove("pc-opening-auth", "pc-opening-ready");
          window.setTimeout(() => { gone = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); removeEventListener("resize", resize); root.remove(); resolve(); }, reduced ? 50 : 750);
        };
        // Never hold a returning player back: if the letters are still landing, land them now.
        if (performance.now() < lettersDoneAt) { root.classList.add("fast"); title.querySelectorAll("img").forEach(im => im.classList.add("in")); window.setTimeout(leave, 320); }
        else leave();
      });
    },
  };
}
