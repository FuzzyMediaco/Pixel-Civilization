import { PixelVox } from "./kit";
import type { VesselArt } from "./vesselArtKit";

export function bayouSkiff(a: VesselArt) {
  const { c, level, slot, left, right, stern, bow, deck, top, paint } = a;
  a.hull({ bow: slot === 2 ? .51 : .33, stern: .1, floor: "flat", width: slot === 3 ? .92 : 1, bowRise: 1 });
  const motor = stern + 4;
  const center = Math.min(top - 2, deck + 1);
  const rim = slot === 2 ? "amber" : "iron";
  const housing = slot === 2 ? motor - 1 : motor;
  const posts = slot === 2 ? [-3, 2] : [-2, 1];
  for (const x of posts) a.box(x, deck, housing, x + 1, top - 1, housing + 1, rim);
  a.box(-2, top - 1, housing, 2, top, housing + 1, rim);
  a.box(-1, deck - 1, motor - 1, 1, center, motor + 2, "charcoal");
  a.box(-1, deck, motor + 1, 1, top - 1, motor + 2, paint.trim);
  const blade = new PixelVox();
  blade.box(-1, -1, 0, 0, 1, 1, "steelLight");
  blade.put(0, 0, 0, "silver");
  c.addRotor({ vox: blade, pivot: [0, center - .5, motor - 1], axis: "z", speed: 14 });
  switch (slot) {
    case 0:
      a.bench(-1, 2, motor + 4, 1, 1, paint.wall);
      if (level >= 2) a.bench(-1, 2, 4, -1, 1, paint.deck);
      if (level >= 3) a.bench(-2, 3, 3, -1, 1, paint.deck);
      if (level >= 4) a.rail(left, -4, 5, deck, 1);
      break;
    case 1:
      a.box(-2, deck, -2, 3, deck + 1, 2, paint.trim);
      a.bench(-2, 3, -1, 1, 2, paint.wall);
      if (level >= 2) a.bench(-2, 3, -4, 1, 2, paint.wall);
      if (level >= 3) a.bench(-2, 3, 4, 1, 1, paint.wall);
      if (level >= 4) a.rail(right - 1, -6, 7, deck, 1);
      break;
    case 2:
      a.cabin(left + 1, right - 1, 3, bow - 2, 2, "swept");
      a.box(0, deck, -3, 1, top - 1, -2, "steelDark");
      if (level >= 2) a.bench(left + 1, 0, 0, -1);
      if (level >= 3) a.bench(1, right - 1, 1, 1);
      if (level >= 4) a.line([right - 2, deck + 1, 3], [right - 1, top - 1, 6], "steelLight");
      break;
    case 3:
      a.shade(left + 1, right - 1, -3, 4 + Number(level >= 4) * 2, top - 1, "stripe");
      a.bench(left + 1, right - 1, -3, -1);
      if (level >= 2) a.bench(left + 2, right - 2, 2, 1);
      if (level >= 3) a.bench(left + 1, right - 1, 5, -1);
      if (level >= 4) a.box(-1, deck, bow - 5, 2, deck + 1, bow - 3, paint.trim);
      break;
  }
  if (level >= 2) a.box(-1, deck, motor + 2, 2, deck + 2, motor + 4, paint.wall);
  if (level === 5) {
    a.box(left + 1, deck, 6, left + 3, deck + 1, 8, "crate");
    a.box(right - 3, deck, 5, right - 1, deck + 1, 7, "steelLight");
    a.box(0, deck, bow - 4, 1, deck + 1, bow - 3, "steelDark");
    if (slot === 2) {
      a.box(left, deck, -1, left + 2, deck + 1, 4, "steelLight");
      a.rail(left, -1, 4, deck, 2);
    }
    a.lamp(0, deck + 1, bow - 4);
  }
}

