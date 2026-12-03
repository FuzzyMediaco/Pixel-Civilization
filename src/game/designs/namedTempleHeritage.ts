import { TempleVoxels } from "./templeVoxelKit";

const paintedWood = "#e4dcc4";
const stone = "#e8dfc8";
const paleStone = "#e6decf";
const trim = "#f3e9d4";
const lead = "#4e5556";
const glass = "#718b8e";
const warmGlass = "#947657";
const gold = "#c9a456";

export function kirtland(a: TempleVoxels) {
  const h = 9 + a.rise;
  a.shell(-9, 0, -12, 9, h, 10, paintedWood);
  a.gable(-10, h, -13, 10, 11, 5 + a.rise, "#85786c", trim);
  const belfry = h + 9 + a.rise;
  a.shaft(0, 8, h - 2, belfry, 3.3, "#e9e7d9");
  a.cornice(0, 8, belfry - 1, 3.9, "#f7f2e4");
  for (const x of [-2.25, 2.25]) for (const z of [5.75, 10.25]) {
    a.box(x - .75, belfry, z - .75, x + .75, belfry + 5, z + .75, "#f5f0e3");
  }
  a.cornice(0, 8, belfry + 5, 3.5, "#f7f2e4");
  a.spire(0, 8, belfry + 6, 4, 3.15, "#9e9d8f");
  a.box(-.45, belfry + 10, 7.6, .45, belfry + 12, 8.5, "#777363");
  a.frontWindow(0, 1, 10, 3.4, 4, true, "#604835");
  for (const side of [-1, 1] as const) for (const z of [-8, -3, 2, 7]) {
    a.sideWindow(side * 9, 2, z, 2, 3, side, glass);
    if (a.level >= 2) a.sideWindow(side * 9, 6, z, 2.2, h - 6, side, glass);
  }
  if (a.level >= 2) {
    a.frontWindow(-5, 3, 10, 2, 5, true, glass);
    a.frontWindow(5, 3, 10, 2, 5, true, glass);
    a.box(-2.8, 0, 10.2, -1.7, 5, 12.5, trim);
    a.box(1.7, 0, 10.2, 2.8, 5, 12.5, trim);
    a.box(-2.8, 4, 10.2, 2.8, 5, 12.5, paintedWood);
  }
  if (a.level >= 3) {
    for (const x of [-6.5, -1.8, 3.5, 8]) {
      a.box(x - 1.5, h + 1, -10, x + 1.5, h + 4, -4, trim);
      a.gable(x - 1.7, h + 4, -10, x + 1.7, -4, 2, "#85786c", paintedWood);
    }
    a.frontWindow(0, h + 2, 11, 2.5, 2, false, "#777b79");
  }
  if (a.level >= 4) { a.stairs(0, 10, 5, 2, stone); a.walk(0, 11, 16, 3.5, "#c3ad83"); }
  if (a.level >= 5) {
    a.bed(-12, 8, -8, 12, "#928947");
    a.bed(7, 9, 11, 13, "#928947");
    a.cornice(0, 8, belfry + 9, 1.2, "#b1aa8a");
  }
}

export function palmyra(a: TempleVoxels) {
  const h = 6 + a.rise;
  a.shell(-11, 0, -9, 11, h, 6, "#c9cbbe");
  a.box(-11.5, h - 1, -9.5, 11.5, h, 6.5, "#e2e1d4");
  a.shell(-4.5, 0, 5, 4.5, h + 1, 9, "#e8e7dc");
  a.shaft(0, 6, h + 1, h + 5, 2.6, "#e0e1d7");
  a.spire(0, 6, h + 5, 7 + a.rise, 2.1, "#d4d5cd");
  a.box(-.5, h + 12 + a.rise, 5.5, .5, h + 13 + a.rise, 6.5, gold);
  a.frontWindow(0, 0, 9, 3.6, 4, false, "#715e4c");
  if (a.level >= 2) {
    for (const x of [-9, -6, 6, 9]) a.frontWindow(x, 1, 6, 1.5, h - 2, false, "#50696b");
    a.roofPiers([-4, 4], 8, 10, h - 1, trim);
  }
  if (a.level >= 3) {
    a.shell(-13, 0, -13, -6, h - 2, 0, "#c9cbbe");
    a.box(-13.3, h - 2, -13.3, -5.8, h - 1, .3, trim);
    a.frontWindow(-9, 1, 0, 2.5, h - 3, false, glass);
  }
  if (a.level >= 4) a.walk(0, 9, 16, 4, "#aeb1a9");
  if (a.level >= 5) for (const x of [-12, 12]) {
    a.cypress(x, 11, 5);
    a.bed(x - 1.5, 9, x + 1.5, 13, "#8da253");
  }
}

