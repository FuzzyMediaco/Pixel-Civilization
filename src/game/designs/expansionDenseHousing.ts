import type { Ctx } from "./kit";
import {
  arcade, brickHome, centeredRect, courtyardTree, deck, fillRect, homeShell, lightModern, noteHousingEave,
  plasterHome, plantedBox, railLine, roofOver, stairRun, trellis, type HouseMaterials, type LotRect,
} from "./expansionHousingKit";

const gardenHousing: HouseMaterials = {
  wall: "plaster", frame: "tealDark", glass: "glassDark", roof: "concrete2", sill: "limestone",
};

function terraceRoom(c: Ctx, rect: LotRect, y: number, p: HouseMaterials, deep = 2) {
  const [x, z, X, Z] = rect;
  homeShell(c, rect, y, y + 4, p, { bays: 4, glazing: "ribbon", doors: [] });
  fillRect(c, [x - 1, z, X + 1, Z + deep], y + 4, y + 5, p.sill);
  noteHousingEave(c, [x - 1, z, X + 1, Z + deep], y + 4);
  railLine(c, x, y + 5, Z + deep - 1, X - x, p.frame);
  if (deep > 1) for (let planter = x + 1; planter < X - 1; planter += 5)
    plantedBox(c, [planter, Z + deep - 2, Math.min(X - 1, planter + 3), Z + deep - 1], y + 5);
}

/** Busy planted terraces make the apartment levels legible as occupied steps. */
export function steppedGardenApartments(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const p = [
    gardenHousing,
    { ...gardenHousing, wall: "#d7bea2", sill: "limestone" },
    { ...lightModern, wall: "#c4c6b4", frame: "oliveDrab" },
    { ...gardenHousing, wall: "brick", sill: "concrete2", frame: "woodDark" },
  ][variant];
  const depth = Math.min(hz - 4, 8 + 2 * lv);
  const width = Math.min(hx - 4, 8 + lv * 2);
  const count = 3 + Number(lv >= 2) * 2 + Number(lv === 5);
  const terrace = lv >= 3 ? 3 : 2;
  if (variant === 0) {
    for (let n = 0; n < count; n++) {
      const inset = Math.floor(n / 2);
      const extent = Math.max(4, width - inset * 2);
      const back = Math.max(-depth, -5 - n * 2);
      const front = Math.max(back + 4, 6 - n * (lv >= 3 ? 3 : 2));
      terraceRoom(c, [-extent, back, extent + 1, front], n * 4, p, terrace);
      if (lv >= 2 && n < count - 1) stairRun(c, -extent + 2, front, n * 4, 4, 2, p.sill, "z", -1);
    }
  } else if (variant === 1) {
    for (const side of [-1, 1]) {
      const left = side < 0 ? -width - 1 : 3;
      const right = side < 0 ? -3 : width + 1;
      for (let n = 0; n < count - Number(side > 0); n++) {
        const b = Math.max(-depth, -5 - n * 2 + (side > 0 ? 2 : 0));
        const f = Math.max(b + 4, (side < 0 ? 6 : 4) - n * 2);
        terraceRoom(c, [left, b, right, f], n * 4, p, terrace);
        if (lv >= 2 && n < count - 2) stairRun(c, left + 1, f, n * 4, 4, 2, p.sill, "z", -1);
      }
    }
    plantedBox(c, [-2, 0, 2, 2], 0, "pink");
  } else if (variant === 2) {
    const height = count * 4;
    homeShell(c, [-3, -3, 4, 4], 0, height, { ...p, wall: "concreteDark" }, { glazing: "none" });
    for (let n = 0; n < count; n++) {
      const extent = Math.min(width, 7 + Number(lv >= 3) * 2);
      const arms: LotRect[] = [[-3, -3, extent, 3], [-3, -3, 3, extent], [-extent, -3, 3, 3], [-3, -extent, 3, 3]];
      const arm = arms[n % 4];
      terraceRoom(c, arm, n * 4, p, terrace);
      if (lv >= 2) stairRun(c, -2, 3 - (n % 2) * 4, n * 4, 4, 2, p.sill, n % 2 ? "x" : "z", n % 2 ? -1 : 1);
    }
  } else {
    for (let n = 0; n < 3; n++) {
      const x = (n - 1) * Math.min(8, width - 3);
      const back = -Math.min(depth, 7 + n * 2);
      const crown = Math.max(1, count - 2 + n);
      for (let floor = 0; floor < crown; floor++) {
        const front = Math.max(back + 4, 8 - floor * 2 - n * 2);
        terraceRoom(c, [x - 2 - Number(lv >= 4), back, x + 3, front], floor * 4, p, terrace);
        if (lv >= 2 && floor < crown - 1) stairRun(c, x - 1, front + 1, floor * 4, 4, 2, p.sill, "z", -1);
      }
    }
  }
  if (lv >= 4) {
    const y = variant === 2 ? 8 : 12;
    const bridgeZ = variant === 2 ? -2 : -5;
    deck(c, [-width + 2, bridgeZ, width - 1, bridgeZ + 3], y, "limestone", "steelDark", { foot: y, rail: true });
    deck(c, [-4, 4, 5, 8], 4, "woodLight", "woodDark", { gap: 1 });
    stairRun(c, -1, 10, 0, 4, 3, p.sill, "z", -1, true);
  }
  if (lv === 5) {
    const y = variant === 2 ? 24 : 20;
    const z = variant === 2 ? 0 : -7;
    deck(c, [-5, z - 2, 6, z + 3], y, p.sill, p.frame, { foot: y - 4, rail: true });
    trellis(c, [-4, z - 1, 5, z + 2], y + 1, y + 4, p);
    plantedBox(c, [-4, z + 1, 5, z + 2], y + 1, "pink");
    courtyardTree(c, 2, z, y + 1, 3, 1);
  }
}

