import { disc } from "./commerceKit";
import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";

function timberDeck(c: Ctx, x: number, z: number, right: number, front: number, y = 0) {
  for (let p = z; p < front; p++) {
    c.v.box(x, y, p, right, y + 1, p + 1, p % 4 === 0 ? "woodLight" : "wood");
  }
}

function harborPost(c: Ctx, x: number, z: number, y = 2) {
  c.v.box(x, -3, z, x + 1, y, z + 1, "woodDark");
  c.v.put(x, y - 1, z, "iron");
}

export function floatingFingerDock(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 1, 6 + Math.floor(lv / 2));
  const rear = -Math.min(hz - 2, 8 + lv);
  const front = hz - 1;
  const length = Math.min(front - rear - 1, 5 + lv);
  const finish = front - 3;
  const fenders = (z: number) => {
    for (const x of [-width, width - 1]) v.box(x, -1, z, x + 1, 1, z + 2, "rubber");
  };

  switch (variant) {
    case 0:
      timberDeck(c, -2, rear, 2, front);
      for (let i = 0; i < 2 + Number(lv >= 3) + Number(lv >= 5); i++) {
        const z = rear + i * 3;
        timberDeck(c, -width, z, width, z + 1 + Number(lv >= 4));
        if (lv >= 2) fenders(z);
      }
      break;
    case 1:
      timberDeck(c, -1, rear, 2, front);
      timberDeck(c, -width, rear, width, rear + 3);
      if (lv >= 2) fenders(rear);
      if (lv >= 3) timberDeck(c, -width, rear + 4, -1, rear + 6);
      if (lv >= 4) timberDeck(c, 2, rear + 4, width, rear + 6);
      if (lv >= 5) timberDeck(c, -3, rear + 6, 3, rear + 9);
      break;
    case 2:
      timberDeck(c, -1, rear, 2, front);
      for (let i = 0; i < 2 + Number(lv >= 3) + Number(lv === 5); i++) {
        for (let x = 0; x < width; x++) {
          const at = rear + 1 + i * 3 + Math.floor(x / 2);
          timberDeck(c, x, at, x + 1, at + 2);
          if (lv >= 4) timberDeck(c, -x, at, -x + 1, at + 2);
        }
        if (lv >= 2) v.put(width - 1, 1, rear + i * 3 + Math.floor((width - 1) / 2) + 2, "iron");
      }
      break;
    case 3:
      timberDeck(c, -width, finish, width, front);
      for (const x of [-width, width - 2]) {
        timberDeck(c, x, Math.max(rear, finish - length), x + 2, finish);
        if (lv >= 2) v.box(x, -1, finish - 2, x + 2, 0, finish, "rubber");
        if (lv >= 4) v.box(x, 1, finish - 3, x + 1, 2, finish, "woodDark");
      }
      if (lv >= 3) timberDeck(c, -2, finish - 4, 2, finish);
      if (lv === 5) timberDeck(c, -2, finish - 6, 2, finish - 4);
      break;
  }
  if (lv >= 2) harborPost(c, -1, front - 1, 2);
  if (lv >= 3) v.box(-1, 1, front - 2, 2, 2, front - 1, "iron");
}

export function tidalPontoonLanding(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = Math.min(hx - 2, variant === 3 ? 5 : 4);
  const start = -hz + 3;
  const junction = 0;
  const front = Math.min(hz - 1, 5 + lv);
  timberDeck(c, -width, start, width + 1, junction);
  for (const x of [-width, width]) for (const z of [start, junction - 1]) {
    harborPost(c, x, z, 3 + Number(lv >= 3));
  }
  for (const x of [-width, width - 1]) v.box(x, -1, start + 1, x + 2, 0, junction, "rubber");

  if (variant === 1) {
    timberDeck(c, 1, junction, 4, 3, 1);
    timberDeck(c, -3, 2, 4, 4, 2);
    timberDeck(c, -3, 4, -1, front, 2);
    harborPost(c, -3, front - 1, 3);
  } else {
    const reach = variant === 3 ? 3 : 1;
    for (let z = junction; z < front; z++) {
      const y = variant === 3 ? Number(z >= 4) : Math.floor(z / 3);
      timberDeck(c, -reach, z, reach + 1, z + 1, y);
      if (lv >= 2) for (const x of [-reach, reach]) {
        v.put(x, y + 1 + Number(z % 3 === 0), z, "steelLight");
      }
      if (z % 3 === 0) harborPost(c, -reach, z, y + 1);
    }
  }
  if (variant === 2 || lv >= 4) {
    const a = variant === 3 ? width - 2 : -width + 1;
    for (const z of [start + 1, -1]) v.box(a, 1, z, a + 1, 5, z + 1, "oak");
    v.box(a, 4, start, a + (variant === 2 ? 5 : 3), 5, junction, "tealDark");
    v.box(a, 2, start + 2, a + 3, 3, start + 3, "woodLight");
  }
  if (lv === 5) v.put(width, 4, junction - 1, "warmGlow", .6);
}