export function winterQuarters(a: TempleVoxels) {
  const h = 7 + a.rise;
  a.shell(-12, 0, -6, 12, h - 1, 6, "#c2bcaa");
  a.shell(-6, 0, -11, 7, h + 1, 2, stone);
  a.shell(-4, 0, 1, 4, h, 9, stone);
  a.box(-12, h - 2, 5.5, 12, h - 1, 6.6, trim);
  a.shaft(0, 1, h + 1, h + 6, 2.7, "#dedacb");
  a.cornice(0, 1, h + 5, 2.9, trim);
  a.spire(0, 1, h + 6, 7 + a.rise, 2.3, "#d0cebf");
  a.box(-.6, h + 13 + a.rise, .5, .6, h + 14 + a.rise, 1.5, gold);
  a.frontWindow(0, 1, 9, 3.4, 5, false, "#46555d");
  if (a.level >= 2) {
    a.roofPiers([-10, -5, 5, 10], 5.4, 8, h - 1, stone);
    for (const x of [-8, 8]) a.frontWindow(x, 2, 6, 2.5, h - 3, false, "#557c91");
  }
  if (a.level >= 3) {
    a.box(-5, h, 1, 5, h + 1, 9.5, trim);
    a.box(-8, 0, 7, -4, 3, 10, "#a9a496");
    a.box(4, 0, 7, 8, 3, 10, "#a9a496");
  }
  if (a.level >= 4) {
    a.stairs(0, 9, 5, 3, trim);
    a.walk(0, 12, 16, 4.5, "#a9a69c");
  }
  if (a.level >= 5) {
    a.cypress(-11, 10, 5);
    a.cypress(12, 13, 6);
    a.bed(-10, 12, -4, 14, "#a3806a");
    a.bed(4, 12, 10, 14, "#8f8c43");
  }
}

export function coloniaJuarez(a: TempleVoxels) {
  const h = 5 + a.rise;
  a.shell(-13, 0, -7, -3, h, 8, "#e2dfce");
  a.shell(3, 0, -7, 13, h, 8, "#e2dfce");
  a.shell(-5, 0, -8, 5, h + 1, 5, trim);
  a.box(-13.5, h - 1, -7.5, -3, h, 8.5, trim);
  a.box(3, h - 1, -7.5, 13.5, h, 8.5, trim);
  a.shaft(0, -2, h + 1, h + 8, 2.8, "#e4e3d8");
  a.cornice(0, -2, h + 7, 3.4, trim);
  a.shaft(0, -2, h + 8, h + 9, 1.45, trim);
  a.box(-.55, h + 9, -2.55, .55, h + 11, -1.45, gold);
  a.frontWindow(0, 0, 5, 3.5, 4, false, "#997459");
  if (a.level >= 2) {
    for (const x of [-10, -7, 7, 10]) a.frontWindow(x, 1, 8, 1.25, h - 2, false, "#a78246");
    a.box(-4, h - 1, 4, 4, h, 7.5, "#c4ac84");
  }
  if (a.level >= 3) {
    a.shaft(-2.3, -2, h + 1, h + 6, .8, "#d0cec0");
    a.shaft(2.3, -2, h + 1, h + 6, .8, "#d0cec0");
    a.roofPiers([-3.4, 3.4], 4, 7, h, stone);
  }
  if (a.level >= 4) { a.stairs(0, 7, 6, 2, trim); a.walk(0, 8, 16, 4, "#b7a48a"); }
  if (a.level >= 5) for (const x of [-12, 12]) {
    a.bed(x - 2, 9, x + 2, 11, "#5f783c");
    a.cypress(x, 13, 3, "#768446");
  }
}

