/**
 * Export the Modernist house's five levels (surface voxels only) for the opening-screen loader.
 * From the repository root: node --import tsx scripts/opening/dump-house.mjs public/opening/house.json
 */
import fs from "node:fs";
import "../../src/game/designs/index.ts";
import { voxels } from "../voxel-illustration.mjs";
import { getVoxelStyleColor, packVoxKey } from "../../src/game/voxelCore.ts";
const VARIANT = 2; // Modernist
const lin2s = c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
const levels = [];
for (let lv = 1; lv <= 5; lv++) {
  const m = voxels("house", lv, VARIANT), pal = [], idx = new Map(), all = new Map();
  for (const [k, s] of m) all.set(k, s);
  const has = (x, y, z) => all.has(packVoxKey(x, y, z));
  const vox = [];
  for (const [k, s] of m) {
    const x = ((k >>> 20) & 1023) - 512, y = ((k >>> 10) & 1023) - 512, z = (k & 1023) - 512;
    if (has(x + 1, y, z) && has(x, y + 1, z) && has(x, y, z + 1)) continue; // hidden from the camera
    if (!idx.has(s)) { idx.set(s, pal.length); pal.push("#" + getVoxelStyleColor(s).map(lin2s).map(n => n.toString(16).padStart(2, "0")).join("")); }
    vox.push(x, y, z, idx.get(s));
  }
  levels.push({ pal, vox });
}
fs.writeFileSync(process.argv[2], JSON.stringify(levels));
console.log("house levels", levels.map(l => l.vox.length / 4).join(", "));
