import type { Ctx } from "./kit";
import { PixelVox } from "./kit";
import { columnRing, gable, windowBlock } from "./islandExpansionKit";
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

export function harborLight(c: Ctx, form: string) {
  const { v, lv, variant, hx, hz } = c;
  const wall = ["#e1d6b7", "#9c7159", "#84928e", "#e6c881"][variant];
  const trim = ["#ad5144", "#324b50", "#dad6b9", "#506a5c"][variant];
  const lens = form === "reef" ? "#f0bd70" : "#fff3af";
  const tower = (x: number, z: number, tall: number, r: number, open: boolean) => {
    for (let h = 0; h < tall; h++) {
      const radius = Math.max(1, r - Math.floor((h / tall) * Math.max(1, r - 2)));
      if (open && h < 4 + variant) {
        for (const a of [-radius, radius]) for (const d of [-radius, radius])
          v.put(x + a + (h % 2 === 0 ? Math.sign(a) : 0), h, z + d, trim);
      } else columnRing(c,x,z,h,h+1,radius,h % 5 === 3 && lv >= 3 ? trim : wall, form !== "cliff");
    }
    columnRing(c,x,z,tall,tall+1,r+1,trim,true);
    for (const a of [-1,1]) for (const d of [-1,1]) v.box(x + a * r, tall + 1, z + d * r, x + a * r + 1, tall + 4, z + d * r + 1, trim);
    v.box(x - 1, tall + 1, z - 1, x + 2, tall + 3 + Number(lv > 3), z + 2, lens, 1.2);
    columnRing(c,x,z,tall+4,tall+5,r,wall,true);
    columnRing(c,x,z,tall+5,tall+6,Math.max(1,r-2),trim,true);
    if (lv === 5) v.put(x,tall+6,z,trim);
    c.blink(x,tall+2,z,lens);
  };
  switch (form) {
    case "river": tower(0,0,1 + lv,2,false); break;
    case "pier":
      v.box(-3,1,-4,4,2,hz-1,"wood");
      for (const a of [-3, 3]) for (let z = -3; z < hz; z += 4) v.box(a,-4,z,a+1,1,z+1,trim);
      tower(0,-2,3 + lv,2 + Number(variant === 1),false);
      break;
    case "flats": tower(0,0,6 + lv,4,true); break;
    case "cliff": tower(0,0,9 + lv * 3,5,false); break;
    case "reef": tower(0,0,5 + lv * 2,3,false); break;
    case "range": tower(0,-hz+5,7 + lv*2,2,false); tower(0,hz-5,4 + lv,2,false); break;
  }
  if (variant === 2 && form === "cliff") v.box(-hx+2,0,-3,-hx+3,lv+2,3,trim);
}