export function nauvoo(a: TempleVoxels) {
  const h = 12 + a.rise;
  a.shell(-10.5, 0, -12, 10.5, h, 10, "#ded5bc");
  a.box(-11.2, h - 1, -12.5, 11.2, h + 1, 10.5, trim);
  a.hip(-9.7, h + 1, -11, 9.7, 8.9, 3, "#9b9887", 2.2);
  const clockTop = h + 8 + a.rise;
  a.shaft(0, 8, h, clockTop, 4.2, stone);
  a.box(-1.4, clockTop - 4, 11.9, 1.4, clockTop - 1, 12.6, "#5e6d70");
  a.box(-1.1, clockTop - 3, 11.9, 1.1, clockTop - 2, 12.6, "#ded7bb");
  a.cornice(0, 8, clockTop, 4.6, trim);
  a.hip(-3.9, clockTop + 1, 4.1, 3.9, 11.9, 4, "#e1d9c5", 1.1);
  for (const x of [-1.85, 1.85]) for (const z of [6.15, 9.85]) {
    a.box(x - .65, clockTop + 4, z - .65, x + .65, clockTop + 9, z + .65, trim);
  }
  a.cornice(0, 8, clockTop + 9, 3, trim);
  a.dome(0, 8, clockTop + 10, 5, 2.8, "#a2a79a");
  a.box(-.55, clockTop + 15, 7.45, .55, clockTop + 18, 8.55, gold);
  a.frontWindow(0, 0, 10, 3, 5, true, "#716757");
  a.roofPiers([-8, -4, 4, 8], 9.6, 10.6, h - 1, trim);
  for (const side of [-1, 1] as const) for (const z of [-8, -3, 2, 7]) {
    a.sideWindow(side * 10.5, 3, z, 2, h - 6, side, glass);
  }
  if (a.level >= 2) {
    for (const x of [-6, -2.3, 2.3, 6]) a.frontWindow(x, 3, 10, 1.7, 5, true, glass);
    a.frontWindow(0, h + 2, 12.2, 2, 2, false, lead);
    a.roofPiers([-2, 2], 9.8, 11.7, 5, trim);
    a.box(-2.6, 5, 9.8, 2.6, 6, 12.2, trim);
  }
  if (a.level >= 3) {
    for (const x of [-8, -4, 4, 8]) a.box(x - 1, h - 3, 10, x + 1, h - 1, 11.2, "#bea57c");
    for (const side of [-1, 1] as const) for (const z of [-10, -5.5, -1, 3.5, 8]) {
      const x = side * 10.1;
      a.box(x - .65, 0, z - .55, x + .65, h - 1, z + .55, trim);
      a.box(x - .9, h - 3, z - 1, x + .9, h - 1, z + 1, "#bea57c");
    }
  }
  if (a.level >= 4) { a.stairs(0, 10, 8, 3, stone); a.walk(0, 12, 16, 6, "#c0a686"); }
  if (a.level >= 5) {
    for (const x of [-10, 10]) a.bed(x - 3, 12, x + 3, 14, "#897044");
    for (const x of [-7.5, 7.5]) {
      a.box(x - .4, 0, 13, x + .4, 3, 13.8, lead);
      a.box(x - .75, 3, 12.7, x + .75, 4, 14.1, "#d4c097", .12);
    }
  }
}

export function brighamCity(a: TempleVoxels) {
  const h = 9 + a.rise;
  a.shell(-8, 0, -13, 8, h, 11, stone);
  a.hip(-8.3, h, -13.5, 8.3, 11.5, 2, "#c9c3ae", 1.6);
  for (const z of [-10, 9]) {
    a.shaft(0, z, 0, h + 8, 3.3, trim);
    a.box(-1.1, h + 2, z - 2.2, 1.1, h + 6, z + 3.4, glass);
    a.cornice(0, z, h + 7, 3.6, stone);
    a.spire(0, z, h + 8, 9 + a.rise, 2.9, "#d6c6a8");
    a.box(-.4, h + 17 + a.rise, z - .5, .4, h + 18 + a.rise, z + .5, gold);
  }
  a.frontWindow(0, 1, 12.3, 2.6, 8, true, "#7b6f58");
  for (const side of [-1, 1] as const) for (const z of [-7, -3, 1, 5, 9]) {
    a.sideWindow(side * 8, 2, z, 1.9, h - 3, side, glass);
    if (a.level >= 3) a.box(side * 8 - .7, 0, z - 1.65, side * 8 + .7, h + 1, z - .6, trim);
  }
  if (a.level >= 2) {
    a.shell(-6, 0, 9, -3.2, h - 2, 12.8, trim);
    a.shell(3.2, 0, 9, 6, h - 2, 12.8, trim);
  }
  if (a.level >= 4) { a.stairs(0, 12, 7, 2, stone); a.walk(0, 13, 16, 4, "#ac9e88"); }
  if (a.level >= 5) for (const x of [-7, 7]) a.bed(x - 2, 13, x + 2, 15, "#a17e67");
}

