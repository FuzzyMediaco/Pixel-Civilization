# Pixel Civilization element art standard

This standard applies to new elements and art remodels. The reference baseline is `9e860441100eabc7db4c044228bdca47d9f8cd94`. See the [overhaul status](README.md) for implementation and release evidence.

## 1. Creative direction: playable miniature architecture

Every tile should feel like an individually designed, collectible voxel miniature that communicates its purpose, reads clearly from the normal game camera, rewards zooming in, and becomes more exciting as it upgrades. Keep the existing voxel identity and the approved game interface. Do not restyle unrelated UI. A spectacular element does not need to be tall, crowded or colorful: a well-sculpted quiet tree, mooring buoy or rocky outcrop should be as carefully considered as a skyscraper. The artistic vocabulary comes from the strongest older game models, not a new generic art style.

### Verified benchmark models

Inspected actual pinned `public/handbook/catalog/thumbs/*.webp` images (representative thumbnails; not all levels/variants rendered in this review), current design variant definitions and the repository's art brief/handoff.

| Benchmark (canonical ID) | Existing strengths | Design rule to transfer |
|---|---|---|
| Cheesesteak Spot (`cheesesteak_restaurants`) | Walk-in sculpted sandwich, bread/filling layers and a readable entrance. The art brief calls it the benchmark. | Start with a memorable mass, not a building box with a sign. |
| Shoe Store (`shoe_stores`) | Giant red sneaker with layered sole, laces and visible street-scale entrance. The four registered ideas are sneaker, shoebox stack, stiletto and cowboy boot. | Variants are separate architecture concepts, not palette choices. |
| Pixel Arcade (`retro_arcade`) | Sculpted controller; controls read at thumbnail size. Registered controller, cabinet, original pixel character and pinball forms. | Put the signature in the silhouette and use original, unlicensed art. |
| Artisan Bakery (`artisan_bakery`) | Sliced-loaf building, golden baked surface and shopfront; loaf, cake, sandwich and cupcake variants. | Form and function work together; every variant has its own story. |
| Chrome Diner (`retro_diner`) | Streamliner volumes, strong retro sign, chrome bands and cars. | Use purposeful contrasting materials and identifiable movement. |
| Public Library (`public_library`) | Stacked books with colored spines, stairs, open terraces and greenery; open folio/bookend/storybook alternate forms. | Let a recognizable object or structural motif become the building. |
| Penthouse Tower (`penthouse_tower`) | Articulated terraces, changing floor profiles, strong rooftop cap. | Make skyline geometry legible from above and from the street. |
| Mixed-Use Midrise (`mixed_use_midrise`) | Planted stepped facade with a distinctive cascading roofline. | Build negative space and real terraces into the mass. |
| Courtyard Villa (`courtyard_villa`) | A landscape composition of rooms, gardens, paths and courtyards rather than a repeated box. | A lot is a place with circulation and usable outdoor space, not a display stand. |
| Spaceport (`spaceport`) | Rocket, gantry, equipment and service structures communicate operations; dramatic vertical silhouette. | Show the mechanism that makes the element work. |
| Grand Harbor Lighthouse (`colossus_lighthouse`) | Freestanding red-and-white tower and rotating beacon. The Dec 1 change removed pads and cottage/outbuildings. | Ground or water contact is part of the design; avoid decorative bases. |

The best existing models use `sculpt` (shell rasterization), `spinner`, detailed signs and working parts instead of treating `box` as the whole design. Boxes remain excellent primitives when used as components of an original shape.

## 2. Permanent element creation parameters

Calibrate these acceptance targets against actual benchmark renders.