export function harborFacility(c: Ctx, form: string) {
  const { v, id, lv, variant, hx, hz } = c;
  const wood = ["#af9470","#987757","#cbd3cd","#93857b"][variant];
  const metal = ["#536c66","#7d6456","#425768","#b26d4a"][variant];
  const accent = ["#daab67","#cd6c55","#82b2b7","#ddc5a3"][variant];
  const w = Math.min(hx - 2, 3 + lv);
  const d = hz - 2;
  const planks = (x0: number, z0: number, x1: number, z1: number, floating = false) => {
    for (let z = z0; z < z1; z++) v.box(x0,0,z,x1,1,z+1,z % 4 === variant ? accent : wood);
    if (!floating) for (let z = z0 + 1; z < z1; z += 4) for (const x of [x0,x1-1]) v.box(x,-3,z,x+1,2,z+1,metal);
  };
  const pier = () => planks(-w,-d,w+1,d);
  const shelter = (x: number, z: number, width: number, depth: number, h: number, open = false) => {
    if (!open) windowBlock(c,x,1,z,width,h,depth,wood,"glass");
    else for (const a of [x,x+width-1]) for (const p of [z,z+depth-1]) v.box(a,1,p,a+1,h+1,p+1,metal);
    if (variant === 0 || variant === 3) gable(c,x-1,h+1,z-1,width+2,depth+2,.65,metal,wood,variant === 3);
    else v.box(x-1,h+1,z-1,x+width+1,h+2+Number(variant === 2),z+depth+1,accent);
  };
  const buoy = (x: number, z: number, tall: number, color: string, width: number) => {
    columnRing(c,x,z,0,2,width,metal);
    columnRing(c,x,z,2,tall,width - 1,color,true);
    v.put(x,tall,z,accent,.9);
    c.blink(x,tall,z,color);
  };
  switch (form) {
    case "safe": c.bob(); buoy(0,0,4 + lv,"#ce6456",3); break;
    case "shoal": c.bob(); buoy(0,0,5 + lv,"#deae62",2); v.box(-1,4,0,2,5,1,metal); break;
    case "buoy":
      c.bob(); buoy(0,0,2 + lv,["#ecdfc2","#deae62","#9bc0b1","#d08568"][variant],2);
      if(lv>=3)v.box(-1,lv+2,0,2,lv+3,1,metal);
      break;
    case "fairway": c.bob(); buoy(-4,1,4+lv,"#94c58c",2); buoy(4,-1,3+lv,"#df735c",2); break;
    case "gauge":
      planks(-2,-3,3,d);
      shelter(-2,2,5,5,3+lv);
      for (let y = -1; y <= lv+4; y++) v.box(1,y,-2,3,y+1,-1,y % 2 ? wood : accent);
      break;
    case "barrier":
      for (let z = -d; z < d; z += 2) for (let x = -w; x <= w; x += 2) {
        const height = Math.max(1, 1 + Math.floor((w - Math.abs(x)) * .48) + (c.rand() < .5 ? 1 : 0));
        v.box(x,-2,z,x+2,height,z+2,x % 3 === 0 ? wood : metal);
      }
      buoy(-1,-d+1,5+lv,accent,2);
      break;
    case "passenger":
      pier();
      if (id === "tidal_pontoon_landing") {
        for (const x of [-w,w]) for (const z of [-d+1,d-2]) v.box(x,-4,z,x+1,4+lv,z+1,metal);
        if (lv >= 3) shelter(-w+1,-2,2*w-1,4,3,true);
      } else if (id === "water_taxi_jetty") {
        planks(-hx+1,-2,hx-1,1,true);
        shelter(-w,-d+2,w+1,5,3+Math.floor(lv/2));
      } else {
        shelter(-w+1,-d+3,2*w-1,2*d-6,4+lv,true);
        for (const a of [-w,w]) for (let z = -d+3; z < d-3; z += 4) v.put(a,2,z,accent,.5);
      }
      break;
    case "mooring":
      if (id === "community_boathouse") {
        pier();
        shelter(-w+1,-d+2,2*w-1,Math.min(d+2,10),4+lv,true);
        for (let z = d-4; z < d; z++) v.box(-2,1-Math.floor((z-d+4)/2),z,3,2-Math.floor((z-d+4)/2),z+1,wood);
      } else {
        planks(-2,-d,3,d,true);
        for (let z = -d+2; z < d-1; z += id === "sailing_marina" ? 4 : 3) planks(-w-1,z,w+2,z+1,true);
        if (id === "sailing_marina") shelter(-2,-2,5,5,4+Math.floor(lv/2),true);
      }
      break;
    case "freight":
      pier();
      if (id === "barge_loading_ramp") for (let z = -d; z < 2; z++) {
        const ht = Math.floor((z + d) / 3) - 3;
        v.box(-w+1,ht,z,w,ht+1,z+1,metal);
      }
      else for (const x of [-w+1,w-1]) {
        v.box(x,1,-2,x+1,lv+7,0,metal);
        v.box(x,lv+6,-d,x+1,lv+7,1,accent);
        v.box(x,lv+2,-d,x+1,lv+6,-d+1,metal);
      }
      for (let t = 0; t < lv; t++) v.box(-w+2,1,d-3-t*2,-w+4,3,d-2-t*2,t%2?accent:metal);
      break;
    case "fishing": case "auction":
      pier();
      shelter(-w+1,-d+3,2*w-1,d+1,form === "auction" ? 5+lv : 4+Math.floor(lv/2),form === "fishing");
      for (let n = 0; n < lv+2; n++) v.box(-w+1,1,d-2-n,w-1,2,d-1-n,n%2?metal:accent);
      break;
    case "service":
      if (id === "floating_repair_dock") {
        planks(-w,-d,-w+3,d,true); planks(w-2,-d,w+1,d,true);
        v.box(-w,1,-d,-w+1,2+lv,d,metal); v.box(w,1,-d,w+1,2+lv,d,metal);
        for (let z = -d+2; z < d; z += 3) v.box(-w,lv+2,z,w+1,lv+3,z+1,wood);
      } else if (id === "sail_loft") {
        pier(); shelter(-w+1,-d+2,2*w-1,d+1,5+lv);
        for (let h=0;h<4+lv;h++) v.box(-w+2,2+h,d-2,-w+3+Math.floor(h/2),3+h,d-1,accent);
      } else {
        pier(); v.box(-1,1,-3,2,3+lv,0,metal);
        for (let n=0;n<5+lv;n++) v.put(0,3+lv+n/2|0,n-2,accent);
        v.box(0,2+lv,lv+2,1,6+lv,lv+3,metal);
      }
      break;
    case "power":
      pier();
      for (let n = -d+2; n < d; n += Math.max(2,5-Math.floor(lv/2))) {
        v.box(-w+1,1,n,-w+3,3,n+2,metal);
        v.put(-w+2,3,n+1,accent,.6);
        v.box(-w+3,1,n,1,2,n+1,"steelLight");
      }
      break;
  }
}
