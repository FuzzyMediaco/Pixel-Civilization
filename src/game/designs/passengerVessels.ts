import type { VesselArt } from "./vesselArtKit";

export function pontoonCruiser(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  const W = right - left;
  const start = stern + 2, end = bow - 1;
  a.twin(slot === 3 ? Math.floor(W / 3) : Math.floor(W / 3) - Number(slot === 0), slot === 0 ? .26 : .38, start, end);
  if (slot === 0) {
    a.bench(left + 1, left + 3, -3, 1, 1, paint.wall);
    a.bench(right - 3, right - 1, 4, -1, 1, paint.wall);
    a.box(-1, deck, -1, 2, deck + 1, 2, "steelDark");
    if (level >= 2) a.shade(left + 1, 1, -5, 0, top - 1, "curved");
    if (level >= 3) a.box(-1, deck, 5, 2, deck + 1, 8, paint.wall);
  } else if (slot === 1) {
    a.shade(left + 1, right - 1, -4, 4 + Number(level >= 2) * 2, top - 1, "stripe");
    a.box(-1, deck, -1, 2, deck + 1, 3, paint.wall);
    a.bench(left + 1, right - 1, -4, -1);
    if (level >= 3) a.bench(left + 2, right - 2, 5, 1);
  } else if (slot === 2) {
    a.bench(left + 1, right - 1, -5, 1);
    a.bench(left + 1, right - 1, 6, -1);
    for (const x of [left + 1, right - 2]) a.box(x, deck, 3, x + 1, deck + 1, 7, paint.wall);
    if (level >= 2) a.shade(left + 1, right - 1, -6, -1, top - 1);
    if (level >= 3) a.box(-2, deck, -1, 3, deck + 1, 2, "woodLight");
  } else {
    // Stagger two rigid roof bays so the long boarding aisle stays open down the middle.
    a.shade(left + 1, 0, -7, 1, top - 1);
    a.shade(1, right - 1, -1, 6, top - 1);
    a.box(left + 1, deck, 0, 0, top - 1, 1, paint.glass, .1);
    if (level >= 2) a.box(left + 1, deck, -6, left + 2, top - 1, -2, paint.wall);
    if (level >= 3) a.bench(1, right - 1, 5, -1);
  }
  if (level >= 2) a.rail(left, start + 1, end - 2, deck, 1);
  if (level >= 3) a.rail(right - 1, -4, end - 2, deck, 1);
  if (level >= 4) {
    a.box(-2, 1, start - 1, 2, deck + 1, start + 1, "steelLight");
    a.box(-1, 0, start - 2, 1, 1, start - 1, paint.trim);
    a.bench(left + 1, right - 1, start + 2, -1, 1, paint.deck);
  }
  if (level === 5) {
    a.shade(left + 2, right - 2, end - 5, end - 1, top - 1,
      slot === 1 || slot === 3 ? "stripe" : "straight");
    a.lamp(right - 1, deck + 1, end - 4);
    a.cleat(0, start + 1);
  }
}