function capsule(c: Ctx, rect: LotRect, base: number, p: HouseMaterials, along: "x" | "z") {
  const [x, z, X, Z] = rect;
  const length = along === "x" ? X - x : Z - z;
  for (let n = 0; n < length; n++) {
    const cap = Math.min(n, length - n - 1);
    const inset = Math.max(0, 2 - cap);
    const r: LotRect = along === "x" ? [x + n, z + inset, x + n + 1, Z - inset] : [x + inset, z + n, X - inset, z + n + 1];
    fillRect(c, r, base, base + 1, p.sill);
    fillRect(c, r, base + 1, base + 3, cap === 0 ? p.frame : p.glass, cap === 0 ? 0 : .13);
    fillRect(c, r, base + 3, base + 4, p.roof);
  }
  noteHousingEave(c, rect, base + 3);
}

/** Individual dwellings project off a slim circulation spine and set the skyline rhythm. */
export function microApartmentTower(c: Ctx) {
  const { lv, variant, hx } = c;
  const p = [
    { ...lightModern, wall: "white", frame: "tealDark", roof: "plaster" },
    { ...lightModern, wall: "concrete2", frame: "slate", roof: "concrete" },
    { ...lightModern, wall: "#b1c5c5", frame: "steelDark", roof: "steelLight" },
    { ...plasterHome, wall: "#c1a581", frame: "woodDark", roof: "terracotta" },
  ][variant];
  const floors = [3, 4, 6, 7, 9][lv - 1];
  const top = 4 + floors * 5;
  const radius = Math.min(hx - 2, lv <= 2 ? 6 : 8);
  const core: LotRect = variant === 2 ? [-2, -2, 3, 3] : [-2, -3, 3, 3];
  homeShell(c, core, 0, top, { ...p, wall: "concreteDark" }, { bays: 3, glazing: "lattice" });
  for (let i = 0; i < floors; i++) {
    const y = 4 + i * 5;
    if (variant === 0) {
      const long = i % 2 ? "z" : "x";
      const pod = long === "x" ? centeredRect(i % 4 === 0 ? -1 : 1, 0, radius * 2, 6) :
        centeredRect(0, i % 4 === 1 ? -2 : 2, 6, radius * 2);
      capsule(c, pod, y, { ...p, frame: i % 3 ? p.frame : "orange" }, long);
    } else if (variant === 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const pod = centeredRect(side * 3, i % 3 === 1 ? 3 : -2, radius + 1, 7);
      homeShell(c, pod, y, y + 4, { ...p, wall: i % 2 ? "brick2" : p.wall }, { doors: [], glazing: "ribbon", bays: 3 });
      fillRect(c, pod, y + 4, y + 5, p.roof);
      noteHousingEave(c, pod, y + 4);
      if (i % 2 === 1) {
        fillRect(c, [0, -5, radius, -3], y + 1, y + 2, p.sill);
        railLine(c, 1, y + 2, -4, radius - 1, p.frame);
      }
    } else if (variant === 2) {
      const [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i % 4];
      const x = Math.min(5, radius - 1) * dx, z = 5 * dz;
      const pod = centeredRect(x, z, dz ? 6 : 7, dx ? 6 : 7);
      homeShell(c, pod, y, y + 4, p, { doors: [], glazing: "ribbon", bays: 3 });
      fillRect(c, pod, y + 4, y + 5, p.roof);
      noteHousingEave(c, pod, y + 4);
      for (let n = 0; n < 3; n++) {
        const a = x + dx * (2 + n);
        const b = z + dz * (2 + n);
        if (dx) fillRect(c, [a, b - 2 + n, a + 1, b + 3 - n], y, y + 1, p.sill);
        else fillRect(c, [a - 2 + n, b, a + 3 - n, b + 1], y, y + 1, p.sill);
      }
    } else {
      const x = i % 2 === 0 ? -3 : 3;
      const z = i % 3 === 0 ? 4 : -3;
      const pod = centeredRect(x, z, 6, 7);
      const wall = ["plaster", "woodLight", "#91aaa7"][i % 3];
      homeShell(c, pod, y, y + 3, { ...p, wall }, { doors: [], bays: 3 });
      roofOver(c, pod, y + 3, 2, "ridge", p, i % 2 === 0 ? "x" : "z");
    }
    if (lv >= 3 && i % 3 === 1) {
      deck(c, [-3, 2, 4, 6], y, "woodLight", p.frame, { foot: y - 2, rail: true });
      plantedBox(c, [-2, 4, 2, 5], y + 1, "pink");
    }
  }
  if (lv >= 4) {
    const lounge = centeredRect(0, variant === 1 ? 2 : 0, Math.min(radius * 2, 12), 8);
    homeShell(c, lounge, top, top + 5, { ...p, wall: "glassDark" }, { doors: [], glazing: "ribbon", bays: 3, frame: true });
    roofOver(c, lounge, top + 5, 1 + Number(variant === 3), variant === 3 ? "ridge" : "lean", p);
    for (const x of [-3, 3]) fillRect(c, [x, 1, x + 1, 2], top - 4, top + 1, p.frame);
  }
  if (lv === 5) {
    deck(c, [-4, -5, 5, 5], top + 5, p.sill, p.frame, { foot: top + 2, rail: true });
    trellis(c, [-3, -4, 4, -1], top + 6, top + 9, p);
    plantedBox(c, [-3, 2, 4, 4], top + 6);
    c.v.put(0, top + 7, -2, "warmGlow", .7);
  }
}