export function payson(a: TempleVoxels) {
  const h = 8 + a.rise;
  a.shell(-12, 0, -10, 12, h - 2, 8, "#e0d8c6");
  a.shell(-9, 0, -8, 9, h + 3, 7, trim);
  a.box(-9.4, h + 2, -8.4, 9.4, h + 4, 7.4, "#d1c3a9");
  a.hip(-7.5, h + 4, -7, 7.5, 6, 2, "#bdc1b2", 1.3);
  a.shaft(0, 0, h + 5, h + 11, 4, stone);
  a.cornice(0, 0, h + 10, 4.4, trim);
  a.shaft(0, 0, h + 11, h + 15, 2.8, trim);
  a.spire(0, 0, h + 15, 5 + a.rise, 2.2, "#cfc7b1");
  a.box(-.55, h + 20 + a.rise, -.55, .55, h + 22 + a.rise, .55, gold);
  a.frontWindow(0, 1, 7, 4, 7, true, "#8c7051");
  if (a.level >= 2) {
    a.roofPiers([-7, -3.6, 3.6, 7], 6.7, 8.7, h + 2, trim);
    for (const x of [-5.3, 5.3]) a.frontWindow(x, 2, 7, 2, h - 2, true, warmGlass);
  }
  if (a.level >= 3) {
    for (const x of [-9, 9]) a.shell(x - 3, 0, 7, x + 3, h - 2, 10, stone);
    a.roofPiers([-4, -2, 2, 4], 10, 11, 4, trim);
    a.box(-5, 4, 7, 5, 6, 11.7, trim);
  }
  if (a.level >= 4) { a.stairs(0, 11, 10, 3, trim); a.walk(0, 12, 16, 8, "#ad9d82"); }
  if (a.level >= 5) for (const x of [-10, 10]) a.cypress(x, 13.5, 5, "#738152");
}

export function kansasCity(a: TempleVoxels) {
  const h = 8 + a.rise;
  a.shell(-9, 0, -13, 9, h, 10, "#d5cab4");
  a.box(-9.4, h - 1, -13.4, 9.4, h, 10.4, "#ebe0c7");
  for (const z of [-11, 8.5]) {
    a.shaft(0, z, 0, h + 5, 4.3, trim);
    a.shaft(0, z, h + 5, h + 9, 2.9, stone);
    a.spire(0, z, h + 9, 7 + a.rise, 2.6, "#d0c5af");
    a.box(-.5, h + 16 + a.rise, z - .5, .5, h + 17 + a.rise, z + .5, gold);
  }
  a.frontWindow(0, 1, 12.8, 2.4, 7, true, glass);
  for (const side of [-1, 1] as const) for (const z of [-7, -4, -1, 2, 5, 8]) {
    a.sideWindow(side * 9, 1, z, 1.4, h - 2, side, "#485454");
    if (a.level >= 2) a.box(side * 9 - .6, 0, z - 1.1, side * 9 + .6, h - 1, z - .3, stone);
  }
  if (a.level >= 3) for (const x of [-4, 4]) a.shell(x - 1.4, 0, 8, x + 1.4, h - 2, 13, stone);
  if (a.level >= 4) { a.stairs(0, 13, 7, 2, trim); a.walk(0, 14, 16, 4, "#ab9f8a"); }
  if (a.level >= 5) {
    a.bed(-12, 3, -10, 12, "#949151");
    a.bed(10, 3, 12, 12, "#949151");
  }
}

