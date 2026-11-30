# Sculpt rebuild: handoff for review and finishing

**Branch:** `sculpt-engine-rebuild` · **Base:** `main` at `b4fcdd5` (#84) · **Status:** PR open, not merged.

The work stopped at the owner's request before every loose end was tied off. Lint, all 728 tests and the build
pass, but this needs a second pair of eyes and a test on a real phone before it ships. Section 5 lists what
is left.

Results page (12 picture landforms, 10 before/after pairs): https://claude.ai/artifact/8VJ5dnHeMSPst73Y5awGwx

## 1. Why this exists

The live sculpting shipped in #83 was tested through its API on a flat fixture, not with real touches. Driven
the way a player uses it (phone screen, real touch events, the real Sculpt bar), it failed all ten test
formations:

| Test | What the old tool gave |
| --- | --- |
| Hold Raise for 3 s | A 1 m bump (it added a fixed amount per frame, so slow frames meant almost nothing) |
| One tap of Mountain | A green mound: no rock, no peak |
| Drag Mountain | A 0.75 m welt (shapes piled up per frame, so the result depended on drag speed) |
| Valley | A sand trench (anything near sea level turned to sand) |
| Raise then Flatten, Raise then Terrace | A ring wall; a clay disc |
| Lake | A diamond of water with dry corners (see 3.5) |

It was also slow: one dab plus redraw took 18.6 ms with the M brush and 138 ms with XL on the test machine,
before any GPU work, and the whole App re-rendered on every dab.

## 2. What changed

The Sculpt bar looks and works the same. One tool was added (Arch) and the Shapes and Water drawers now wrap
onto two rows so every tool is on screen at 360 px.

| File | Change |
| --- | --- |
| `src/game/sculptEngine.ts` (new, replaces `brushEngine.ts`) | `SculptSession`: one per gesture. Keeps exact heights for the tiles the brush reaches in flat arrays. Nothing in `GameState` changes until the finger lifts. |
| `src/game/terrainMesh.ts` (new) | Fast tile mesher on typed arrays. Tops carry the slope of the land as their normal. Draws rock strata and rock spans. |
| `src/game/terrain.ts` | `beginSculpt`, `sculptCost`, `commitSculpt` replace `beginSculptGesture` / `sculptDab` / `endSculptGesture`. Water settling fix (3.5). |
| `src/game/voxelTerrain.ts` | `readTileColumns` (cached whole-tile read). Two optional column fields (3.4). |
| `src/game/engineeringView.ts` | Saved ground is drawn with the new mesher. `previewSculpt` / `endSculptPreview` draw a gesture straight from its arrays. |
| `src/game/worldRenderer.ts` | Dabs run once per frame with real elapsed time. Touch delay and cancel (3.3). |
| `src/App.tsx` | Start/dab/end handlers hold a `SculptSession`; one `commitState` per gesture. The bar re-renders only when the price changes. |
| `tests/liveSculpt.test.ts` | Rewritten: 25 cases. |
| `scripts/sculpt-check/` | The real-app checks used below. |

## 3. How it works, and the decisions to check

### 3.1 Two kinds of brush

- **Flow brushes** (Raise, Lower, Smooth, Flatten) act like an airbrush driven by real time (`dt`), so frame
  rate does not change the result. Raised ground settles to a 33° slope (`SOIL_REPOSE`), checked in 16
  directions so mounds come out round, then is lightly rounded.
- **Shape and water brushes** act like a stencil. Each column remembers how close the finger came (`cov`,
  0 at the rim to 1 under the finger) and the shape is a pure function of that and the height at gesture
  start. A tap gives the whole shape; a drag gives the same shape along the path at any speed; crossing the
  same ground twice in one gesture adds nothing. A new gesture stacks on top of the last.

### 3.2 Things a reviewer may not expect

- **Hill on painted sand makes dunes.** The dune pattern is fixed to the map so adjacent strokes join up.
- **A river follows the land downhill.** Its level is the lower of the gesture's level and the local ground
  minus 0.25 m. Water tools may now sit below sea level (a river on a canyon floor).
- **Cliff** keeps the original surface on its flat top and bands the face. Use it for plateaus and sea cliffs.
- **Coast** shelves from the new land down to the existing sea floor, with sand below ground level.
- **Ground beside a locked tile** (building, road, bridge, aqueduct, map edge) keeps its height; the change
  eases in at 0.4 m per column (`guardLocked`).
- **Heights are capped** so the result stays inside −12…24 m: mountain 21 m, canyon 9 m, cliff 14 m.

### 3.3 Touch handling

- A touch waits 90 ms, or until it moves 6 px, before it sculpts. A second finger in that window means pan
  or zoom and nothing is sculpted.
- A second finger within 350 ms of the stroke starting cancels the stroke with no change.
- A tap shorter than 90 ms still sculpts on release.

### 3.4 Two additive save fields — please confirm these are acceptable

`VoxelColumn` gained two optional fields. Old saves load unchanged; an older client ignores them.

- `o?: [underside, top]` — rock held above the ground (natural arches). `y` is still the ground, so placement,
  roads and water see the ground under the span.
- `s?: 1` — layered rock: exposed sides are drawn as horizontal bands.

The classic stroke engine (`computeVoxelStrokeEdits`, used by the 2D map fallback) drops both fields on any
column it rewrites.

### 3.5 Change to water settling — affects classic strokes too

`accountCoastalWater` and `fillExcavations` used to dry every column of a pool tile whose *average* ground was
above the water level, which cut tile-shaped holes in ponds and rivers. Now:

- such a shore tile keeps water in its columns that lie below the pool level
  (`syncVoxelPatchWaterFromCell` takes an optional `pool`);
- a flowing river tile (`freshReach`, not impounded) keeps the per-column levels the brush gave it.

Cell-level values (`depth`, `water`, `waterLevel`) are computed exactly as before. `tests/engineering.test.ts`
passes unchanged.

### 3.6 Progression — needs the owner's OK

Arch is a new tool gated at **Stage 12** in `TOOL_STAGES`, the same tier as Mountain and Canyon. No existing
stage, cost or price changed. Sculpting still costs `3 + 2·depth` per changed tile outside God mode.

## 4. What was verified

All in headless Chromium with software GL, at 390×844 with real touch events through CDP unless noted.

| Check | Result |
| --- | --- |
| `npm run lint`, `npm test`, `npm run build` | Pass. 728 tests. |
| 10 formations, old build vs new | All ten wrong before; all ten right after (results page). |
| 12 landforms from the owner's picture | All built. Canyon has a visible flaw (5.1). |
| `robust.mjs`, 17 checks | 17/17: two-finger pan sculpts nothing; a late pinch leaves no mark; tap, hold, Undo, Redo; every drawer tool on screen; Real mode Stage 1 works, costs money and names the unlock stage; mouse drag at 1280×800; no page errors. |
| One dab plus redraw, no GPU (before → after) | S 10.5 → 3.4 ms · M 18.6 → 3.3 ms · L 53.1 → 6.2 ms · XL 137.9 → 15.8 ms |

To rerun (the scripts were copied from a scratch folder with their paths changed and **have not been re-run
from this location**):

```
bash scripts/sculpt-check/testbuild.sh 4303
node scripts/sculpt-check/robust.mjs 4303
node scripts/sculpt-check/pics.mjs 4303 pics        # screenshots in .sculpt-check/pics
node scripts/sculpt-check/forms.mjs 4303 after      # screenshots in .sculpt-check/after
```

For the "before" pictures, check out `b4fcdd5`, run `testbuild.sh 4304`, then `forms.mjs 4304 before`.

## 5. What is left

### 5.1 Known defects

1. **River on a canyon floor leaves a thin standing wall of earth** where the river's edge meets the canyon
   side (`.sculpt-check/pics/06-canyon.png`, also on the results page). Likely cause: the river level comes
   from a blur of the start heights (`water()` in `sculptEngine.ts`), which is higher next to the wall.
   Not investigated.
2. **Dead code:** `.ui-sb-mini` rules in `ui.css`; `mergeRecentInfrastructureEdits` in `terrain.ts`; possibly
   unused imports in `engineeringView.ts` (`earthAlt`, `terraceSandColor`, `sampleVoxelColumn`).

### 5.2 Not tested

1. **A real phone.** Nothing here ran on a device or with a real GPU. Check that it holds 60 fps with M and
   stays usable with XL, and that the 90 ms touch delay feels right.
2. **A large city.** `recomputeConnectivityAndMetrics` runs once at the end of every stroke; its cost was only
   measured on an empty island (0.2 ms).
3. **Saves.** No save/load round trip was run on a city containing arches or strata, and cloud sync and
   world export/import were not exercised with the new fields.
4. **Tiles saved at tile resolution** (a `cell` with no voxel patch). During a gesture the old coarse ground
   may show through the preview until the finger lifts. `commitSculpt` writes all 256 columns for such a tile.
5. **The 2D map fallback** still uses the classic engine and its Apply step. Unchanged, not re-tested.
6. **Quick ring** land tools now call the new session; exercised only by typecheck.
7. **Trees and other passive nature** on sculpted tiles move to the new height only when the finger lifts.

### 5.3 Not done

- Tutorial and handbook copy do not mention Arch or dunes.
- No trees, cactus or palms were placed in the picture scenes; the pictures show land shape only.
- Brush sizes are unchanged. At the default zoom XL (32 m) is wider than a phone screen.

## 6. Review checklist

- [ ] Rerun section 4 and compare with the results page.
- [ ] Fix or accept 5.1 item 1.
- [ ] Sculpt on a real phone: Raise hold, Mountain tap and drag, River, Arch drag, two-finger pan mid-edit.
- [ ] Save, reload and export a city with an arch and a canyon.
- [ ] Confirm 3.4 (save fields), 3.5 (water settling) and 3.6 (Arch at Stage 12) with the owner.
- [ ] Merge only when "Game checks" is green.