| Parameter | Required design behavior | Review gate |
|---|---|---|
| One iconic idea | Define an element-specific visual hook in one sentence before coding. | Reviewer recognizes the category/function from the hook and unlabeled model. |
| Massing | Specify dominant silhouette, plan shape, height profile, negative space and roof/crown or upper structure. | Orthographic front/side/top and normal camera captures read distinctly. |
| Visual variants | Four independent structural ideas for each ordinary element, unless `styleCount(id)` says otherwise. Preserve numeric variant indices. | Every pair differs in at least two meaningful structural dimensions where appropriate: massing, plan, crown, roof, orientation of actual components, voids, or operating structure. Color and rotation alone do not qualify. |
| Levels | Each level has a concrete, recognizable new construction, ecological growth milestone or operating component. | L1 is already identifiable; L2–L5 are not merely resizes, recolors or extra identical windows. Actual existing max level governs exceptions. |
| Silhouette | Strong first read before material detail; avoid same generic gable, slab, cylinder or row generator for unrelated elements. | Test silhouettes and grayscale at 64/96/128 px and actual Build-menu size. Compare within element and against nearest neighboring catalog entries. |
| Secondary form | Add clear layers, articulation, structure or biological detail. | Zoomed inspection shows functional construction and coherent proportions. |
| Material | Use intentional material palettes with visually distinct roles and contrast; retain voxel shading. | Grayscale preserves form; palette is not the only distinguisher. |
| Animation | Add purposeful, quiet motion where supported: rotor, wheel, water, foliage, sail, crane, animals, visible operations. | Real part motion inspected in normal and reduced motion; no fake simulation or excessive animation. |
| Placement | Use canonical footprints, level spans, rotation, selection anchors and terrain/water placement domains. | No clipped details, stray unsupported voxels, obstructed routes or false supports. |
| Context | Differentiate purpose: boats show hull/rig, farm shows crop/process, home shows its architecture, monument shows signature. | A sibling comparison makes it obvious which element is which. |
| Real-world references | Identify defining massing and materials, use original voxel interpretation from legally usable references. | Verify real named buildings and named temple variants against reference photos; preserve recognizability, label imaginative historical reconstruction. |
| Performance | Preserve shell-efficient meshes, instancing, renderer batching, stable pivots and caching. | Measure voxel/face counts, memory, thumbnail throughput and busy-city frame times. Start from existing roughly 20k L5 voxel guidance when appropriate, but use measured category-specific budgets and exceptions. |
| Accessibility | Do not depend on color alone; motion can be reduced, still pose is recognizable. | Grayscale, normal game zoom and reduced-motion checks. |

### No useless platforms — non-negotiable

- Delete decorative square/rectangular display plinths, beige slabs, floating islands of dirt, generic lot-wide foundations, and fake landscaping bases. A model must sit on the actual world terrain or actual water. A hidden picking collider or placement ghost is not visible scenery.
- Land buildings begin at their actual ground contact. Use local stairs, footings, structural foundation walls, entry paths, planting and retaining walls **only where they serve the actual building**. A real monument's architectural podium or stairs may remain if integral to the recognizable structure, not a generic pad under the lot. Real-world plaza surfaces should use the game's terrain/surface tools or localized approach, not a giant display slab.
- Plants, stones, farm plots, camps, groves and natural landmarks follow ground; leave terrain visible between objects. No rectangular grass, sand or concrete board just to make thumbnails look neat. Use existing terrain fitting safely; do not mutate ground unexpectedly during a visual-only upgrade.
- Boats float with visible hulls at the actual waterline; buoys float separately. Bridges need functional spans and abutments, docks need deck and piles/floats, stilt homes need legs, aquaculture needs rafts/cages, stargazing decks may need their actual deck. These are the object itself, not decorative bases. Keep open water visible between structural members.
- Inspect the model in the live renderer on flat land, real coast, slope and water where its placement domain permits. Verify the same geometry in the gallery and Build thumbnails. No artificial platform can hide contact problems. If an approved older model uses a useless pad, separately flag it; do not change unrelated legacy art without scope approval.

## 3. Variant and level construction rules

Create a design card with the following fields before new element creation: canonical ID; actual category/domain/footprint and level-span list; key references; iconic hook; front/side/top massing; four indexed variants (or actual count); each level's new structural/functional beat; material roles; moving parts/pivots; attachment and terrain contact; details at game zoom and close zoom; era behavior; performance budget; risk checks; and review screenshots.