export function stGeorge(a: TempleVoxels) {
  const h = 13 + a.rise;
  a.shell(-11, 0, -10, 11, h, 9, "#f3ecd9");
  const tower = h + 8 + a.rise;
  a.shell(-4.7, 0, 3, 4.7, tower, 10, trim);
  a.cornice(0, 6.5, h + 2, 4.9, "#e2d2ad");
  a.frontWindow(0, h + 4, 10, 2.8, 4 + a.rise, true, "#8a9691");
  a.cornice(0, 6.5, tower - 1, 4.9, "#fff4df");
  a.shaft(0, 6.5, tower, tower + 6, 3.25, "#f2e8d2");
  a.frontWindow(0, tower + 1, 9.75, 2.5, 4, true, "#8a9691");
  a.cornice(0, 6.5, tower + 6, 3.65, "#fff4df");
  a.dome(0, 6.5, tower + 7, 5, 3.3, "#e7dcc6");
  a.box(-.55, tower + 12, 5.95, .55, tower + 14, 7.05, "#969381");
  a.frontWindow(0, 1, 10, 3.5, 5, true, "#8b7150");
  for (const x of [-10, -6, 6, 10]) {
    a.box(x - 1, 0, 7.5, x + 1, h + 1, 10.5, trim);
    if (a.level >= 3) a.box(x - .5, h + 1, 8.3, x + .5, h + 3, 9.45, trim);
  }
  if (a.level >= 2) for (const side of [-1, 1] as const) for (const z of [-7, -2, 3, 7]) {
    a.sideWindow(side * 11, 4, z, 1.8, h - 6, side, "#82948e");
    a.box(side * 11 - 1.35, 0, z - 1.25, side * 11 + 1.35, h - 1, z - .35, trim);
  }
  if (a.level >= 3) {
    a.box(-11.5, h, -10.5, 11.5, h + 1, 9.3, trim);
    for (const x of [-10, -7, -4, 4, 7, 10]) a.box(x - .6, h + 1, -10.5, x + .6, h + 2, -9, trim);
  }
  if (a.level >= 4) {
    a.stairs(0, 10, 8, 4, stone);
    a.walk(0, 13, 16, 6, "#ab8b76");
  }
  if (a.level >= 5) for (const x of [-11, 11]) a.palm(x, 13, 6);
}

export function vernal(a: TempleVoxels) {
  const h = 8 + a.rise, brick = "#a6533b", siding = "#cb7a55";
  a.shell(-9, 0, -11, 9, h, 10, brick);
  a.gable(-10, h, -12, 10, 11, 5, "#4c5053", siding);
  for (const z of [-8, 8]) {
    a.shaft(0, z, h + 2, h + 7, 2.6, brick);
    a.shaft(0, z, h + 7, h + 11, 2.9, trim);
    a.dome(0, z, h + 11, 3, 3.5, "#78644e");
    a.box(-.45, h + 14, z - .45, .45, h + 15, z + .45, lead);
  }
  a.frontWindow(0, 1, 10, 3.2, 4, true, "#66574b");
  for (const side of [-1, 1] as const) for (const z of [-8, -4, 0, 4, 8]) {
    a.sideWindow(side * 9, 2, z, 1.7, h - 3, side, glass);
  }
  if (a.level >= 2) {
    for (const x of [-5.8, 5.8]) a.frontWindow(x, 2, 10, 2, h - 2, true, glass);
    a.roofPiers([-2.6, 2.6], 9.3, 11.4, 4, siding);
    a.gable(-3.4, 4, 9.4, 3.4, 11.7, 2, lead, siding);
  }
  if (a.level >= 3) {
    a.shell(6.5, 0, -7, 12, h - 2, 3, brick);
    a.gable(6, h - 2, -7.5, 12.5, 3.5, 3, lead, siding);
    a.box(-1.8, h + 4, -2.5, 1.8, h + 6, 2.5, trim);
  }
  if (a.level >= 4) { a.stairs(0, 10, 6, 2, trim); a.walk(0, 11, 16, 3, "#b59b7c"); }
  if (a.level >= 5) {
    a.bed(-11, 10, -6, 14, "#846d47");
    a.bed(6, 10, 11, 14, "#846d47");
  }
}

