# Pixel Civilization interaction performance

## Scope

The comparison starts from main at #120 (`3ecde7d1`) and includes #119 (`9e860441`). The saved layouts are identical across runs. The 15-site town, 238-site developed island, 328-site city, 776-site redesign island and 5,000-site stress city cover different rendering and simulation workloads. The gesture driver uses trusted mouse and touchscreen events and verifies resulting state, view, or preview changes. The first visible response and completed edit are separate measurements.

## Causes and changes

- Selection and periodic simulation snapshots repeatedly entered the entire scene update, including string signatures for travel, parcel occupancy, previews and visual registries. Revisioned edit records now bound the work to changed sites and dependencies. The camera and selection overlay receive input separately.
- A startup trace on the 776-site island caught a slow automatic ferry calculation being replayed on the UI thread after the simulation worker's deadline. The queue now keeps healthy work on the worker. Route traversal reuses exact hull clearance and turning checks, and unchanged terrain keeps its navigation identity across ticks.
- Placement and selection also triggered synchronous reads of WebGL shader logs. One developed-island trace measured 897 ms for the placement task with 50 ms of renderer-thread CPU. The selection task measured 449 ms with 16 ms of CPU. Release rendering now avoids unconditional diagnostic reads and prepares common edit materials and their native uniform lookups before the opening overlay leaves.
- Voxel meshing workers transfer typed geometry and motion data. The renderer keeps the previous model until its replacement is ready, and shows the footprint of a new building during installation. Cache eviction respects live group and preview references. The reusable part of the cache is limited to 48 MiB.
- Terrain uses spatial chunks of the original triangles. Static parcel meshes can share compatible draws. Roads and rails keep separate draws to preserve their joined edges. Picking keeps original geometry and bridge and vessel pick behavior. Distant cosmetic motion updates at a lower cadence based on projected size.
- The final developed-island trace isolated a 191.7 ms sculpt frame with 128.1 ms on the renderer thread. The exact shore distance field was the largest named stack. Local shore jobs now transfer their result from a worker. The edited terrain stages its exact chunk meshes across frames and publishes them with the shore masks. An accepted brush preview stays visible through that handoff.
- The simulation and built-in player commands share an ordered worker queue where enabled. The device save worker uses incremental checkpoints and the existing storage, recovery and conflict behavior. Explicit saves adopt queued edits before they capture the island.

## Matched component measurements

| Workload | #120 | Updated |
| --- | ---: | ---: |
| Local style layout p95, 2,348 parcels | 39.45 ms | 0.016 ms |
| Single-move planning p95, 5,000 sites | 3.56 ms | 0.09 ms |
| First simulation tick including automatic ferry planning, 776 sites | 43.26 s | 6.31 s |
| Close fixed view triangles, 776 sites | 493,072 | 83,548 |
| Close fixed view triangles, 328 sites | 564,000 | 197,280 |
| Steady save checkpoint payload, 5,000 sites | 2.27 MB | 347 KB |

The ferry replay produced the same route hash for all 72 services through four ticks. The 776-site fixed-camera images matched baseline pixels, and all 1,680 ordered pick queries agreed. The guarded 328-site path also matched baseline pixels at a fixed 1050 × 690 drawing buffer. Independent fixture tests matched the voxel buffers, bounds, emitters and motion for original, era and custom designs, including modeled shoreline and road contact.

## Reproduce the measurements

Run `node --import tsx scripts/review/architecture-benchmark.mjs interaction <fixture-directory> town developed redesign stress` against matching production builds. Set `ARCH_ORIGINS` to label the builds. The runner supports cold and warm preloads, running and paused simulation, separate shadow controls and explicit software and hardware adapter selection. `ARCH_TRACE=first` records Chromium CPU stacks, GC, compositor activities and related measurements. The raw reports include frame distributions, worst values, draw calls, geometry, cache counters and the available presentation timestamps. The impact of recording a trace is reported separately from the repeated timings.

## Repeated Chromium software results

