import type { Ctx } from "./kit";

export function sydneyOperaHouse(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const hallTop = 4 + Number(lv >= 4);
  const glazed = variant === 3 ? "#8f633c" : "#405a63";
  const shell = (cx: number, cz: number, width: number, depth: number, height: number, reverse = false) => {
    const sign = reverse ? -1 : 1;
    const shellH = (dx: number, t: number) => Math.round(
      height * Math.sqrt(Math.max(0, 1 - (dx / (width + .5)) ** 2)) * (.15 + .85 * Math.sin(t * Math.PI * .47)),
    );
    for (let n = 0; n < depth; n++) {
      const t = (n + 1) / depth;
      const reach = Math.max(1, Math.round(width * Math.sin(t * Math.PI * .49)));
      const z = cz + n * sign;
      for (let dx = -reach; dx <= reach; dx++) {
        const y = hallTop + shellH(dx, t);
        const previous = hallTop + shellH(dx, n / depth);
        const outward = dx + (dx < 0 ? -1 : 1);
        const ribEdge = variant === 1 && Math.abs(outward) <= reach
          ? hallTop + shellH(outward, t) : y;
        const rib = n % 3 === 0 && variant === 1 || Math.abs(dx) === reach;
        const tile = rib ? "marbleShade" : (dx - n) % 5 === 0 ? "#f0e2bc" : "cream";
        // Back the ribbed tiles to the next tile across the curved roof.
        v.box(cx + dx, Math.min(y, previous, ribEdge), z, cx + dx + 1, y + 1, z + 1, tile);
        if (n === depth - 1) {
          if (variant !== 1 || dx % 3 === 0) {
            v.box(cx + dx, hallTop - 1, z, cx + dx + 1, y, z + 1,
              dx % 3 === 0 ? "#745440" : glazed, variant === 3 ? .46 : .08);
          }
        } else if (Math.abs(dx) >= reach - 1 && n % 3 === 0) {
          v.put(cx + dx, y - 1, z, "marbleShade");
        }
      }
    }
  };

  const w = Math.min(hx - 4, 10 + lv);
  const rear = -Math.min(hz - 4, 14);
  const front = Math.min(hz - 7, 10);
  // The podium is the enclosed performance building and the stepped approach.
  v.box(-w, 0, rear, w + 1, 2, front, "#c4a37e");
  v.hollowBox(-w + 1, 2, rear + 2, w, hallTop, front - 1, "#b3a390");
  v.box(-w + 1, 2, front - 2, w, hallTop, front - 1, glazed, variant === 3 ? .3 : .08);
  const group = Math.max(4, Math.floor(w / 2));
  const peak = 8 + lv * 2;
  shell(-group, rear + 2, group, 11 + Number(lv >= 2), peak);
  shell(group, rear + 1, group - 1, 10 + Number(lv >= 2), peak - 2);
  if (lv >= 2) shell(-group, rear + 7, group - 1, 8, peak - 4);
  if (lv >= 3) shell(group, front - 2, group - 2, 6, peak - 5, true);
  if (lv >= 5) shell(-1, front, 4, 5, 5, true);
  const approach = variant === 2 ? w - 1 : Math.max(4, Math.floor(w / 2));
  const stairs = variant === 2 || lv >= 4 ? hallTop : 2;
  for (let n = 0; n < stairs; n++) {
    const z = front + n;
    const y = stairs - n;
    v.box(-approach, 0, z, approach + 1, y, z + 1, n % 2 ? "#c4a37e" : "limestone");
  }
  if (variant === 3) {
    // Recess the evening foyer behind a stepped glass prow below the main shells.
    for (let y = 1; y <= hallTop - 1; y++) {
      const inset = Math.floor(y / 2);
      const foyer = Math.max(2, group - inset);
      v.box(-foyer, y, front - 1, foyer + 1, y + 1, front + 1 - inset, glazed, .45);
      for (const x of [-foyer, foyer]) v.put(x, y, front - 1, "#c4a37e");
    }
    v.box(-group + 1, hallTop, front - 3, group, hallTop + 1, front, "limestone");
    for (let x = -approach; x <= approach; x += 3) v.put(x, 2, front - 2, "warmGlow", .65);
  }
}
