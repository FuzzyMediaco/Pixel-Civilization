import { TempleVoxels } from "./templeVoxelKit";

const wall = "#e3ddc9";
const trim = "#efe6d0";
const pale = "#d3ccb7";
const glass = "#779493";
const gold = "#b39859";

export function oakland(a: TempleVoxels) {
  const h = 7 + a.rise, white = "#e8e3d2", bronze = "#af8851";
  a.shell(-12, 0, -9, 12, h, 10, white);
  a.shell(-7.3, 0, -7, 7.3, h + 3, 8.8, trim);
  a.shaft(0, -.2, h + 3, h + 11, 3.6, trim);
  a.shaft(0, -.2, h + 11, h + 18, 2.45, white);
  a.spire(0, -.2, h + 18, 9 + a.rise, 2.2, bronze);
  for (const x of [-9.6, 9.6]) for (const z of [-6.2, 5.5]) {
    const top = h + (z > 0 ? 7 : 6);
    a.shaft(x, z, h - 2, top, 2.05, white);
    a.shaft(x, z, top, top + 3, 1.4, trim);
    a.spire(x, z, top + 3, 5 + a.rise, 1.4, bronze);
  }
  a.frontWindow(0, 1, 10, 5, 5, false, "#75837c");
  if (a.level >= 2) {
    a.roofPiers([-6.3, -3.5, 3.5, 6.3], 10.4, 11.4, 4, white);
    a.box(-7, 4, 9.4, 7, 5, 12, trim);
  }
  if (a.level >= 3) {
    for (const x of [-5, -3.4, -1.8, 1.8, 3.4, 5]) {
      a.box(x - .39, h, 8.7, x + .39, h + 2 + Number(Math.abs(x) < 3), 9.75, "#c5b48d");
    }
    a.cornice(0, -.2, h + 10, 3.8, pale);
  }
  if (a.level >= 4) { a.stairs(0, 11.4, 12, 3, trim); a.walk(0, 13, 16, 7, "#c2b596"); }
  if (a.level >= 5) {
    for (const x of [-12, 12]) a.palm(x, 12, 7);
    a.box(-2.9, 0, 13.3, 2.9, 1, 15.8, "#6f9891");
  }
}

export function losAngeles(a: TempleVoxels) {
  const h = 7 + a.rise;
  a.shell(-13, 0, -6.8, 13, h, 6.2, "#d5c7af");
  a.shell(-11.7, 0, -10.8, -6, h + 1, 3.1, wall);
  a.shell(-4.7, 0, -4.8, 4.7, h + 3, 8.4, wall);
  a.shaft(0, 3.6, h + 3, h + 22, 2.8, "#d2baa0");
  a.shaft(0, 3.6, h + 22, h + 28, 2, trim);
  a.shaft(0, 3.6, h + 28, h + 31 + a.rise, 1.16, wall);
  a.box(-.58, h + 31 + a.rise, 3, .58, h + 33 + a.rise, 4.2, gold);
  a.frontWindow(0, 0, 8.4, 4.2, 5, false, "#7e7362");
  if (a.level >= 2) {
    for (const x of [-11, -8, -5.5, 5.5, 8, 11]) a.frontWindow(x, 2, 6.2, 1.2, h - 3, false, glass);
    for (const y of [h + 6, h + 10, h + 14, h + 18]) a.frontWindow(0, y, 6.4, 1.4, 2, false, "#8f7e65");
    a.box(-12.6, 0, 5.5, -5.4, 2, 7.5, wall);
    a.box(5.4, 0, 5.5, 12.6, 2, 7.5, wall);
  }
  if (a.level >= 3) {
    a.shell(8.5, 0, -10, 13, h - 2, 3.1, "#e0d0b6");
    a.roofPiers([-4.6, -2.3, 2.3, 4.6], 8.1, 9.6, h + 1, trim);
    a.box(-12.9, h - 1, -7, 12.9, h, 6.65, "#e9dac3");
  }
  if (a.level >= 4) { a.stairs(0, 9, 8.4, 3, trim); a.walk(0, 11, 16, 6, "#bda995"); }
  if (a.level >= 5) {
    a.palm(-12.5, 11.3, 6);
    a.palm(10.9, 10.5, 6);
  }
}