export function northAtlanticTrawler(a: VesselArt) {
  const { level, slot, left, right, stern, bow, deck, top, paint } = a;
  const back = stern + 4, nose = bow - 3;
  a.hull({ bow: .71, stern: .2, floor: "keel", bowRise: (slot === 2 ? 3 : 1) + Number(level >= 2) });
  const cabHeight = Math.min(top - deck - 2, 3 + Number(level >= 2) + Number(slot === 2));
  const load = slot === 0 ? -2 : slot === 1 ? 3 : slot === 2 ? 5 : 0;
  const cabinLeft = left + (slot === 3 ? 4 : 2);
  const cabinRight = right - (slot === 0 ? 4 : 2);
  a.cabin(cabinLeft, cabinRight, load, Math.min(nose - 2, load + 6 + Number(level >= 2)), cabHeight, slot === 2 ? "swept" : "flat");
  for (let z = back; z < -3; z += 3) for (let x = left + 2; x < right - 2; x += 3) {
    if ((z + x) % 2 === 0) a.dot(x, deck - 1, z, "iron");
  }
  if (slot === 0) {
    for (const z of [back + 2, -4]) {
      a.box(right - 3, deck, z, right - 2, deck + 3 + Number(level >= 2), z + 1, paint.hull);
      a.line([right - 3, deck + 3, z], [right - 1, deck + 5 + Number(level >= 3), z - 3], paint.trim);
    }
    if (level >= 3) a.rail(left + 1, back, -3, deck, 2);
  } else if (slot === 1) {
    const ridge = Math.min(top - 1, deck + 3 + level);
    for (const x of [left + 2, right - 3]) a.line([x, deck, back], [Math.sign(x), ridge, back + 1], paint.trim);
    a.box(-1, ridge, back, 2, ridge + 1, back + 2, paint.hull);
    if (level >= 3) a.box(0, deck + 1, back + 1, 1, ridge, back + 2, "steelDark");
  } else if (slot === 2) {
    a.box(left + 1, deck, nose - 3, right - 1, deck + 3 + Number(level >= 3), nose, paint.wall);
    if (level >= 2) a.shade(left + 2, right - 2, back + 2, -3, deck + 3, "straight");
    if (level >= 3) a.rail(right - 2, back, 3, deck, 2);
  } else {
    for (const x of [left + 2, right - 3]) a.box(x, deck, back + 3, x + 1, deck + 2, -1, paint.hull);
    if (level >= 2) a.shade(left + 2, right - 2, -5, 0, deck + 3, "curved");
    if (level >= 3) a.box(left + 2, deck + 2, back + 2, right - 2, deck + 3, back + 3, paint.trim);
  }
  if (level >= 3) a.winch(-1, deck + 1, back + 4, 2);
  if (level >= 4) {
    a.shade(left + 2, -2, -7, -2, deck + 3, "stripe");
    a.box(2, deck, -4, right - 2, deck + 2, -1, "crate");
  }
  if (level === 5) {
    a.winch(2, deck + 1, back + 2, 1);
    const y = Math.min(top - 2, deck + cabHeight);
    a.box(-1, y - 1, load + 2, 0, y + 1, load + 3, "steelDark");
    a.lamp(-1, y + 1, load + 2);
  }
}