export function partyLaunch(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  const start = stern + 3, end = bow - 3;
  a.hull({ bow: slot === 3 ? .29 : .59, stern: .12, floor: "round", bowRise: 1 });
  const patio = -3;
  switch (slot) {
    case 0:
      a.bench(left + 1, right - 1, start + 1, -1, 1, "terracotta");
      a.shade(left + 1, right - 1, -2, Math.min(end - 2, 4 + level), deck + 3 + Number(level >= 2), "stripe");
      if (level >= 3) {
        a.box(left + 2, deck, -5, -1, deck + 2, -1, "woodLight");
        a.box(1, deck, start + 3, right - 2, deck + 1, -5, "orange");
      }
      if (level >= 4) a.box(left + 2, deck + 1, end - 3, right - 2, deck + 2, end, paint.trim);
      break;
    case 1:
      a.coverDisc(0, -1, Math.floor((right - left) / 3) + Number(level >= 4), deck + 3 + Number(level >= 2));
      if (level >= 3) for (let z = -4; z < 4; z += 2) {
        a.box(-3, deck - 1, z, 4, deck, z + 1, z % 4 === 0 ? "plaster" : "woodLight");
      }
      if (level >= 4) a.shade(left + 2, 0, start + 2, -5, deck + 3, "stripe");
      break;
    case 2:
      a.cabin(left + 1, right - 1, start + 2, 2, 3 + Number(level >= 2), "stepped");
      if (level >= 3) a.bench(left + 2, right - 2, 5, -1, 2, "teal");
      if (level >= 4) a.shade(left + 2, right - 2, 3, end - 1, deck + 3);
      break;
    case 3:
      a.box(left + 2, deck, start + 2, right - 2, deck + 2, patio, paint.wall);
      if (level >= 2) a.shade(left + 1, right - 1, start + 1, patio + 1, deck + 5, "straight", deck + 1);
      if (level >= 3) for (const x of [left + 2, right - 3]) a.box(x, deck + 2, -5, x + 1, deck + 4, -3, "charcoal");
      if (level >= 4) {
        a.box(-2, deck, 3, 3, deck + 1, end - 1, "woodLight");
        a.bench(left + 2, right - 2, end - 1, 1, 1, paint.wall);
      }
      break;
  }
  const lightY = Math.min(top - 1, deck + 2 + Number(level >= 2));
  for (const z of [start + 2, -3, end - 2]) {
    const x = left + 2;
    a.box(x, deck, z, x + 1, lightY, z + 1, paint.trim);
    a.lamp(x, lightY, z, z < 0 ? "warmGlow" : "pink");
    if (level >= 3) {
      a.box(right - 3, deck, z, right - 2, lightY, z + 1, paint.trim);
      a.lamp(right - 3, lightY, z, "screenCyan");
    }
  }
  if (level === 5) {
    const upper = Math.min(top - 2, deck + 5);
    const first = slot === 2 ? 0 : start + 3;
    a.box(left + 2, upper - 1, first, right - 2, upper, first + 5, paint.deck);
    for (const x of [left + 2, right - 3]) {
      a.box(x, deck, first, x + 1, upper, first + 1, paint.wall);
      a.rail(x, first, first + 5, upper, 1);
    }
  }
}

export function canalWaterbus(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .54, stern: .22, floor: "round", width: slot === 0 ? .87 : 1 });
  const start = stern + 3, end = bow - 3;
  const roof = top - 1;
  switch (slot) {
    case 0:
      for (let z = start + 2; z < end - 1; z += 3) a.bench(left + 1, right - 1, z, 1, 1, "woodLight");
      if (level >= 2) a.shade(left + 2, right - 2, -4 - level, 4 + level, roof, "stripe");
      if (level >= 3) a.cabin(left + 1, right - 1, start + 1, -6, 2, "flat");
      break;
    case 1:
      a.cabin(left + 1, right - 1, start + 2, end - 2, level >= 3 ? 3 : 2, "flat");
      if (level >= 2) a.shade(left + 1, right - 1, start, start + 3, roof, "straight");
      if (level >= 3) a.box(left + 1, deck, -1, left + 2, roof, 2, "glass", .1);
      break;
    case 2:
      a.cabin(-2, 3, end - 6, end, 3, "swept");
      if (level >= 2) a.shade(left + 1, right - 1, start + 2, end - 7, roof, "straight");
      if (level >= 3) a.cabin(left + 1, right - 1, start + 2, end - 7, 2, "flat");
      if (level >= 4) a.box(0, deck, end - 4, 1, roof + 1, end - 3, paint.trim);
      break;
    case 3:
      a.cabin(left + 1, right - 1, 1, end - 1, 2, "swept");
      a.shade(left + 1, right - 1, start + 1, -3, roof, "curved");
      if (level >= 2) a.bench(left + 1, right - 1, -5, -1);
      if (level >= 3) a.box(left + 1, deck, 1, left + 2, roof, 4, paint.glass, .1);
      break;
  }
  if (level >= 4) {
    const mid = slot === 2 ? -4 : slot === 3 ? -1 : 2;
    for (const x of [left, right - 2]) {
      a.box(x, deck - 1, mid - 2, x + 2, deck, mid + 2, "steelLight");
      a.dot(x, deck + 1, mid - 2, "teal", .3);
    }
  }
  if (level === 5) {
    a.cleat(0, start + 1);
    a.cleat(0, end - 1);
    for (const x of [left + 1, right - 2]) {
      a.box(x, deck, end - 3, x + 1, deck + 2, end - 2, paint.wall);
      a.lamp(x, deck + 2, end - 3);
    }
    a.rail(left, start + 2, -2, deck, 1);
  }
}