export function newportBeach(a: TempleVoxels) {
  const h = 6 + a.rise, sand = "#cd9b84", edge = "#dfb498";
  a.shell(-13, 0, -7.5, 10.5, h, 7, sand);
  a.hip(-13.5, h, -7.8, 10.8, 7.6, 3, "#91674f", 1.9);
  a.shell(-11.3, 0, 4.8, -4.2, h + 2, 10, edge);
  a.shaft(-7.5, 7.3, h + 2, h + 11, 3.15, sand);
  a.frontWindow(-7.5, h + 5, 10.45, 2.5, 5, true, "#795d50");
  a.dome(-7.5, 7.3, h + 11, 3 + a.rise, 3.1, "#74574f");
  a.box(-8.05, h + 14 + a.rise, 6.75, -6.95, h + 16 + a.rise, 7.85, gold);
  a.frontWindow(-7.5, 1, 10, 3, 4, true, "#806047");
  if (a.level >= 2) {
    for (const x of [-2.3, .7, 3.6, 6.6]) a.frontWindow(x, 1, 7, 1.8, h - 1, true, "#79857c");
    a.roofPiers([-9.8, -5], 9.6, 11.25, 4, edge);
    a.box(-10, 4, 9.5, -4.8, 5, 11.65, sand);
  }
  if (a.level >= 3) {
    a.shell(6.7, 0, 3.9, 12.2, h - 1, 9.8, edge);
    a.hip(6.2, h - 1, 3.4, 12.6, 10.1, 2, "#8f6c56", 1.3);
    a.cornice(-7.5, 7.3, h + 10, 3.35, "#e4b889");
  }
  if (a.level >= 4) { a.stairs(-7.5, 10, 6, 2, edge); a.walk(-7.5, 12, 16, 4.3, "#ab957f"); }
  if (a.level >= 5) {
    a.box(-1.5, 0, 12.7, 6.2, 1, 15.6, "#558b8b");
    a.cypress(11.5, 13, 5, "#586842");
    a.cypress(8.7, 13.5, 5, "#586842");
  }
}

export function sacramento(a: TempleVoxels) {
  const h = 5 + a.rise, stone = "#d4c69d", shade = "#bfae82";
  a.shell(-13.3, 0, -8, 13.3, h, 6.7, stone);
  a.shell(-5.7, 0, -5, 5.7, h + 3, 9.3, trim);
  a.shaft(0, 2.6, h + 3, h + 7, 2.9, pale);
  a.shaft(0, 2.6, h + 7, h + 17, 1.8, "#c5c7ac");
  a.frontWindow(0, h + 8, 4.4, 1.4, 6, false, "#839587");
  a.spire(0, 2.6, h + 17, 4 + a.rise, 1.5, "#867e60");
  a.box(-.5, h + 21 + a.rise, 2.1, .5, h + 23 + a.rise, 3.1, gold);
  a.frontWindow(0, 0, 9.3, 5.4, 6, true, "#9d7e53");
  if (a.level >= 2) {
    for (const x of [-10.7, -7.7, 7.7, 10.7]) a.frontWindow(x, 1, 6.7, 1.85, h - 1, true, glass);
    a.roofPiers([-3.65, 3.65], 8.7, 10.6, h, stone);
  }
  if (a.level >= 3) {
    for (const x of [-12.6, -9.4, -6.2, 6.2, 9.4, 12.6]) a.roofPiers([x], 7.4, 8.7, h, trim);
    a.box(-13, h - 1, 6.1, -5.4, h, 9, shade);
    a.box(5.4, h - 1, 6.1, 13, h, 9, shade);
    a.box(-5.9, h + 2, 8.7, 5.9, h + 3, 9.7, stone);
  }
  if (a.level >= 4) { a.stairs(0, 9.4, 8, 2, trim); a.walk(0, 11.3, 16, 6, "#aa997b"); }
  if (a.level >= 5) {
    for (const x of [-11, 11]) a.cypress(x, 11.3, 6);
    a.bed(-8.4, 13, -4.2, 14.9, "#a37670");
    a.bed(4.2, 13, 8.4, 14.9, "#a37670");
  }
}

