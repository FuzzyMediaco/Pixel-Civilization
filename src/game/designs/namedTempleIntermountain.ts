import { TempleVoxels } from "./templeVoxelKit";

const light = "#e7e3d4";
const trim = "#f0ead7";
const shadow = "#c5bfae";
const glass = "#73888c";
const warmGlass = "#9d8060";
const gold = "#cca456";

export function redCliffs(a: TempleVoxels) {
  const h = 7 + a.rise, wall = "#e1c5b1", edge = "#efdfce";
  a.shell(-12, 0, -9, 12, h, 8, wall);
  a.shell(-8.5, 0, -7, 8.5, h + 2, 8.6, edge);
  a.shell(-4.7, 0, -3, 4.7, h + 4, 9.5, wall);
  a.shaft(0, 3, h + 4, h + 13, 2.7, edge);
  a.frontWindow(0, h + 5, 5.7, 2.1, 6, true, warmGlass);
  a.spire(0, 3, h + 13, 8 + a.rise, 2.3, wall);
  a.box(-.55, h + 21 + a.rise, 2.5, .55, h + 23 + a.rise, 3.5, gold);
  a.frontWindow(0, 1, 9.5, 3.4, h, true, "#967654");
  if (a.level >= 2) for (const x of [-10, -6, 6, 10]) {
    a.frontWindow(x, 2, x === -10 || x === 10 ? 8 : 8.6, 1.8, 4, true, warmGlass);
    a.box(x - 1.2, 0, 7.7, x - .45, 6, 9.35, edge);
  }
  if (a.level >= 3) a.roofPiers([-8.5, -4.6, 4.6, 8.5], 8, 9.7, h + 1, edge);
  if (a.level >= 4) { a.stairs(0, 9.5, 7, 2, edge); a.walk(0, 11, 16, 4, "#c1ac8f"); }
  if (a.level >= 5) for (const x of [-11.5, 11.5]) a.palm(x, 12.5, 6);
}

export function bountiful(a: TempleVoxels) {
  const h = 8 + a.rise;
  a.shell(-13, 0, -8, 13, h - 1, 6, "#e0ded2");
  a.shell(-6.5, 0, -10, 6.5, h + 3, -2, light);
  a.shell(-5, 0, -2, 5, h + 1, 9, light);
  a.shell(-3.5, h, -4.5, 3.5, h + 9, 2.5, trim);
  a.shaft(0, -1, h + 9, h + 15, 1.95, light);
  a.spire(0, -1, h + 15, 6 + a.rise, 1.65, shadow);
  a.box(-.4, h + 21 + a.rise, -1.4, .4, h + 23 + a.rise, -.6, gold);
  a.frontWindow(0, 2, 9, 3.1, h - 1, true, glass);
  if (a.level >= 2) {
    for (const x of [-9.5, 9.5]) a.shell(x - 2.3, 0, 3, x + 2.3, h - 2, 8, trim);
    a.frontWindow(0, h + 3, 2.5, 1.4, 5, false, "#606f76");
  }
  if (a.level >= 3) {
    a.roofPiers([-11.8, -8, -4.2, 4.2, 8, 11.8], 10, 11.2, 5, trim);
    for (const x of [-10, -6, 6, 10]) {
      a.box(x - 1.6, 4, 8, x + 1.6, 5, 11.6, trim);
      a.box(x - 2, 5, 7.8, x + 2, 6, 11.8, shadow);
    }
  }
  if (a.level >= 4) { a.stairs(0, 9, 6, 3, trim); a.walk(0, 11, 16, 5, "#bab4a8"); }
  if (a.level >= 5) for (const x of [-11, 11]) a.bed(x - 2, 12.5, x + 2, 14.7, "#9b726a");
}

