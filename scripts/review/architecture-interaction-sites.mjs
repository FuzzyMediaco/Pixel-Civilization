import assert from "node:assert/strict";
import { ELEMENT_BY_ID } from "../../src/game/catalog.ts";
import { GRID_MAX, GRID_MIN } from "../../src/game/mapBounds.ts";
import { planNetworkStroke } from "../../src/game/roadConstruction.ts";
import { buildOccupancyMap, planConstruction } from "../../src/game/simulation.ts";
import { getTerrainCell } from "../../src/game/terrain.ts";

const size = 6;
const key = ([x, z]) => `${x},${z}`;
const line = (origin, step, length) => Array.from({ length }, (_, i) =>
  [origin[0] + step[0] * i, origin[1] + step[1] * i]);

/** Pick editing ground using the same saved island and canonical build rules on every build. */
export function interactionSites(world) {
  assert.equal(world.mode, "god", "Use a synthetic God Mode fixture for repeatable edits.");
  const focus = ["gx", "gz"].map(axis => world.elements.map(site => site[axis])
    .sort((a, b) => a - b)[world.elements.length >> 1] ?? 0);
  const candidates = [];
  for (let z = GRID_MIN + 1; z < GRID_MAX; z++) {
    for (let x = GRID_MIN + 1; x < GRID_MAX; x++) candidates.push([x, z]);
  }
  const distance = ([x, z]) => (x - focus[0]) ** 2 + (z - focus[1]) ** 2;
  candidates.sort((a, b) => distance(a) - distance(b));
  const occupancy = buildOccupancyMap(world.elements);
  const reserved = new Set();
  const empty = tile => !occupancy.has(key(tile)) && !reserved.has(key(tile)) &&
    getTerrainCell(world, ...tile).kind === "land";
  const legal = (tile, def, level) => planConstruction(world, ELEMENT_BY_ID[def],
    ...tile, level, 0, true, undefined, occupancy).valid;
  function reserveTiles(tiles) {
    for (const tile of tiles) reserved.add(key(tile));
    return tiles;
  }
  function findLine(length, verify, label, verifyPath = () => true) {
    for (const tile of candidates) {
      for (const axis of [[1, 0], [0, 1]]) {
        const path = line(tile, axis, length);
        if (path.every(point => empty(point) && verify(point)) && verifyPath(path)) return reserveTiles(path);
      }
    }
    throw Error(`Could not find a clear ${label} run in ${world.islandId}.`);
  }

  const roads = findLine(size, tile => legal(tile, "roads", 1), "road", path => {
    const samples = path.map(([gx, gz]) => ({ gx, gz }));
    const plan = planNetworkStroke(world, "roads", samples, 1, 0, false, { occupancy });
    return plan.valid && plan.pieces.length === samples.length;
  });
  const sculpt = findLine(3, ([x, z]) => [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]
    .every(empty), "sculpt");
  const houses = [];
  for (const tile of candidates) {
    if (!empty(tile) || !legal(tile, "house", 1) || !legal(tile, "house", 2)) continue;
    if (houses.some(([x, z]) => Math.abs(x - tile[0]) + Math.abs(z - tile[1]) < 3)) continue;
    reserveTiles([tile]);
    houses.push(tile);
    if (houses.length === 3) break;
  }
  assert.equal(houses.length, 3, "A place, move and second selection site are required.");
  return { focus, roads, sculpt, homes: houses };
}

export async function seedBenchmarkIsland(page, origin, snapshot) {
  await page.goto(new URL("/privacy.html", origin).href);
  await page.evaluate(save => new Promise((resolve, reject) => {
    localStorage.setItem("pixel.civ.pre-store-device-modes.v1", '["mode_god"]');
    const request = indexedDB.open("pixel-civilization-player-data", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("meta");
      request.result.createObjectStore("saves", { keyPath: ["profile", "key"] }).createIndex("profile", "profile");
      request.result.createObjectStore("backups", { keyPath: ["profile", "key", "label"] }).createIndex("profile", "profile");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("saves", "readwrite");
      const saves = tx.objectStore("saves");
      const row = { profile: "guest", rev: "architecture-interaction", version: 0, dirty: false };
      saves.put({ ...row, key: "pixel_civ_last_mode", data: "god" });
      saves.put({ ...row, key: "pixel_civ_save_v1_god", data: save });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), snapshot);
}