Three cold active runs per build on the same 776-site island used a 1050 × 690 viewport and default software shadows. The compared renderer build was `8afe0faf7338`. The median opening frame was 56.07 s on #120 and 4.60 s after the changes. Full scene settlement was 56.16 s and 25.56 s. The renderer adapted the drawing buffer from a typical ratio of 0.85 on #120 to 0.68 in the revised run. The UI stayed at the original viewport size.

| Gesture | #120 input to first drawn feedback p50 | Updated feedback p50 | #120 submitted frame p50 / p95 / p99 / max | Updated submitted frame p50 / p95 / p99 / max | Main-thread long tasks #120 → updated |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pan | 625 ms | 452 ms | 654 / 708 / 708 / 708 ms | 468 / 572 / 572 / 572 ms | 10 → 0 |
| Orbit | 656 ms | 483 ms | 476 / 679 / 679 / 679 ms | 349 / 499 / 499 / 499 ms | 11 → 1 |
| Wheel zoom | 832 ms | 543 ms | 414 / 464 / 464 / 464 ms | 303 / 309 / 309 / 309 ms | 3 → 0 |

Pan submitted a median 818,750 triangles on #120 and 435,764 in the revised build. The separate compositor traces include intervals beyond WebGL submission. Wheel has three submitted-interval samples per build and the p99 equals the observed maximum in these short samples.

The baseline camera controls used 760 × 550 viewports. Pan p95 on #119 and #120 was 287 and 213 ms in the 15-site town, 849 and 895 ms in the 238-site developed island, and 1,782 and 1,943 ms in the 5,000-site city. The updated broad run measured 192, 698 and 7,817 ms respectively. The updated stress run overlapped local checks and treats its 6.66 s first pan response and 7.82 s worst frame as diagnostic. It completed the full placement, selection, move, upgrade, bulk restyle, road and sculpt workflow. The town and developed cases exercised real pointer and emulated touchscreen gestures. Control runs exercised warm caches, paused simulation and explicit shadow settings.

An independent cold, active 776-site check on build `f2a28a54ebf1` opened in 4.91 s and settled in 25.38 s. Pan, orbit and wheel p95 were 544, 415 and 307 ms, with zero main-thread tasks of 50 ms or longer in the four sampled camera phases. The same build passed all twelve trusted-touch town phases at 390 × 844 and a native WebGL context restoration test at 360 × 740 in Chromium.

In a separate matched trace of the developed-island Raise stroke, the staged terrain and coast worker reduced the number of main-thread long tasks from three to zero. First drawn feedback moved from 404 to 329 ms. The final terrain draw took 1.28 s after release, up from 0.50 s, while the accepted preview remained visible. Local Node measurements moved the equivalent initial geometry sync from 16–20 ms to 2–3 ms, followed by seven work slices with a 3 ms maximum in the steady trials.

Over 123.8 s of active developed-island play, 13 trusted pans held the asset cache at 38.02 MiB and 166 entries. Main JavaScript heap began at 209.2 MiB and ended at 178.0 MiB, with a 215.8 MiB peak. Geometries reached 263 by pan four and held there. Texture and shader program counts stayed at six and twelve. This sustained sample shared the host with other release checks.

Two successive 5.54 MB device checkpoints matched the canonical save bytes with zero UI-thread writes to the saves store. The largest measured page-to-worker handoff was 4.9 ms. The eight IndexedDB scenarios exercised earlier and later explicit saves, genuine cross-tab conflicts, unreadable-save Recovery, lost replies, storage failure and cloud acknowledgment. With the same seeded inputs, the original and updated Idle progression matched through all 420 steps and reached Stage 100 at population 132,424.

The cloud host used SwiftShader. The observed software frame times exceeded the requested 20 ms and 34 ms p95 limits and the stress freeze target. Physical Android and hardware-accelerated desktop measurements were unavailable. The full parcel meshes remain in use at all view distances.

Raw repeated timings, traces and the independently measured component data are under the workspace interaction audit directory.