export function draper(a: TempleVoxels) {
  const h = 8 + a.rise, masonry = "#c9c9c1";
  a.shell(-12, 0, -11, 12, h, 7.5, masonry);
  a.shell(-9.6, h - 1, -8, 9.6, h + 1, 6, light);
  a.shell(-6.3, h, -5.5, 6.3, h + 3, 4.9, masonry);
  a.shaft(0, .8, h + 3, h + 7, 4.1, light);
  a.shaft(0, .8, h + 7, h + 16, 2.6, light);
  for (const x of [-2.4, 2.4]) a.shaft(x, 1.3, h + 8, h + 14, .9, shadow);
  a.spire(0, .8, h + 16, 3 + a.rise, 1.35, light);
  a.box(-.5, h + 19 + a.rise, .3, .5, h + 21 + a.rise, 1.3, gold);
  a.frontWindow(0, 0, 7.5, 3.5, 4, false, "#657778");
  if (a.level >= 2) for (const x of [-9.5, -7, -4.5, 4.5, 7, 9.5]) {
    a.frontWindow(x, 1, 7.5, 1.4, h - 2, false, glass);
    a.box(x - 1.12, 0, 7.1, x - .4, 6, 8.4, light);
  }
  if (a.level >= 3) {
    a.roofPiers([-11.4, -8.2, -5.4, 5.4, 8.2, 11.4], 7.3, 8.8, h - 1, light);
    a.cornice(0, .8, h + 6, 4.5, trim);
  }
  if (a.level >= 4) { a.stairs(0, 8, 9, 3, light); a.walk(0, 11, 16, 5.2, "#a9a18c"); }
  if (a.level >= 5) for (const x of [-12, 12]) a.cypress(x, 11, 5, "#738147");
}

export function mountTimpanogos(a: TempleVoxels) {
  const h = 7 + a.rise, wall = "#c6c9c0";
  a.shell(-13, 0, -10, -3, h, 6, wall);
  a.shell(3, 0, -10, 13, h, 6, wall);
  a.shell(-5, 0, -9, 5, h + 3, 9, light);
  a.shaft(0, 3, h + 3, h + 17, 2.85, light);
  a.frontWindow(0, h + 6, 5.85, 1.9, 9, true, "#6f8181");
  a.spire(0, 3, h + 17, 3 + a.rise, 1.4, trim);
  a.box(-.5, h + 20 + a.rise, 2.5, .5, h + 22 + a.rise, 3.5, gold);
  a.frontWindow(0, 1, 9, 3.8, h + 1, true, "#8aa6a1");
  if (a.level >= 2) {
    for (const x of [-11, -8, 8, 11]) a.frontWindow(x, 2, 6, 1.55, h - 3, true, glass);
    a.roofPiers([-5.4, 5.4], 7.8, 9.7, h, trim);
  }
  if (a.level >= 3) {
    a.shell(-3.6, 0, 7.5, 3.6, 5, 11, light);
    a.frontWindow(0, 1, 11, 3, 4, true, warmGlass);
    a.box(-13.5, h - 1, -10.5, -3, h, 6.5, trim);
    a.box(3, h - 1, -10.5, 13.5, h, 6.5, trim);
  }
  if (a.level >= 4) { a.stairs(0, 11, 8, 2, light); a.walk(0, 12, 16, 6, "#ad9f86"); }
  if (a.level >= 5) for (const x of [-12, 12]) a.cypress(x, 12.3, 6, "#518053");
}

export function cardston(a: TempleVoxels) {
  const h = 5 + a.rise, stone = "#d1c8ae";
  a.shell(-12.5, 0, -5, 12.5, h, 6, stone);
  a.shell(-6.7, 0, -11.5, 6.7, h + 2, 10, stone);
  a.shell(-8.7, h, -7.5, 8.7, h + 5, 7.5, light);
  a.shell(-5.3, h + 5, -5.2, 5.3, h + 9, 5.2, light);
  a.box(-5.6, h + 8, -5.6, 5.6, h + 9, 5.6, trim);
  a.frontWindow(0, 1, 10, 4.3, 4, false, "#6b685a");
  for (const x of [-3, -1, 1, 3]) a.frontWindow(x, h + 3, 5.2, .9, 4, false, "#927a51");
  if (a.level >= 2) {
    a.roofPiers([-5.7, -2.4, 2.4, 5.7], 9.5, 10.9, h, trim);
    a.frontWindow(0, h + 1, 7.5, 6, 1.9, false, warmGlass);
  }
  if (a.level >= 3) {
    a.box(-8.8, h + 4, -7.6, 8.8, h + 5, 7.6, shadow);
    for (const side of [-1, 1] as const) for (const z of [-3.5, -1, 1.5, 4]) a.sideWindow(side * 5.3, h + 6, z, 1.2, 3, side, glass);
  }
  if (a.level >= 4) { a.stairs(0, 10.7, 9, 3, light); a.walk(0, 13, 16, 7, "#b8ab91"); }
  if (a.level >= 5) {
    a.bed(-11, 10, -6, 14, "#7e8d54");
    a.bed(6, 10, 11, 14, "#7e8d54");
  }
}

