# Pixel Civilization element art overhaul

The redesign covers 142 island expansion elements and 52 outdoor elements. Every element keeps its original ID, footprint progression and four saved variant slots. The 194 elements make up 3,880 Original models and 38,800 appearances across the ten production eras. The period resolver retains the architecture of named landmarks, ancient reconstructions and named temples. Where the site has suitable structures, period craft attaches to existing roofs, decks and working parts.

- [Element art standard](standard.md)
- [Creative brief and indexed design cards](design-briefs.json)
- [Before and after comparisons](comparisons/index.md)
- [Independent acceptance scores](acceptance.json)
- [Release verification](verification.md)
- [Coverage and status](status.json)

## Artwork

Each comparison contains both versions of all five levels and four saved variant slots. Baseline and redesign share one camera and scale per variant row. The Original review export also includes three thumbnail sizes, four rotations, grayscale, silhouettes, and front, side and top views. The model geometry comes from the same builders that render in the game.

Land sites use their actual terrain. Waterborne sites use their construction domain, with functional piles, floating docks, shoreline seating and narrow approaches where the design calls for them. The ancient monuments keep their structural podiums and steps. The Handbook and Design Atlas data and art are regenerated from the new models, and the Build menu uses the regenerated thumbnails.

The ten named temple entries have four individually modeled real buildings each. Their variant names keep their associations with the same four saved slots. The ancient wonders and uncertain sacred sites have interpretive copy in the catalog. The faith references identify the actual buildings and the sources used for these interpretations. [Named temples and sacred sites](faith/source-references.md)

The architectural landmark review used primary architect and owner sources where available. [Skyline references](skyline/references.md)

## Reproduce

Run from a current checkout with the Canvas and Playwright tools listed in the repository's art instructions. The baseline is `9e860441100eabc7db4c044228bdca47d9f8cd94`.

```sh
node --import tsx scripts/review/element-art-inventory.mjs /tmp/element-art-inventory.json
node --import tsx scripts/review/element-art-fixture.ts /tmp/review-island.json
node --import tsx scripts/review/element-art-review.mjs /tmp/element-art-board
ids=$(jq -r '.modeled|join(",")' docs/redesign/element-art/status.json)
node --import tsx scripts/review/near-silhouette.mjs ids="$ids" eras=original slots=all parts=parked json=/tmp/element-art-flags.json
ERA_ART_OUTPUT=/tmp/element-art-eras node --import tsx scripts/review/production-art.mjs '' "$ids"
ATLAS_IDS="$ids" node --import tsx scripts/render-handbook.mjs
npm run lint
npm test
npm run build
```

Set `ELEMENT_ART_BASELINE` to a checkout of the baseline with its dependencies installed and `ELEMENT_ART_COMPARISONS` to an output directory to also render the paired boards. The comparison script accepts an optional source checkout and comma-separated IDs after its output directory.

Run `scripts/gallery-server.sh` to inspect the WebGL gallery. For example, after the gallery is listening, capture the same saved styles at three-quarter view with `node scripts/shoot-gallery.mjs 'cat=all&ids=earth_berm_house,weeping_willow&mode=full&angle=45&cell=96' /tmp/gallery.webp`.

## Ancient wonder references

- The garden terraces and waterworks interpret ancient accounts of a location and layout still debated. [Encyclopaedia Britannica](https://www.britannica.com/place/Hanging-Gardens-of-Babylon)
- The Temple of Artemis draws on the Ionic temple and its archaeological context at Ephesus. [UNESCO](https://whc.unesco.org/en/list/1018/)
- Zeus at Olympia is depicted seated within his sanctuary, with a throne and gold and ivory details described in historical accounts. [UNESCO](https://whc.unesco.org/en/list/517/)
- The Mausoleum retains the tomb, colonnade and stepped crown with a chariot. [British Museum](https://www.britishmuseum.org/collection/galleries/mausoleum-halikarnassos)
- The Colossus is an imagined shore-side Helios. [Encyclopaedia Britannica](https://www.britannica.com/topic/Colossus-of-Rhodes)
- The square, octagonal and round masses distinguish the Pharos. [Encyclopaedia Britannica](https://www.britannica.com/topic/lighthouse-of-Alexandria)
