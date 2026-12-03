# Pixel Civilization interaction performance

## Scope

The comparison starts from main at #120 (`3ecde7d1`) and includes #119 (`9e860441`). The saved layouts are identical across runs. The 15-site town, 238-site developed island, 328-site city, 776-site redesign island and 5,000-site stress city cover different rendering and simulation workloads. The gesture driver uses trusted mouse and touchscreen events and verifies resulting state, view, or preview changes. The first visible response and completed edit are separate measurements.

## Causes and changes

- Selection and periodic simulation snapshots repeatedly entered the entire scene update, including string signatures for travel, parcel occupancy, previews and visual registries. Revisioned edit records now bound the work to changed sites and dependencies. The camera and selection overlay receive input separately.
- A startup trace on the 776-site island caught a slow automatic ferry calculation being replayed on the UI thread after the simulation worker's deadline. The queue now keeps healthy work on the worker. Route traversal reuses exact hull clearance and turning checks, and unchanged terrain keeps its navigation identity across ticks.
- Placement and selection also triggered synchronous reads of WebGL shader logs. One developed-island trace measured 897 ms for the placement task with 50 ms of renderer-thread CPU. The selection task measured 449 ms with 16 ms of CPU. Release rendering now avoids unconditional diagnostic reads and prepares common edit materials and their native uniform lookups before the opening overlay leaves.
- Voxel meshing workers transfer typed geometry and motion data. The renderer keeps the previous model until its replacement is ready, and shows the footprint of a new building during installation. Cache eviction respects live group and preview references. The reusable part of the cache is limited to 48 MiB.
- Terrain uses spatial chunks of the original triangles. Static parcel meshes can share compatible draws. Roads and rails keep separate draws to preserve their joined edges. Picking keeps original geometry and bridge and vessel pick behavior. Distant cosmetic motion updates at a lower cadence based on projected size.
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

The 5,000-site run completed the full placement, selection, move, upgrade, bulk restyle, road and sculpt workflow. It overlapped local checks, so its 7.82 s worst pan frame and 6.66 s initial pan response are diagnostic software-rendering results. The 238-site developed run also completed all interactions. Separate phone-emulation runs used trusted touch input. Control runs exercised warm caches, paused simulation and explicit shadow settings.

The cloud host used SwiftShader. The observed software frame times exceeded the requested 20 ms and 34 ms p95 limits and the stress freeze target. Physical Android and hardware-accelerated desktop measurements were unavailable.

Raw repeated timings, traces and the independently measured component data are under the workspace interaction audit directory.