A variant is a complete architecture family. Each of the five progression beats must be realized in that family's own form. Do not build V1 and add a different material table for V2–V4. For example a library in a book-stack form grows through more interlocked books, an open-folio form grows through broadening and layering open pages, and a bookend form grows through increasingly expressive bookend structures. If a milestone is physically incompatible with a variant, adapt the milestone to an equivalent recognizable construction while preserving the variant's identity and footprint; document the cell-specific decision rather than falling back to another model.

L1 = immediately recognizable small object; L2 = first meaningful improvement; L3 = new structure or visibly more developed function; L4 = ambitious articulated form; L5 = definitive fully developed form. Natural scenery, buoys, and small furniture use meaningful maturation/detail instead of implausible megastructures. The real building identity should already exist at L1; scale and detail grow toward it, rather than morphing it into an unrelated building. No new stats are implied by the art.

Real named buildings have a special requirement: preserve the landmark's defining geometry in every variant. Distinguish variants by meaningful changes in architectural expression, facade depth, actual approach, context, cutaway (only when explicitly labeled), and characteristic detail, never by inventing an unrelated building with the same name. These are game interpretations, not survey-accurate replicas. The 40 temple variant names already exist; use separate photo-derived geometry for each actual named building, with no substitution of different temples or fictitious features. Sacred places should be respectful, without cartoon gimmicks. Biblical and Book of Mormon sites with uncertain physical appearance are imaginative, labeled interpretations. No depictions of real-world tragedies as visual entertainment.

## 4. Era style guardrails

Original is the anchor. Extend the newly approved geometry to all supported era appearances (check actual resolver and availability; do not assume identical style coverage). Preserve each element's recognizable function, footprint and variant identity. Do not allow generic period architecture to overwrite custom massing. For real named landmarks, prioritize identifying architecture; use period-inspired surroundings/material/detail only where compatible, or preserve the historical model when the era resolver intentionally does so. Never relabel a named temple or landmark as a different building.

| Era ID | Structural direction, not a reskin |
|---|---|
| `ancient-china` | Courtyard axes, timber framing, upturned layered eaves, stepped bridges, distinctive garden gates and river craft. Preserve agricultural/boat function. |
| `ancient-egypt` | Battered walls, pylon gates, shaded courts, mudbrick, stepped terraces, reed/shaduf/water details where appropriate. Avoid making every building a pyramid. |
| `rome-aqueduct` | Arches, vaulted bays, atria, civic colonnades and water engineering; retain the working geometry of aqueducts and crossings. |
| `ancient-greece` | Terraced approaches, open stoas, proportioned colonnades, tiled roofs and courts; not every element a temple. |
| `medieval-europe` | Stacked timber/stone, steep asymmetrical roofs, narrow streets, guild courts, working mills and towers. |
| `renaissance-italy` | Loggias, layered palace facades, sculptural domes where warranted, canals and refined bridges, distinct urban courts. |
| `world-war-ii` | Period home-front/industrial architecture, working hangars, utility yards and transport. Use neutral historic context, no extremist emblems. |
| `art-deco` | Vertical ribs, sculpted setbacks, streamlining, layered crowns and geometric ornament. |
| `future-3027` | Suspended volumes, articulated structural cores, transparent layers, sky gardens and functional energy/transport details. Avoid uniformly glowing boxes. |
| `post-apocalyptic` | Reclaimed structures, patchwork supports, adaptive shelters, salvage gardens and repaired infrastructure; keep functional identity. |

Do not add new era names, variant indices or mechanics during art-only work. Recompute real coverage using the current registry and `styleCount`/`getMaxElementLevel`. For the 194 in scope, 3,880 Original cells; if all are available in all eleven styles, nominal total is 42,680. The latter is a planning upper-scope cross-product, not verified runtime coverage.

## 5. Acceptance rubric and measurable quality gates

Rate actual renders of each element and its nearest sibling pair on a 100-point rubric. An independent reviewer scores the models.

