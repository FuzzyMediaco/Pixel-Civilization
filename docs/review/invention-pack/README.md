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
