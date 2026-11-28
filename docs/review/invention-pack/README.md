# Invention, wonder and waste pack review

November 28, 2026. This pass follows the 30 new buildings and the fifth Spaceport style from [PR #73](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/73). The comparison uses Original models from `c7de666` and the reviewed branch at matching angles and level ranges. It covers 755 level and style combinations.

| Models | Before and after | Every level and style |
| --- | --- | --- |
| Tesla inventions | [Comparison](tesla-before-after.webp) | [Tower and powerhouse set](tesla-a-full.webp) · [Lab, park and airfield set](tesla-b-full.webp) |
| Wonders | [Comparison](wonders-before-after.webp) | [Garden to aquarium](wonders-a-full.webp) · [Treehouse to weather tower](wonders-b-full.webp) |
| Waste | [Comparison](waste-before-after.webp) | [Barge to gasifier](waste-a-full.webp) · [Recycling to scrapyard](waste-b-full.webp) |
| Spaceport catch tower | [Comparison](spaceport-before-after.webp) | [All five levels of style five](spaceport-full.webp) |

The revision puts the coaster train on continuous rails through the loop and corkscrew. Water-slide riders disappear at the bottom before the next run. The drive-in presents one movie frame per screen, and radio boats maintain their spacing. The Spaceport’s returning booster starts off-camera without widening the parked view. The Tesla labs, Niagara powerhouse, aerodrome, aquarium, fossil hall, waste campus, conveyors, tanks and launch sites gained purpose-built architectural details.

Live models, build ghosts and still illustrations share the same resting pose. Reduced motion omits transient effects and resets moving parts to their parked positions. Motion on older undersized parcels is scaled with the model. Invisible parts stay out of parcel selection.

Use `bash scripts/gallery-server.sh` and `node scripts/shoot-gallery.mjs` with `mode=full`. Pass `motionSec=6.9&night=1` to inspect the same deterministic animation frame. The motion plate shows selected examples, and `tests/inventionMotion.test.ts` exercises the keyframes for all 755 combinations. The Atlas playback controls were tested in a browser at 390 × 844, 360 × 740 and 1440 × 900.

- [Night animation sequence](motion-sequence.webp)

A 31-parcel city fixture confirmed that all 31 entries change pose through the normal world renderer and hold their parked positions and visibility after the system switches to reduced motion. [City phone view](city-phone.webp)

## Open pull request audit

- [#58](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/58) merged after reconciling the November 27 handoff and preserving progress from both branches.
- [#3](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/3) is a conflicting draft. The playable school campuses and farm networks shipped in [#4](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/4). Current district synergies and eleven-level roads have their own game tests. Compare any proposed follow-up with `src/game/expansionCatalog.ts`, `farmNetworks.ts`, `districtSynergies.ts` and `roadStandards.ts` on main.
- [#9](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/9) is the paused Shared Islands preview. A separately approved release needs a conflict-free integration, D1 migration, Durable Object migration, and fresh two-account testing.