| Metric | Weight |
|---|---:|
| Recognizable purpose / reference resemblance | 20 |
| Distinct silhouette and meaningful massing | 20 |
| Four structurally distinct variants | 15 |
| Five visibly rewarding progression stages | 15 |
| Ground/water fit and zero useless platform | 15 |
| Material craft, close-up details, purposeful motion | 10 |
| Voxel consistency and measured performance | 5 |

A passing element earns at least 85/100, with every category at or above 60% of its weight and zero hard blockers. Hard blockers: generic platform, wrong named landmark/temple, two materially indistinguishable variants, broken placement/collision/picking, erased save compatibility, empty/placeholder model, invalid animation or harmful performance regression. Existing exact-signature tests are necessary, not sufficient.

1. Generate label-free normal-game-camera thumbnails at 64/96/128 px, all four rotations where applicable, plus front/side/top orthographic and grayscale boards. Use actual runtime voxel output (not concept images). Exclude terrain/decorative ground from object silhouettes and normalize scale/camera; compare meaningful occupied shapes. Start with silhouette IoU >0.85 as a **review flag only**, calibrate against strong existing assets, combine with depth/profile and structural-feature comparison. Do not auto-pass based on hash differences; do not auto-fail an intentionally faithful named landmark solely by similarity.
2. Compare four variants at every level, adjacent levels in every variant, and closest other elements in the same family. A simple color/rotation difference cannot pass. Review cards with hidden labels; target at least 90% category/function recognition across representative blind comparisons, with confusions investigated. This is a proposed acceptance target, not measured results.
3. Inspect life-sized world placement, silhouettes at near/far zoom, clipping, world grid, terrain and water contact, all rotations and relevant navigation/picking behavior. Ensure articulated moving parts are not clipped and are safe under reduced motion.
4. Capture before/after boards for each changed element and each level/variant. Regenerate Handbook and Design Atlas from the actual render path; confirm Build menu uses updated thumbnails and no stale cache. Validate saved old numeric level and variant selections without migration loss.
5. Run `npm run lint`, `npm test`, `npm run build` and the existing Game checks CI. Use the actual gallery and performance scripts from the current source; read their help before invocation. Check representative large cities against baseline FPS, CPU, memory and draw-call/voxel budgets; no unapproved regressions.
6. Independent visual QA must include all Original cells, era coverage based on actual availability, representative real game worlds, before/after nearest sibling boards, and a defect list. Fix every hard blocker; do not weaken tests, substitute pre-rendered art, or inflate variation with trivial voxel changes.

## 6. Implementation and release

1. Pin latest main, audit current `AGENTS.md`, `docs/STYLE-GUIDE.md`, `docs/redesign/ART-BRIEF.md`, `docs/redesign/PROGRESS.md`, current handoff, relevant architecture documentation, active branches, registry and era override logic. PR #111 already reworked the 52 nature assets and 45 Safety assets; use its latest code, not an old pre-#111 model. Existing Safety assets are not part of the 194 new-ID catalog; if review reveals comparable failures there, record a separate scoped list for owner review.
2. Inventory every ID, level, variant, footprint and placement domain from source. Compare current deployed revision to repo and screenshot evidence. Freeze strongest existing benchmark art. Make baseline renders and a coverage manifest. Recompute the scope if more new IDs appeared after the pinned commit.
3. Replace generic high-level builders and palette-only style switches with per-element or genuinely distinct archetype-specific massing functions. Shared primitive tools are desirable; shared final forms are not. Store semantic design plans in a versioned manifest. Avoid one huge conditional function by grouping coherent families, registering explicit IDs and preserving override precedence.
4. Build in logical internal work packages: establish no-platform contact and renderer tests; pilot high-risk 8 assets (Earth-Berm House, Side-Court Walk-Ups, Sail Loft, Water Taxi Jetty, Sydney Opera House, San Diego Temple, Tea Terrace Farm, A-Frame Cabin); then housing, farms, vessels, lights/harbor, wonders/skyline, faith, outdoors; resolve era compatibility; regenerate assets. Pilot is a test of the design standard, not a partial final release.
5. Keep IDs, numeric variant indices, level caps, costs, unlock stages, population/jobs/services, collision/route/picking anchors, save formats, existing terrain edits and all other game behavior. Rename variant display labels only where names are generic and safe; preserve existing named temple labels and sensible vessel names unless explicitly agreed. Do not change actual vessel navigation dimensions or route clearances just to make art dramatic. For visually inconsistent geometry, adapt art to the authoritative simulation envelope.
6. Use `scripts/gallery-server.sh`, `scripts/shoot-gallery.mjs`, current `scripts/review/redesign-board.mjs` and `near-silhouette.mjs` if present and compatible, plus appropriate gallery/render tests. Render all affected combinations, then `ATLAS_IDS=<ids> node --import tsx scripts/render-handbook.mjs` as documented. Verify both old and new saved worlds. Do not change unrelated game UI, stores, billing, entitlements, native releases or multiplayer.
7. Review PRs with actual renders and regression evidence. Planning authorization is not implementation/merge/deploy authorization. Once owner authorizes implementation/release, follow repository gates, ensure no unfinished replacement is exposed, verify live production and keep rollback available. Keep handoff and design standard current.

