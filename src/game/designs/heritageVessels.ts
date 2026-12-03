import { PixelVox } from "./kit";
import type { VesselArt } from "./vesselArtKit";

export function sternwheelPacket(a: VesselArt) {
  const { slot, level, left, right, stern, bow, deck, top, paint, c } = a;
  a.hull({ bow: slot === 2 ? .48 : .61, stern: .1, floor: "flat" }, stern + 7);
  const pin = level >= 4 ? 4 : 3;
  const radius = level >= 4 ? 3.45 : 2.8;
  const paddleZ = stern + 4;
  const wheel = new PixelVox();
  const axleX = left + 2;
  const axleEnd = right - 2;
  for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
    const dy = y + .5, dz = z + .5;
    const reach = Math.hypot(dy, dz);
    if (reach > radius) continue;
    if (reach >= radius - 1 || y === 0 || z === 0) {
      for (const end of [axleX, axleEnd - 1]) wheel.put(end, y, z, reach >= radius - 1 ? "redDark" : "steelLight");
    }
    if (reach >= radius - 1 && (y === -3 || y === 2 || z === -3 || z === 2 || y === z || y === -z - 1)) {
      wheel.box(axleX, y, z, axleEnd, y + 1, z + 1, "redDark");
    }
  }
  wheel.box(axleX, 0, 0, axleEnd, 1, 1, "steelDark");
  c.addRotor({ vox: wheel, pivot: [0, pin, paddleZ], axis: "x", speed: 1.6 });
  // Aft sponsons support the axle. Keep the tail open enough to see the buckets.
  for (const x of [left + 1, right - 2]) {
    a.box(x, 0, stern + 2, x + 1, pin + 1, stern + 8, paint.wall);
    a.box(x - 1, pin, stern + 4, x + 2, pin + 1, stern + 7, "steelDark");
    if (slot === 3 || level === 5) {
      for (const end of [stern + 2, stern + 7]) a.box(x, pin, end, x + 1, pin + 3, end + 1, paint.wall);
      for (let z = stern + 2; z < stern + 8; z++) {
        const rim = pin + 2 + Math.round(2 * Math.sin(Math.PI * (z - stern - 2) / 5));
        a.box(x, rim, z, x + 1, rim + 1, z + 1, paint.wall);
      }
    }
  }

  const start = stern + 8;
  const forward = bow - 5;
  let pilothouse = deck;
  switch (slot) {
    case 0: {
      a.box(-2, deck, -2, 3, deck + 1 + Number(level >= 4), 4, "crate");
      if (level >= 3) a.shade(left + 1, -2, start, 0, deck + 4, "stripe");
      if (level >= 4) a.shade(2, right - 1, start + 2, -1, deck + 4);
      if (level >= 5) a.rail(left + 1, start + 1, forward - 2, deck + 1, 1);
      break;
    }
    case 1: {
      const arcade = deck + 3;
      a.shade(left + 1, right - 1, start, forward, arcade, "curved");
      for (const x of [left + 2, right - 3]) {
        a.box(x, deck, start + 4, x + 1, arcade, start + 5, paint.wall);
        a.box(x, deck, -2, x + 1, arcade, -1, paint.wall);
      }
      for (const x of [left + 1, right - 2]) {
        a.rail(x, start + 1, forward - 1);
        if (level >= 4) a.rail(x, start + 2, forward - 2, arcade + 2, 1);
      }
      if (level >= 3) pilothouse = arcade + 2;
      if (level >= 4) a.shade(left + 2, right - 2, start + 2, 2, arcade + 3, "stripe", arcade + 2);
      break;
    }
    case 2: {
      a.cabin(left + 2, -1, start + 2, forward, 2, "swept");
      for (let z = start + 1; z < forward - 1; z += 3) a.box(right - 3, deck, z, right - 1, deck + 1 + Number(level >= 3), z + 2, "crate");
      if (level >= 3) a.shade(right - 3, right - 1, start, forward, deck + 3);
      if (level >= 4) a.cabin(left + 3, right - 4, start + 4, 4, 2, "flat", deck + 2);
      break;
    }
    case 3: {
      const glazed = level >= 3 ? 4 : 3;
      a.cabin(left + 1, right - 1, start + 3, forward - 2, glazed, "stepped");
      a.box(-2, deck + glazed - 1, start + 4, 3, deck + glazed, forward - 4, paint.glass, .1);
      if (level >= 4) {
        pilothouse = deck + 4;
        a.cabin(left + 2, right - 2, start + 2, 2, 2, "arch", deck + 4);
        a.rail(left + 2, 2, forward - 1, deck + 4);
      }
      break;
    }
  }
  if (level >= 2) {
    const first = slot === 0 ? -1 : slot === 2 ? left + 2 : -2;
    if (slot === 1 && level >= 3) a.box(first, deck, forward - 2, first + 4, pilothouse, forward + 2, paint.wall);
    a.cabin(first, first + 4, forward - 2, forward + 3, 3, "swept", pilothouse);
  }
  if (level >= 3) {
    for (const x of level >= 4 ? [left + 2, right - 3] : [0]) {
      const y = level >= 4 ? top - 1 : top - 2;
      a.box(x, deck - 1, -1, x + 1, y, 0, "iron");
      a.box(x - 1, y - 1, -1, x + 2, y, 0, paint.trim);
      c.smoke(x, y, -1, "steam");
    }
  }
  if (level === 5) {
    for (const z of [start + 3, -2, 1, forward - 1]) {
      const lampY = slot === 1 && z < forward - 2 ? Math.min(top - 2, pilothouse) : deck + 2;
      for (const x of slot === 0 ? [right - 2] : [left + 1, right - 2]) {
        a.box(x, deck, z, x + 1, lampY, z + 1, paint.wall);
        a.lamp(x, lampY, z);
      }
    }
    a.rail(right - 2, forward + 1, forward + 4, deck, 1);
  }
}

