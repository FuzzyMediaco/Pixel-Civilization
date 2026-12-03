import type { Ctx } from "./kit";
import {
  arcade, brickHome, centeredRect, chimney, courtyardTree, deck, fillRect, homeShell, lightModern, noteHousingEave, plasterHome,
  plantedBox, railLine, roof, roofOver, stairRun, timberHome, trellis, type HouseMaterials, type HouseRoof, type LotRect,
} from "./expansionHousingKit";

function retainingWall(c: Ctx, rect: LotRect, high: number, color: string) {
  const [x, z, X, Z] = rect;
  for (let y = 0; y < high; y++) {
    const inset = Math.floor((high - y - 1) / 3);
    fillRect(c, [x, z - inset, X, Z], y, y + 1, y % 3 === 1 ? "slateLight" : color);
  }
}

function exposedSlopeHome(c: Ctx, rect: LotRect, y: number, h: number, p: HouseMaterials, form: HouseRoof, rise: number,
  plan: "stone" | "legs" = "stone") {
  const [x, z, X, Z] = rect;
  if (plan === "stone") retainingWall(c, [x, z, X, Z - 1], y, p.sill);
  else for (const a of [x + 1, X - 2]) for (const b of [z + 1, Z - 2])
    fillRect(c, [a, b, a + 1, b + 1], 0, y, p.frame);
  homeShell(c, rect, y, y + h, p, { glazing: "ribbon", frame: true });
  roofOver(c, rect, y + h, rise, form, p, plan === "legs" ? "z" : "x");
}

/** Two inhabited half-levels meet at an exposed stair and then grow into their supported site. */
export function hillsideSplitLevelHome(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const material = [
    { ...lightModern, wall: "#bfb39a", frame: "woodDark", roof: "slate" },
    { ...lightModern, wall: "plaster", sill: "granite", roof: "steelDark" },
    { ...plasterHome, wall: "#cdbda7", roof: "terracotta", frame: "woodDark" },
    { ...timberHome, wall: "woodLight", sill: "granite", roof: "tealDark" },
  ][variant];
  const lowerRooms = [
    [-5, 0, 4, 7], [-5, -1, 3, 6], [-6, 0, 6, 6], [-4, -1, 6, 7],
  ] as const satisfies readonly LotRect[];
  const upperRooms = [
    [-6, -8, 1, 0], [-1, -8, 7, 1], [0, -9, 6, -1], [-6, -9, 4, 1],
  ] as const satisfies readonly LotRect[];
  const lower = lowerRooms[variant], upper = upperRooms[variant];
  const y = [4, 5, 2, 5][variant] + Number(lv >= 4);
  const style: HouseRoof[] = ["lean", "lean", "ridge", "hip"];
  exposedSlopeHome(c, lower, 0, variant === 1 ? 4 : 5,
    variant === 3 ? { ...material, wall: "granite", roof: "stone" } : material,
    variant === 1 ? "lean" : style[variant], variant === 2 ? 3 : 1);
  exposedSlopeHome(c, upper, y, variant === 0 ? 4 : 5, material, style[variant], [2, 1, 4, 3][variant],
    variant === 1 ? "legs" : "stone");

  const stairX = variant === 2 ? -2 : variant === 1 ? 4 : 1;
  stairRun(c, stairX, 4, 0, y, 2, material.sill, "z", -1, true);
  fillRect(c, [stairX, 3 - y, stairX + 3, 5 - y], y, y + 1, material.sill);
  if (lv >= 2) {
    fillRect(c, [upper[0] + 1, upper[3] - 1, upper[2] - 1, upper[3]], y + 2, y + 4, "glass", .19);
    const bay: LotRect = [upper[0] + 1, upper[3] - 1, upper[2], upper[3] + 2];
    deck(c, [upper[0], upper[3], upper[2] + 1, upper[3] + 3], y, "woodLight", material.frame, { foot: 0, gap: 1 });
    homeShell(c, bay, y + 1, y + 5, { ...material, wall: "glassDark" }, { frame: true, glazing: "ribbon", doors: [] });
    roofOver(c, bay, y + 5, variant === 2 ? 2 : 1, variant === 2 ? "ridge" : "lean", material);
    trellis(c, [lower[0] + 1, lower[3], lower[0] + 5, lower[3] + 2], 0, 4, material);
  }
  if (lv >= 3) {
    const span: LotRect = [upper[0] + 1, upper[3] - 1, upper[2] + Number(variant === 1), upper[3] + 5];
    deck(c, span, y + 1, material.sill, material.frame, { foot: Math.max(1, y - 2), gap: 2 });
    if (variant !== 2) roofOver(c, [span[0], span[1], span[2] - 1, span[3] - 1], y + 6, 1, "lean", material, "z");
    plantedBox(c, [span[0], span[3] - 2, span[0] + 3, span[3] - 1], y + 2);
  }
  if (lv >= 4) {
    const x = variant === 1 ? -hx + 3 : 5;
    const r = centeredRect(x, -9, 7, 8);
    exposedSlopeHome(c, r, y + 2, 4, material, variant === 3 ? "vault" : "ridge", variant === 2 ? 5 : 3);
    const front = Math.min(hz - 3, 9);
    retainingWall(c, [x - 3, front - 1, x + 4, front + 1], 3, material.sill);
    plantedBox(c, [x - 3, front - 1, x + 4, front + 1], 3, "leafLight");
  }
  if (lv === 5) {
    const x = variant === 1 ? -8 : 8;
    const roofDeck: LotRect = [x - 3, -6, x + 3, 1];
    deck(c, roofDeck, y + 4, "wood", material.frame, { foot: 0, gap: 1 });
    trellis(c, [x - 3, -6, x + 3, -1], y + 5, y + 9, material);
    roofOver(c, [x - 3, -6, x + 3, -1], y + 9, variant === 2 ? 3 : 2, variant === 3 ? "vault" : "ridge", material);
    stairRun(c, x, 6, 0, 7, 2, material.sill, "z", -1, true);
    c.v.put(x - 3, y + 6, -6, "warmGlow", .73);
    courtyardTree(c, -8, 7, 0, 5);
  }
}

