import { disc } from "./commerceKit";
import { type Ctx } from "./kit";
import { approach, beam, belt, entryCanopy, frontDoors, glazedSkin, loft, roofRailing } from "./skylineArtKit";

export function centrePompidou(c: Ctx) {
  const { v, lv, variant } = c;
  const w = Math.min(c.hx - 5, 9 + lv * 2), d = Math.min(c.hz - 7, 7 + lv);
  const lower = variant === 3 ? 5 : 3;
  const floorCount = 2 + Number(lv >= 2) + Number(lv >= 4);
  const h = lower + floorCount * 4;
  const frame = "#d7dcda", exhibition = "#577684";
  const envelope = { wall: "#82979c", glass: exhibition, trim: frame, pitch: 4, light: .19 };
  glazedSkin(v, 0, -1, 0, w - 2, d - 2, lower, { ...envelope, glass: "#6b9ba3" });
  glazedSkin(v, 0, -1, lower, w - 1, d - 1, h, envelope);
  for (const side of [-1, 1]) {
    const z = side * d;
    for (let x = -w; x < w; x += 4) {
      const next = Math.min(w, x + 4);
      v.box(x, 0, z, x + 1, h + 2, z + 1, frame);
      for (let f = 0; f < floorCount; f++) {
        const y = lower + f * 4;
        beam(v, [x, y, z], [next, y + 4, z], frame);
        if (lv >= 2 || variant === 0) beam(v, [x, y + 4, z], [next, y, z], frame);
      }
    }
    v.box(w, 0, z, w + 1, h + 2, z + 1, frame);
    for (let y = lower; y <= h; y += 4) v.box(-w, y, z, w + 1, y + 1, z + 1, frame);
  }
  const ramps = 1 + Number(lv >= 2 || variant === 1) + Number(lv >= 3) + Number(lv >= 5);
  for (let flight = 0; flight < ramps; flight++) {
    const x0 = -w + 1 + Math.floor((w * 2 - 1) * flight / ramps);
    const x1 = -w + 1 + Math.floor((w * 2 - 1) * (flight + 1) / ramps);
    const z = d + (variant === 1 ? 3 : 2) + Number(flight % 2 === 0 && variant === 1);
    const from = 1 + Math.round((h - 2) * flight / ramps);
    const to = 1 + Math.round((h - 2) * (flight + 1) / ramps);
    const landing = x1 - Number(lv >= 3);
    beam(v, [x0, from, z], [landing, to, z], "#b66045");
    beam(v, [x0, from, z - 1], [landing, to, z - 1], "#b66045");
    beam(v, [x0, from + 2, z], [landing, to + 2, z], "glassDark", .18);
    beam(v, [x0, from + 3, z - 1], [landing, to + 3, z - 1], frame);
    for (let x = x0; x <= landing; x += 2) {
      const y = Math.round(from + (to - from) * (x - x0) / Math.max(1, landing - x0));
      v.box(x, y + 1, z, x + 1, y + 3, z + 1, "glass", .13);
    }
    v.box(landing, to, d - 1, x1 + 1, to + 1, z + 2, frame);
  }
  const pipes = variant === 2 ? 7 : 3 + Number(lv >= 2) + Number(lv >= 4);
  const paint = ["#3b88bc", "#6f9a58", "#d09d4a", "#bd644c"];
  for (let i = 0; i < pipes; i++) {
    const z = -d + 1 + i * 2;
    const x = w + (variant === 2 ? 3 : 2);
    const top = h - 1 + i % 3;
    v.box(x, 0, z, x + 1 + Number(variant === 2), top, z + 1, paint[i % paint.length]);
    v.box(w - 2, top - 1, z, x + 1, top, z + 1, paint[i % paint.length]);
    if (lv >= 4 || variant === 2) v.box(x, 4, z, x + 2, 5, z + 1, "steelLight");
  }
  if (variant === 3) {
    v.clear(-5, 0, d - 4, 6, lower, d + 1);
    for (const x of [-5, 5]) v.box(x, 0, d - 1, x + 1, lower + 1, d + 1, frame);
    v.box(-5, lower, d - 1, 6, lower + 1, d + 3, frame);
  }
  frontDoors(v, -w + 4, 0, d - 2, 2, 3, "steel");
  if (lv >= 4 || variant === 3) approach(c, -w + 4, d + 1, 2, 4, "granite");
}

