import { gable } from "./islandExpansionKit";
import type { Ctx } from "./kit";

export function teaTerraceFarm(c: Ctx) {
  const { v, hx, hz, lv, variant } = c;
  const width = hx - 3;
  const front = hz - 5;
  const rows = [2, 3, 3, 4, 5][lv - 1];
  const leaves = ["#42733c", "#548448", "#65944f", "#78a45b"];
  const step = lv >= 4 ? 2 : 1;

  for (let row = 0; row < rows; row++) {
    const center = front - 3 - row * Math.min(5, Math.floor((2 * hz - 10) / rows));
    const elevation = row * step;
    for (let x = -width; x <= width; x++) {
      let line = center;
      switch (variant) {
        case 0: line += Math.round(2 * Math.sin(x / width * Math.PI + row * .58)); break;
        case 1: break;
        case 2: line += Math.round((2 + row / 2) * (x / width) ** 2); break;
        case 3: {
          const plot = Math.floor((x + width + 2 * (row % 2)) / 5);
          if ((x + width + 2 * (row % 2)) % 5 === 4) continue;
          line += plot % 2;
          break;
        }
      }
      if (Math.abs(x) <= 1 && variant !== 2 || variant === 2 && x <= -width + 1) continue;
      // Thin retaining cuts give each hedge a visible connection to the ground.
      v.box(x, 0, line - 1, x + 1, elevation + 1, line + 1, elevation ? "stone" : "soil");
      v.put(x, elevation, line - 1, "soil");
      v.box(x, elevation + 1, line - 1, x + 1, elevation + 2, line + 1, leaves[0]);
      const crown = (x + row + 100) % leaves.length;
      v.put(x, elevation + 2, line, leaves[crown]);
      if (lv >= 2 && crown !== 1) v.put(x, elevation + 2, line - 1, leaves[(crown + 1) % 4]);
    }
  }

  const stairsX = variant === 2 ? -width : -1;
  for (let z = front; z >= front - 3 - (rows - 1) * 4; z--) {
    const y = step * Math.max(0, Math.floor((front - 1 - z) / 4));
    v.box(stairsX, Math.max(0, y - 1), z, stairsX + 2, y + 1, z + 1, "path");
  }
  if (lv >= 3) {
    const shelterX = variant === 1 || variant === 3 ? -width : width - 3;
    const shelterZ = front + 1;
    for (const x of [shelterX, shelterX + 3]) v.box(x, 0, shelterZ, x + 1, 4, shelterZ + 1, "oak");
    v.box(shelterX, 0, shelterZ - 2, shelterX + 4, 4, shelterZ - 1, "woodDark");
    v.box(shelterX + 1, 1, shelterZ - 1, shelterX + 3, 2, shelterZ + 1, "woodLight");
    v.put(shelterX + 1, 2, shelterZ, "crate");
    if (lv >= 5) gable(c, shelterX - 1, 4, shelterZ - 3, 6, 6, .65, "slate", "wood");
    else v.box(shelterX, 4, shelterZ - 2, shelterX + 4, 5, shelterZ + 2, "terracotta");
  }
}