function cliffHouse(c: Ctx, rect: LotRect, elevation: number, height: number, variant: number, wall: string) {
  const p = [
    { ...plasterHome, wall, roof: "terracotta", sill: "limestone" },
    { ...plasterHome, wall, roof: "sandDark", sill: "brick2" },
    { ...timberHome, wall, roof: "slate", sill: "granite" },
    { ...plasterHome, wall, roof: "marble", sill: "limestone", frame: "blueDark" },
  ][variant];
  const [x, z, X, Z] = rect;
  const roofForm: HouseRoof = variant === 3 ? "vault" : variant === 2 ? "lean" : "hip";
  exposedSlopeHome(c, rect, elevation, height, p, roofForm, [3, 0, 3, 3][variant], variant === 2 ? "legs" : "stone");
  if (variant === 0) {
    const coveredPorch: LotRect = [x + 1, Z, X - 1, Z + 2];
    arcade(c, x + 1, Z + 1, X - x - 2, elevation + 1, 3, "plaster", "x", 4);
    roofOver(c, coveredPorch, elevation + 4, 1, "lean", { ...p, sill: "terracotta" }, "z");
    for (const a of [x + 1, X - 2]) fillRect(c, [a, z, a + 1, z + 1], elevation + 2, elevation + 4, "tealDark");
  } else if (variant === 1) {
    retainingWall(c, [x - 1, z - 3, X + 1, Z - 1], elevation + 2, "terracotta");
    arcade(c, x, Z, X - x, elevation, 4, "brick2", "x", 4);
  } else if (variant === 3) {
    arcade(c, x, Z, X - x, elevation, 4, "limestone", "x", 4);
    fillRect(c, [x, Z, X, Z + 2], elevation + 3, elevation + 4, "white");
  }
  deck(c, [x, Z, X, Z + 2], elevation, p.sill, p.frame, { rail: variant !== 1, gap: 1 });
}

