import type { Ctx } from "./kit";
import { PixelVox } from "./kit";
import { windowBlock } from "./islandExpansionKit";
import { newVessels } from "../islandExpansionCatalog";
import { vesselHull } from "../travelNetwork";

type Boat = NonNullable<ReturnType<typeof newVessels.get>>;

export function newBoat(c: Ctx, data: Boat) {
  const v = c.v, s = c.variant, L = c.lv;
  const { beam, height } = vesselHull({ defId: data.id, level: L } as Parameters<typeof vesselHull>[0]);
  const b = Math.min(c.hx - 1, Math.max(2, Math.floor(beam * 2)));
  const z = Math.min(c.hz - 2, 6 + Math.round(c.spanZ * 2.4) + (L - 1));
  const y = L >= 4 && b >= 6 ? 3 : 2;
  const wood = ["#825a39", "#9f6545", "#ded4bd", "#ad805f"][s];
  const trim = data.model==="gondola" ? ["#4f585c","#565653","#c7a67e","#8a6956"][s] : ["#cc6d4d","#427879","#e8c366","#b5c1a7"][s];
  const body = data.model==="gondola" ? ["#2b3436","#333638","#e4dbbd","#754d43"][s] : ["#2f464a","#67453a","#e4dbbd","#325b61"][s];
  const room = ["#eddcba", "#c38d5e", "#b8d4cf", "#d0a682"][s];
  const twin = data.model === "catamaran" || data.model === "pontoon" || data.model === "research" && s === 3;
  const slim = ["gondola", "longship", "outrigger", "narrowboat", "hydrofoil", "waterbus"].includes(data.model);
  const shallow = ["nile", "airboat", "cargo", "shuttle", "pontoon"].includes(data.model);
  const cabinHeight = Math.min(Math.floor(height * 4) - y, L >= 3 ? 5 : 3);
  for (let d = -z; d <= z; d++) {
    const t = Math.abs(d / z);
    const roundNose = slim ? Math.pow(1 - t, .53) : 1 - Math.pow(t, shallow ? 7 : 4) * .54;
    const w = Math.max(1, Math.round(b * roundNose));
    if (twin) {
      if (t > .93) continue;
      for (const side of [-1, 1]) {
        const edge = side * (b - 1);
        v.box(edge - 1, 0, d, edge + 2, y, d + 1, body);
        v.put(edge, y - 1, d, trim);
      }
      v.box(-b, y, d, b + 1, y + 1, d + 1, wood);
    } else {
      v.box(-w + 1, 0, d, w, y, d + 1, body);
      v.box(-w, y, d, w + 1, y + 1, d + 1, wood);
      v.put(-w, y, d, trim); v.put(w, y, d, trim);
      if (d % 4 !== 0 || shallow) {
        v.put(-w, y + 1, d, body); v.put(w, y + 1, d, body);
      }
    }
  }
  const deck = y + 1;
  const bench = (at: number, wide = b - 1, seat = trim, h = 1) => {
    v.box(-wide, deck, at, wide + 1, deck + h, at + 1, seat);
  };
  const cabin = (at: number, d: number, radius = b - 1, floors = cabinHeight, roof = room) => {
    const w = Math.max(2, radius);
    windowBlock(c, -w, deck, at, w * 2 + 1, floors, d, room, "glass", 3);
    v.box(-w, deck + floors, at, w + 1, deck + floors + 1, at + d, roof);
  };
  const canopy = (at: number, d: number, tall = 3, pitched = false) => {
    for (const a of [-b + 1, b - 1]) for (const p of [at, at + d - 1])
      v.box(a, deck, p, a + 1, deck + tall, p + 1, wood);
    for (let a = -b + 1; a < b; a++) {
      const h = deck + tall + (pitched ? Math.floor((b - 1 - Math.abs(a)) / 2) : 0);
      v.box(a, h, at, a + 1, h + 1, at + d, (a - s) % 4 === 0 ? room : trim);
    }
  };
  const sail = (at: number, h: number, w: number, shape: "square" | "lug" | "crab" | "gaff", stripe = false) => {
    const top = deck + h;
    v.box(0, deck, at, 1, top + 1, at + 1, wood);
    for (let yy = 2; yy < h; yy++) {
      const f = yy / h;
      const half = Math.min(c.hx - 2, Math.max(1, Math.round(w * (shape === "square" ? .9 : shape === "lug" ? .45 + f * .6 : 1 - f * .9))));
      const sag = shape === "crab" ? Math.floor(f * 4) : shape === "gaff" ? 1 : 0;
      v.box(-half + Number(shape === "crab"), deck + yy, at - sag, half + 1, deck + yy + 1, at + 1 - sag,
        shape === "lug" && yy % 3 === 0 ? wood : stripe && (yy + s) % 4 < 2 ? trim : room);
    }
  };
  for (let a = -z + 4; a <= z - 4; a += L < 3 ? 4 : 3) if (data.seats[0]) bench(a);
  switch (data.model) {
    case "sternwheel": {
      for (let zz = -7; zz <= 4; zz++) for (const x of [-b + 1, b - 1]) v.put(x, deck + 1, zz, room);
      if (s === 0) for (let x = -b + 2; x <= b - 2; x += 3) v.box(x, deck, -2, x + 2, deck + 2, 2, wood);
      else if (s === 3) cabin(-5, 10);
      else canopy(-6, s === 1 ? 12 : 8, s === 2 ? 3 : 4);
      const wheel = new PixelVox();
      for (let i = 0; i < 10; i++) {
        const ang = i * Math.PI / 5;
        const yy = Math.round(Math.cos(ang) * (3 + Number(L >= 4)));
        const zz = Math.round(Math.sin(ang) * (3 + Number(L >= 4)));
        wheel.box(-b + 1, yy, zz, b, yy + 1, zz + 1, trim);
        wheel.put(-b + 1, Math.round(yy / 2), Math.round(zz / 2), wood);
        wheel.put(b - 1, Math.round(yy / 2), Math.round(zz / 2), wood);
      }
      c.addRotor({ vox: wheel, pivot: [0, deck, -z + 4], axis: "x", speed: 1.6 });
      if (L >= 2) for (const x of [-b + 2, b - 2]) {
        v.box(x, deck + 1, 4, x + 2, deck + 4 + L, 6, body);
        c.smoke(x + 1, deck + 4 + L, 5);
      }
      if (L >= 3) v.box(-b + 1, deck + 6, -3, b, deck + 7, 5, room);
      if (L >= 4) windowBlock(c, -2, deck + 7, -1, 5, L - 1, 4, room, "glass");
      break;
    }
    case "airboat": {
      const fan = new PixelVox();
      fan.box(-2, 0, 0, 3, 1, 1, body); fan.box(0, -2, 0, 1, 3, 1, trim);
      c.addRotor({ vox: fan, pivot: [0, deck + 3, -z + 4], axis: "z", speed: 14 });
      for (let a = 0; a < 14; a++) v.put(Math.round(Math.sin(a * Math.PI / 7) * 3), deck + 3 + Math.round(Math.cos(a * Math.PI / 7) * 3), -z + 4, body);
      bench(-1, b - 1, room, 1 + Number(L >= 2));
      if (s === 2) cabin(2, 4, b - 1, 2);
      if (s === 1 || s === 3 || L === 5) canopy(-2, 3 + L, s === 3 ? 3 : 4, s !== 3);
      break;
    }
    case "gondola":
      for (const end of [-1, 1]) for(let n=0;n<4;n++){
        const at=end*(z-3+Math.floor(n/2));
        v.box(0,deck+n-1,at,1,deck+n,at+1,end>0?"steelLight":body);
      }
      for(let n=0;n<3+Number(L>3);n++)v.put(0,deck+n,z-1+Number(n%2===0),"steelLight");
      v.box(1, deck, -6, 2, deck + 1, 0, "wood");
      v.box(-1, deck, -z + 2, 2, deck + 2 + Number(L >= 4), -z + 5, body);
      if (s === 1 || s === 2 || L >= 4) canopy(-3, s === 1 ? 6 : 4, s === 1 ? 3 : 2, true);
      if (L >= 2) for (let h = 1; h <= 3; h++) v.put(0, deck + h, z - h, "steelLight");
      break;
    case "pontoon":
      if (s > 0 || L > 1) canopy(-4, s === 2 ? 11 : 6 + L, s === 3 ? 4 : 3, s === 3);
      if (L > 2) for (let d = -z + 2; d < z - 1; d += 2) for (const a of [-b, b]) v.box(a, deck, d, a + 1, deck + 2, d + 1, "steelLight");
      if (L >= 4) v.box(-2, deck - 1, -z, 3, deck, -z + 2, trim);
      break;
    case "party":
      if (s === 2) cabin(-4, 8, b - 2, 3 + Number(L >= 3));
      else canopy(s ? -4 : -1, 5 + L, 3 + Number(L >= 2), s === 1);
      for (let d = -6; d < 7; d += 2) v.put(-b + 1, deck + 3, d, trim, .65);
      if (s === 3) v.box(-b + 1, deck, -z + 2, b, deck + 2, -z + 6, body);
      if (L >= 4) {
        v.box(-b + 2, deck + 5, -5, b - 1, deck + 6, 4, wood);
        for (const a of [-b + 2, b - 2]) v.box(a, deck + 7, -4, a + 1, deck + 8, 3, trim);
      }
      break;
    case "nile":
      for (const end of [-1,1]) for (let u = 0; u < 4; u++) v.box(-1, deck + u, end * (z - 4 + u), 2, deck + u + 1, end * (z - 4 + u) + 1, wood);
      if (s === 1 || s === 0 && L >= 3) sail(-2, 6 + L, b - 1, "square");
      else canopy(-5, s === 2 ? 8 : 11, s === 2 ? 4 : 3, s === 2);
      if (L >= 4) v.box(-b + 2, deck, -z + 5, b - 1, deck + 3, -z + 8, room);
      break;
    case "longship":
      for (let d = -z + 4; d < z - 4; d += 3) {
        const side = b - 1;
        v.box(-side - 1, deck, d, -side, deck + 1, d + 2, trim);
        v.box(side, deck, d, side + 1, deck + 1, d + 2, room);
      }
      for (const end of [-1,1]) for (let u = 0; u < 3 + Number(L > 3); u++)
        v.put(0, deck + u, end * (z - 2 + Number(s === 1)), wood);
      if (s !== 0 || L >= 3) sail(-1, 6 + L, b, "square", s !== 3);
      if (s === 1 || L === 5) v.box(-1, deck + 4, z - 3, 2, deck + 6, z - 1, trim);
      break;
    case "junk":
      v.box(-b + 2, deck, -z + 3, b - 1, deck + 2 + (L > 3 ? 1 : 0), -z + 8, wood);
      sail(s === 3 ? 2 : 0, 6 + L, b, "lug", true);
      if (s === 1 || s === 3 || L >= 2) sail(-z + 6, 5 + L, b - 1, "lug");
      if (L >= 5 && s !== 2) sail(z - 5, 6, b - 2, "lug");
      if (s !== 2 && L >= 3) cabin(-z + 3, 5, b - 2, 3, trim);
      break;
    case "waterbus": case "shuttle": {
      if (data.model === "shuttle") for (const end of [-1,1]) for (let w = 0; w <= 3; w++) {
        const d = end * (z - 2 + Math.floor(w / 3));
        v.box(-b + 1, Math.max(0, y - w), d, b, Math.max(0, y - w) + 1, d + 1, "steelLight");
      }
      if (s === 0 && L <= 2) canopy(-4, 7, 2);
      else if (s === 2) cabin(1, 4 + L, b - 1, cabinHeight, trim);
      else cabin(-4 - Number(s === 3), 6 + L, b - 1, cabinHeight, s === 1 ? body : trim);
      if (s === 3 || L >= 4) for (const a of [-b, b]) v.box(a, deck, -1, a + 1, deck + 1, 4, "steelLight");
      break;
    }
    case "catamaran":
      if (s === 2 && L < 4) canopy(-6, 9 + L, 4);
      else cabin(-6 + Number(s === 1) * 4, 9 + L, b - 2, 4 + Number(s === 3));
      if (L >= 2) windowBlock(c, -2 - Number(s === 1), deck + 5, 2, 5 + Number(s === 1), 3, 4, room, "glass");
      if (L >= 4) for (const a of [-b + 2, b - 2]) v.box(a, deck + 6, -5, a + 1, deck + 7, 2, trim);
      break;
    case "skipjack":
      sail(-2, 6 + L, b, "gaff", s === 1);
      if (s > 1 || L > 2) cabin(-z + 4, 4 + Number(s === 3), b - 1, 2);
      if (s === 0 || L === 5) for (const a of [-2,1]) v.box(a, deck, 3, a + 2, deck + 2, 6, wood);
      break;
    case "trawler":
      cabin(s === 1 ? 3 : -1, 5 + Number(s === 3), s === 3 ? b - 2 : b - 1, 4 + Number(s === 2), trim);
      for (const a of [-b + 1, b - 1]) v.box(a, deck, -z + 5, a + 1, deck + L + 1, -z + 6, body);
      v.box(-b + 1, deck + L, -z + 5, b, deck + L + 1, -z + 6, trim);
      for (let d = -z + 3; d < -4; d += 3) v.box(-b + 2, deck, d, b - 1, deck + 1, d + 1, wood);
      if (s === 2 || L > 3) v.box(-b + 2, deck, z - 6, b - 1, deck + 2, z - 2, body);
      break;
    case "narrowboat":
      if (s === 0 && L < 3) v.box(-b + 1, deck, -z + 5, b, deck + 2, 6, wood);
      else cabin(-z + 5, Math.max(4, z + L), b - 1, s === 3 ? 2 : 3, s === 1 ? trim : wood);
      if (s !== 0 || L > 2) v.box(0, deck + 2, 1, 1, deck + 5, 2, body);
      if (s === 3 || L > 3) for (let d = -4; d <= 4; d += 2) v.put(1, deck + 3, d, "glass");
      break;
    case "outrigger":
      for (let a = -z + 4; a < z - 3; a++) v.put(b - 1, deck, a, wood);
      for (const p of [-4, 4]) v.box(-1, deck + 1, p, b, deck + 2, p + 1, trim);
      if (s === 3) for (let a = -z + 4; a < z - 4; a++) v.put(-b + 1, deck, a, wood);
      if (s === 1 || s === 3 || L >= 3) sail(-1, 5 + L, b, "crab");
      if (s === 2 || L === 5) canopy(-4, 5, 3, true);
      break;
    case "pilot": case "research":
      cabin(s === 3 ? -2 : 0, 4 + L, b - 1 - Number(s === 2), 3 + Number(s === 1), trim);
      v.box(-1, deck + 3, 0, 0, deck + 5 + L, 1, body);
      c.blink(-1, deck + L + 5, 0);
      if (data.model === "research" || L > 2) {
        v.box(-2, deck, -z + 4, -1, deck + 3 + L, -z + 5, body);
        v.box(-2, deck + 2 + L, -z + 4, 3, deck + 3 + L, -z + 5, trim);
      }
      if (s === 2 || L === 5) v.box(-b + 1, deck, z - 5, b, deck + 2, z - 2, room);
      break;
    case "glassBottom":
      for (let d = -z + 7; d < z - 6; d += s === 3 || L >= 4 ? 4 : 2) v.box(-b + 2, deck - 1, d, b - 1, deck + 1, d + 2, "glass");
      if (s > 0 || L >= 3) canopy(-4, s === 2 ? 8 : 5 + L, s === 2 ? 4 : 3, s === 2);
      if (s === 3 || L === 5) cabin(z - 6, 3, b - 2, 3);
      break;
    case "cargo":
      cabin(-z + 4, 4, b - 1, s === 3 ? 2 : 3);
      for (let d = -z + 10; d < z - 4; d += 3 + Number(s === 1)) {
        const load = ["#919590", "#d5b37a", "#985f43", "#789391"][s];
        v.box(-b + 1, deck, d, b, deck + 1 + Math.floor((L + s) / 2), d + 2, load);
      }
      break;
    case "hydrofoil":
      cabin(-z + 5, z + L, b - 1, 3 + Number(s === 3), body);
      for (const at of [-z + 5, z - 5]) {
        v.box(-1, -2 - Number(L >= 3), at, 2, 1, at + 2, "steelLight");
        v.box(-b, -2 - Number(L >= 3), at, b + 1, -1, at + 1, trim);
      }
      if (s === 0 || L >= 4) v.box(-b + 2, deck, z - 5, b - 1, deck + 2, z - 2, room);
      break;
  }
  // Tie off the boarding side with additional separated fittings as the hull grows.
  const railSide = b - 1;
  for(let n=0;n<L;n++) {
    const at=-z+3+Math.round(n*(z*2-6)/5);
    v.box(railSide,deck,at,railSide+1,deck+2,at+1, n % 2 === 0 ? trim : "steelLight");
  }
  if (data.model !== "hydrofoil") c.bob();
  c.blink(-b + 1, deck + 2, z - 4, "#ee735e");
  c.blink(b - 1, deck + 2, z - 4, "#8cd18e");
}