export function gondola(a: VesselArt) {
  const { slot, level, left, right, stern, bow, deck, top, paint } = a;
  a.hull({ bow: .73, stern: .62, floor: "round", width: slot === 3 ? 1 : .9,
    curve: slot === 3 ? .3 : 1, bowRise: 1, sternRise: level >= 2 ? 1 : 0 });
  const back = stern + 4;
  const front = bow - 3;
  // Ferro and iron counterpiece sit over the tapered stems.
  a.box(0, deck - 1, front, 1, top, front + 2, slot === 2 ? "brass" : "steelLight");
  for (let z = front - 1; z <= front + 2; z += 2) a.dot(0, top - 1, z, "steelLight");
  if (level >= 2) {
    a.box(-1, deck, back - 1, 2, deck + 1, back + 2, paint.deck);
    a.line([0, deck, back + 2], [right - 1, deck + 1, back - 1], "wood");
    a.dot(0, deck + 1, back - 1, "steelLight");
  }
  switch (slot) {
    case 0:
      a.bench(left + 1, right - 1, 1, -1, 1, "crimson");
      if (level >= 3) {
        a.bench(left + 1, right - 1, -3, 1, 1, "crimson");
        a.dot(left + 1, deck, -1, "brass");
      }
      if (level >= 4) {
        a.shade(left + 1, right - 1, -5, -1, top - 1, "straight");
        a.bench(left + 1, right - 1, 5, -1, 1, "crimson");
      }
      break;
    case 1:
      a.cabin(left, right, -4 - Number(level >= 4), 2 + level, 2, "arch");
      if (level >= 3) a.bench(left + 1, right - 1, 6, -1, 1, paint.wall);
      if (level >= 4) a.dot(left, top - 1, -4, "brass");
      break;
    case 2:
      a.shade(left, right, 1, 3 + level, top - 1, "curved");
      a.dot(0, top - 1, front - 2, "gold");
      if (level >= 3) a.bench(left + 1, right - 1, -2, 1, 1, "white");
      if (level >= 4) a.shade(left + 1, right - 1, -5, -2, top - 1, "stripe");
      break;
    case 3:
      a.box(left + 1, deck - 1, -5, right - 1, deck, 5, "woodLight");
      a.rail(left, -3, 4, deck, 1);
      a.rail(right - 1, -3, 4, deck, 1);
      if (level >= 3) a.bench(left + 1, right - 1, -6, 1);
      if (level >= 4) {
        a.box(-1, deck, front - 3, 2, deck + 1, front - 1, paint.trim);
        a.line([0, deck, front - 2], [left, deck + 1, front - 5], "wood");
      }
      break;
  }
  if (level === 5) {
    a.lamp(right - 1, deck, 1);
    a.lamp(left, deck, -4);
    a.dot(0, top - 1, front + 2, paint.trim);
    a.box(left + 1, deck, back + 2, right - 1, deck + 1, back + 4, "woodLight");
  }
}