function atriumWing(c: Ctx, rect: LotRect, height: number, p: HouseMaterials, inside: "left" | "right" | "front") {
  const [x, z, X, Z] = rect;
  homeShell(c, rect, 0, height, p, { bays: 4, glazing: "ribbon" });
  roofOver(c, rect, height, 0, "lean", p);
  for (let y = 4; y < height; y += 4) {
    if (inside === "front") {
      fillRect(c, [x, Z, X, Z + 2], y, y + 1, p.sill);
      railLine(c, x, y + 1, Z + 1, X - x, p.frame);
    } else {
      const a = inside === "left" ? x - 2 : X - 1;
      fillRect(c, [a, z, a + 3, Z], y, y + 1, p.sill);
      railLine(c, inside === "left" ? a : a + 2, y + 1, z, Z - z, p.frame, "z");
    }
  }
}

function octagonalAtrium(c: Ctx, outer: number, inner: number, h: number, p: HouseMaterials) {
  const distance = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) + Math.min(Math.abs(x), Math.abs(z)) / 2;
  for (let z = -outer; z <= outer; z++) for (let x = -outer; x <= outer; x++) {
    const d = distance(x, z);
    if (d > outer || d < inner) continue;
    fillRect(c, [x, z, x + 1, z + 1], 0, 1, p.sill);
    fillRect(c, [x, z, x + 1, z + 1], h, h + 1, p.roof);
    if (d <= outer - 1 && d >= inner + 1) continue;
    for (let y = 1; y < h; y++) {
      const entry = Math.abs(x) < 2 && z > 0 && y < 5;
      if (entry) continue;
      const window = (x + z) % 4 !== 0 && y % 4 >= 2;
      fillRect(c, [x, z, x + 1, z + 1], y, y + 1, window ? p.glass : p.wall, window ? .12 : 0);
    }
  }
}