export function idahoFalls(a: TempleVoxels) {
  const h = 7 + a.rise;
  a.shell(-12.8, 0, -8, 12.8, h - 2, 5.7, shadow);
  a.shell(-7.5, 0, -9.7, 7.5, h + 3, 7.5, light);
  a.shaft(0, -.3, h + 3, h + 8, 5.3, trim);
  a.shaft(0, -.3, h + 8, h + 12, 3.85, light);
  a.shaft(0, -.3, h + 12, h + 17, 2.55, trim);
  a.shaft(0, -.3, h + 17, h + 21, 1.45, light);
  a.box(-.55, h + 21, -.85, .55, h + 23, .25, gold);
  a.frontWindow(0, 1, 7.5, 3.5, 5, false, "#66685f");
  if (a.level >= 2) for (const x of [-5.8, 5.8]) {
    a.frontWindow(x, 1, 7.5, 2.4, h + 1, false, glass);
    a.box(x - 1.7, h, 7.1, x + 1.7, h + 1, 8.6, trim);
  }
  if (a.level >= 3) {
    a.roofPiers([-7.1, -4.4, 4.4, 7.1], 7.25, 8.7, h + 3, trim);
    for (const x of [-10.5, 10.5]) a.shell(x - 1.6, 0, 3, x + 1.6, 4, 8.4, light);
  }
  if (a.level >= 4) {
    a.stairs(0, 8.5, 9, 3, trim);
    a.walk(0, 11, 16, 6, "#b8b49e");
  }
  if (a.level >= 5) {
    a.box(-4, 0, 12, 4, 1, 15.5, "#9c9e88");
    a.box(-3.1, 0, 12.5, 3.1, 1, 15, "#598989");
    a.bed(-10, 11.5, -6, 14.7, "#9c6554");
    a.bed(6, 11.5, 10, 14.7, "#9c6554");
  }
}

export function rexburg(a: TempleVoxels) {
  const h = 11 + a.rise;
  a.shell(-9, 0, -13, 9, h, 4, "#d9dcd3");
  a.shell(-6.6, 0, 2, 6.6, h + 1, 9, light);
  a.shaft(0, 5.4, 0, h + 6, 3.7, trim);
  a.shaft(0, 5.4, h + 6, h + 10, 2.5, light);
  a.spire(0, 5.4, h + 10, 9 + a.rise, 2.2, trim);
  a.box(-.5, h + 19 + a.rise, 4.9, .5, h + 21 + a.rise, 5.9, gold);
  a.frontWindow(0, 0, 9.1, 3.2, 4, false, warmGlass);
  if (a.level >= 2) for (const side of [-1, 1] as const) for (const z of [-9, -6, -3, 0]) {
    a.sideWindow(side * 9, 1, z, 1.15, h - 2, side, glass);
    a.box(side * 9 - 1, 0, z - 1.45, side * 9 + 1, h - 1, z - .55, light);
  }
  if (a.level >= 3) {
    a.shell(-4.5, 0, 8.2, 4.5, 4, 12.3, "#b4b5a7");
    a.frontWindow(0, 0, 12.3, 3.7, 3, false, warmGlass);
    a.frontWindow(0, h, 9.1, 2.1, 4, false, "#a8b7b5");
  }
  if (a.level >= 4) { a.stairs(0, 12.5, 6, 2, light); a.walk(0, 13.5, 16, 5, "#a9aa9c"); }
  if (a.level >= 5) for (const x of [-11, 11]) a.cypress(x, 10.5, 6);
}

