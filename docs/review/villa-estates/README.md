# Courtyard Villa estates · fifteen levels on real ground

Courtyard Villa keeps its saved ID, style indices and its Level 1–10 lot sizes (2×1 through 8×8). Levels 11–15 grow through 10×10, 12×12, 13×14, 15×16 and 16×18. From the larger sizes the rounded-off corners of the lot are not claimed: other elements and roads can use them.

Every estate now shapes the island's real voxel ground. A single deterministic recipe per style and level (`src/game/villaEstate.ts`, `src/game/estates/*`) gives the height, material and water of each column. The terrain sculptor (`src/game/villaTerrain.ts`) writes it into the island and blends the edge back to the natural ground at a varying slope. The model (`src/game/designs/estates/*`) stands on the same recipe. The ground is re-sculpted after any placement, upgrade, downgrade, style change, rotation or move. The original tiles are kept on the element and restored before each re-sculpt and on demolition. Saves keep the original island under an estate and rebuild the sculpted ground when the city loads.

Each style has its own organic outline and landform:

- **Villa Gamberaia** — a four-level Tuscan hillside: the villa terrace with the four-pool water parterre, cypress-arch exedra and yew wall; the bowling green with its statues and nymphaeum; the sunken grotto cabinet with twin stairs; the lemon terrace and limonaia; the raised ilex bosco; vineyard and olive terraces following the contours; fattoria, cypress avenue and lily pond.
- **Aegean Cloister** — whitewashed terraces in crescent arcs down to a lagoon cove, cloister, domed chapel, infinity pool, windmill and spring cave.
- **Starwater Riad** — a riad court sunk below the dunes with a star fountain, an agdal orchard around a reflecting basin, a qanat and a palm oasis.
- **Cedar Courtyard** — mounded moss hills, a carved koi lake with island and arched bridge, a stream and falls, raked gravel, pagoda and bamboo grove.
- **Marbella Cascade** — a fan of curved terraces under stacked white volumes, infinity and lower pools, tennis court and switchback drive.
- **Orchard Conservatory** — an oval plateau ringed by a canal moat, a glass palm house, and orchard rows on ridge-and-furrow fingers.
- **Lotus Ridge** — a pavilion ridge whose flanks step down in flooded paddies to lotus ponds, with a pagoda, moon gate and zig-zag bridge.
- **Basalt Sky Garden** — a jagged basalt mesa with sky pools and planted-roof pavilions, and a waterfall into a plunge pool.

- [All 120 models](fifteen-levels-eight-styles.webp) · [Level 15 in the game](in-game-level-15.webp) · [Level 15 on a 390×844 phone](phone-level-15.png)
- [Recipes](../../../src/game/estates) · [Models](../../../src/game/designs/estates) · [Terrain](../../../src/game/villaTerrain.ts) · [Regression tests](../../../tests/courtyardVilla.test.ts)
