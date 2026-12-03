// Render the Original release cohort. All pixels come from the model builder used by the game.
// node --import tsx scripts/review/element-art-review.mjs OUT_DIR [SOURCE_CHECKOUT] [comma separated IDs]
// Optional: ELEMENT_ART_BASELINE=PINNED_CHECKOUT and ELEMENT_ART_COMPARISONS=OUTPUT_DIR.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import briefs from "../../docs/redesign/element-art/design-briefs.json" with { type: "json" };

const [output, checkout = process.cwd(), selection] = process.argv.slice(2);
if (!output) throw Error("Supply an output directory.");
const load = (file, source = checkout) => import(pathToFileURL(path.resolve(source, file)).href);
const baseline = process.env.ELEMENT_ART_BASELINE;
const comparisons = process.env.ELEMENT_ART_COMPARISONS;
if (Boolean(baseline) !== Boolean(comparisons)) throw Error("Supply both comparison environment variables.");
await Promise.all([load("src/game/designs/index.ts"), baseline && load("src/game/designs/index.ts", baseline)]);
const { voxels, faces, raster } = await load("scripts/voxel-illustration.mjs");
const baselineArt = baseline ? await load("scripts/voxel-illustration.mjs", baseline) : null;
const { packVoxKey, getVoxelStyleColor } = await load("src/game/voxelCore.ts");
const { ELEMENT_BY_ID, getMaxElementLevel, styleCount } = await load("src/game/catalog.ts");
const sizes = [64, 96, 128];
const exposure = 128;
const axes = ["front", "side", "top"];
const gray = "grayscale";
const silhouettes = "silhouette";
const bg = "#e9ece3";
const chosen = selection?.split(",");
const elements = chosen ? briefs.elements.filter(item => chosen.includes(item.id)) : briefs.elements;
if (chosen && chosen.length !== elements.length) throw Error("Unknown or duplicate requested ID.");

const decode = (key) => [((key >>> 20) & 1023) - 512, ((key >>> 10) & 1023) - 512, (key & 1023) - 512];

function rotate(map, turn) {
  if (!turn) return map;
  const rotated = new Map();
  for (const [key, style] of map) {
    const [x, y, z] = decode(key);
    const points = [[z, -x - 1], [-x - 1, -z - 1], [-z - 1, x]];
    const [xx, zz] = points[turn - 1];
    rotated.set(packVoxKey(xx, y, zz), style);
  }
  return rotated;
}

function sheet(columns, rows, cell) {
  const canvas = createCanvas(columns * cell, rows * cell);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  return { canvas, ctx, cell };
}

function put(sheet, image, column, row) {
  const { ctx, cell } = sheet;
  ctx.drawImage(image, column * cell, row * cell, cell, cell);
}

const colorCache = new Map();
function color(style) {
  let result = colorCache.get(style);
  if (!result) {
    const values = getVoxelStyleColor(style).map(v =>
      Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))));
    result = `rgb(${values.join(",")})`;
    colorCache.set(style, result);
  }
  return result;
}

function orthographic(map, axis) {
  const seen = new Map();
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [key, style] of map) {
    const [x, y, z] = decode(key);
    const [u, v, depth] = axis === "front" ? [x, -y, z] : axis === "side" ? [-z, -y, x] : [x, z, y];
    const address = u + "," + v;
    if ((seen.get(address)?.depth ?? -Infinity) <= depth) seen.set(address, { u, v, depth, style });
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  const canvas = createCanvas(exposure, exposure), ctx = canvas.getContext("2d");
  const width = maxU - minU + 1, height = maxV - minV + 1;
  const step = Math.max(1, Math.floor((exposure - 14) / Math.max(width, height)));
  const originX = Math.floor((exposure - width * step) / 2), originY = Math.floor((exposure - height * step) / 2);
  for (const { u, v, style } of seen.values()) {
    ctx.fillStyle = color(style);
    ctx.fillRect(originX + (u - minU) * step, originY + (v - minV) * step, step, step);
  }
  return canvas;
}

function monochrome(image, silhouette) {
  const out = createCanvas(exposure, exposure), ctx = out.getContext("2d");
  const data = image.getContext("2d").getImageData(0, 0, exposure, exposure);
  const mask = new Uint32Array(exposure * exposure / 32);
  for (let i = 0; i < data.data.length; i += 4) {
    if (!data.data[i + 3]) continue;
    const [r, g, b] = data.data.subarray(i, i + 3);
    const shade = silhouette ? 24 : Math.round(.2126 * r + .7152 * g + .0722 * b);
    data.data[i] = data.data[i + 1] = data.data[i + 2] = shade;
    const bit = i / 4;
    mask[bit >>> 5] |= 1 << (bit & 31);
  }
  ctx.putImageData(data, 0, 0);
  return { image: out, mask };
}