export function ogden(a: TempleVoxels) {
  const h = 10 + a.rise;
  a.shell(-12, 0, -9.7, 12, h - 2, 7.5, "#dfd4bf");
  a.shell(-8.7, 0, -8.4, 8.7, h + 2, 8.5, light);
  a.shell(-5, 0, 2.5, 5, h + 3, 10.2, trim);
  a.shaft(0, .7, h + 3, h + 8, 3.4, light);
  a.shaft(0, .7, h + 8, h + 13, 2.2, trim);
  a.spire(0, .7, h + 13, 7 + a.rise, 1.7, "#d2c5a0");
  a.box(-.52, h + 20 + a.rise, .2, .52, h + 22 + a.rise, 1.2, gold);
  a.frontWindow(0, 3, 10.2, 3.5, h - 2, false, warmGlass);
  if (a.level >= 2) {
    a.roofPiers([-10.7, -7.5, -4.7, 4.7, 7.5, 10.7], 7.2, 8.6, h - 1, trim);
    for (const x of [-6.8, 6.8]) a.frontWindow(x, 2, 8.5, 1.8, h - 2, false, warmGlass);
  }
  if (a.level >= 3) {
    a.roofPiers([-3, -1, 1, 3], 10.4, 11.5, 4, light);
    a.box(-4, 3, 9.4, 4, 5, 12, trim);
  }
  if (a.level >= 4) { a.stairs(0, 11.8, 8.4, 3, trim); a.walk(0, 13.5, 16, 5.5, "#ab9a80"); }
  if (a.level >= 5) {
    for (const x of [-11.5, 11.5]) a.cypress(x, 12, 4, "#657744");
    a.bed(-9.5, 12, -5, 14, "#ad7273");
    a.bed(5, 12, 9.5, 14, "#ad7273");
  }
}

export function boise(a: TempleVoxels) {
  const h = 5 + a.rise, wall = "#dadbd0";
  a.shell(-9, 0, -10.8, 9, h, 10, wall);
  a.gable(-9.4, h, -11.2, 9.4, 10.6, 6 + a.rise, "#555958", light);
  const spires = [[-10, -9.5, 7], [10, -9.5, 7], [-10.5, 0, 9], [10.5, 0, 9], [-7.4, 9, 12], [7.4, 9, 14]];
  for (const [x, z, height] of spires) {
    a.shaft(x, z, 0, h + height, 1.65, light);
    a.spire(x, z, h + height, 5 + a.rise, 1.4, trim);
  }
  a.box(6.95, h + 19 + a.rise, 8.55, 7.85, h + 21 + a.rise, 9.45, gold);
  a.frontWindow(0, 1, 10, 3.7, 4, true, glass);
  if (a.level >= 2) {
    for (const x of [-5.8, -3.5, 3.5, 5.8]) a.frontWindow(x, 2, 10, 1.3, h - 2, true, glass);
    a.roofPiers([-6.7, 6.7], 9.6, 11.7, h - 1, trim);
  }
  if (a.level >= 3) {
    a.shell(-4.5, 0, 9.6, 4.5, h - 1, 12, light);
    a.frontWindow(0, 1, 12, 3.5, 3, false, warmGlass);
    a.box(-4.8, h - 1, 9.4, 4.8, h, 12.3, trim);
  }
  if (a.level >= 4) { a.stairs(0, 12, 7.5, 2, light); a.walk(0, 13, 16, 5, "#ada895"); }
  if (a.level >= 5) for (const x of [-12, 12]) a.cypress(x, 11.5, 4, "#758457");
}

