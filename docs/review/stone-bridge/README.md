# Stone Bridge upgrade review

A straight Stone Bridge stroke becomes a single crossing when it reaches dry land on both sides. The bank tiles can be Stone Bridge or road. Select a Stone Bridge tile and open its details to upgrade the full crossing or choose one of four styles.

Older saves can mark every tile as over water, including dry beach sand. The crossing now uses actual terrain depth to find the landings. When a run ends on flooded beach sand immediately beside dry ground, the existing end tile becomes the ramp. [Same saved coastal crossing before and after](coast-before-after.webp)

The voxel parapets and carriageway follow the stored deck grade, including both approaches. Masonry grows from individual stone courses into cutwaters, lanterns, gatehouses, balconies and finished cornices. The long Grey granite spans add cables and tall stone portals. The length in the gallery counts water tiles between the approaches.

## In-engine renders

[Matched before and after](before-after.webp) · [Level 11 at night](night.webp)

| Water tiles | Levels | Render board |
| ---: | --- | --- |
| 3 | 1–11 | [All four styles](3-tiles.webp) |
| 6 | 1–11 | [All four styles](6-tiles.webp) |
| 9 | 1–11 | [All four styles](9-tiles.webp) |
| 12 | 1–11 | [All four styles](12-tiles.webp) |

[390 × 844](game-390x844.webp) · [360 × 740](game-360x740.webp) · [1366 × 900](game-1366x900.webp)

## Behavior verified

- Constructed a 12-water-tile span with both Stone Bridge approaches in one east-to-west drag. Fixtures also cover both directions and both axes.
- Rendered and reviewed all 176 combinations. Regression checks verify distinct geometry, continuous bay seams and enough clearance on the deck.
- Picked the deck and checked the selection outline in a new Chromium context at each viewport. A single tap opened the radial menu without activating an action. Each run changed style as a unit, then upgraded, downgraded and upgraded again with zero browser errors.
- Verified that the standard ferry fits the central Level 11 arch at each length in both axes. Boats that exceed the opening remain blocked.
- Tested grade continuity, undo and world-export round trips. Curves and branches still use the existing individual tile logic. Existing joined crossings keep their stored grade and tier.

## Reproduce a render

Start the gallery with `bash scripts/gallery-server.sh`. For another length, change `length=6` to `3`, `9` or `12`.

```sh
node scripts/shoot-gallery.mjs 'mode=bridge-runs&set=catalog&id=stone_bridges&variant=all&length=6&approaches=stone' stone-bridge-6.webp
node scripts/shoot-gallery.mjs 'mode=bridge-runs&set=catalog&id=stone_bridges&night=1' stone-bridge-night.webp
```

The before and after use the same daylight command, terrain and road approaches. The baseline is `c41f1fa`.