/** A street climbs between attached ledge homes, so the overall mass reads as a cliff village. */
export function cliffSideTerraceHomes(c: Ctx) {
  const { variant, lv, hx, hz } = c;
  const palette = [
    ["#d68c6c", "#e4b576", "plaster", "#c57563"],
    ["terracotta", "brick", "sandDark", "#b7835b"],
    ["woodLight", "wood", "#cab4a0", "oak"],
    ["white", "cream", "plaster", "marble"],
  ][variant];
  const x = Math.min(hx - 4, 8 + lv);
  const z = Math.min(hz - 3, 10 + lv * 2);
  const x1 = variant === 1 ? -4 : variant === 3 ? -x + 1 : -x;
  const first: LotRect = variant === 0 ? [x1, 1, x1 + 10, 9] : [x1, 1, x1 + (variant === 2 ? 7 : 8), 8];
  const firstFloor = [2, 1, 3, 1][variant];
  const firstHeight = variant === 0 ? 6 : 4;
  cliffHouse(c, first, firstFloor, firstHeight, variant, palette[0]);
  if (variant === 0) {
    const landing = Math.floor((first[0] + first[2]) / 2) - 1;
    stairRun(c, landing, first[3] + 3, 0, 3, 2, "limestone", "z", -1, true);
    chimney(c, first[0] + 2, first[1] + 1, firstFloor + firstHeight, firstFloor + firstHeight + 3, "terracotta");
    plantedBox(c, [first[0] + 1, first[3] + 1, first[0] + 3, first[3] + 2], firstFloor + 1, "pink");
  } else stairRun(c, first[0] + 2, 10, 0, firstFloor, 2, "limestone", "z", -1, true);
  if (variant === 2) retainingWall(c, [0, -3, 5, 3], 3, "granite");
  if (lv >= 2) {
    const second: LotRect = variant === 1 ? [-x, -7, 0, 0] : [0, -5, x, 2];
    cliffHouse(c, second, [5, 5, 6, 4][variant], 5, variant, palette[1]);
  }
  if (lv >= 3) {
    const third: LotRect = variant === 3 ? [1, -z, x, -4] : [-x, -z, -1, -6];
    cliffHouse(c, third, variant === 1 ? 9 : 8, 5, variant, palette[2]);
    stairRun(c, -1, 8, 0, 6, 3, variant === 1 ? "brick2" : "stone", "z", -1, true);
    stairRun(c, -1, 2, 6, 5, 3, "limestone", "z", -1, true);
    railLine(c, 2, 7, -5, 6, "woodDark", "z");
  }
  if (lv >= 4) {
    const rect: LotRect = [variant === 2 ? 0 : -5, -z, x, -z + 7];
    cliffHouse(c, rect, 12, variant === 2 ? 6 : 5, variant, palette[3]);
    deck(c, [-x + 1, -8, x - 1, -5], 9, "limestone", "woodDark", { foot: 5, gap: 2 });
    plantedBox(c, [x - 5, -7, x - 1, -6], 10, "pink");
  }
  if (lv === 5) {
    cliffHouse(c, [x - 5, 4, x + 1, 11], 3, 4, variant, palette[1]);
    deck(c, [-x, -z + 5, 5, -z + 8], 13, "limestone", "woodDark", { foot: 9, gap: 1 });
    stairRun(c, -2, -2, 9, 5, 2, "limestone", "z", -1, true);
    courtyardTree(c, -x + 3, -z + 7, 14, 4, 1);
    plantedBox(c, [first[0], 11, first[0] + 4, 13], 0, "pink");
  }
}

function workshopWindow(c: Ctx, rect: LotRect, bottom: number, top: number, p: HouseMaterials) {
  const [x, , X, Z] = rect;
  fillRect(c, [x + 1, Z, X - 1, Z + 1], bottom, top, "glass", .17);
  for (let a = x + 1; a < X - 1; a += 3) fillRect(c, [a, Z, a + 1, Z + 1], bottom, top, p.frame);
  fillRect(c, [x, Z, X, Z + 1], top, top + 1, p.sill);
}