function sweptStem(a: VesselArt, end: number, direction: -1 | 1, top: number, color: string, ornament = false) {
  const sz = Math.max(2, top - a.deck);
  for (let n = 0; n < sz; n++) {
    const z = end - direction * Math.round((1 - n / sz) ** 2 * 3) + direction;
    const width = n < 2 ? 1 : 0;
    a.box(-width, a.deck + n, z - 1, width + 1, a.deck + n + 1, z + 1, color);
    if (ornament && n === sz - 1) a.dot(0, a.deck + n, z - direction * 2, a.paint.trim);
  }
}

export function nileBarge(a: VesselArt) {
  const { slot, level, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .79, stern: .65, floor: "flat", width: slot === 0 ? .83 : 1, bowRise: 2, sternRise: 1 });
  sweptStem(a, bow - 1, 1, Math.min(top - 1, deck + 3 + Number(level >= 2) * 2 + Number(slot === 2)), paint.deck, level >= 4);
  sweptStem(a, stern + 1, -1, deck + 2 + Number(level >= 2) + Number(slot === 3), paint.deck, false);
  const rail = slot === 0 ? left + 1 : left;
  if (slot === 0 || slot === 3) {
    for (let z = stern + 4; z < bow - 3; z += slot === 0 ? 4 : 3) {
      a.box(rail + 1, deck, z, right - 1, deck + 1, z + 1, paint.deck);
      if (level >= 2) a.line([rail + 1, deck + 1, z], [rail, deck - 1, z + 2], "woodDark");
    }
  }
  switch (slot) {
    case 0:
      if (level >= 3) a.sail(-2, top - deck - 1, 3, "square");
      if (level >= 4) a.box(1, deck, bow - 7, right - 1, deck + 2, bow - 4, "crate");
      if (level === 5) a.shade(-1, right - 1, stern + 4, -5, deck + 2, "stripe");
      break;
    case 1:
      a.box(left + 1, deck, -4, right - 1, deck + 1 + Number(level >= 2), 4, "crate");
      if (level <= 2) a.box(0, deck, -2, 1, deck + 4 + level, -1, "woodDark");
      else a.sail(-2, top - deck, 4 + Number(level === 5), "square", true);
      if (level >= 4) a.box(left + 2, deck, bow - 6, right - 2, deck + 3, bow - 3, "terracotta");
      break;
    case 2:
      a.shade(left + 1, right - 1, -3, Math.min(bow - 3, 4 + level), Math.min(top - 2, deck + 3 + level), "stripe");
      if (level >= 3) {
        a.bench(-2, 3, -1, 1, 2, "goldDark");
        a.shade(-2, 3, stern + 4, -6, deck + 3);
      }
      if (level >= 4) a.box(-2, deck + 2, -2, 3, deck + 3, 5, paint.trim);
      break;
    case 3:
      a.shade(left + 2, right - 2, stern + 5, bow - 5, deck + (level >= 3 ? 3 : 2), "curved");
      if (level >= 4) a.rail(right - 1, stern + 5, bow - 5, deck, 2);
      if (level === 5) a.shade(left + 2, right - 2, bow - 4, bow - 2, deck + 4);
      break;
  }
  if (level >= 4) {
    a.rail(rail, stern + 5, bow - 5, deck, 1);
    a.dot(rail, deck + 1, bow - 6, paint.trim);
  }
  if (level === 5) a.lamp(0, deck + 2, bow - 4);
}