export function provoCityCenter(a: TempleVoxels) {
  const h = 8 + a.rise, brick = "#985e46", window = "#8eaaa4";
  a.shell(-12, 0, -6.5, 12, h, 6.5, brick);
  a.gable(-12.7, h, -7.2, 12.7, 7.2, 5, "#36535e", "#b97958", "x");
  a.shell(-4.5, 0, 4, 4.5, h + 2, 10, brick);
  a.gable(-5.1, h + 2, 3.7, 5.1, 10.7, 4, "#36535e", "#b97958");
  a.shaft(0, 0, h + 4, h + 9, 3.8, "#d4c8ab");
  a.spire(0, 0, h + 9, 9 + a.rise, 3.8, "#35515b");
  a.box(-.5, h + 18 + a.rise, -.5, .5, h + 20 + a.rise, .5, gold);
  for (const x of [-11.5, 11.5]) for (const z of [-6, 6]) {
    a.shaft(x, z, 0, h + 3, 2.4, brick);
    a.spire(x, z, h + 3, 6, 2.8, "#36535e");
  }
  a.frontWindow(0, 1, 10, 3.4, 5, true, "#5e4537");
  if (a.level >= 2) {
    a.frontWindow(0, 6, 10, 4.5, h - 3, true, window);
    for (const x of [-8, 8]) a.frontWindow(x, 2, 6.5, 2, h - 3, true, window);
    a.roofPiers([-3.8, 3.8], 9.7, 11.4, 5, "#b38364");
    a.box(-4.1, 4, 9.7, 4.1, 5, 11.65, "#c19a76");
  }
  if (a.level >= 3) {
    for (const x of [-10, -7, 7, 10]) a.box(x - .3, 0, 6.3, x + .3, h, 7.3, "#ba906e");
    a.box(-4.7, h + 1, 9.8, 4.7, h + 2, 11, "#ba906e");
  }
  if (a.level >= 4) { a.stairs(0, 10, 9, 3, paleStone); a.walk(0, 12, 16, 5, "#bba182"); }
  if (a.level >= 5) for (const x of [-9, 9]) a.cypress(x, 12.5, 5, "#708252");
}

export function cedarCity(a: TempleVoxels) {
  const h = 10 + a.rise;
  a.shell(-8, 0, -13, 8, h, 7.5, stone);
  a.gable(-8.8, h, -13.6, 8.8, 8, 4, "#8d826c", trim);
  a.shaft(0, 8, 0, h + 8, 4.3, "#ded1b2");
  a.cornice(0, 8, h + 3, 4.65, trim);
  a.shaft(0, 8, h + 8, h + 13, 3.0, trim);
  a.spire(0, 8, h + 13, 6, 3.5, "#34566d");
  a.box(-.5, h + 19, 7.5, .5, h + 21, 8.5, gold);
  a.frontWindow(0, 0, 12.3, 3.2, 4, false, "#725b44");
  if (a.level >= 2) {
    a.frontWindow(0, h + 1, 12.3, 2, 2, true, "#6b8c8b");
    a.box(-4.5, h, 11.9, 4.5, h + 1, 13.4, trim);
    for (const side of [-1, 1] as const) for (const z of [-9, -5, -1, 3]) {
      a.sideWindow(side * 8, 2, z, 1.8, h - 3, side, glass);
    }
  }
  if (a.level >= 3) {
    for (const x of [-8, 8]) a.shell(x - 1.7, 0, 3, x + 1.7, h - 3, 10, "#cabea5");
    a.roofPiers([-3.6, 3.6], 11.6, 13, h + 5, trim);
    a.frontWindow(0, h + 9, 11, 2.7, 4, true, "#718787");
  }
  if (a.level >= 4) { a.stairs(0, 13, 8, 3, stone); a.walk(0, 14, 16, 4, "#b4a186"); }
  if (a.level >= 5) for (const x of [-11, 11]) a.cypress(x, 12, 5, "#7a8755");
}

