# Progress log — illustrated catalog + UI consistency run

## Deploy policy (set at kickoff from his Nov 25 request to deploy it live)
- Ship in coherent, reviewable slices (e.g. "Original library + civic five", "Egypt pack", "Store/paid UI").
- Each slice: branch → PR → lint/test/build green → before/after screenshots attached to the PR →
  art/near-silhouette checks pass → squash-merge to `main` so it reaches pixelcivilization.app.
- Never merge on red. Never merge a slice that breaks saves, IDs, footprints, costs or purchases.
- Do not cut native store releases (iOS/Android/Windows) or change store listings; leave those for Brigham.
- Note each merge (PR link, commit, what changed) below.

## Checklist
### Part A — catalog
- [x] A1 [Inventory worklist](worklist/INDEX.md) of all playable combinations (brief step 1), committed under docs/redesign/
- [ ] A2 Difficult neighborhood saved layout + Original library 5×4 matrix + per-era library & working street
- [ ] A3 Shared art boundary implemented (voxelArchitect / designs / periodArchitecture / periodArtCatalog / packs / romePilot)
- [ ] A4 Civic five distinct in all 11 styles
- [ ] A5 Remaining catalog, category by category (track each of the 13 categories × 11 styles)
- [ ] A6 Names, growth text, aliases, icons, Details, Atlas, Handbook, baked sheets regenerated
- [ ] A7 Before/after city boards at phone play zoom, grayscale, silhouette, close detail
- [ ] A8 Full verification + coverage totals + links

### Part B — UI
- [ ] B1 Screenshot inventory of every UI surface (phone + desktop)
- [ ] B2 STYLE-GUIDE.md + shared tokens/components
- [ ] B3 Sculpt UI brought into line
- [ ] B4 Store / paid surfaces / Library brought into line
- [ ] B5 All other outlier menus/pages fixed, before/after captured

## Run log
(Each run appends: date/time MT, what was done, PRs, where it stopped, what's next, anything needing Brigham.)

- 2026-11-25 22:05 MT — Kickoff setup only. Brief and plan committed; no implementation yet. First work run: Fri Nov 27, 1:01 AM MT.
- 2026-11-27 01:01 and 06:01 MT: both scheduled runs stopped immediately (usage limit). No work done.
- 2026-11-27 08:33–09:15 MT (interactive session, Brigham present): Brigham reprioritised to commercial
  first and added Part C (see README). Done:
  - PR #33 `feat/commercial-overhaul`: Shoe Store, Pixel Arcade Hall, Artisan Bakery, Classic Chrome
    Diner, Grand Cinema Theater, Late-Night Jazz Club and Boutique Hotel rebuilt as giant-object
    landmarks (4 ideas × 5 levels each, Original style). Handbook regenerated. Lint, 619/619 tests and
    build all green. Before/after: docs/review/commercial-overhaul/before-after-lv5.webp
  - Library work parked on branch `wip/library-books` (src/game/designs/bookKit.ts: book, leaf,
    openProfile, niche, ribbon, pencil, paperTree, paperHouse). The 4×5 library plan is in this
    session's notes: A Stacked Hardbacks, B Open Folio, C Bookend Alley, D Pop-up Storybook.
  - NEXT: the remaining 29 commerce elements → government/civic (Part C.2) → military silos and drone
    swarms (C.3) → iconic progressive bridges (C.4) → library + civic five (A) → UI/style guide (B).
  - PR #33 merged to main (73973b3). PR #34 (coffee_roastery, bowling_alley, flower_shop, night_market,
    art_gallery) merged too. Builders: src/game/designs/commerceMore.ts. Commerce done: 12 of 36.
    NEXT commerce, in this order: indie_bookstore, neighborhood_pharmacy, seafood_pier (coastal, check
    the water domain), auto_dealership, furniture_showroom, coworking_loft, tech_startup_hub,
    department_store, hardware_store, then the older commerce.ts set (businesses, grocery_store, shops,
    blacksmiths, restaurants, clothing_stores, thrift_stores, bars, gas_stations, atms, buildings, banks,
    malls, data_centers). After each batch: update designStyles.json and the expansion styleNames, run
    ATLAS_IDS=... render-handbook, then lint/test/build, PR, merge when green.