export function longship(a: VesselArt) {
  const { slot, level, left, right, deck, stern, bow, top, paint } = a;
  const slim = slot === 0 ? .76 : slot === 2 ? .98 : .87;
  a.hull({ bow: .78, stern: .78, floor: "keel", width: slim, bowRise: 1, sternRise: 1 });
  const nose = slot === 1 ? Math.min(top - 2, deck + 6 + Number(level >= 3)) :
    slot === 0 ? deck + 2 + Number(level >= 4) : deck + 3 + Number(level >= 2);
  const tail = deck + 2 + Number(level >= 2) + (slot === 3 ? 2 : 0);
  sweptStem(a, bow - 1, 1, nose, paint.hull, slot === 1 || level >= 4);
  sweptStem(a, stern + 1, -1, tail, paint.hull, slot === 3);
  if (slot === 1) {
    a.line([0, deck, bow - 3], [0, nose - 1, bow - 1], paint.hull);
    a.box(-1, nose - 1, bow - 2, 2, nose, bow + 1, paint.hull);
    a.box(-1, nose, bow - 4, 2, nose + 1, bow - 1, paint.hull);
    a.dot(0, nose - 2, bow - 3, paint.hull);
    for (const x of [-1, 1]) a.dot(x, nose, bow - 2, "goldDark");
  } else if (slot === 3) {
    a.box(-1, tail - 2, stern + 1, 2, tail - 1, stern + 4, paint.wall);
  }
  for (let z = stern + 4; z < bow - 3; z += slot === 2 ? 4 : 3) {
    if (slot === 2 && Math.abs(z) < 4) continue;
    a.bench(left + 2, right - 2, z, -1, 1, paint.deck);
    if (level >= 2) for (const x of [left + 1, right - 2]) {
      a.dot(x, deck + 1, z, z % 2 === 0 ? paint.roof : paint.trim);
      a.dot(x, deck + 2, z, paint.hull);
    }
    if (level === 5 || slot === 0 && level >= 2) for (const side of [-1, 1]) {
      a.line([side * 2, deck + 1, z], [side < 0 ? left : right - 1, deck - 1, z + 2], "woodLight");
    }
  }
  if (slot === 2) a.box(-2, deck, -4, 3, deck + (level >= 4 ? 3 : 2), 4, "crate");
  if (slot === 3 && level >= 2) a.box(-2, deck, stern + 4, 3, deck + 2, stern + 8, paint.deck);
  if (level >= 3 || slot === 2) {
    a.sail(slot === 3 ? -4 : slot === 2 ? 2 : 0, top - deck - (slot === 0 ? 2 : 0),
      Math.min(right - 1, slot === 0 ? 3 : 4 + Number(level === 5)), "square", slot === 2 || level === 5);
  } else if (slot !== 0) a.box(0, deck, -3, 1, deck + 4, -2, paint.trim);
  if (level >= 4) a.line([0, deck + 5, -1], [-1, deck + 1, stern + 4], paint.wall);
  if (level === 5) a.line([0, top - 2, 0], [1, deck + 1, bow - 5], paint.wall);
}