function sawRoof(c: Ctx, rect: LotRect, top: number, p: HouseMaterials, depth = 4) {
  const [x, z, X, Z] = rect;
  for (let b = z; b < Z; b += depth) {
    const front = Math.min(Z, b + depth);
    roof(c, [x, b, X, front], top, 3, "lean", p, "z");
    fillRect(c, [x + 1, front - 1, X - 1, front], top + 1, top + 3, "glass", .15);
    fillRect(c, [x, front - 1, X, front], top + 3, top + 4, p.roof);
  }
  noteHousingEave(c, rect, top, 3);
}

function artistMural(c: Ctx, x: number, z: number, width: number, floor: number) {
  const colors = ["teal", "orange", "pink", "purple", "cream"];
  for (let i = 0; i < width; i++)
    for (let y = 0; y < 4; y++) fillRect(c, [x + i, z, x + i + 1, z + 1], floor + y, floor + y + 1,
      colors[(Math.floor(i / 2) + Math.floor(y / 2) + Number((i + 2 * y) % 5 === 0)) % colors.length]);
}

/** Studio daylight is visible in the roof and loading opening, with housing added around it. */
export function artistLiveWorkLofts(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const p = [
    { ...brickHome, wall: "#c89f7b", roof: "steelDark", frame: "brickDark" },
    { ...plasterHome, wall: "#d1a1ae", roof: "plaster", frame: "purpleDark" },
    { ...brickHome, wall: "brickDark", roof: "steel", frame: "iron" },
    { ...lightModern, wall: "glassDark", roof: "white", frame: "steelDark" },
  ][variant];
  const front = variant === 1 ? 3 : 4;
  const back = -Math.min(hz - 4, 8 + (lv >= 3 ? 3 : 0));
  const width = Math.min(hx - 2, lv >= 4 ? 8 : 5);
  const studio: LotRect = [-width, back, width + 1, front];
  const y = variant === 2 ? 8 : 6;
  homeShell(c, studio, 0, y, p, { bays: variant === 3 ? 3 : 5, frame: true });
  if (variant === 0) sawRoof(c, studio, y, p);
  else if (variant === 1) {
    roofOver(c, studio, y, 0, "lean", p);
    const volume: LotRect = [0, back + 2, width + 1, 0];
    homeShell(c, volume, y, y + 3, { ...p, wall: "#d6aa73" }, { glazing: "ribbon", doors: [] });
    roofOver(c, volume, y + 3, 0, "lean", p);
  } else if (variant === 2) {
    roofOver(c, studio, y, 5, "vault", p);
    fillRect(c, [-2, front - 1, 3, front], 1, 7, "iron");
    fillRect(c, [-3, front, 4, front + 1], 6, 7, "steelDark");
  } else {
    const pavilion: LotRect = [-width + 1, back + 3, 2, front - 2];
    homeShell(c, pavilion, y, y + 4, p, { glazing: "ribbon", bays: 3, doors: [] });
    roofOver(c, pavilion, y + 4, 0, "lean", p);
    fillRect(c, [3, back + 4, width + 2, front], y - 2, y - 1, "white");
  }
  if (lv >= 2) {
    workshopWindow(c, studio, variant === 2 ? 3 : 2, y - 1, p);
    artistMural(c, -width, front + 1, Math.min(4, width), 1);
    for (const x of [-width, -width + 3]) fillRect(c, [x, front + 1, x + 1, front + 2], 0, 1, "brickDark");
    trellis(c, [1, front, width, front + 3], 0, 4, { ...p, roof: "tealDark" });
    const lightWell: LotRect = [1, -5, width, -1];
    fillRect(c, lightWell, y - 1, y + 2, p.frame);
    roofOver(c, lightWell, y + 2, 2, variant === 2 ? "vault" : "lean", { ...p, roof: "glass" }, "z");
  }
  if (lv >= 3) {
    const loft: LotRect = [variant === 3 ? 2 : -width, back + 1, variant === 3 ? width : -1, -1];
    homeShell(c, loft, y + 1, y + 6, { ...p, wall: variant === 3 ? "glass" : "woodLight" }, { frame: true, glazing: "ribbon" });
    roofOver(c, loft, y + 6, variant === 0 ? 2 : 1, variant === 2 ? "vault" : "lean", p);
    deck(c, [loft[0], loft[3], loft[2], loft[3] + 3], y + 1, "wood", p.frame, { foot: 3, rail: true });
  }
  if (lv >= 4) {
    const extension: LotRect = [width + 1, -6, Math.min(hx - 2, width + 7), 2];
    homeShell(c, extension, 0, 6, p, { glazing: "ribbon" });
    roofOver(c, extension, 6, 2, variant === 2 ? "vault" : "lean", p);
    trellis(c, [width - 1, -2, width + 3, 3], 0, 5, p);
    c.v.cylinderY(-4, 1, 0, 1, 1.5, "marble");
    c.v.ringZ(-4, 3, 1, 2, 2, .9, "copper");
    fillRect(c, [-5, 0, -3, 2], 1, 3, "copper");
  }
  if (lv === 5) {
    const roofTerrace = Math.min(hz - 6, front - 1);
    plantedBox(c, [-2, roofTerrace - 1, 3, roofTerrace + 1], y + 4, "pink");
    deck(c, [-4, roofTerrace - 3, 4, roofTerrace + 2], y + 3, "wood", p.frame, { foot: y, rail: true });
    trellis(c, [-4, roofTerrace - 3, 4, roofTerrace + 2], y + 4, y + 8, p);
    roofOver(c, [-4, roofTerrace - 3, -1, roofTerrace + 2], y + 8, 2, variant === 0 ? "lean" : "vault", { ...p, roof: "glass" });
    c.v.put(-4, y + 6, roofTerrace + 1, "warmGlow", .65);
    artistMural(c, width - 2, front + 2, 6, 1);
    fillRect(c, [width - 2, front + 2, width + 4, front + 3], 0, 1, "limestone");
  }
}