export function harborPilot(a: VesselArt) {
  const { level, slot, left, right, stern, bow, deck, top, paint } = a;
  a.hull({ bow: slot === 2 ? .48 : .66, stern: .22, floor: "keel",
    bowRise: (slot === 2 ? 2 : 1) + Number(level >= 3), width: slot === 3 ? .85 : 1 });
  const rear = stern + 4, nose = bow - 3;
  switch (slot) {
    case 0:
      a.cabin(left + 1, right - 1, -3, 5 + Number(level >= 2),
        Math.min(top - deck, level >= 2 ? 4 : 3), "flat");
      if (level >= 3) a.rail(right - 1, -2, nose - 1, deck, 2);
      break;
    case 1:
      a.cabin(left + 1, right - 1, -2, 8, Math.min(top - deck, level >= 2 ? 4 : 3), "swept");
      a.box(left + 1, deck, 6, right - 1, deck + 1, nose, "orange");
      a.box(-2, deck + 1, 5, 3, deck + 2, 8, "glassDark", .12);
      if (level >= 3) a.box(-2, deck + 1, 5, 3, deck + 2, nose - 1, paint.wall);
      break;
    case 2:
      a.cabin(left + 1, right - 1, -4, 2, 3 + Number(level >= 2), "arch");
      a.box(-2, deck, 3, 3, deck + 2 + Number(level >= 3), nose - 1, paint.hull);
      if (level >= 3) {
        a.box(-2, deck + 2, 3, 3, deck + 3, 6, paint.trim);
        a.box(0, deck, nose - 1, 1, deck + 3, nose + 1, "steelLight");
      }
      break;
    case 3:
      a.cabin(left + 2, right - 2, -6, 3, level >= 2 ? 3 : 2, "swept");
      a.rail(left + 1, rear, 6, deck, 1);
      a.rail(right - 2, rear, 6, deck, 1);
      if (level >= 3) a.bench(left + 2, right - 2, 4, 1, 1, paint.wall);
      break;
  }
  for (const x of [left + 1, right - 2]) for (const z of [rear + 1, -4]) {
    a.box(x, deck - 1, z, x + 1, deck + 1, z + 1, "rubber");
  }
  if (level >= 4) {
    a.box(left + 1, deck, rear, -1, deck + 2, rear + 3, "crate");
    a.box(0, deck, 0, 1, top, 1, "steelDark");
    a.box(-1, top - 1, -1, 2, top, 0, "white");
  }
  if (level === 5) {
    a.shade(right - 4, right - 1, rear + 1, -5, deck + 3, "stripe");
    a.lamp(-1, deck + 2, rear + 2);
    a.box(right - 3, deck, nose - 2, right - 2, deck + 2, nose - 1, "steelDark");
    a.lamp(right - 3, deck + 2, nose - 2, "warmGlow");
  }
}

export function canalFreighter(a: VesselArt) {
  const { level, slot, left, right, stern, bow, deck, top, paint } = a;
  a.hull({ bow: slot === 3 ? .48 : .2, stern: .13, floor: "flat" });
  const cabinZ = stern + 3, start = stern + 8, end = bow - 3;
  const holdLeft = left + 1, holdRight = right - 1;
  for (const x of [left, right - 1]) a.rail(x, start, end, deck, 1 + Number(level >= 3));
  if (level >= 2 || slot === 3) a.cabin(holdLeft, holdRight, cabinZ, start - 1, level >= 4 ? 3 : 2, slot === 3 ? "swept" : "flat");
  else a.bench(-1, 2, cabinZ, 1, 1, paint.wall);
  const bays = level >= 3 ? 3 : 2;
  for (let i = 0; i < bays; i++) {
    const z = start + Math.floor(i * (end - start) / bays);
    const Z = start + Math.floor((i + 1) * (end - start) / bays) - 1;
    switch (slot) {
      case 0:
        for (let p = z; p < Z; p++) {
          const ridge = p % 4 === 1 ? 1 : 0;
          a.box(holdLeft + ridge, deck, p, holdRight - ridge, deck + 1, p + 1, p % 3 === 0 ? "granite" : "stone");
          if (level >= 4) a.box(holdLeft + 1, deck + 1, p, holdRight - 1, deck + 2, p + 1, p % 2 ? "concreteDark" : "stone");
        }
        break;
      case 1:
        a.box(holdLeft + 1, deck, z, holdRight - 1, deck + 1, Z, "woodLight");
        if (i !== bays - 1 || level >= 4) {
          a.box(holdLeft, deck + 1, z, holdRight, deck + 2, Z, paint.roof);
          for (let p = z; p < Z; p += 3) a.box(holdLeft + 1, deck + 2, p, holdRight - 1, deck + 3, p + 1, paint.trim);
        }
        break;
      case 2:
        for (const x of [holdLeft + 1, holdRight - 2]) for (let p = z + 1; p < Z; p += 2) {
          a.box(x, deck, p, x + 1, deck + 2 + Number(level >= 4 && p % 3 === 1), p + 1, "woodDark");
          a.dot(x, deck + 1, p, paint.trim);
        }
        if (level >= 4 && i === 1) a.shade(holdLeft, holdRight, z, Z, deck + 3, "stripe");
        break;
      case 3:
        for (const x of [holdLeft, holdRight - 2]) {
          a.box(x, deck, z, x + 2, deck + 2, Z, "tealDark");
          for (let p = z + 1; p < Z; p += 3) a.box(x, deck + 2, p, x + 2, deck + 3, p + 1, "steel");
        }
        if (level >= 4) a.box(0, deck - 1, z, 1, deck, Z, paint.trim);
        break;
    }
  }
  if (level >= 3) a.winch(0, deck + 1, start, 1);
  if (level === 5) {
    a.cleat(0, end + 1);
    a.lamp(left + 1, Math.min(top - 1, deck + 3), cabinZ + 1);
    a.box(-2, deck, end - 2, 3, deck + 2, end - 1, "steelDark");
  }
}