export function chineseJunk(a: VesselArt) {
  const { slot, level, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .6, stern: .12, floor: "round", width: slot === 0 ? .81 : slot === 2 ? .87 : 1,
    bowRise: 1 + Number(slot === 1), sternRise: 1 + Number(level >= 2) + Number(slot === 3) });
  const x = left + (slot === 0 || slot === 2 ? 2 : 1);
  const X = right - (slot === 0 || slot === 2 ? 2 : 1);
  const back = stern + 3;
  const work = slot === 2 ? 3 : 4;
  a.box(x, deck, back, X, deck + (slot === 3 ? 3 : 2), back + work + 1, paint.deck);
  for (const edge of [x, X - 1]) a.rail(edge, back, back + work, deck + 1, 1);
  const rigHeight = top - deck - (slot === 0 ? 3 : slot === 2 ? 4 : 0);
  a.sail(slot === 3 ? 1 : slot === 1 ? -3 : slot === 2 ? 3 : -1, rigHeight, Math.floor((X - x) / 2), "junk", true);
  if (slot === 1 || slot === 3) a.cabin(x + 1, X - 1, back + 1, back + (slot === 3 ? 8 : 6), slot === 3 ? 4 : 2,
    slot === 3 ? "stepped" : "swept", deck + 2);
  if (slot === 2) a.line([X - 1, deck, -3], [right - 1, deck + 4, -8], paint.wall);
  if (level >= 2) {
    a.box(0, 0, stern + 1, 1, deck + 4, stern + 3, paint.trim);
    a.box(0, deck + 3, stern + 2, 1, deck + 4, stern + 6, paint.deck);
    if (slot === 2) a.line([X - 1, deck + 1, 3], [right - 1, deck + 4, -5], paint.wall);
    else a.cabin(x + 1, X - 1, back, back + 5, 2, "arch", deck + 2);
  }
  if (level >= 3) a.sail(back + 5, top - deck - 3, Math.max(2, Math.floor((X - x) / 2) - 1), "junk", true, -1, deck + 1);
  if (level >= 4) {
    if (slot === 2) {
      a.box(-2, deck, 4, 3, deck + 2, 7, "crate");
      a.shade(x, X, -7, -3, deck + 4);
    } else {
      a.cabin(x, X, back + 1, back + (slot === 3 ? 8 : 6), slot === 3 ? 4 : 3, "stepped", deck + 2);
      a.shade(x + 1, X - 1, back + 4, back + 8, deck + 6, "curved", deck + 3);
    }
  }
  if (level === 5) {
    a.sail(bow - 6, top - deck - 5 + Number(slot === 3), 3, "junk", true);
    a.rail(X - 1, bow - 10, bow - 4, deck, 2);
    for (const d of [back + 3, 3, bow - 5]) a.lamp(X - 1, deck + 1, d);
  }
}