export function islandShuttle(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .29, stern: .29, floor: "flat", width: .96 });
  for (const sign of [-1, 1]) {
    const end = bow - (level === 1 ? 2 : 0);
    for (let n = 0; n < (level >= 2 ? 4 : 2); n++) {
      const z = (end - n) * sign;
      const y = deck - 2 + Number(n >= 2);
      const width = Math.floor((right - left) * (level >= 5 ? .34 : .27));
      a.box(-width, y, z, width + 1, y + 1, z + 1, n % 2 ? "steel" : "steelLight");
      if (level >= 4) {
        a.dot(-width, deck, z, "hazard");
        a.dot(width, deck, z, "hazard");
      }
    }
    if (level >= 2) {
      a.box(left + 1, deck, sign * (end - 3), left + 2, deck + 1, sign * (end - 3) + 1, "rubber");
      a.box(right - 2, deck, sign * (end - 3), right - 1, deck + 1, sign * (end - 3) + 1, "rubber");
    }
  }
  switch (slot) {
    case 0:
      for (const x of [left + 2, right - 4]) a.bench(x, x + 2, 0, 1);
      if (level >= 3) a.shade(left + 1, left + 4, -5, 6, deck + 3, "straight");
      if (level >= 4) a.cabin(left + 1, left + 4, -4, 5, 2, "flat");
      break;
    case 1:
      for (const z of [-7, 4]) a.cabin(z < 0 ? left + 1 : right - 5,
        z < 0 ? left + 5 : right - 1, z, z + 4, 2 + Number(level >= 3), "swept");
      if (level >= 4) a.shade(left + 2, left + 5, -4, 5, deck + 3);
      break;
    case 2:
      a.cabin(-2, 3, -3, 4, level >= 4 ? 4 : 2, "arch");
      if (level >= 3) for (const x of [left + 2, right - 4]) {
        a.bench(x, x + 2, -4, -1);
        a.bench(x, x + 2, 4, 1);
      }
      break;
    case 3:
      a.shade(left + 1, right - 1, -5, 6, Math.min(top - 2, deck + 3), "curved");
      if (level >= 2) for (const x of [left + 1, right - 2]) {
        a.box(x, deck, -4, x + 1, deck + 2, 5, paint.wall);
        a.box(x, deck + 1, -3, x + 1, deck + 2, 4, paint.glass, .2);
      }
      if (level >= 4) a.shade(left + 2, right - 2, -6, 7, top - 1);
      break;
  }
  if (level === 5) {
    for (const z of [stern + 4, bow - 4]) {
      a.cleat(0, z);
      a.lamp(left + 1, deck + 1, z, "hazard");
      a.lamp(right - 2, deck + 1, z, "hazard");
    }
    a.rail(left, -5, 6, deck, 1);
    a.rail(right - 1, -5, 6, deck, 1);
  }
}