/** Authentic open wells and gallery circulation, with varied plans and glazing above. */
export function coopAtriumBlock(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const p = [
    { ...lightModern, wall: "cream", roof: "plaster", frame: "brickDark" },
    { ...lightModern, wall: "#acb6b1", roof: "steelLight", frame: "tealDark" },
    { ...brickHome, wall: "brick", roof: "concrete2", sill: "limestone" },
    { ...plasterHome, wall: "#c8a996", roof: "slate", frame: "steelDark" },
  ][variant];
  const width = Math.min(hx - 4, 10 + lv * 2);
  const depth = Math.min(hz - 4, 9 + lv * 2);
  const height = [5, 7, 11, 15, 19][lv - 1];
  if (variant === 0) {
    octagonalAtrium(c, width, Math.max(4, width - 5), height, p);
    noteHousingEave(c, [-4, width - 3, 5, width - 1], height);
    if (lv >= 3) octagonalAtrium(c, width - 2, Math.max(3, width - 6), height + 4, p);
  } else if (variant === 1) {
    atriumWing(c, [-width, -depth, -4, depth], height, p, "right");
    atriumWing(c, [4, -depth + 2, width, depth - 2], height - 1, p, "left");
    atriumWing(c, [-5, -depth, 5, -depth + 5], height - 1, p, "front");
    trellis(c, [-4, -depth + 5, 4, depth - 4], 0, height - 1, { ...p, roof: "glass" });
    if (lv >= 2) roofOver(c, [-4, -depth + 4, 4, depth - 3], height, Math.min(6, lv + 2), "vault", { ...p, roof: "glass" });
  } else if (variant === 2) {
    atriumWing(c, [-width, -depth, -4, depth], height + 3, p, "right");
    atriumWing(c, [3, -depth + 3, width, depth - 4], height, p, "left");
    atriumWing(c, [-4, -depth, width - 2, -depth + 5], 5 + lv * 2, p, "front");
    arcade(c, -4, -depth + 6, width + 2, 0, 4, "limestone");
  } else {
    atriumWing(c, [-width, -depth + 1, -5, 1], height, p, "right");
    atriumWing(c, [4, -1, width, depth], height + 2, p, "left");
    atriumWing(c, [-width + 1, -3, width - 1, 2], height - 1, p, "front");
    atriumWing(c, [-4, -depth, width, -depth + 4], height - 3, p, "front");
    if (lv >= 3) deck(c, [-5, -5, 6, -2], 8, "steelLight", p.frame, { foot: 7, rail: true });
  }

  if (lv >= 2) {
    const front = variant === 0 ? Math.min(width - 1, hz - 3) : Math.min(depth - 1, hz - 3);
    fillRect(c, [-3, front, 4, front + 2], 0, 1, "path");
    trellis(c, [-3, front - 2, 4, front + 1], 0, 5, { ...p, roof: "glass" });
    (c.eraFeatures ??= []).push({ kind: "gate", x: 0, y: 5, z: front, span: 3 });
    plantedBox(c, [-2, 0, 3, 2], 0, "pink");
  }
  if (lv >= 3 && variant !== 3) {
    const y = variant === 0 ? 8 : 4;
    deck(c, [-width + 3, -4, width - 2, -1], y, p.sill, p.frame, { foot: y, rail: true });
    stairRun(c, -2, 5, 0, 5, 2, p.sill, "z", -1, true);
  }
  if (lv >= 4) {
    const z = variant === 2 ? -4 : -6;
    const y = variant === 1 ? 15 : height;
    trellis(c, [-5, z - 3, 6, z + 2], variant === 0 ? 0 : y - 1, y + 3, { ...p, frame: "steelDark", roof: "glass" });
    fillRect(c, [-4, z - 2, 5, z], y + 1, y + 2, "glass", .12);
  }
  if (lv === 5) {
    const y = variant === 0 ? height + 4 : height;
    const len = Math.min(7, width - 4);
    deck(c, [-len, 3, len + 1, 7], y, p.sill, p.frame, { foot: variant === 0 ? 0 : y - 4, rail: true });
    plantedBox(c, [-len + 1, 5, len - 1, 6], y + 1);
    courtyardTree(c, 0, 3, y + 1, 4, 1);
    if (variant === 3) courtyardTree(c, 0, -7, 0, 6);
  }
}