export function laie(a: TempleVoxels) {
  const h = 5 + a.rise, pearl = "#eadbc7", band = "#d5c4a6";
  a.shell(-12.8, 0, -4.7, 12.8, h, 5.8, pearl);
  a.shell(-5.8, 0, -11, 5.8, h + 1, 9.4, pearl);
  a.shell(-7.7, h - 1, -6, 7.7, h + 4, 6.7, wall);
  a.shell(-5.4, h + 4, -4.7, 5.4, h + 7, 5.5, pearl);
  a.box(-5.7, h + 6, -5, 5.7, h + 7, 5.8, band);
  a.frontWindow(0, 1, 9.4, 4.5, 4, false, "#9d865e");
  if (a.level >= 2) {
    for (const x of [-4.6, -2.2, 2.2, 4.6]) a.frontWindow(x, h + 1, 6.7, 1.4, 2, false, "#8b846e");
    a.box(-13, h - 1, -4.9, -6.1, h, 6.15, band);
    a.box(6.1, h - 1, -4.9, 13, h, 6.15, band);
  }
  if (a.level >= 3) {
    a.roofPiers([-4.7, -2.2, 2.2, 4.7], 9.4, 10.7, h - 1, trim);
    a.box(-5.7, h - 1, 8.2, 5.7, h, 11.25, band);
    for (const x of [-4, -2, 0, 2, 4]) a.box(x - .5, h + 4, 5.4, x + .5, h + 6, 6.2, band);
  }
  if (a.level >= 4) { a.stairs(0, 11.3, 10, 3, trim); a.walk(0, 13.6, 16, 8, "#ada388"); }
  if (a.level >= 5) {
    for (const x of [-11.6, 11.6]) a.palm(x, 10.7, 7);
    for (const x of [-6.2, 6.2]) a.box(x - 1.4, 0, 13, x + 1.4, 1, 15.8, "#548f87");
  }
}

export function hamilton(a: TempleVoxels) {
  const h = 11 + a.rise, pearl = "#e4e3d5";
  a.shell(-7.2, 0, -10.5, 7.2, h, 6.7, pearl);
  a.shell(-9.6, 0, -2.4, 9.6, 3, 7.3, "#d5d4c3");
  a.shaft(0, 4.4, 0, h + 12, 2.6, trim);
  a.shaft(0, 4.4, h + 12, h + 18, 1.9, "#d4d0b8");
  a.spire(0, 4.4, h + 18, 8 + a.rise, 1.6, "#c2c1ad");
  a.frontWindow(0, 1, 7, 3.4, 5, false, "#5a635c");
  if (a.level >= 2) {
    for (const x of [-5, 5]) a.frontWindow(x, 3, 6.7, 2, h - 4, false, glass);
    a.box(-6.2, 0, 6.7, 6.2, 2, 8.5, pearl);
  }
  if (a.level >= 3) {
    for (const x of [-2.65, 2.65]) a.box(x - .45, 1, 6.5, x + .45, h + 9, 7.6, "#d0d0be");
    a.shell(-4.5, 0, 6.3, 4.5, 4, 9.9, pearl);
    a.frontWindow(0, 1, 9.9, 3.1, 3, false, "#7b7c68");
  }
  if (a.level >= 4) { a.stairs(0, 10, 7, 4, trim); a.walk(0, 13.2, 16, 6, "#b6ab8b"); }
  if (a.level >= 5) for (const x of [-11, 11]) a.cypress(x, 12, 6, "#668055");
}