export function harborCat(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  const W = right - left, start = stern + 3, end = bow - 3;
  a.twin(Math.floor(W * (slot === 0 ? .31 : slot === 3 ? .36 : .29)), slot === 3 ? .52 : .69, start, end);
  const cabinTop = deck + (level >= 3 ? 5 : 3);
  switch (slot) {
    case 0:
      a.cabin(left + 2, right - 2, start + 1, end - 2, cabinTop - deck, "swept");
      if (level >= 4) a.shade(-4, 5, start - 1, start + 2, deck + 4);
      break;
    case 1:
      a.cabin(left + 3, right - 3, start + 5, end - 5, cabinTop - deck, "stepped");
      a.cabin(left + 5, right - 5, -2, 6 + Number(level >= 2) * 2, 2 + Number(level >= 3), "swept", cabinTop);
      if (level >= 4) a.rail(left + 3, start + 3, -2, cabinTop, 1);
      break;
    case 2:
      a.shade(left + 2, right - 2, -5, end - 1, cabinTop - 1, "curved");
      if (level >= 3) a.cabin(-4, 5, 0, end - 3, cabinTop - deck, "swept");
      if (level >= 2) for (let z = start + 3; z < -4; z += 3) a.bench(left + 2, right - 2, z, 1);
      if (level >= 4) for (const x of [left + 1, right - 2]) a.rail(x, start, -5, deck, 2);
      break;
    case 3:
      a.cabin(left + 1, right - 1, 1, end - 1, cabinTop - deck + 1, "arch");
      if (level >= 2) a.shade(left + 1, left + 6, start + 2, 1, cabinTop - 1, "straight");
      if (level >= 3) a.shade(right - 6, right - 1, start + 2, 1, cabinTop - 1);
      if (level >= 4) a.box(-3, deck, start + 2, 4, deck + 3, start + 5, paint.wall);
      break;
  }
  if (level === 5) {
    const y = Math.min(top - 1, cabinTop + Number(slot === 1 || slot === 3));
    a.box(-3, y, 1, 4, y + 1, 3, "steelLight");
    for (const x of [left + 2, right - 3]) {
      a.cleat(x, start + 1);
      a.dot(x, deck, end - 3, paint.wall);
      a.lamp(x, deck + 1, end - 3);
    }
  }
}

export function reefTour(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  if (slot === 3) a.twin(3, .51, stern + 3, bow - 2);
  else a.hull({ bow: slot === 0 ? .26 : .62, stern: .2, floor: "round" });
  const gap = slot === 3 ? Math.min(3, right - 2) : slot === 1 ? 1 : 2;
  const first = slot === 1 ? stern + 5 : -5;
  const last = slot === 0 ? 5 : 6;
  const pane = (x: number, z: number, X: number, Z: number) => {
    for (let row = z; row < Z; row++) {
      const color = (row - z) % 4 === 0 ? "steelLight" : (row - z) % 2 === 1 ? "glassDark" : "glass";
      a.box(x, deck - 1, row, X, deck, row + 1, color, .08);
    }
  };
  pane(-gap, first, gap + 1, last);
  if (level >= 4) pane(-gap + 1, last + 2, gap, Math.min(bow - 3, last + 6));
  switch (slot) {
    case 0:
      for (const x of [left + 1, right - 2]) a.rail(x, first - 1, last, deck, level >= 2 ? 2 : 1);
      if (level >= 3) a.shade(left + 1, -2, -4, 3, top - 1, "stripe");
      break;
    case 1:
      a.cabin(left + 1, right - 1, -5, last - 2, level >= 3 ? 3 : 2, "swept");
      if (level >= 2) a.shade(left + 1, right - 1, stern + 3, -6, top - 1);
      break;
    case 2:
      a.coverDisc(0, 0, level >= 3 ? 4 : 3, top - 2, "glass");
      if (level >= 2) a.bench(left + 1, right - 1, -4, 1);
      if (level >= 3) a.shade(left + 1, right - 1, 4, 7, top - 1, "curved");
      break;
    case 3:
      a.shade(left + 1, -1, first, last, top - 1, "stripe");
      a.shade(2, right - 1, first + 1, last, top - 2, "straight");
      if (level >= 2) for (const x of [left + 1, right - 2]) a.rail(x, first - 1, last + 1, deck, 1);
      if (level >= 3) a.bench(left + 1, right - 1, stern + 5, -1);
      break;
  }
  if (level === 5) {
    a.cabin(-2, 3, bow - 6, bow - 2, 2, "swept");
    a.lamp(left + 1, deck + 1, last);
    a.lamp(right - 2, deck + 1, last);
    a.cleat(0, stern + 4);
  }
}