function loadingArch(c: Ctx, x: number, z: number, width: number, top: number, glass: boolean) {
  const mid = x + Math.floor(width / 2);
  const radius = Math.floor(width / 2);
  for (let a = x; a < x + width; a++) {
    const arch = top - radius + Math.floor(Math.sqrt(Math.max(0, radius ** 2 - (a - mid) ** 2)));
    fillRect(c, [a, z, a + 1, z + 1], 1, arch, glass ? "glassDark" : "woodDark", glass ? .13 : 0);
    fillRect(c, [a, z, a + 1, z + 1], arch, arch + 1, "limestone");
    if (glass && a % 3 === 0) fillRect(c, [a, z, a + 1, z + 1], 2, arch, "steelDark");
  }
}

/** The recognizable loading shell stays visible when mezzanines and contemporary rooms move in. */
export function railWarehouseConversion(c: Ctx) {
  const { lv, variant, hz, hx } = c;
  const p = { ...brickHome, wall: "brick2", roof: "slate", frame: "brickDark" };
  const front = 4, back = -Math.min(hz - 4, 9 + lv);
  const width = Math.min(hx - 2, 6 + Number(lv >= 4) * 2);
  const body: LotRect = [-width, back, width + 1, front];
  const y = 7 + Number(lv >= 3) * 2;
  if (variant === 1) {
    // Short rectilinear bays approximate a real concentric roundhouse envelope.
    for (let x = -width; x <= width; x += 2) {
      const depth = Math.floor(3 * (x / width) ** 2);
      const arc: LotRect = [x, back + depth, x + 2, front - depth];
      homeShell(c, arc, 0, y - 1, p, { glazing: "none", doors: [] });
      fillRect(c, arc, y - 1, y, "slate");
      const a = front - 1 - depth;
      loadingArch(c, x, a, 2, y - 2, lv >= 2);
    }
    noteHousingEave(c, body, y - 1);
  } else {
    homeShell(c, body, 0, y, p, { bays: 5, frame: true });
    if (variant === 2) sawRoof(c, body, y, p, 4);
    else roofOver(c, body, y, variant === 3 ? 1 : 4, variant === 3 ? "hip" : "ridge", p);
    loadingArch(c, -3, front, 7, Math.min(y - 1, 7), lv >= 2);
  }
  if (variant === 3) {
    const tankX = -width + 2, tankZ = back + 4;
    c.v.cylinderY(tankX, tankZ, 0, y + 6, 2, "brickDark");
    c.v.cylinderY(tankX, tankZ, y + 6, y + 10, 3, "steelDark");
    c.v.cylinderY(tankX, tankZ, y + 10, y + 11, 3.2, "steel");
    fillRect(c, [tankX - 1, tankZ + 1, tankX + 2, tankZ + 2], y + 7, y + 9, "glass", .12);
  }
  if (lv >= 2) {
    trellis(c, [-width + 1, front, width, front + 3], 0, 5, { ...p, frame: "steelDark", roof: "steel" });
    fillRect(c, [-width + 1, front, width, front + 3], 5, 6, "steel");
    fillRect(c, [-2, -5, 3, -1], y - 1, y + 2, "steelDark");
    roofOver(c, [-2, -5, 3, -1], y + 2, 2, "lean", { ...p, roof: "glass" });
  }
  if (lv >= 3) {
    deck(c, [-width + 1, front + 1, width, front + 4], 4, "wood", "iron", { foot: 0, gap: 2 });
    for (let x = -width + 2; x < width - 2; x += 3) {
      fillRect(c, [x, front + 2, x + 1, front + 3], 5, 8, "steelDark");
      fillRect(c, [x + 1, front + 2, x + 3, front + 3], 7, 8, "steel");
    }
    fillRect(c, [-width + 1, front + 2, width, front + 3], 8, 9, "steelDark");
  }
  if (lv >= 4) {
    const wing: LotRect = [width, back + 3, Math.min(hx - 1, width + 6), 2];
    const modern = { ...lightModern, wall: "glassDark", roof: "steel" };
    homeShell(c, wing, 0, y + 2, modern, { glazing: "ribbon", bays: 3, frame: true });
    roofOver(c, wing, y + 2, 1, "lean", modern);
    deck(c, [width - 2, -3, wing[2] - 1, 0], 5, "steel", "iron", { rail: true });
  }
  if (lv === 5) {
    const annex: LotRect = [-width + 1, back - 5, width - 3, back + 1];
    homeShell(c, annex, 0, y - 2, p, { frame: true, bays: 5 });
    sawRoof(c, annex, y - 2, p, 3);
    plantedBox(c, [2, front + 5, 7, front + 6], 0, "pink");
    chimney(c, width - 2, back + 1, y, y + 7, "brickDark");
    fillRect(c, [-3, front + 4, 4, front + 7], 0, 1, "path2");
  }
}

