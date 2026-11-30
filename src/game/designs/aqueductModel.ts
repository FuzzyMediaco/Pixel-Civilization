import { aqueductEraPalette, buildAqueductBay, type AqueductBoxes } from "../aqueductArt";
import type { EraKey } from "../eraStyles";
import type { Ctx } from "./kit";

/** A straight sample at exhibition height so players can see the arches on every tier. */
export function aqueductModel(c: Ctx, era: EraKey, wet: boolean) {
  const pitch = 0.25;
  const top = [9, 13, 20, 25, 34][c.lv - 1];
  const palette = aqueductEraPalette(era, c.variant);
  const colors = new Map<number, string>();
  const voxels: AqueductBoxes = {
    box(x, y, z, w, h, d, color) {
      const x0 = Math.round(x / pitch), y0 = Math.round(y / pitch), z0 = Math.round(z / pitch);
      let hex = colors.get(color);
      if (!hex) { hex = "#" + color.toString(16).padStart(6, "0"); colors.set(color, hex); }
      c.v.box(x0, y0, z0, Math.max(x0 + 1, Math.round((x + w) / pitch)),
        Math.max(y0 + 1, Math.round((y + h) / pitch)), Math.max(z0 + 1, Math.round((z + d) / pitch)), hex);
    },
  };
  for (let start = -c.hx; start < c.hx; start += 16) {
    buildAqueductBay(voxels, { x: (start + 8) * pitch, z: 0, level: c.lv, style: c.variant, wet, palette,
      ground: pitch, height: top * pitch, ports: 10, heights: [] });
  }
  return top;
}