export function twinFalls(a: TempleVoxels) {
  const h = 5 + a.rise;
  a.shell(-13, 0, -7, 13, h, 7.2, "#dedac6");
  a.shell(-13, 0, 2, -4.8, h + 2, 9, light);
  a.shaft(-8.8, 5.8, h + 2, h + 9, 3.55, trim);
  a.shaft(-8.8, 5.8, h + 9, h + 14, 2.5, light);
  a.shaft(-8.8, 5.8, h + 14, h + 21, 1.5, trim);
  a.spire(-8.8, 5.8, h + 21, 4 + a.rise, 1, "#cfc3ad");
  a.box(-9.3, h + 25 + a.rise, 5.3, -8.3, h + 27 + a.rise, 6.3, gold);
  a.frontWindow(-8.8, h + 3, 9.35, 1.65, 5, false, glass);
  a.frontWindow(-8.8, 1, 9, 3, 4, false, "#867051");
  if (a.level >= 2) for (const x of [-2, 1.5, 5, 8.5, 11.2]) {
    a.frontWindow(x, 1, 7.2, 1.4, h - 1, false, glass);
    a.box(x - .7, h - 1, 7, x + .7, h, 8.65, trim);
  }
  if (a.level >= 3) {
    a.roofPiers([-4, .3, 3.8, 7.4, 10.2, 12.3], 7, 8.2, h, trim);
    a.box(-4.7, h - 1, 6.9, 13.3, h + 1, 8.3, light);
    a.frontWindow(-8.8, h + 10, 8.3, 1.4, 4, false, "#6f8588");
  }
  if (a.level >= 4) { a.stairs(-8.8, 9, 6, 2, trim); a.walk(-8.8, 11, 15.7, 4, "#a9a394"); }
  if (a.level >= 5) a.bed(-2.5, 10.5, 11, 13.3, "#917b45");
}

export function mesa(a: TempleVoxels) {
  const h = 9 + a.rise, sand = "#ceb898", cream = "#e4cfac", shade = "#aa9370";
  a.shell(-12, 0, -9, 12, h - 2, 7.7, sand);
  a.shell(-10.6, h - 2, -8.2, 10.6, h + 3, 6.8, cream);
  a.box(-11.4, h + 2, -8.7, 11.4, h + 3, 7.4, shade);
  a.box(-10.7, h + 3, -8.3, 10.7, h + 4, 7.1, cream);
  a.frontWindow(0, 0, 7.7, 5.6, 4, false, "#6d6a52");
  if (a.level >= 2) {
    for (const x of [-8.5, -6, -3.5, -1, 1.5, 4, 6.5, 9]) a.frontWindow(x, h - 2, 6.8, 1.3, 4, false, "#788376");
    a.roofPiers([-3.6, 3.6], 7.3, 8.8, 4, cream);
  }
  if (a.level >= 3) for (const x of [-9.7, -7.3, -4.6, -2.1, .4, 2.8, 5.2, 7.8, 10]) {
    a.box(x - .4, h - 3, 6.5, x + .4, h + 3, 7.4, cream);
    a.box(x - .7, h + 1, 6.9, x + .7, h + 2, 7.8, "#c1a77c");
  }
  if (a.level >= 4) {
    a.stairs(0, 7.9, 10.3, 3, cream);
    a.walk(0, 10.5, 16, 7, "#aa936e");
  }
  if (a.level >= 5) {
    a.box(-4, 0, 11.3, 4, 1, 15.5, "#bca483");
    a.box(-3.4, 0, 11.8, 3.4, 1, 15, "#549692");
    for (const x of [-12, 12]) a.palm(x, 12, 7);
  }
}

export function gilbert(a: TempleVoxels) {
  const h = 10 + a.rise, pale = "#d4cbb7", crown = "#c7b593";
  a.shell(-12.5, 0, -9, 12.5, h - 3, 8, pale);
  a.shell(-10, 0, -8.3, 10, h + 1, 7.3, light);
  a.shell(-6, 0, -6, 6, h + 4, 8.5, trim);
  a.shaft(0, .5, h + 4, h + 8, 3.3, light);
  a.spire(0, .5, h + 8, 12 + a.rise, 3.2, crown);
  a.box(-.6, h + 20 + a.rise, -.05, .6, h + 22 + a.rise, 1.05, gold);
  a.frontWindow(0, 2, 8.5, 3.8, h - 1, true, "#98795a");
  if (a.level >= 2) for (const x of [-8.5, 8.5]) {
    a.frontWindow(x, 1, 7.3, 1.75, h - 1, false, glass);
    a.box(x - 1.45, h, 6.8, x + 1.45, h + 1, 8.2, pale);
  }
  if (a.level >= 3) {
    a.roofPiers([-10.2, -6.5, -4.2, 4.2, 6.5, 10.2], 7.3, 9.2, h - 1, light);
    a.box(-5.3, h + 2, 8, 5.3, h + 3, 9.45, crown);
  }
  if (a.level >= 4) { a.stairs(0, 9.1, 7.8, 2, trim); a.walk(0, 10.5, 16, 5, "#ab9d84"); }
  if (a.level >= 5) for (const x of [-11.8, 11.8]) a.palm(x, 11.5, 7);
}