function apartmentWithGallery(c: Ctx, rect: LotRect, floors: number, p: HouseMaterials, side: "front" | "right",
  bays: number, roofEach: boolean, arches: boolean) {
  const [x, z, X, Z] = rect;
  const h = floors * 4 + 1;
  homeShell(c, rect, 0, h, p, { bays, glazing: "ribbon", frame: true });
  roofOver(c, rect, h, 1, "lean", p, "z");
  for (let level = 0; level < floors; level++) {
    const y = level * 4;
    if (side === "front") {
      fillRect(c, [x, Z - 1, X, Z + 3], y, y + 1, p.sill);
      if (arches) arcade(c, x, Z + 2, X - x, y, 4, p.frame, "x", bays);
      else railLine(c, x + 1, y + 1, Z + 2, X - x - 2, p.frame);
      if (roofEach) fillRect(c, [x, Z + 1, X, Z + 3], y + 3, y + 4, p.roof);
      for (let a = x; a < X; a += bays) fillRect(c, [a, Z + 2, a + 1, Z + 3], y, y + 4, p.frame);
    } else {
      fillRect(c, [X - 1, z, X + 3, Z], y, y + 1, p.sill);
      if (arches) arcade(c, X + 2, z, Z - z, y, 4, p.frame, "z", bays);
      else railLine(c, X + 2, y + 1, z, Z - z, p.frame, "z");
      if (roofEach) fillRect(c, [X + 1, z, X + 3, Z], y + 3, y + 4, p.roof);
      for (let b = z; b < Z; b += bays) fillRect(c, [X + 2, b, X + 3, b + 1], y, y + 4, p.frame);
    }
  }
}