export function suva(a: TempleVoxels) {
  const h = 5 + a.rise, pearl = "#e0e0d8";
  a.shell(-12.5, 0, -9.9, 12.5, h, 8, pearl);
  a.shell(-5.4, 0, -8, 5.4, h + 1, 9.2, trim);
  a.box(-12.9, h - 1, -10.1, 12.9, h, 8.3, wall);
  a.shaft(0, -1.5, h + 1, h + 9, 2.4, pearl);
  a.shaft(0, -1.5, h + 9, h + 12, 1.45, trim);
  a.box(-.55, h + 12, -2.05, .55, h + 14 + a.rise, -.95, gold);
  a.frontWindow(0, 0, 9.2, 3.2, 4, false, "#798076");
  if (a.level >= 2) {
    for (const x of [-10, -7, 7, 10]) a.frontWindow(x, 1, 8, 1.6, h - 2, false, glass);
    for (const x of [-3.8, 0, 3.8]) a.frontWindow(x, h - 2, 9.2, 1.4, 2, true, "#b2b6ab");
    a.box(-12, h - 1, 7.75, -5.6, h, 9.1, wall);
    a.box(5.6, h - 1, 7.75, 12, h, 9.1, wall);
  }
  if (a.level >= 3) {
    a.roofPiers([-3.7, 3.7], 9.1, 11, 3, pearl);
    a.box(-4.2, 3, 8.8, 4.2, 4, 11.4, "#c6c1aa");
    a.cornice(0, -1.5, h + 8, 2.8, wall);
  }
  if (a.level >= 4) { a.stairs(0, 10.8, 7.2, 2, trim); a.walk(0, 12.4, 16, 5, "#beb197"); }
  if (a.level >= 5) for (const x of [-11, 11]) a.palm(x, 12, 6);
}

export function apia(a: TempleVoxels) {
  const h = 5 + a.rise, wall = "#e1d1b2", roof = "#777d6e";
  for (const x of [-8, 8]) {
    a.shell(x - 4.7, 0, -9, x + 4.7, h, 7, wall);
    a.hip(x - 5, h, -9.5, x + 5, 7.5, 3, roof, 2.3);
  }
  a.shell(-6, 0, -7.5, 6, h + 4, 8.7, trim);
  a.box(-6.4, h + 3, -7.8, 6.4, h + 4, 9, pale);
  a.shaft(0, .8, h + 4, h + 7, 3.6, trim);
  a.shaft(0, .8, h + 7, h + 9, 2.7, wall);
  a.shaft(0, .8, h + 9, h + 16, 1.75, trim);
  a.spire(0, .8, h + 16, 4 + a.rise, 1.3, "#c1b397");
  a.box(-.5, h + 20 + a.rise, .3, .5, h + 22 + a.rise, 1.3, gold);
  a.frontWindow(0, 0, 8.7, 3.8, 5, true, "#967e58");
  if (a.level >= 2) {
    for (const x of [-10, -7.8, 7.8, 10]) a.frontWindow(x, 1, 7, 1.45, h - 1, false, "#b2915f");
    for (const x of [-9, 9]) {
      a.roofPiers([x - 2, x + 2], 6.7, 8.4, h - 1, trim);
      a.box(x - 2.1, h - 1, 6.65, x + 2.1, h, 8.6, roof);
    }
  }
  if (a.level >= 3) {
    a.roofPiers([-4.6, -2.3, 2.3, 4.6], 8.6, 10, 5, wall);
    a.box(-5, 5, 8.4, 5, 6, 10.5, trim);
    a.cornice(0, .8, h + 6, 3.8, pale);
  }
  if (a.level >= 4) { a.stairs(0, 10.5, 8.6, 2, trim); a.walk(0, 12, 16, 5, "#b9a387"); }
  if (a.level >= 5) for (const x of [-11.6, 11.6]) {
    a.palm(x, 11, 6);
    a.bed(x - 1.9, 12.7, x + 1.9, 14.7, "#a38565");
  }
}