function occupiedBridge(c: Ctx, x0: number, x1: number, z0: number, z1: number, y: number, p: HouseMaterials,
  mode: "open" | "arched" | "glass", planted: boolean) {
  for (let x = x0; x < x1; x++) {
    const t = (x - x0) / Math.max(1, x1 - x0 - 1);
    const z = Math.round(z0 + t * (z1 - z0));
    fillRect(c, [x, z - 1, x + 1, z + 2], y, y + 1, p.sill);
    for (const b of [z - 1, z + 1]) {
      if (mode === "glass") fillRect(c, [x, b, x + 1, b + 1], y + 1, y + 4, x % 4 ? p.glass : p.frame, .1);
      else fillRect(c, [x, b, x + 1, b + 1], y + 1, y + 2, planted && x % 3 === 0 ? "leaf" : p.frame);
    }
    if (mode !== "open") fillRect(c, [x, z - 1, x + 1, z + 2], y + 4, y + 5, p.roof);
    if (mode === "arched") fillRect(c, [x, z, x + 1, z + 1], y - Math.max(1, Math.ceil(3 * (1 - Math.sin(t * Math.PI)))), y, p.frame);
  }
}

/** The two towers retain a clear entrance void even as links grow into inhabited spaces. */
export function skybridgeCoopTowers(c: Ctx) {
  const { variant, lv, hx, hz } = c;
  const p = [
    gardenHousing,
    { ...lightModern, wall: "white", glass: "glassDark", frame: "steelDark" },
    { ...lightModern, wall: "#a8b7b1", glass: "glassDark", roof: "steel" },
    { ...plasterHome, wall: "#d2ad90", frame: "tealDark", sill: "woodLight", roof: "slate" },
  ][variant];
  const separation = Math.min(hx - 5, 7 + lv);
  const depth = Math.min(hz - 5, 7 + lv);
  const coreWidth = variant === 1 ? 6 : 5;
  for (const side of [-1, 1]) {
    const x = side * separation;
    const z = variant === 2 ? side * 3 : variant === 3 && side > 0 ? 3 : 0;
    const stories = [3, 4, 5, 6, 8][lv - 1] + Number(side > 0 && lv >= 2);
    const top = stories * 5 + 2;
    homeShell(c, centeredRect(x, z, coreWidth, depth), 0, top, p, { bays: 4, glazing: "ribbon", frame: true });
    for (let floor = 0; floor < stories; floor++) {
      const y = floor * 5 + 2;
      if (variant === 0) {
        const ext = Math.max(3, Math.min(8, stories - floor + 2));
        const room = centeredRect(x, z - Math.floor(floor / 2), ext, Math.max(5, depth + 2 - floor));
        terraceRoom(c, room, y, p, 2);
      } else if (variant === 1) {
        const off = side * Number(floor % 3 !== 2);
        const room: LotRect = [x - 3 + off, z - depth, x + 4 + off, z + depth - Math.floor(floor / 2)];
        homeShell(c, room, y, y + 4, p, { bays: 4, glazing: "ribbon", doors: [] });
        fillRect(c, [room[0], room[1], room[2], room[3] + 1], y + 4, y + 5, "steelLight");
        noteHousingEave(c, [room[0], room[1], room[2], room[3] + 1], y + 4);
      } else if (variant === 2) {
        const shift = [-1, 1, 2, 0, -2][floor % 5] * side;
        const twist = centeredRect(x + shift, z + (floor % 3 - 1) * 2, 7, Math.min(depth + 2, 10));
        homeShell(c, twist, y, y + 3, p, { bays: 3, glazing: "ribbon", doors: [] });
        fillRect(c, [twist[0] - 1, twist[1], twist[2] + 1, twist[3] + 1], y + 3, y + 4, "steelLight");
        noteHousingEave(c, [twist[0] - 1, twist[1], twist[2] + 1, twist[3] + 1], y + 3);
      } else {
        const off = floor % 2 === 0 ? 2 : -1;
        const pod = centeredRect(x + off * side, z - 2 + floor % 3 * 2, 6, 7);
        const wall = ["plaster", "woodLight", "#a7a394"][floor % 3];
        homeShell(c, pod, y, y + 3, { ...p, wall }, { bays: 3, doors: [] });
        roofOver(c, pod, y + 3, 2, "ridge", p);
      }
    }
    if (lv >= 2) {
      const ledge = centeredRect(x, z + Math.min(8, depth), 6, 5);
      deck(c, ledge, 5, p.sill, p.frame, { foot: 0, rail: true });
      plantedBox(c, [ledge[0] + 1, ledge[3] - 2, ledge[2] - 1, ledge[3] - 1], 6);
    }
    if (lv === 5) {
      const crown = centeredRect(x, z, variant === 1 ? 7 : 6, 6);
      deck(c, crown, top, p.sill, p.frame, { foot: top - 4, rail: true });
      trellis(c, crown, top + 1, top + 5, p);
      plantedBox(c, [crown[0] + 1, crown[3] - 2, crown[2] - 1, crown[3] - 1], top + 1, "pink");
    }
  }
  const reach = separation;
  const offset = variant === 2 ? 4 : 0;
  occupiedBridge(c, -reach, reach + 1, -offset, offset, 6, p, variant === 1 ? "arched" : "open", variant === 0);
  if (lv >= 3) occupiedBridge(c, -reach, reach + 1, offset - 3, -offset - 2, 15, p, "glass", false);
  if (lv >= 4) occupiedBridge(c, -reach, reach + 1, -offset + 5, offset + 4, 24, p, variant === 3 ? "glass" : "open", true);
  if (lv === 5) {
    occupiedBridge(c, -reach, reach + 1, offset - 3, -offset - 2, 34, p, variant === 1 ? "arched" : "glass", variant === 0);
    if (variant === 3) {
      deck(c, [-5, 0, 6, 6], 35, "woodLight", p.frame, { foot: 34, rail: true });
      trellis(c, [-4, 1, 5, 5], 36, 40, p);
    }
  }
}
