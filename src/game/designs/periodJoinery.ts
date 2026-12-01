import type { Ctx } from "./kit";
import type { Ink } from "./periodArtCatalog";
import { surfaceAt } from "./periodMasonry";

/** Details attach to the existing roof edge. Leave its massing, entrance, and operating area intact. */
export function periodJoinery(c: Ctx, p: Ink, x: number, z: number, width: number, minHeight = 3) {
  const { v, hx, hz, variant, lv } = c;
  const left = Math.max(-hx + 1, x - width), right = Math.min(hx - 2, x + width);
  const front = Math.max(-hz + 1, Math.min(hz - 2, z));
  const roof = (a: number) => surfaceAt(v, a, front, 80);
  const points = [left, Math.round((left + x) / 2), x, Math.round((x + right) / 2), right]
    .filter((a, i, row) => row.indexOf(a) === i && roof(a) >= minHeight);
  if (!points.length) return;

  for (const [i,a] of points.entries()) {
    const y = roof(a), edge = a === left || a === right;
    switch (p.era) {
      case "ancient-china":
        v.put(a, y-1, front+1, p.frame);
        if(edge) v.box(a, y, front+1, a+1, y+1+Number(lv>=3), front+2, p.rim);
        if(!edge && i%2===1) v.put(a, y-2, front+1, p.sign, .14);
        break;
      case "ancient-egypt":
        v.put(a, y-1, front+1, p.cloth);
        if(i%2===0) v.put(a, y-1, front+2, p.frame);
        break;
      case "rome-aqueduct": {
        const course = edge ? 2 : 1;
        v.box(a, y-course, front+1, a+1, y+1, front+2, edge?p.wall:p.rim);
        break;
      }
      case "ancient-greece":
        if(edge || a===x) v.box(a, y-2, front, a+1, y, front+2, p.frame);
        if(a===x) v.put(a, y, front+1, p.rim);
        break;
      case "medieval-europe":
        v.put(a, y-1, front+1, p.frame);
        if(i%2===0) v.put(a, y-2, front+2, p.shade);
        else v.put(a, y, front, p.roof);
        break;
      case "renaissance-italy":
        v.put(a, y-1, front+1, p.rim);
        if(a===x) v.box(a, y-2, front, a+1, y, front+2, p.glass, .18);
        if(edge && lv>=3) v.put(a, y-2, front+1, p.shade);
        break;
      case "world-war-ii":
        if(i%2===0) v.box(a, y-2, front+1, a+1, y, front+2, p.shade);
        else v.put(a, y-2, front+1, p.lamp, .08);
        break;
      case "art-deco":
        v.box(a, y-1, front+1, a+1, y+Number(a===x)+Number(!edge && lv>=3), front+2, p.rim);
        if(a===x) v.put(a, y-2, front+1, p.lamp, .14);
        break;
      case "future-3027":
        if(i%2===0) v.box(a, y-2, front+1, a+1, y+1, front+2, p.frame);
        v.put(a, y-1, front+1, p.sign, .21);
        break;
      case "post-apocalyptic":
        if((i+variant)%2===0) v.box(a, y-2, front+1, a+1, y, front+2, p.frame);
        else v.put(a, y, front+1, p.cloth);
        break;
    }
  }
}