export function skipjack(a: VesselArt) {
  const { slot, level, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .8, stern: slot === 0 ? .18 : .36, floor: "keel", bowRise: 1,
    width: slot === 1 ? .83 : 1 });
  const back = stern + 3;
  const mast = slot === 2 ? -2 : slot === 0 ? 1 : 0;
  const work = right - 2;
  const mainHeight = level >= 2 ? top - 1 - Number(level === 2) : Math.min(top - 1, deck + 5);
  a.line([0, deck, mast], [0, mainHeight, mast - 2], "woodDark");
  const gaffCanvas = (base: number, peak: number, length: number, jib = false) => {
    const rise = Math.max(2, peak - deck);
    for (let y = 2; y <= rise; y++) {
      const ratio = (1 - y / (rise + 1)) ** .66;
      const at = base - Math.floor(y / 3);
      const fare = Math.round(length * ratio);
      const z = jib ? at : at - fare;
      const Z = jib ? at + fare + 1 : at + 1;
      a.box(0, deck + y, z, 1 + Number(y >= 3 && y < rise - 1), deck + y + 1, Z, y === 2 ? paint.trim : paint.roof);
    }
  };
  if (level >= 2 || slot === 1) {
    gaffCanvas(mast, mainHeight, slot === 1 || slot === 3 ? 9 : 8);
    if (slot === 3 && level <= 3) gaffCanvas(mast + 1, mainHeight - 2, 6, true);
    if (slot === 2 || level >= 3 && slot === 0) a.cabin(left + 1, right - 1, bow - 8, bow - 4, 2, "swept");
    if (slot === 3) a.shade(left + 1, right - 1, back + 1, -4, deck + 3, "stripe");
  }
  if (slot === 0) {
    a.box(1, deck, -6, work + 1, deck + 2, -3, "crate");
    if (level >= 3) a.winch(0, deck + 1, back + 3, 1);
  } else if (slot === 1) {
    for (let z = back + 1; z < -1; z += 2) a.bench(left + 1, right - 1, z, 1, 1, paint.deck);
  } else if (slot === 2) a.box(-1, deck, back + 1, 2, deck + 2, back + 4, paint.wall);
  else {
    a.bench(left + 1, right - 1, back, -1);
    if (level >= 3) a.bench(left + 1, right - 1, -3, 1);
  }
  if (level >= 4) {
    gaffCanvas(mast + 1, mainHeight - 2, 5, true);
    a.line([0, top - 2, mast - 1], [0, deck, bow - 3], "woodLight");
    a.rail(work, back, -3, deck, 1);
  }
  if (level === 5) {
    a.box(left + 1, deck, bow - 8, 0, deck + 2, bow - 6, "crate");
    a.lamp(left + 1, deck + 1, back + 1);
    a.lamp(right - 2, deck + 1, bow - 6);
  }
}

export function canalNarrowboat(a: VesselArt) {
  const { slot, level, left, right, deck, stern, bow, top, paint } = a;
  a.hull({ bow: .38, stern: .27, floor: "round", width: slot === 3 ? .88 : 1, sternRise: 1 });
  const back = stern + 3;
  const cabinZ = slot === 0 ? back + 2 : back + 4;
  const front = slot === 0 ? back + 7 + Number(level >= 4) : bow - (slot === 2 ? 9 : 4);
  a.line([-1, deck + 1, back], [1, deck + 1, back + 1], "brass");
  a.bench(-1, 2, back - 1, 1, 1, paint.wall);
  if (slot !== 0 || level >= 2) a.cabin(left + 1, right - 1,
    cabinZ + Number(slot === 2) * 4, front, top - deck - Number(level >= 3),
    slot === 3 ? "swept" : slot === 2 ? "arch" : "flat");
  switch (slot) {
    case 0:
      for (let z = front + 1; z < bow - 3; z += 4) {
        a.box(left + 1, deck, z, right - 1, deck + 1, z + 3, level >= 4 && z % 3 ? "crate" : paint.deck);
        if (level >= 2) a.rail(left, z, z + 3, deck, 1);
      }
      if (level >= 4) a.shade(left, right, front + 1, Math.min(bow - 1, front + 8), top - 1, "stripe");
      break;
    case 1:
      for (let z = cabinZ + 2; z < front - 1; z += 4) {
        for (const x of [left + 1, right - 2]) a.dot(x, deck + 1, z, paint.trim, .06);
      }
      if (level >= 4) a.shade(left + 1, right - 1, back, cabinZ, top - 1, "curved");
      break;
    case 2:
      a.shade(left + 1, right - 1, back + 1, cabinZ + 2 + Number(level >= 4) * 2, top - 1, "stripe");
      a.bench(left + 1, right - 1, front + 1, -1);
      if (level >= 2) a.shade(left + 1, 0, front, front + 4, top - 1, "stripe");
      if (level >= 4) a.rail(left, front - 1, bow - 3, deck, 1);
      break;
    case 3:
      for (let z = cabinZ + 2; z < front - 2; z += 2) a.dot(0, top - 1, z, "glassDark", .09);
      if (level >= 4) a.shade(left + 1, right - 1, front - 1, bow - 2, top - 1);
      break;
  }
  if (level >= 3) {
    a.dot(slot === 3 ? 0 : left + 1, top - 1, cabinZ + 2, "charcoal");
    a.box(0, top - 2, front - 4, 2, top - 1, front - 2, "wood");
  }
  if (level === 5) {
    a.lamp(right - 2, deck + 1, front);
    a.lamp(left + 1, deck + 1, back + 1);
    a.cleat(0, bow - 3);
    if (slot !== 0) a.box(left + 1, top - 1, cabinZ + 5, right - 1, top, cabinZ + 7, paint.trim);
  }
}