export function tideGaugeStation(c: Ctx) {
  const { v, lv, variant } = c;
  const top = 4 + lv;
  timberDeck(c, -2, -1, 3, 6);
  for (const z of [0, 4]) for (const x of [-2, 2]) harborPost(c, x, z);
  switch (variant) {
    case 0:
      for (let y = -2; y <= top; y++) v.put(1, y, -2, y % 2 ? "cream" : "brick");
      v.box(1, 2, -2, 2, 3, 0, "iron");
      break;
    case 1:
      disc(v, .5, -1.5, -2, top, 2.4, "steelDark");
      disc(v, .5, -1.5, top, top + 1, 2.6, "steelLight");
      v.box(0, 1, 0, 1, top - 1, 1, "glass", .08);
      break;
    case 2:
      for (const x of [-2, 2]) for (const z of [-2, 0]) v.box(x, -2, z, x + 1, top - 3, z + 1, "oak");
      v.hollowBox(-2, top - 3, -2, 3, top, 2, "woodLight");
      v.box(-1, top - 2, 1, 2, top - 1, 2, "glass", .12);
      gable(c, -3, top, -3, 7, 6, .7, "slate", "oak");
      break;
    case 3:
      v.box(-2, -2, 1, -1, top, 2, "iron");
      v.box(-2, top, -5, -1, top + 1, 2, "steelLight");
      v.box(-2, -1, -5, -1, top, -4, "steelDark");
      v.box(-2, 0, 2, 1, 3, 3, "teal");
      v.put(-1, 2, 3, "glass", .12);
      break;
  }
  if (lv >= 2) {
    v.box(1, 1, 3, 2, 3, 4, "steelDark");
    v.box(0, 3, 3, 3, 4, 4, "tealDark");
  }
  if (lv >= 3) v.box(-2, 1, 5, 3, 2, 6, "woodDark");
  if (lv >= 4) v.box(1, 4, -2, 2, 5, 2, "steelLight");
  if (lv === 5) v.put(1, 5, 1, "warmGlow", .7);
}

export function segmentedHarborBreakwater(c: Ctx) {
  const { v, lv, hx, hz, variant } = c;
  const limit = Math.min(hz - 3, 8 + lv * 2);
  const width = Math.min(hx - 2, 4 + Math.floor(lv / 2));
  for (let z = -limit; z <= limit; z += 2) {
    const gap = (z + limit) % 8 === 6;
    for (let x = -width; x <= width; x += 2) {
      if (gap && Math.abs(x) > 2) continue;
      const distance = width - Math.abs(x);
      let height = 1;
      switch (variant) {
        case 0: height += Math.floor(distance / 2) + Number(c.rand() > .5); break;
        case 1: height += (x + z + 100) % 4 === 0 ? 2 : 0; break;
        case 2: height += distance >= width - 2 ? lv : 0; break;
        case 3: height += Math.max(0, Math.floor(distance / 2)) * Number(lv >= 2); break;
      }
      if (variant === 1) {
        v.box(x, -2, z, x + 1, height, z + 1, "granite");
        v.box(x - 1, 0, z, x + 2, 1, z + 1, "stone");
        v.box(x, 0, z - 1, x + 1, 1, z + 2, "granite");
      } else {
        const color = x % 4 === 0 ? "slate" : "granite";
        const thickness = variant === 2 && distance <= 2 ? 1 : 2;
        const top = variant === 3 ? height + Number(x < 0 && lv >= 4) : height;
        v.box(x, -2, z, x + 2, top, z + (gap ? 1 : thickness), color);
        if (lv >= 3 && distance >= width - 2) v.box(x, top, z, x + 2, top + 1, z + 1, "limestone");
      }
    }
  }
  if (lv >= 2) {
    const at = -limit;
    v.box(0, 1, at, 1, 4 + lv, at + 1, "iron");
    v.put(0, 4 + lv, at, "warmGlow", .65);
    c.blink(0, 4 + lv, at, "warmGlow");
  }
  if (lv >= 4) for (const x of [-1, 1]) v.box(x, 1, limit, x + 1, 4, limit + 1, "woodDark");
}

