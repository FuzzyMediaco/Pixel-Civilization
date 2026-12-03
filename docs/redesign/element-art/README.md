# Element art overhaul

The catalog brief covers the 142 island expansion elements and the 52 outdoor elements. The runtime inventory verifies 194 IDs, four saved variant slots and five levels per ID. That gives 3,880 Original combinations and 38,800 combinations in the ten production eras. An era may intentionally retain a named landmark’s historical geometry.

- [Element art standard](standard.md)
- [Creative brief and indexed design cards](design-briefs.json)
- [Implementation status](status.json)

## Current branch

This branch contains 32 remodeled elements. It covers the eight pilots and every harbor facility, light and navigation marker in the brief. The other 162 elements have baseline coverage and still need implementation. Independent art scoring, physical-device checks and full placement review remain open. The branch is a draft for review. Production stays pinned to the existing release until the complete set passes review and release gates.

Model builders use the original catalog IDs, saved variant indices and footprints. Named temples keep their names and positions in the variant list, including in era views. The San Diego, Portland, Washington D.C. and Las Vegas builders use four distinct architectural plans. The Sydney Opera House retains its shells and integral performance podium in every era. For the housing and working waterfront pilots, the production packs use the rebuilt models with period finishes and joinery where suitable.

## Comparisons

Each board compares the same element and saved slots at all five levels. The illustrations use the canonical voxel model path and a common scale within each variant row. The source models also render in the WebGL gallery. For placement review, the synthetic island fixture uses the game’s construction planner and contains 128 parcels with multiple levels and rotations.

| Board | Elements |
| --- | --- |
| [01](comparisons/01.webp) | Earth-Berm House, Side-Court Walk-Ups, Sail Loft, Water Taxi Jetty |
| [02](comparisons/02.webp) | Sydney Opera House, named temple variants, Tea Terrace Farm, A-Frame Cabin |
| [03](comparisons/03.webp) | River Bend Beacon, Timber Pier Light, Tidal Flats Screw-Pile Light, Granite Cliff Lighthouse |
| [04](comparisons/04.webp) | Wave-Washed Reef Tower, Twin Range Lights, Channel Marker Buoy Pair, Safe-Water Buoy |
| [05](comparisons/05.webp) | Shoal Marker Buoy, Mooring Buoy, Floating Finger Dock, Tidal Pontoon Landing |
| [06](comparisons/06.webp) | Tide Gauge Station, Harbor Salvage Crane, Segmented Harbor Breakwater, Covered Harbor Ferry Terminal |
| [07](comparisons/07.webp) | Community Boathouse, Sailing Marina, Floating Repair Dock, Shore Power Pier |
| [08](comparisons/08.webp) | Barge Loading Ramp, Deep-Water Freight Pier, Fishermen’s Wharf, Fish Auction Hall |

The automated height-field comparison made 39,680 cross-element comparisons. Close variant flags fell from 926 to 453. Cross-element lookalike flags fell from 363 to 359. Adjacent-level flags increased from 233 to 253. These flags identify cells for image review, including small working parts that the height field cannot resolve. Before release, compare flagged upgrades on the same island at game zoom and revise the ones that read as repeats.

## Reproduce

With the repository’s documented Canvas and Playwright tools installed, run from the checkout.

```sh
node --import tsx scripts/review/element-art-inventory.mjs /tmp/element-art-inventory.json
node --import tsx scripts/review/element-art-fixture.ts /tmp/review-island.json
ids=$(jq -r '.modeled|join(",")' docs/redesign/element-art/status.json)
node --import tsx scripts/review/near-silhouette.mjs ids="$ids" eras=original slots=all parts=parked json=/tmp/element-art-flags.json
ERA_ART_OUTPUT=/tmp/element-art-eras node --import tsx scripts/review/production-art.mjs '' "$ids"
ATLAS_IDS="$ids" node --import tsx scripts/render-handbook.mjs
npm run lint
npm test
npm run build
```

For individual visual boards, run `node --import tsx scripts/review/redesign-board.mjs matrix /tmp/element.webp id=earth_berm_house cell=110`. Request grayscale or silhouettes with `look=gray` or `look=silhouette`. Run the gallery using `scripts/gallery-server.sh` and capture identical camera angles with `scripts/shoot-gallery.mjs`.

## Landmark references

- Sydney Opera House’s spherical shell construction and podium. [Sydney Opera House](https://www.sydneyoperahouse.com/our-story/the-spherical-solution)
- Main and satellite spires, glazed connector, white angled masses. [San Diego California Temple](https://www.churchofjesuschrist.org/temples/details/san-diego-california-temple?lang=eng)
- Multiple slender spires around a low mass and arcaded front. [Portland Oregon Temple](https://www.churchofjesuschrist.org/temples/details/portland-oregon-temple?lang=eng)
- Six spires with gold needles and a tall main block. [Washington D.C. Temple](https://www.churchofjesuschrist.org/temples/details/washington-d.c.-temple?lang=eng)
- Lower pitched roof and distinct white spire line. [Las Vegas Nevada Temple](https://www.churchofjesuschrist.org/temples/details/las-vegas-nevada-temple?lang=eng)