export function casaBatllo(c: Ctx) {
  const { v, lv, variant } = c;
  const w = Math.min(c.hx - 3, 4 + Number(lv >= 3));
  const d = Math.min(c.hz - 5, 3 + Number(lv >= 4));
  const top = 11 + lv * 3;
  const mosaic = ["#9e9c80", "#b09276", "#a8aa98", "#899fa3", "#788a83", "#c9b492"];
  const scale = ["#4c796a", "#638878", "#848e69", "#9b8770", "#9a6755", "#637d89"];
  const bone = "#e2cdaa", iron = "#697d75";
  const facade = (x: number, y: number) => d + ((Math.floor(y / 4) + Math.abs(x)) % 3 === 0 ? 1 : 0) +
    Number(variant === 2 && Math.abs(x) <= 2 && y > 4 && y < top - 5);
  loft(v, -w, w + 1, -d, d + 3, 0, top, (x, y, z) => {
    if (y < 5 && Math.abs(x) <= 1 && z >= facade(x, y) && variant !== 0) return false;
    return z <= facade(x, y);
  }, (x, y, z) => {
    if (z < d - 1) return y % 4 === 0 ? "#bcaa94" : "#a7927e";
    if (y < 4) return Math.abs(x) % 2 === 1 && y > 0 ? ["#665e4e", .13] : bone;
    const pane = (x + w) % 3 === 1 && y % 4 >= 1 && y % 4 <= 3;
    if (pane) return [variant === 3 ? "#977051" : "#657a70", variant === 3 ? .57 : .16];
    return mosaic[(x * x + z * 3 + y * 2 + 96) % mosaic.length];
  });
  for (let y = 5; y < top - 3; y += 4) {
    for (const x of [-w + 1, 0, w - 1]) {
      const size = variant === 1 ? 2 : 1;
      const front = Math.min(c.hz - 2, facade(x, y) + 1);
      for (let a = Math.max(-w, x - size); a <= Math.min(w, x + size); a++) {
        const curve = Math.abs(a - x) <= 1 ? 1 : 0;
        v.box(a, y, d, a + 1, y + 1, Math.min(c.hz, front + 1 + curve), bone);
        if (a !== x || lv >= 4 || variant === 1) v.put(a, y + 1, Math.min(c.hz - 1, front + curve), iron);
        if (variant === 1 && a === x) v.put(a, y + 2, Math.min(c.hz - 1, front + curve), bone);
      }
    }
  }
  if (lv >= 2 || variant === 2) {
    for (const x of [-w + 2, w - 2]) {
      beam(v, [x, 0, d + 1], [x - Math.sign(x), 3, d + 1], bone);
      beam(v, [x - Math.sign(x), 3, d + 1], [x, 6, d + 1], bone);
    }
  }
  for (let x = -w; x <= w; x++) {
    const t = (x + w + .5) / (2 * w + 1);
    const crest = top + Math.round(5 * Math.pow(Math.sin(Math.PI * t), .85)) - Number(x > 1);
    for (let z = -d; z <= d; z++) {
      const lean = Math.floor(Math.abs(z) / 3);
      v.box(x, top - 1, z, x + 1, crest - lean, z + 1, scale[(x + z * z + 12) % scale.length]);
      if (lv >= 3 && (z + 20) % 2 === 0) v.put(x, crest - lean, z, scale[(x + 15) % scale.length]);
    }
    if (lv >= 4 || variant === 3) {
      v.put(x, crest - Math.floor(d / 3) - 1, d + 1, "#bb9e7a", variant === 3 ? .26 : 0);
    }
  }
  const finial = top + (lv >= 3 ? 6 : 4);
  disc(v, -w + 1.5, .5, top + 1, finial, 1.45, bone);
  v.box(-w + 1, finial, 0, -w + 2, finial + 3, 1, "cream");
  v.box(-w, finial + 1, 0, -w + 3, finial + 2, 1, "cream");
  if (lv === 5) {
    for (const x of [2, 3]) v.box(x, top + 2, -d + 1, x + 1, top + 5, -d + 3, "#a4816a");
  }
  frontDoors(v, 0, 0, d, 1, 3, variant === 3 ? "#8b644c" : "#988671");
  if (variant === 3) {
    v.box(-2, 3, d, 3, 4, Math.min(c.hz, d + 3), "#665852");
    v.put(-2, 2, d + 1, "warmGlow", .6);
    v.put(2, 2, d + 1, "warmGlow", .6);
  }
}

type Home = { x: number; z: number; angle: number };