export function harborSalvageCrane(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const left = -Math.min(hx - 2, 5), right = -left;
  const stern = -Math.min(hz - 2, 6), head = Math.min(hz - 2, 5);
  const steel = "steelDark", cap = "amber";
  const top = 6 + lv;
  const strut = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay), Math.abs(bz - az));
    for (let n = 0; n <= steps; n++) {
      const t = n / steps;
      v.put(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, steel);
    }
  };
  timberDeck(c, left, stern, right + 1, stern + 4);
  timberDeck(c, left, stern + 4, left + 3, head);
  for (const x of [left, right]) harborPost(c, x, stern + 1);
  harborPost(c, left + 1, head - 1);

  const arm = head - 2;
  let hookX = 0;
  switch (variant) {
    case 0:
      for (const x of [-3, 3]) strut(x, 1, stern + 2, 0, top, 1);
      v.box(-1, top - 1, stern + 1, 2, top, arm + 1, cap);
      break;
    case 1:
      hookX = 2;
      v.box(-1, 1, stern + 1, 2, 5, stern + 4, "charcoal");
      strut(0, 4, stern + 3, hookX, top + 2, arm);
      strut(1, 4, stern + 3, hookX + 1, top + 2, arm);
      v.put(hookX, top + 1, arm, cap, .2);
      break;
    case 2:
      timberDeck(c, right - 2, stern + 4, right + 1, head);
      harborPost(c, right - 1, head - 1);
      for (const x of [left + 1, right - 1]) for (const z of [stern + 2, arm]) {
        v.box(x, 1, z, x + 1, top, z + 1, steel);
        v.box(x, top - 1, stern + 2, x + 1, top, arm + 1, cap);
      }
      v.box(left + 1, top, arm, right, top + 1, arm + 1, cap);
      break;
    case 3:
      for (const x of [-3, 3]) {
        strut(x, 1, stern + 3, x / 3, top, arm);
        strut(x, 1, stern + 2, x / 3, top - 1, arm);
      }
      v.box(-1, top - 1, arm, 2, top, arm + 1, cap);
      break;
  }
  const hookY = 2 + Number(lv >= 3);
  const cableTop = variant === 1 ? top + 2 : top;
  v.box(hookX, hookY, arm, hookX + 1, cableTop, arm + 1, "iron");
  v.put(hookX + 1, hookY, arm, cap);
  if (lv >= 2) {
    disc(v, -1.5, stern + 2.5, 1, 3, 1.5, "iron");
    v.box(-3, 3, stern + 1, 0, 4, stern + 4, cap);
  }
  if (lv >= 3) v.box(left, 1, head - 3, left + 2, 3, head - 1, "crate");
  if (lv >= 4) {
    v.box(right - 1, 1, stern + 1, right, 5, stern + 2, steel);
    v.put(right - 1, 5, stern + 1, "warmGlow", .66);
  }
  if (lv === 5) {
    v.box(left + 1, 2, stern + 1, left + 4, 3, stern + 3, "iron");
    v.box(left + 1, 4, stern, left + 4, 5, stern + 4, "slate");
    for (const z of [stern, stern + 3]) v.box(left + 1, 1, z, left + 2, 4, z + 1, steel);
  }
}