export function outriggerCanoe(a: VesselArt) {
  const { slot, level, left, right, stern, bow, deck, top, paint } = a;
  const double = slot === 3;
  const width = Math.floor((right - left) * .4);
  const floatWidth = double ? width : slot === 1 ? 2 : 1;
  const support = slot === 0 ? 4 : slot === 2 ? 5 : 3;
  a.float(left, width, stern, bow, .83, deck);
  const floatRear = double ? stern : stern + (slot === 1 ? 1 : support);
  const floatBow = double ? bow : bow - (slot === 1 ? 2 : support);
  a.float(right - floatWidth, floatWidth, floatRear, floatBow, .74,
    double ? deck : 1, 0, paint.deck);
  const mid = left + Math.floor(width / 2);
  const spans = level >= 2 ? [-5, 4] : [-3, 3];
  if (level >= 4) spans.push(0);
  for (const z of spans) {
    a.box(mid, deck - 1, z, right, deck, z + (level >= 2 ? 2 : 1), paint.deck);
    a.box(right - floatWidth, 0, z, right, deck - 1, z + 1, paint.trim);
  }
  for (let z = stern + 3; z < bow - 2; z += 4) a.bench(left + 1, left + width, z, 1, 1, paint.deck);
  if (slot === 0) {
    if (level >= 3) a.line([mid, deck + 2, -3], [right - 2, deck, -5], paint.wall);
    if (level >= 4) a.shade(left, left + width, -6, -1, deck + 3, "stripe");
  } else if (slot === 1) {
    if (level >= 2) a.sail(-1, top - deck - Number(level <= 2), 3 + Number(level >= 4), "crab", false, mid);
    else {
      a.box(mid, deck, -1, mid + 1, deck + 4, 0, paint.trim);
      a.line([mid, deck + 3, -1], [right - 1, deck, -4], paint.wall);
      a.line([mid, deck + 2, -1], [right - 2, deck + 3, -4], paint.roof);
    }
    if (level >= 4) a.shade(left, left + width, stern + 4, -5, deck + 3, "stripe");
  } else if (slot === 2) {
    a.shade(left, left + width, -4 - Number(level >= 4) * 2, Math.min(5, 1 + level), deck + 3 + Number(level >= 3), "stripe");
    if (level >= 3) a.line([mid, deck + 2, -3], [right - 1, deck, -5], paint.trim);
  } else {
    a.box(left + 1, deck - 1, -3, right - 1, deck, 4 + Number(level >= 3) * 2, paint.deck);
    for (const z of [stern + 5, -2, 4]) a.bench(right - floatWidth + 1, right, z, 1, 1, paint.deck);
    if (level >= 3) a.sail(-2, top - deck, 4, "crab", true, -1);
    if (level >= 4) a.shade(0, right - 1, -5, -1, deck + 4);
  }
  if (level === 5) {
    a.box(left + 1, deck, bow - 5, left + width, deck + 2, bow - 3, "crate");
    a.lamp(mid, deck + 1, stern + 4);
    if (slot === 0 || slot === 1) a.bench(right - floatWidth, right, -5, 1, 1, paint.wall, 1);
    if (double) a.rail(right - 1, -6, 6, deck, 2);
  }
}