export function phoenix(a: TempleVoxels) {
  const h = 5 + a.rise, wall = "#d5c49e", sill = "#e3d3b5";
  a.shell(-13, 0, -9.5, 13, h, 7.5, wall);
  a.shell(-8, 0, -8, 8, h + 2, 8.6, light);
  a.shell(-4.8, h + 2, -5, 4.8, h + 6, 4.9, sill);
  a.shaft(0, -.3, h + 6, h + 11, 3.3, wall);
  a.shaft(0, -.3, h + 11, h + 14, 2.1, sill);
  a.spire(0, -.3, h + 14, 6 + a.rise, 1.6, wall);
  a.box(-.52, h + 20 + a.rise, -.85, .52, h + 22 + a.rise, .25, gold);
  for (const x of [-4.8, 0, 4.8]) a.frontWindow(x, 1, 8.6, 2.8, 4, false, warmGlass);
  if (a.level >= 2) for (const x of [-10.2, 10.2]) {
    a.frontWindow(x, 1, 7.5, 1.8, h - 1, true, warmGlass);
    a.box(x - 1.65, h - 1, 7.1, x + 1.65, h, 8.4, sill);
  }
  if (a.level >= 3) {
    a.roofPiers([-6.9, -3, 3, 6.9], 9.7, 10.8, 4, sill);
    a.box(-7.4, 4, 7.4, 7.4, 5, 11.2, sill);
  }
  if (a.level >= 4) { a.stairs(0, 11, 8.5, 2, light); a.walk(0, 12.5, 16, 7, "#aa9270"); }
  if (a.level >= 5) {
    a.box(-2.6, 0, 12.8, 2.6, 1, 15.4, "#699586");
    for (const x of [-10.5, 10.5]) a.bed(x - 2, 11.5, x + 2, 14.3, "#8d8354");
  }
}

export function tucson(a: TempleVoxels) {
  const h = 6 + a.rise, sand = "#e6d4ba", blue = "#587e89";
  a.shell(-12, 0, -9, 12, h, 8, sand);
  a.shell(-6.8, 0, -6, 6.8, h + 2, 9, light);
  a.shaft(0, 1, h + 2, h + 4, 4.9, trim);
  a.dome(0, 1, h + 4, 5 + a.rise, 4.6, blue);
  a.shaft(0, 1, h + 9 + a.rise, h + 11 + a.rise, 1.1, trim);
  a.spire(0, 1, h + 11 + a.rise, 2, .85, gold);
  a.frontWindow(0, 1, 9, 4.3, 4, true, warmGlass);
  if (a.level >= 2) for (const x of [-9, 9]) {
    a.frontWindow(x, 1, 8, 2.35, h - 1, true, warmGlass);
    a.box(x - 2.4, 0, 7.6, x - 1.45, h - 1, 9.1, light);
  }
  if (a.level >= 3) {
    a.roofPiers([-11.5, -6.7, 6.7, 11.5], 7.8, 9.3, h - 1, trim);
    a.box(-7, h + 1, 8.5, 7, h + 2, 9.5, "#d0bf9e");
  }
  if (a.level >= 4) { a.stairs(0, 9.4, 7, 2, sand); a.walk(0, 11, 16, 5, "#ad9b79"); }
  if (a.level >= 5) for (const x of [-11.8, 11.8]) {
    a.box(x - .55, 0, 12, x + .55, 4, 13.15, "#70845f");
    a.box(x - 1.8, 1, 12, x + 1.8, 2, 13.15, "#76886c");
  }
}