## 7. Source and research notes

- Pinned main: https://github.com/FuzzyMediaco/Pixel-Civilization/tree/9e860441100eabc7db4c044228bdca47d9f8cd94
- PR #110 (142 elements): https://github.com/FuzzyMediaco/Pixel-Civilization/pull/110
- PR #107 (52 outdoor elements): https://github.com/FuzzyMediaco/Pixel-Civilization/pull/107
- PR #111 (later nature and Safety art pass): https://github.com/FuzzyMediaco/Pixel-Civilization/pull/111
- PR #33 and #34 older benchmarks: https://github.com/FuzzyMediaco/Pixel-Civilization/pull/33 and https://github.com/FuzzyMediaco/Pixel-Civilization/pull/34
- Pinned art brief and implementation handoff: `docs/redesign/ART-BRIEF.md`, `docs/handoff/CODEX-HANDOFF-2026-11-27.md`, `docs/redesign/PROGRESS.md`, `AGENTS.md`, `docs/STYLE-GUIDE.md`. The Nov 27 handoff includes historical work that has since merged; use current source/PRs rather than treating it as current state.
- Exact inventory: `src/game/islandExpansionData.ts`, `src/game/islandExpansionCatalog.ts`, `src/game/outdoorCatalog.ts`, `src/game/catalog.ts`, `src/game/designStyles.json`.
- Current builders: `src/game/designs/islandExpansion.ts`, `islandExpansionSettlements.ts`, `islandExpansionLandmarks.ts`, `islandExpansionFarms.ts`, `islandExpansionMaritime.ts`, `outdoorModels.ts`; older sculpted forms in `commerceKit.ts`, `commerceIcons.ts`, `commerceArcade.ts`, `commerceFood.ts`, `publicLibrary.ts`.
- Actual reviewed thumbnails: `public/handbook/catalog/thumbs/` for the 11 benchmarks and representative newer elements `earth_berm_house`, `river_stilt_house`, `sydney_opera_house`, `sail_loft`, `water_taxi_jetty`, `san_diego_temple`. User's ten supplied screenshots support the weak-family diagnosis. Not every new model/level/variant was independently rendered in this planning session; scope includes the entire two verified addition cohorts to prevent omissions.
- Named temple reference index: https://www.churchofjesuschrist.org/temples/photo-gallery?lang=eng ; temple names/architecture cues in the catalog are design directions pending individual photo verification before modeling, not a completed accuracy audit of all 40 actual temples.
- Centre Pompidou architecture: https://www.centrepompidou.fr/en/centre-pompidou-is-transforming-itself/an-iconic-architecture (external building systems and escalator circulation). For each named building, use the primary architect/owner or credible architectural source before implementation; original voxel geometry only. Ancient-wonder/sacred-site interpretations need explicit uncertainty and respectful treatment. No proprietary models or photo assets are authorized for copying.