export function manti(a: TempleVoxels) {
  const h = 12 + a.rise;
  a.shell(-9.5, 0, -13, 9.5, h, 12, "#ceb991");
  a.gable(-10, h, -13.5, 10, 12.5, 3, "#8b8979", "#d8c5a2");
  for (const z of [-10, 9]) {
    const towerTop = h + (z > 0 ? 12 : 10);
    a.shaft(0, z, 0, towerTop, 4.6, "#d9c6a3");
    a.cornice(0, z, towerTop - 1, 5, trim);
    a.shaft(0, z, towerTop, towerTop + 5, 3.2, trim);
    a.frontWindow(0, towerTop + 1, z + 3.2, 2.6, 4, true, "#918373");
    for (const x of [-3.7, 3.7]) for (const end of [z - 3.7, z + 3.7]) {
      a.spire(x, end, towerTop, 4, 1.15, "#e7d6b4");
    }
    a.cornice(0, z, towerTop + 5, 3.5, "#e8d5b5");
    a.dome(0, z, towerTop + 6, 5, 3.2, "#c5b998");
    a.spire(0, z, towerTop + 10, 4, 1.5, "#e8d5b5");
    a.frontWindow(0, h + 2, z + 4.6, 2.7, 5, true, glass);
  }
  a.frontWindow(0, 1, 13.6, 2.6, 5, true, "#69503b");
  for (const side of [-1, 1] as const) for (const z of [-8, -4, 0, 4, 8]) {
    a.sideWindow(side * 9.5, 2, z, 1.8, 4, side, glass);
    if (a.level >= 2) a.sideWindow(side * 9.5, 7, z, 1.8, h - 8, side, glass);
    if (a.level >= 3) a.box(side * 9.5 - .65, 0, z - 1.85, side * 9.5 + .65, h + 1, z - .65, trim);
  }
  if (a.level >= 2) for (const side of [-1, 1]) {
    a.box(side * 9.5 - .95, 5, -12, side * 9.5 + .95, 6, 11.8, "#dbc8a8");
  }
  if (a.level >= 3) for (const x of [-9, 9]) for (const z of [-12, -7, -2, 3, 8]) {
    a.box(x - .65, h + 1, z, x + .65, h + 2, z + 1.1, trim);
  }
  if (a.level >= 4) { a.stairs(0, 13.5, 9, 3, paleStone); a.walk(0, 14.5, 16, 6, "#ad9e78"); }
  if (a.level >= 5) {
    a.cypress(-11, 9, 5);
    a.cypress(11, 10, 5);
  }
}

export function logan(a: TempleVoxels) {
  const h = 13 + a.rise, slate = "#66685c", seam = "#a29879";
  a.shell(-10.5, 0, -12, 10.5, h, 11, slate);
  a.box(-11.1, h - 1, -12.5, 11.1, h, 11.5, seam);
  for (const z of [-9, 8.5]) {
    const tower = h + (z < 0 ? 9 : 12);
    a.shaft(0, z, 0, tower, 4, "#76786d");
    a.frontWindow(0, h + 2, z + 4, 2.2, tower - h - 3, true, "#465450");
    a.cornice(0, z, tower - 1, 4.5, seam);
    a.shaft(0, z, tower, tower + 7, 2.9, "#eeebda");
    a.frontWindow(0, tower + 1, z + 2.9, 2.2, 5, true, "#85918a");
    a.cornice(0, z, tower + 6, 3.25, "#e8e5d3");
    a.spire(0, z, tower + 7, 4, 2.65, "#bac0b7");
  }
  for (const side of [-1, 1] as const) for (const z of [-8, -4, 0, 4, 8]) {
    a.sideWindow(side * 10.5, 4, z, 2.5, h - 6, side, "#394a4e");
    a.box(side * 10.3 - .9, 1, z - 1.9, side * 10.3 + .9, h, z - .5, seam);
  }
  a.frontWindow(0, 1, 12.5, 3, 5, true, "#594d3c");
  if (a.level >= 2) {
    for (const x of [-7, 7]) a.frontWindow(x, 2, 11, 2.8, h - 3, true, glass);
    a.frontWindow(0, 7, 12.5, 2.6, 9, true, glass);
    a.box(-10.7, 7, 10.7, 10.7, 8, 11.65, seam);
  }
  if (a.level >= 3) {
    for (const x of [-10, 10]) for (const z of [-11, -7, -3, 1, 5, 9]) a.box(x - .7, h, z, x + .7, h + 2, z + 1.8, seam);
    for (const x of [-4.5, 4.5]) a.box(x - .8, 0, 10.5, x + .8, h + 5, 12.8, seam);
  }
  if (a.level >= 4) { a.stairs(0, 12.5, 8, 3, paleStone); a.walk(0, 14, 16, 5, "#b6a588"); }
  if (a.level >= 5) for (const x of [-10, 10]) a.cypress(x, 13.5, 5, "#586c55");
}