/** Open circulation belongs outside the walls and grows around the corner with each level. */
export function coveredGalleryTenement(c: Ctx) {
  const { lv, variant, hx, hz } = c;
  const p = [
    { ...brickHome, frame: "iron", sill: "steel", roof: "slate" },
    { ...timberHome, wall: "#b6c3aa", frame: "woodDark", roof: "terracotta" },
    { ...plasterHome, wall: "#d4bd9a", frame: "limestone", roof: "brick2" },
    { ...lightModern, frame: "tealDark", sill: "concreteDark", roof: "steel" },
  ][variant];
  const floors = 1 + Number(lv >= 2) + Number(lv >= 3) + Number(lv === 5);
  const back = -Math.min(hz - 3, 9 + lv);
  const left = -Math.min(hx - 2, lv < 4 ? 6 : 9);
  if (variant === 1) {
    apartmentWithGallery(c, [left, back, 3, 3], floors, p, "right", 4, true, false);
    roofOver(c, [left - 1, back - 1, 5, 4], floors * 4 + 1, 3, "hip", p);
  } else if (variant === 2) {
    apartmentWithGallery(c, [left, back, 6, -2], floors, p, "front", 4, false, true);
    apartmentWithGallery(c, [left, -2, left + 4, 5], Math.max(1, floors - 1), p, "right", 4, false, true);
  } else if (variant === 3) {
    apartmentWithGallery(c, [left, back, 0, 1], floors, p, "right", 5, true, false);
    apartmentWithGallery(c, [1, back + 2, 5, -4], Math.max(1, floors - 1), p, "front", 4, false, false);
    if (lv >= 2) deck(c, [-1, -4, 5, -2], 4, "concrete", "steelDark", { rail: true, foot: 4 });
  } else apartmentWithGallery(c, [left, back + 2, 6, 2], floors, p, "front", 4, false, false);

  if (lv >= 2) {
    for (let floor = 0; floor < floors - 1; floor++) {
      const start = variant === 1 ? -1 + floor * 2 : 6 - floor * 4;
      stairRun(c, left + floor * 2, start, floor * 4, 4, 2, p.sill, "z", variant === 1 ? 1 : -1);
      fillRect(c, [left + floor * 2, start, left + floor * 2 + 1, start + 1], 0, floor * 4, p.frame);
      const landing = start + (variant === 1 ? 3 : -3);
      fillRect(c, [left + floor * 2, landing, left + floor * 2 + 3, landing + 2], floor * 4 + 3, floor * 4 + 4, p.sill);
    }
  }
  if (lv >= 4) {
    const end = Math.min(hx - 3, 11);
    apartmentWithGallery(c, [5, back - 3, end, 4], floors - 1, p, "front", 4, variant === 1, variant === 2);
    deck(c, [2, 2, end, 5], 4, p.sill, p.frame, { rail: true, foot: 0, gap: 1 });
    courtyardTree(c, 1, 8);
  }
  if (lv === 5) {
    const height = (floors - 1) * 4;
    deck(c, [left + 1, 4, 8, 7], height, p.sill, p.frame, { foot: 4, gap: 2 });
    trellis(c, [-2, 4, 4, 7], height + 1, height + 4, p);
    plantedBox(c, [-1, 5, 3, 6], height + 1, "pink");
    fillRect(c, [left + 1, 7, 2, 10], 0, 1, "path");
  }
}