function bits(word) {
  word -= (word >>> 1) & 0x55555555;
  word = (word & 0x33333333) + ((word >>> 2) & 0x33333333);
  return (((word + (word >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
function overlap(a, b) {
  let intersection = 0, union = 0;
  for (let i = 0; i < a.length; i++) {
    intersection += bits(a[i] & b[i]);
    union += bits(a[i] | b[i]);
  }
  return union ? intersection / union : 0;
}
function agreement(a, b) {
  return a.reduce((sum, mask, turn) => sum + overlap(mask, b[turn]), 0) / a.length;
}
function save(dir, id, item) {
  const root = path.resolve(output, String(dir));
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(root, id + ".webp"), item.canvas.encodeSync("webp", 85));
}

function saveComparison(element, before, after) {
  const cell = 84, margin = 70, header = 56;
  const canvas = createCanvas(margin * 2 + cell * 10, header + cell * 4 + 4), ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#223b33";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(element.name, 12, 22, canvas.width - 24);
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("Baseline", 12, 44);
  ctx.fillText("Redesign", margin + cell * 5 + 12, 44);
  for (let slot = 0; slot < before.length; slot++) {
    const row = [...before[slot], ...after[slot]];
    const spanX = Math.max(...row.map(m => m.maxU - m.minU));
    const spanY = Math.max(...row.map(m => m.maxV - m.minV));
    const scale = Math.min((cell - 10) / spanX, (cell - 12) / spanY);
    ctx.fillStyle = "#223b33";
    ctx.fillText("Style " + (slot + 1), 12, header + cell * slot + cell / 2);
    for (let column = 0; column < row.length; column++) {
      const x = margin + column * cell + Number(column >= before[slot].length) * margin;
      const y = header + slot * cell;
      const project = column < before[slot].length ? baselineArt.raster : raster;
      ctx.drawImage(project(row[column], scale, cell, true, cell, true), x, y);
      if (slot === 0) ctx.fillText("L" + (column % before[slot].length + 1), x + 5, y - 9);
    }
  }
  mkdirSync(comparisons, { recursive: true });
  writeFileSync(path.join(comparisons, element.id + ".webp"), canvas.encodeSync("webp", 84));
}

const grouped = new Map();
const reports = [];
for (const element of elements) {
  const { id, group } = element;
  if (!ELEMENT_BY_ID[id]) throw Error("Missing catalog ID " + id);
  const levels = getMaxElementLevel(id), slots = styleCount(id), rows = slots * 4;
  const colorSheets = sizes.map(cell => sheet(levels, rows, cell));
  const graySheets = sizes.map(cell => sheet(levels, rows, cell));
  const shapeSheets = sizes.map(cell => sheet(levels, rows, cell));
  const orthographicSheets = axes.map(() => sheet(levels, slots, 96));
  const masks = Array.from({ length: slots }, () => []);
  const before = Array.from({ length: slots }, () => []), after = before.map(() => []);
  for (let variant = 0; variant < slots; variant++) for (let level = 1; level <= levels; level++) {
    const map = voxels(id, level, variant, undefined, [], { studio: false });
    if (!map.size) throw Error([id, level, variant].join("/") + " produced an empty model");
    masks[variant][level - 1] = [];
    for (let turn = 0; turn < 4; turn++) {
      const m = faces(rotate(map, turn));
      if (baselineArt && turn === 0) {
        before[variant].push(baselineArt.faces(baselineArt.voxels(id, level, variant, undefined, [], { studio: false })));
        after[variant].push(m);
      }
      const image = raster(m, Infinity, exposure, true, exposure, true);
      const row = turn * slots + variant;
      for (const board of colorSheets) put(board, image, level - 1, row);
      const grayscale = monochrome(image, false).image;
      const shape = monochrome(image, true);
      for (const board of graySheets) put(board, grayscale, level - 1, row);
      for (const board of shapeSheets) put(board, shape.image, level - 1, row);
      masks[variant][level - 1].push(shape.mask);
    }
    for (const [index, axis] of axes.entries()) put(orthographicSheets[index], orthographic(map, axis), level - 1, variant);
  }
  for (const [index, cell] of sizes.entries()) save(cell, id, colorSheets[index]);
  for (const [index, axis] of axes.entries()) save(axis, id, orthographicSheets[index]);
  for (const [index, size] of sizes.entries()) {
    save(size === 96 ? gray : gray + '-' + size, id, graySheets[index]);
    save(size === 96 ? silhouettes : silhouettes + '-' + size, id, shapeSheets[index]);
  }
  if (baselineArt) saveComparison(element, before, after);

  const closeVariants = [], closeUpgrades = [];
  let bestSibling = { id: null, iou: 0 };
  for (let variant = 0; variant < slots; variant++) for (let step = 0; step < levels; step++) {
    const cell = masks[variant][step];
    for (let other = variant + 1; other < slots; other++) {
      const iou = agreement(cell, masks[other][step]);
      if (iou >= .85) closeVariants.push({ level: step + 1, left: variant, right: other, iou: +iou.toFixed(3) });
    }
    if (step > 0) {
      const iou = agreement(cell, masks[variant][step - 1]);
      if (iou >= .85) closeUpgrades.push({ level: step + 1, variant, iou: +iou.toFixed(3) });
    }
  }
  for (const sibling of grouped.get(group) ?? []) {
    // Same-level siblings, best match across the four saved style slots.
    let best = 0;
    for (let variant = 0; variant < slots; variant++) for (const neighbor of sibling.masks) {
      for (let step = 0; step < Math.min(levels, neighbor.length); step++) {
        best = Math.max(best, agreement(masks[variant][step], neighbor[step]));
      }
    }
    if (best > bestSibling.iou) bestSibling = { id: sibling.report.id, iou: +best.toFixed(3) };
    if (best > sibling.report.nearestSibling.iou) sibling.report.nearestSibling = { id, iou: +best.toFixed(3) };
  }
  const report = { id, group, levels, slots, closeVariants, closeUpgrades, nearestSibling: bestSibling };
  if (!grouped.has(group)) grouped.set(group, []);
  grouped.get(group).push({ masks, report });
  reports.push(report);
  if (reports.length % 20 === 0) console.log("Rendered", reports.length, "of", elements.length);
}
const coverage = reports.reduce((total, perId) => total + perId.levels * perId.slots, 0);
writeFileSync(path.resolve(output, "review.json"), JSON.stringify({ coverage, rotations: 4, sizes, reports }, null, 2) + "\n");
console.log("Rendered", coverage, "Original cells at", sizes.join(", "), "px through four rotations and three orthographic views");
