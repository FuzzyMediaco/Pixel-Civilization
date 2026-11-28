// Bake the Modernist loader's progressive voxel construction without making a loading phone render geometry.
// From the repo root: node scripts/opening/bake-house-frames.mjs
// Uses the same export-only @napi-rs/canvas encoder as the other opening art.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";

const readJSON = name => JSON.parse(fs.readFileSync("public/opening/" + name, "utf8"));
const island = readJSON("island.json");
const levels = readJSON("house.json").map(({ pal, vox }) => {
  const shades = pal.map(hex => {
    const color = parseInt(hex.slice(1), 16);
    return [1.04, .84, .68].map(light => {
      const rgb = [color >> 16, color >> 8 & 255, color & 255].map(c => Math.min(255, Math.floor(c * light)));
      return "rgb(" + rgb.join(",") + ")";
    });
  });
  const voxels = new Map();
  for (let i = 0; i < vox.length; i += 4) {
    const [x, y, z, material] = vox.slice(i, i + 4);
    voxels.set([x, y, z].join(","), { x, y, z, color: pal[material], shades: shades[material] });
  }
  return voxels;
});

const clamp = t => Math.max(0, Math.min(1, t));
function changeDelay(v) {
  const h = Math.imul(v.x, 374761393) + Math.imul(v.y, 668265263) + Math.imul(v.z, 2147483647);
  return (Math.imul(h ^ h >>> 13, 1274126177) >>> 0) / 2 ** 32;
}
function upgrade(from, to) {
  const height = Math.max(...[...to.values()].map(v => v.y)) + 1;
  const previousHeight = Math.max(...[...from.values()].map(v => v.y)) + 1;
  const changes = [];
  for (const key of new Set([...from.keys(), ...to.keys()])) {
    const earlier = from.get(key), later = to.get(key), v = later ?? earlier;
    let delay = 0;
    // Build from the foundation up while the previous house is still occupied. Remove old
    // exterior voxels late so the roof and walls never vanish between two completed levels.
    if (!later) delay = .55 + (1 - v.y / previousHeight) * .13 + changeDelay(v) * .07;
    else if (!earlier) delay = .04 + v.y / height * .36 + changeDelay(v) * .08;
    else if (earlier.color !== later.color) delay = .17 + v.y / height * .34 + changeDelay(v) * .05;
    changes.push({ earlier, later, v, delay });
  }
  return changes.sort((a, b) => (a.v.x + a.v.y + a.v.z) - (b.v.x + b.v.y + b.v.z));
}

const project = (x, y, z) => [island.ox + island.s * (x - z), island.oy + island.s * (.5 * (x + z) - 1.12 * y)];
// Include the lift and overshoot of an incoming block, and the drop of an outgoing one.
let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
for (const level of levels) for (const {x, y, z} of level.values()) {
  for (const [sx, sy, sz] of [[x - .1, y + 7, z + 1.1], [x + 1.1, y - 2, z - .1], [x - .1, y + 7, z - .1], [x + 1.1, y - 2, z + 1.1]]) {
    const [px, py] = project(sx, sy, sz);
    xMin = Math.min(xMin, px); xMax = Math.max(xMax, px);
    yMin = Math.min(yMin, py); yMax = Math.max(yMax, py);
  }
}
const x = Math.floor(xMin) - 3, y = Math.floor(yMin) - 3;
const width = Math.ceil(xMax) - x + 3, height = Math.ceil(yMax) - y + 3;
const steps = 12, upgrades = levels.length - 1, count = 1 + upgrades * steps;
const cellWidth = Math.ceil(width / 2), cellHeight = Math.ceil(height / 2);
const columns = Math.ceil(Math.sqrt(count * cellHeight / cellWidth));
const atlas = createCanvas(columns * cellWidth, Math.ceil(count / columns) * cellHeight);
const ctx = atlas.getContext("2d");

function cube(v, size, lift, colors) {
  const inset = (1 - size) / 2;
  const x0 = v.x + inset, y0 = v.y + inset + lift, z0 = v.z + inset;
  const x1 = x0 + size, y1 = y0 + size, z1 = z0 + size;
  const a = project(x0, y1, z0), b = project(x1, y1, z0), c = project(x1, y1, z1), d = project(x0, y1, z1);
  const e = project(x1, y0, z0), f = project(x1, y0, z1), g = project(x0, y0, z1);
  for (const [face, corners] of [[0, [a,b,c,d]], [1, [b,e,f,c]], [2, [d,c,f,g]]]) {
    ctx.fillStyle = colors[face]; ctx.beginPath(); ctx.moveTo(...corners[0]);
    for (const corner of corners.slice(1)) ctx.lineTo(...corner);
    ctx.closePath(); ctx.fill();
  }
}
for (let level = 0; level < upgrades; level++) {
  const plan = upgrade(levels[level], levels[level + 1]);
  for (let step = level === 0 ? 0 : 1; step <= steps; step++) {
    const frame = level * steps + step;
    ctx.setTransform(cellWidth / width, 0, 0, cellHeight / height, (frame % columns) * cellWidth - x * cellWidth / width, Math.floor(frame / columns) * cellHeight - y * cellHeight / height);
    for (const { earlier, later, v, delay } of plan) {
      if (step === 0 || step === steps) {
        const source = step === 0 ? earlier : later;
        if (source) cube(source, 1.01, 0, source.shades);
        continue;
      }
      const progress = clamp((step / steps - delay) / (later ? .29 : .24));
      if (!later) {
        const eased = progress < .5 ? 2 * progress ** 2 : 1 - (2 - 2 * progress) ** 2 / 2;
        if (progress < 1) cube(v, Math.max(.02, 1 - eased), -progress * .45, earlier.shades);
      } else if (!earlier) {
        const overshoot = 1 + 2.9 * (progress - 1) ** 3 + 1.9 * (progress - 1) ** 2;
        if (progress > 0) cube(v, Math.min(1.06, overshoot), (1 - clamp(progress * 1.4)) * 1.2, later.shades);
      } else if (earlier.color === later.color) {
        cube(v, 1.01, 0, v.shades);
      } else {
        cube(v, 1 + Math.sin(progress * Math.PI) * .18, 0, progress > .5 ? later.shades : earlier.shades);
      }
    }
  }
}
fs.writeFileSync("public/opening/house-frames.webp", atlas.toBuffer("image/webp", 85));
const first = createCanvas(cellWidth, cellHeight);
first.getContext("2d").drawImage(atlas, 0, 0, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
fs.writeFileSync("src/opening/houseFirst.webp", first.toBuffer("image/webp", 85));
const geometry = { islandWidth: island.w, islandHeight: island.h, x, y, width, height, cellWidth, cellHeight, columns, steps, upgrades };
fs.writeFileSync("src/opening/houseFrames.json", JSON.stringify(geometry, null, 2) + "\n");
console.log(count, "house frames,", atlas.width, "×", atlas.height, "pixels");
