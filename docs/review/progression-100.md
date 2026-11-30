# Progression review

The catalog has 357 unique IDs across 100 stages. Stage 1 contains the ten original starters. The other stages contain three or four choices. Every mode has a monotone population curve and reaches Stage 100 at 10,000,000 residents. Real-mode Christmas access still starts immediately. Existing wealth projects, paid grants and old tool tiers survive migration.

Three swaps from the proposed roster address dependencies. Police Precinct moves to Stage 22 and School Sports Field moves to Stage 23. Military Base moves to Stage 39 and Radio Boat Pond moves to Stage 63. Skyscraper moves to Stage 69 and Army Signal Corps Hub moves to Stage 91. Police and defense are available before the existing Real-mode emergencies activate, and the ordinary Skyscraper supplies the jobs and housing density needed before the final tiers.

## Verification

- The base progression branch passed lint, all 721 tests and the production build. The 25-test final roster rerun covered the standalone Handbook, terrain-linked navigation, all mode curves, legacy stages 1–20 in every mode, and stage-100 export/import.
- Run `node --import tsx scripts/review/stage-feasibility.ts 5 tiles real` for a per-stage material screen. It only uses the preceding catalog at each threshold and estimates independent supply lots using level stats. It omits street layout, expenses, staffing and competition for space. At Stage 69, the screen estimated 7,030 tiles. Stage 100 required roughly 7,715 tiles in the same screen. Run it with `survival`, `idle`, `manager` or `god` for the other populations.
- A dense local Real-mode island used only pre-Stage-100 elements and reached Stage 100 at exactly 10 million residents. Its 4,339 placements occupied 10,008 tiles with no disconnected sites and supplied 5.21 million jobs, along with enough water, steady power, waste capacity and food. Two warm CPU metrics recomputes took 153–216 ms. Road gridlock, nuisance, crime and defense depressed happiness in this compact placement fixture. This exercise checks the threshold and map capacity. It leaves sustainable growth and physical-device performance at that size to playtesting.