export function hydrofoil(a: VesselArt) {
  const { level, slot, left, right, deck, stern, bow, top, paint } = a;
  const raisedFoils = slot === 3 && level >= 3;
  a.hull({ bow: .78, stern: slot === 3 ? .23 : .4, floor: "keel", width: slot === 1 ? .76 : .9,
    bowRise: 1, baseline: raisedFoils ? 2 : 1 });
  const start = stern + 3, end = bow - 3;
  const cabinBack = start + 1, cabinFront = end - 1;
  const leg = (z: number, wide: number, offset: number, high: boolean) => {
    const depth = Math.max(a.bottom, high ? -1 : -2);
    for (const x of offset ? [-offset, offset] : [0]) a.box(x - 1, depth, z, x + 1, 2, z + 2, "steelDark");
    for (let x = -wide; x <= wide; x++) {
      const sweep = level >= 3 ? Math.floor((Math.abs(x) / wide) ** 2 * 2) : 0;
      a.box(x, depth + Number(level >= 3 && Math.abs(x) >= wide - 1), z - sweep, x + 1,
        depth + 1 + Number(level >= 3 && Math.abs(x) >= wide - 1), z + 2 - sweep,
        raisedFoils && Math.abs(x) >= wide - 1 ? "tealDark" : "steelLight");
    }
  };
  if (slot === 3) {
    leg(stern + 6, right - 1, 3, true);
    leg(bow - 6, right - 1, 3, true);
  } else {
    leg(stern + 5, Math.min(right - 2, 3 + level), 0, slot === 0);
    leg(bow - 6, Math.min(right - 2, 2 + level), 0, false);
  }
  switch (slot) {
    case 0:
      a.cabin(left + 2, right - 2, -5, Math.min(cabinFront, 5 + level), 3 + Number(level >= 2), "arch");
      if (level >= 4) a.shade(-3, 4, start + 1, -6, deck + 3, "curved");
      break;
    case 1:
      a.cabin(left + 2, right - 2, cabinBack, cabinFront, 4 + Number(level >= 2), "swept");
      if (level >= 4) a.box(-2, deck + 4, -4, 3, deck + 5, 5, "glassDark", .1);
      break;
    case 2:
      a.cabin(left + 1, right - 1, cabinBack, 1, 3 + Number(level >= 2), "stepped");
      a.cabin(-3, 4, 2, cabinFront, 3, "swept");
      if (level >= 2) a.cabin(-4, 5, cabinBack + 2, -2, Math.min(top - deck - 4, level), "arch", deck + 4);
      break;
    case 3:
      a.cabin(left + 1, right - 1, -4, cabinFront, 3 + Number(level >= 2), "swept");
      if (level >= 3) for (const x of [left + 1, right - 3]) {
        a.box(x, deck, start + 2, x + 2, deck + 2, 1, paint.wall);
        a.box(x, deck + 2, start + 1, x + 2, deck + 3, -2, paint.trim);
      }
      break;
  }
  if (slot === 0 || slot === 3) for (const x of [left + 1, right - 2]) {
    a.box(x, 0, bow - 7, x + 1, 1, bow - 3, "steelLight");
  }
  if (level >= 4) for (const x of [left + 2, right - 3]) a.box(x, deck + 1, start + 1, x + 1, deck + 4, start + 5, paint.trim);
  if (level === 5) {
    a.box(-2, deck + 4, 0, 3, deck + 5, 4, paint.wall);
    for (const x of [left + 2, right - 3]) a.lamp(x, deck + 1, bow - 5);
  }
}