export function researchCutter(a: VesselArt) {
  const { level, slot, left, right, stern, bow, deck, top, paint } = a;
  const start = stern + 4, nose = bow - 3;
  if (slot === 3) a.twin(Math.floor((right - left) * .27), .61, start, nose);
  else if (slot === 2) {
    a.hull({ bow: .75, stern: .33, floor: "round", width: .73, curve: -1, bowRise: 1 });
    a.float(right - 2, 2, stern + 5, 2, .58, 1);
    for (const z of [start + 1, -3, 0]) a.box(2, 1, z, right, 2, z + 2, "steelLight");
  } else a.hull({ bow: slot === 0 ? .6 : .78, stern: .22, floor: "keel", bowRise: slot === 0 ? 3 : 1 });
  const labHeight = Math.min(top - deck - 2, 3 + Number(level >= 2));
  switch (slot) {
    case 0:
      a.cabin(left + 2, right - 2, -1, nose - 2, labHeight + 1, "swept");
      a.box(-3, deck + 1, nose - 2, 4, deck + 3 + Number(level >= 3), nose, paint.wall);
      if (level >= 3) a.shade(left + 2, right - 2, -8, -2, deck + 3, "curved");
      break;
    case 1:
      a.cabin(left + 1, 1, -4, nose - 3, labHeight, "flat");
      a.box(1, deck, -5, right - 2, deck + 1, 3, paint.deck);
      if (level >= 3) a.rail(right - 1, start + 1, 3, deck, 2);
      break;
    case 2:
      a.cabin(left + 2, 2, -4, nose - 4, labHeight, "swept");
      a.shade(2, right, -5, 0, deck + 2 + Number(level >= 3), "stripe", 2);
      if (level >= 3) a.box(3, deck, -3, right - 1, deck + 2, 0, "crate");
      break;
    case 3:
      a.cabin(left + 2, right - 2, 0, nose - 1, labHeight, "stepped");
      if (level >= 2) a.shade(left + 1, right - 1, -5, 1, deck + 4, "curved");
      if (level >= 3) a.box(left + 2, deck, start + 1, -2, deck + 2, start + 5, "crate");
      break;
  }
  a.line([slot === 1 ? 1 : -1, deck, start + 4], [slot === 1 ? right - 2 : 2, deck + 3, start + 2], "steelDark");
  if (level >= 2) {
    const z = slot === 0 || slot === 3 ? 4 : 1;
    const y = Math.min(top - 1, deck + labHeight + 1);
    a.box(-1, deck + labHeight - 1, z, 0, y + 1, z + 1, "steelDark");
    a.lamp(-1, y, z, "warmGlow");
  }
  if (level >= 3) a.winch(-1, deck + 1, start + 2, 1);
  if (level >= 4) {
    const gantryY = Math.min(top - 2, deck + 5);
    for (const x of [left + 2, right - 3]) a.box(x, deck, start + 3, x + 1, gantryY, start + 4, "iron");
    a.box(left + 2, gantryY, start + 3, right - 2, gantryY + 1, start + 4, "amber");
    a.box(0, deck + 2, start + 3, 1, gantryY, start + 4, "steelDark");
  }
  if (level === 5) {
    const x = slot === 1 || slot === 3 ? 2 : left + 2;
    a.box(x, deck, start + 4, x + 3, deck + 2, start + 8, paint.wall);
    a.box(x, deck + 2, start + 4, x + 3, deck + 3, start + 8, "steelLight");
    a.lamp(x + 1, deck + 2, start + 6, "screenCyan");
  }
}