export function habitat67(c: Ctx) {
  const { v, lv, variant } = c;
  const tiers = 2 + lv;
  const pitch = 4;
  const concrete = ["#b9b2a4", "#c5bdaf", "#acaa9d"];
  const rows: readonly (readonly Home[])[] = [
    [{x:-9,z:-3,angle:0},{x:-5,z:3,angle:1},{x:2,z:-3,angle:0},{x:6,z:3,angle:1},{x:9,z:-3,angle:0}],
    [{x:-8,z:0,angle:1},{x:-4,z:-4,angle:0},{x:1,z:1,angle:1},{x:7,z:1,angle:0}],
    [{x:-7,z:-2,angle:0},{x:-2,z:-2,angle:1},{x:3,z:2,angle:0},{x:7,z:-2,angle:1}],
    [{x:-5,z:-3,angle:1},{x:0,z:0,angle:0},{x:6,z:0,angle:1}],
    [{x:-4,z:0,angle:0},{x:1,z:-2,angle:1},{x:5,z:2,angle:0}],
    [{x:-2,z:1,angle:1},{x:3,z:-1,angle:0}],
    [{x:2,z:0,angle:1}],
  ];
  const plan = (height: number) => {
    if (variant === 0) return rows[height];
    if (variant === 1) return rows[height].map(home => ({ ...home, x: home.x + Math.floor(height / 2), z: home.z - height }));
    const left = [{ x: -8, z: -3 + height % 2, angle: height % 2 },
      { x: -6 + height % 2, z: 3, angle: Number(height % 2 === 0) }];
    const right = [{ x: 8, z: -3 - height % 2, angle: Number(height % 2 === 0) },
      { x: 6 - height % 2, z: 3, angle: height % 2 }];
    if (variant === 2) return height < tiers - 1 ? [...left, ...right] : [left[0], right[0]];
    if (height < tiers - 2) return [...left, ...right, { x: 0, z: -7, angle: 0 }];
    return height === tiers - 2 ? [...left, right[0]] : [...left];
  };
  for (let tier = 0; tier < tiers; tier++) {
    for (const [i, home] of plan(tier).entries()) {
      const w = home.angle ? 2 : 3, d = home.angle ? 3 : 2;
      const y = tier * pitch;
      const material = concrete[(tier + i) % concrete.length];
      glazedSkin(v, home.x, home.z, y, w, d, y + pitch,
        { wall: material, glass: "#556971", trim: "#cdcabf", pitch: 4, floor: 5, light: .15 });
      v.box(home.x - 1, y + 1, home.z + d, home.x + 2, y + 3, home.z + d + 1, "#577079", .14);
      if (lv >= 2 || variant === 1) {
        const deck = home.z + d;
        v.box(home.x - w, y + pitch - 1, deck, home.x + w + 1, y + pitch, deck + 2, material);
        v.box(home.x - w, y + pitch, deck + 1, home.x + w + 1, y + pitch + 1, deck + 2, "#d0c5b5");
        if ((tier + i) % 3 !== 1) v.box(home.x - 1, y + pitch, deck, home.x + 2, y + pitch + 1, deck + 1, "leafDark");
      }
    }
  }
  if (variant === 2 || (variant === 0 && lv >= 3)) {
    const y = (variant === 2 ? Math.max(1, tiers - 2) : 2) * pitch + 1;
    const reach = variant === 2 ? 7 : 5;
    const z = variant === 2 ? 3 : 0;
    v.box(-reach, y, z, reach + 1, y + 1, z + 3, "#9b9e95");
    for (const side of [z, z + 2]) v.box(-reach, y + 1, side, reach + 1, y + 2, side + 1, "#c6c3b5");
  }
  if (variant === 1 || lv >= 4) {
    const z = variant === 1 ? -5 : -3;
    beam(v, [-8, 0, z - 2], [-3, 4, z - 2], "#c8bbab");
    beam(v, [-3, 4, z - 1], [1, 8, z - 1], "#b1aa9d");
    if (variant !== 3) approach(c, -7, z + 5, 2, 5, "concrete2");
  }
  if (lv === 5) {
    const roost = plan(tiers - 1)[0];
    roofRailing(v, roost.x, tiers * pitch, roost.z, 2, 2, "#aaa697");
    v.box(roost.x - 1, tiers * pitch, roost.z - 1, roost.x + 1, tiers * pitch + 2, roost.z + 1, "leaf");
  }
}