- 2026-11-27 13:45 MT: Claude handed off to Codex at Brigham's request. All Claude scheduled runs are off.
  Start at docs/handoff/CODEX-HANDOFF-2026-11-27.md (the prompt is in docs/handoff/CODEX-PROMPT.md).
  Unmerged: redesign/slice-1-civic-five (full library), redesign/slice-1b-civic-eras (civic-four stubs).

- 2026-11-27 13:54 MT — [PR #36](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/36) merged at `3357e09`. Original Public Library has four book-built designs at five levels. [Before/after](../review/civic-library/library-before-after.webp), [grayscale](../review/civic-library/library-grayscale.webp), and [silhouettes](../review/civic-library/library-silhouettes.webp). The library-only scan found zero close variants and zero flat upgrades. All 620 tests, type-check, production build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46066621867) passed. Next are the four Original civic services.
- 2026-11-27 14:02 MT — [PR #37](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/37) merged at `804293b`. The four Original civic services now have 80 new models. The [model comparisons](../review/civic-services/) and [phone neighborhood](../review/civic-neighborhood/) cover individual models and the five buildings together. The 100-model civic silhouette scan flagged zero look-alikes or flat upgrades. All 621 tests, lint, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46067458172) passed. The remaining Original commercial buildings are next.
- 2026-11-27 14:05 MT — [PR #38](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/38) merged at `af7dcf2`. The [model gallery](../review/gallery-coverage/) now captures all supported levels and eras, including eleven road levels. Corrected Egyptian captures expose the library’s four matching legacy variants for the era pass. Lint, 621 tests, production build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46067815762) passed.
- 2026-11-27 14:10 MT — [PR #39](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/39) merged at `2eed648`. Bookstore, pharmacy, seafood pier, motor and furniture showrooms gained 100 Original models. No silhouette flags across the batch and Public Library. [Before/after boards](../review/neighborhood-commerce/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46068409046) passed.
- 2026-11-27 14:13 MT — [PR #40](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/40) merged at `bc6a599`. Five commercial workplaces and markets gained 100 distinct Original models. The five-element comparison flagged no lookalikes, close variants or flat upgrades. [Before/after boards](../review/workplace-markets/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46068788941) passed.
- 2026-11-27 14:19 MT — [PR #41](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/41) merged at `0e56b8c`. Five Original high-street elements gained 100 models. After a lighting test flagged the first thatched bar, a new lantern and lighted storefront details were verified in the game’s day and night renders. [Before/after boards](../review/original-high-street/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46069450501) passed.
- 2026-11-27 14:22 MT — [PR #42](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/42) merged at `7033c7c`. The final seven Original commercial families received 140 models. All 36 commercial IDs now have their commissioned artwork or retained benchmark. A category-wide comparison identified a few more starter and cross-slot neighbors to refine before the government PRs. [Before/after boards](../review/commerce-streetfronts/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46069758940) passed.
- 2026-11-27 14:28 MT — [PR #43](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/43) merged at `799fb06`. Separated eight starter models across six retailers after comparing all 36 commercial entries. [Before/after boards](../review/commerce-entryways/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46070397860) passed.
- 2026-11-27 14:31 MT — [PR #44](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/44) merged at `f072a22`. Finished the 23-building Original commercial pass, with matched boards for five more families and an audit of all 36 commercial IDs. [Before/after boards](../review/commerce-neighbors/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46070714905) passed.
- 2026-11-27 — Reviewed the superseded [book-parts prototype at its original revision](https://github.com/FuzzyMediaco/Pixel-Civilization/commit/6bd33056462b1ed0347baa213760077ae2d66936). The shipped Public Library implements the shelves, paper figures, reading niches, open leaves and books directly. Retired the superseded prototype branch specified in the handoff.
- 2026-11-27 14:35 MT — [PR #45](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/45) merged at `4fb30aa`. Rebuilt seven government departments across 140 Original building models and verified all nine government authorities in the same geometry scan. [Before/after boards](../review/government-services/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46071249364) passed.
- 2026-11-27 14:40 MT — [PR #46](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/46) merged at `4593a5a`. Published the 322-ID starting inventory and all 73,656 selectable catalog presentations with a paired bank comparison, marked seasonal aliasing and per-variant art directions. [Before/after boards](../redesign/worklist/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46071689668) passed.
- 2026-11-27 14:43 MT — [PR #47](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/47) merged at `eb25ac2`. Added three new campuses, 60 Original models and 390-pixel city comparisons, taking the catalog to 325 IDs. [Before/after boards](../review/civic-administration/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46072020587) passed.
- 2026-11-27 14:48 MT — [PR #48](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/48) merged at `d8449f8`. Five public services gained 100 distinct Original presentations, including working fire halls, crisis liaison rooms and the White House grounds. [Before/after boards](../review/civic-neighbors/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46072520104) passed.
- 2026-11-27 14:52 MT — [PR #49](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/49) merged at `3256eb8`. Two new military buildings added 40 Original configurations, a live 26-frame attack and training exercise at both phone sizes, working hatches and a reduced-motion return-to-berth check. [Before/after boards](../review/military-exercise/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46073025748) passed.
- 2026-11-27 14:57 MT — [PR #50](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/50) merged at `728bb32`. Extended comparisons through each bridge’s eleven playable levels and added parked components and all A–D pairings to the review tools. [Before/after boards](../review/silhouette-coverage/). Local lint, tests, build and [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46073487645) passed.
- 2026-11-28 — Fixed the incomplete voxel title and loading screens for new, signed-in and returning players. Sign-in opens the island in place, tutorial progress follows the device profile, and offline and 2D map startup have verified paths. [PR #70](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/70) · [Phone comparison](../review/opening/phone-before-after.webp) · [Handoff](../../handoffs/2026-11-28-player-opening-and-sign-in.md)
- 2026-11-28 — The opening house holds its current build through viewport changes. The complete title and island fly apart into shaded voxels over the first playable frame. [Motion preview](../review/opening/voxel-exit-preview.webp) · [PR #71](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/71)
- 2026-11-28 — Expanded Courtyard Villa to ten levels and eight styles on up to 64 tiles. Each estate grows on its own terraces and contributes housing, jobs, garden harvest, public recreation, civic relief and happiness. [Before and after](../review/villa-estates/before-after.webp) · [All 80 models](../review/villa-estates/ten-levels-eight-styles.webp)
- 2026-11-27 15:02 MT — [PR #51](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/51) merged at `ed28699`. Joined Original bridge runs gained five voxel landmark families, distinct short-span tiers, and moving lift guardrails and weights. The comparison includes 210 placed elements in the playable harbor. [Before/after and QA](../review/bridge-runs/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46073870111) passed.
- 2026-11-27 15:04 MT — [PR #53](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/53) merged at `f8a6ef4`. Ancient Greece shipped 100 civic presentations with matched full-level, grayscale and silhouette boards. [Before/after and QA](../review/greek-civic-five/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074002818) passed.
- 2026-11-27 15:05 MT — [PR #55](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/55) merged at `4042636`. Ancient China shipped 100 civic presentations, including five service galleries and phone views of the same island. [Before/after and QA](../review/chinese-civic-courts/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074087382) passed.
- 2026-11-27 15:05 MT — [PR #52](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/52) merged at `7ab046b`. Ancient Egypt shipped 100 civic presentations with papyrus shades, relay yards, courts, office towers and cash reserves. [Before/after and QA](../review/ancient-egypt-civic-five/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074302666) passed.
- 2026-11-27 15:05 MT — [PR #56](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/56) merged at `5acfab1`. Medieval Europe shipped 100 civic presentations with individually fitted models and visible night and activity cues. [Before/after and QA](../review/medieval-europe-civic-five/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074104809) passed.
- 2026-11-27 15:05 MT — [PR #54](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/54) merged at `88103da`. Rome Aqueduct City shipped 100 civic presentations and three matching 390 × 844 views of the 245-placement island. [Before/after and QA](../review/rome-civic-five/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074377238) passed.
- 2026-11-27 15:06 MT — [PR #57](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/57) merged at `53af6e6`. Future 3027 shipped 100 civic presentations and matched same-camera street, district and overhead captures. [Before/after and QA](../review/future-civic/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074115367) passed.
- 2026-11-27 15:06 MT — [PR #59](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/59) merged at `49170b1`. Offline sheets now cover all 600 reviewed era civic presentations. The Build, Atlas and Handbook fallbacks retain real art through a failed optional download and Retry recovery. [Before/after and QA](../review/baked-era-fallback/). [Game checks](https://github.com/FuzzyMediaco/Pixel-Civilization/actions/runs/46074299833) passed.
- 2026-11-28 — Archived the November 27 checkpoint in the [visual overhaul handoff](../../handoffs/2026-11-27-visual-overhaul-stable-handoff.md). [PR #58](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/58)
- 2026-11-28 — [PR #75](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/75) reviewed all 755 Original invention pack configurations, added architectural detail and fixed playback, parcel fit, picking and reduced-motion behavior. All 31 designs animated and parked correctly in the live renderer. [Before/after boards and motion evidence](../review/invention-pack/).
- 2026-11-29 — Stone Bridge now joins both banks into a shared crossing with four masonry styles, eleven road levels, graded approaches and arch clearance for boats. [Before and after, 176 models and device checks](../review/stone-bridge/).
- 2026-11-29 — Fixed existing Stone Bridge runs on natural beaches. The game now recognizes dry sand marked as over water and builds shore ramps from existing end tiles. [Same saved crossing before and after](../review/stone-bridge/coast-before-after.webp).
- 2026-11-29 — Capped More at twelve actions, moved Handbook under Tutorial, nested app installation under Downloads, and enabled scroll-to-expand across the shared sheets. The placement exit now uses an X. [Before and after](../review/menu-scroll/).
- 2026-11-29 — Added Retry 3D to the fallback map and lower-memory recovery after WebGL startup failure or context loss. [Before and after and saved-city rehearsal](../review/graphics-recovery/).

- 2026-11-30 · #88 and #86 merged and published the approved menu redesign and 100-stage progression at `a3b554a`. Sculpt and Shared Islands have a separate release candidate. See [rollout verification](../review/approved-game-rollout.md).

- 2026-11-30 — Build uses three rows of direct category buttons on standard phones, opens tall enough for four full item rows, and opens focused Search from the header. [Phone before and after](../review/fixed-sheets/build-catalog-rows.webp).

- 2026-11-30 — All tile-based Build routes, including train tracks, now confirm the open tiles and skip conflicts anywhere in a stroke. Shared rooms use the same placement and undo rules. [Phone before and after](../review/forgiving-network-strokes/before-after.webp).

- 2026-11-30 — Bulk Select supports aqueduct tiles, with a shortcut from the aqueduct inspector. The Works catalog shows its seven direct tools. [Phone before and after](../review/bulk-aqueducts/before-after.webp).

- 2026-11-30 — Aqueducts can target individual sources and outlets from the map in the flow inspector and during route review. Existing channels can fit a downhill grade between chosen connections. [Phone before and after](../review/aqueduct-flow-controls/before-after.webp).

- 2026-12-01 — Aqueducts open a spiral quick menu at the selected segment. The center changes the scope, and the three-dot button opens a compact inspector. Quick edits cover connections, height, stone, level, extension, bulk selection, and removal. [Phone before and after](../review/aqueduct-quick-edit/before-after.webp).

- 2026-12-01 — Aqueduct spiral buttons use icons only. The style ring shows paid upgrade costs in its header. [Phone before and after](../review/aqueduct-icon-only/before-after.webp).

- 2026-12-01 — Idle plans seeded districts, fixes access and service gaps, upgrades working sites, and operates transit and aqueducts through its 100-stage progression. Follow and Pause live in the Idle dock. Works now opens Transit with Lines, Rail, and Harbor. The HUD shows the spendable treasury in Real and Survival, and island Undo covers construction, public works, aqueducts, and city controls. [Phone before and after](../review/idle-transit-undo/before-after.webp).

- 2026-12-01 — Sculpted rivers, canals, and lakes share the ocean’s blue palette, ripples, and lighting. Foam follows the banks, and coastal river steps meet the waterline on existing saves. [Phone before and after](../review/seamless-sculpt-water/before-after.webp).

- 2026-12-01 — Grand Harbor Lighthouse is a freestanding tower with a rotating beacon. The cottage, quay pads, and period outbuildings were removed from its model. [Before and after](../review/standalone-lighthouse/before-after.webp).

- 2026-12-01 — Draw paths and trails at 0.25 m resolution or brush a mix of planted species over the landscape. Small footbridges fit their approaches to the banks. Nature now includes 52 new items across plants, rock and woodland scenery, footbridges, cabins, and camping. Existing foliage and wetlands draw over the island terrain. [Phone before and after](../review/freehand-nature/before-after.webp).
- 2026-12-01 — Flattened the Nature catalog and added a matching Nature Brush tile in the top-right slot. City’s five tabs now fill their row. [Nature and City comparison](../review/nature-city-grid/before-after.webp).

- 2026-12-01 — Landform levels reshape the actual bed and banks. Legacy features can review a terrain fit in their details. Roadless parks, brush planting, and sculpted landscapes contribute to Parks & Leisure. [Phone terrain preview](../review/landform-growth/fit-terrain.webp).

- 2026-12-01 — Added 142 elements to the 100-stage catalog, bringing it to 551. Small homes and farms start at Stage 2, and Venetian Waterbus unlocks with Ferry Landing at Stage 34. The expansion adds jobs and community services, real ferry and riverside trips, and a Great Wall that joins on the terrain. [Catalog and stages](../review/island-expansion/catalog-stages.webp).

- 2026-12-01 — Reworked 52 Nature models and 45 Safety facilities across their saved levels and styles. Updated the illustrated Nature and Safety catalog, added structural era details, and seated Nature pieces on the actual ground and water. Active ferry routes now pick up added landings at the next port and share busy approaches. [Nature comparison](../review/nature-safety-art/nature.webp) · [Safety comparison](../review/nature-safety-art/safety.webp).

- 2026-12-01 — Great Wall steps match along sculpted cliffs and gain a masonry arch over a straight, narrow road. Select the joined wall in its details to upgrade, restyle, or demolish the run with the usual bulk controls. [Road arch and whole-run selection](../review/great-wall/road-crossing.webp).

- 2026-12-01 — Added Windows desktop preferences and save-on-quit handling to the existing WebView2 shell. The core Windows index keeps build thumbnails and defers large Handbook illustrations. Owner Dashboard consolidates existing grants, uploaded island support snapshots, audit activity, staff invitations, developer applications and signup attribution.

- 2026-12-02 — Indexed neighborhood effects, corrected rail estimate and render cache invalidation, protected unreadable islands against automatic replacement, and checked three Idle strategies through stage 100. [Engineering review, verification and rollback](../architecture/2026-12-02-implementation-and-verification.md).
