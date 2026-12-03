# Element art verification

## Coverage

- The two source inventories agree on all 194 IDs, domains, five level indices, four style indices, and level-specific footprints.
- The independent reviewers inspected all 3,880 Original cells. The lowest score is 85/100. Each rubric dimension met its minimum and every hard blocker reported in review was resolved. The rubric records observations for small but visible changes. [Per-element scores](acceptance.json)
- The Original render set uses 64, 96 and 128 px at four rotations, in color, grayscale and silhouette. The boards also cover front, side and top projections. The paired comparison shares the scale between before and after for each variant. [Comparison index](comparisons/index.md)
- The ten production era inventories cover 38,800 buildable appearances with no empty cells or exact repeats within a variant set or between adjacent stages. The named landmarks and temple slots retain the matching architecture. Full test grids also cover the operating clearances of the vessel parts and their attached period fittings. [Render inventory](coverage.json)
- Photo sources support all 40 named temple variants and the real architectural landmarks. The catalog labels conjectural sites as interpretations. [Faith sources](faith/source-references.md) · [Skyline sources](skyline/references.md)

## Recognition samples

| Sample | Result |
| --- | ---: |
| Skyline, 96 px solid silhouette, exact landmark | 24 of 24 |
| Vessels, initial 96 px solid silhouette, exact vessel | 6 of 20 |
| Vessels, revised 96 px color, working purpose | 20 of 20 |
| Housing and farms, final 96 px color, broad purpose | 44 of 46 |
| Nature, 96 px color, exact element | 30 of 30 |
| Lights and navigation, 96 px color, working purpose | 10 of 10 |
| Harbor facilities, 96 px color, a nine-facility sample, broad purpose | 9 of 9 |

Reviewers recorded guesses before revealing labels. These tests used independent reviewers already familiar with the project. The vessel retest used different saved styles and levels from the first sample. The two household misses were early-stage adaptive reuse and an open atrium design. The visual matrices, orthographic profiles, and in-world views provide separate evidence about function, progression and contact.

The four-angle mask comparison flagged 4,164 baseline variant pairs and 1,181 redesign pairs at 0.85 overlap or above. Adjacent-stage flags fell from 1,484 to 1,372. The number of elements with a flagged nearest sibling fell from 107 to 63. The mask flags guide review of recognizable architectural profiles and small working details. [Nearest sibling comparisons](comparisons/nearest.md)

## Runtime

The construction planner produced a 776-placement test island containing every changed ID and every saved variant, with a mixture of all five levels and four rotations. Separate fixtures exercise actual coast, water and sculpted terrain, including berth clearances, pile contact, bridge port grades and a hammock on sloping land. Browser tests used existing guest save records and reloaded the worlds through the usual game entry point.

The game renders edited landscapes from saved terrain. The art path removes automatic quay panels beside the custom harbor assets, keeps route-facing details and retains supported landings. Reduced motion parks articulated parts, steadies navigation indicators and holds redesigned floating assets at resting height.

## Release checks

The local release checks passed TypeScript lint, all 1,090 tests, and the production build. The offline manifests were checked against the actual file bytes, including all 194 regenerated sheets and 194 Build menu thumbnails. The [Game checks workflow](../../../.github/workflows/game-checks.yml) runs lint, tests and build on the PR and on main. The Cloudflare release uses the Worker version tagged with the exact merged source commit. The previous active version provides rollback.
