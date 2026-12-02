# Pixel Civilization engineering review

## Source and release scope

The December 1 architecture review was compared with main at `1be54ba27b2d259992f7595578f2a57c4478fb5f`, the release that opened the Owner Dashboard as a full-screen workspace. The review is preserved alongside this report. The game ships as an independent consumer application with a shared browser, PWA and desktop codebase. [December 1 review](2026-12-01-modernization-review.md)

Open PRs #85 and #87 contain older sculpt experiments and physical-device acceptance work. Current main already has a sculpt command engine, voxel patch previews, and terrain-aware placement. Both PRs were conflicting against the reviewed main. The shared-island preview PR #9 also conflicted. Their branches remain available for comparison, and multiplayer development is paused. [Open pull requests](https://github.com/FuzzyMediaco/Pixel-Civilization/pulls)

## Architecture decisions

| Area | Current design and decision |
| --- | --- |
| Stack | Keep TypeScript, React, Three.js, Vite and Cloudflare. Enable strict TypeScript explicitly. |
| Simulation | Keep authored gameplay mechanics in the specialized game modules. Neighborhood effects use the same rules with indexed footprint queries. Retain the simulation's existing mutation and ordering model. |
| Rendering | Preserve Three.js voxel art and instancing. Parcel caches include island identity, estate elevations, and road and wall roles. Scene synchronizations share one travel signature for visual traffic and selected overlays. |
| Mobility | Key rail estimates by the actual network and consist. Track, platform and turnout changes invalidate estimates even if the serialized layout has the same length. |
| Autoplay | Check shoreline proposals against the city graph before buying them. Direct mature cities with major service shortages toward essential and civic services when happiness drops. Keep seeded layout variation, renovations, and scheduled transport construction. |
| Saves | Keep the device database version, supported game formats, existing cloud revision check and server-side previous revision. Archive the exact unreadable device bytes in the transaction that writes a replacement. Defer automatic replacement of an existing account copy until the player makes a choice. |
| Workers | The current autosave worker sends changed terrain tiles and encodes snapshots off the main thread. A simulation worker would need a single authoritative command loop with explicit input and clock sources. The deterministic harness uses a controlled clock and random seed. Live game state does not have a portable deterministic replay contract. |
| Rust, WebAssembly and WebGPU | The measured CPU bottleneck was a whole-city neighbor search. The TypeScript spatial index addresses it directly. The browser exposes WebGPU on the benchmark host, which uses software rendering. That environment cannot establish the benefit of moving the renderer to WebGPU. |

The state loader checks footprint inputs before migration and preserves unfamiliar or unreadable snapshots for recovery. Pixel Civilization exports still use the existing world format and the cloud keeps the existing compressed envelope. No database migration is needed for this release.

## Reproducing the evidence

Use Node 24, Chromium with Playwright or Playwright Core, and a local production build. The fixture generator uses the existing example worlds and game placement rules. It creates a 15-site town, 328-site city, 238-site developed island with a 5.3 MiB snapshot, and a 5,000-site stress city. Use the same four files for each build.

```bash
node --import tsx scripts/review/architecture-fixtures.ts /tmp/pixel-architecture-worlds
ARCH_SAMPLES=3 node --import tsx scripts/review/architecture-benchmark.mjs node /tmp/pixel-architecture-worlds
PROFILE_ORIGIN=http://127.0.0.1:5451 ARCH_SAMPLES=2 node scripts/review/architecture-benchmark.mjs browser /tmp/pixel-architecture-worlds
PROFILE_ORIGIN=http://127.0.0.1:5451 node scripts/review/island-recovery.mjs /tmp/pixel-architecture-worlds/town.json
PROFILE_ORIGIN=http://127.0.0.1:5451 node scripts/review/architecture-playcheck.mjs
IDLE_TURNS=900 node --import tsx scripts/review/architecture-idle.ts
```

Run the performance commands serially. The Node benchmark includes 120 measured simulation steps, twelve forced edit recalculations, and three save-codec round trips per world. The browser reports first rendered frame, subsequent render cadence, scene synchronization, long tasks, draw and triangle counts, and JavaScript heap. Heap figures exclude GPU allocations and memory in other processes. The benchmark uses synthetic data throughout.

## Simulation and save measurements

Node 24.22.3 on a hosted AMD EPYC 9V45 Linux environment with a four-vCPU cgroup allowance. Times are milliseconds. `p50` is the median and `p95` is the 95th percentile. The same four snapshots were used in the baseline and candidate.

| World | Sites | Forced edit p50 | Forced edit p95 | Simulation step p95 | Steps per second |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town | 15 | 1.84 → 1.98 | 5.02 → 4.15 | 0.47 → 0.43 | 3,071 → 3,177 |
| Switchyard | 328 | 10.19 → 9.01 | 17.53 → 14.63 | 16.23 → 15.98 | 271 → 274 |
| Developed terrain | 238 | 7.56 → 8.71 | 17.18 → 13.59 | 3.04 → 2.99 | 737 → 772 |
| Stress city | 5,000 | 356.05 → 83.52 | 403.77 → 117.39 | 36.11 → 33.88 | 66 → 70 |

The forced-edit median fell by 76.5% in the stress city. A CPU profile identified neighborhood scoring as the largest cost in its recalculation. The indexed results matched the full neighborhood search and produced identical seeded replay checkpoints across the four fixtures before the separate accessibility-copy and Idle behavior edits. Stable simulation-step performance moved by much less.

| World | Snapshot bytes | Candidate stored bytes | JSON p50 | Cloud encode p50 | Cloud decode p50 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Town | 10,800 | 4,170 | 0.08 → 0.08 | 1.67 → 1.68 | 0.82 → 0.96 |
| Switchyard | 260,036 | 21,626 | 1.40 → 1.32 | 4.52 → 4.14 | 10.41 → 2.95 |
| Developed terrain | 5,536,423 | 170,942 | 80.44 → 90.98 | 35.67 → 30.64 | 33.05 → 40.21 |
| Stress city | 2,183,622 | 158,870 | 13.58 → 8.74 | 19.93 → 14.58 | 25.72 → 11.06 |

The save codec and formats stayed the same. Codec times vary across these three-sample runs. Normal autosaves already encode off the main thread. This release improves write and recovery behavior. [Raw Node benchmark results](../review/architecture-2026-12-02/node-benchmarks.json)

## Automated Idle campaigns

Each run began at stage 1 and advanced in the app's quarter-second simulation slices. The three district styles produced different layouts and reached stage 100. They constructed rail, bus, ferry and taxi service, and two built freight lines. They retained traffic and local service shortages with valid warnings. The mixed city finished with lower happiness than its baseline.

| Strategy | Turns to stage 100 | Happiness at stage 100 | Upgraded sites | Unconnected land and shoreline sites |
| --- | ---: | ---: | ---: | ---: |
| Zoned ring | 382 → 422 | 63% → 68% | 87 → 97 | 0 → 0 |
| Mixed coastal spine | 389 → 383 | 90% → 84% | 91 → 91 | 0 → 0 |
| Organic grid | 382 → 378 | 95% → 94% | 88 → 87 | 1 → 0 |

Independent review reproduced invalid device bytes uploading at startup and disappearing when a newer account save existed. Both browser regression cases now preserve the original through startup, an aborted replacement, a retry, and reload. The test downloads the original byte for byte, opens the selected account revision, and imports a separate island without replacing a damaged named slot. The mock cloud received no replacement upload. Account and export tests also cover ordinary revision conflicts, existing format migrations, gift accounting and access boundaries.

## Browser and visual verification

Chromium 156 used ANGLE with SwiftShader on the same hosted Linux machine. The camera centered on each fixture's parcels at the same radius. The table averages two independent browser contexts per build. Startup is time to the first observed rendered frame. Heap is a point-in-time JavaScript sample with no forced garbage collection.

| World | First frame, ms | Rendered FPS | Frame p95, ms | JavaScript heap, MiB |
| --- | ---: | ---: | ---: | ---: |
| Town | 3,276 → 3,011 | 5.02 → 5.21 | 250.0 → 225.0 | 106.2 → 62.5 |
| Switchyard | 3,097 → 3,146 | 1.77 → 1.74 | 675.0 → 758.2 | 111.4 → 99.2 |
| Developed terrain | 4,560 → 3,994 | 1.27 → 1.42 | 908.3 → 766.6 | 182.7 → 191.7 |
| Stress city | 7,498 → 7,742 | 0.58 → 0.64 | 1,991.7 → 1,858.2 | 582.9 → 578.0 |

Desktop resolution adjusts using elapsed frame time so slow scenes reach the existing resolution budget sooner. The draw and triangle counts remain in the raw output. Browser results are mixed and reflect a software-rendered stress workload. They establish neither a hardware FPS target nor a general reduction in memory. [Raw browser benchmark results](../review/architecture-2026-12-02/browser-benchmarks.json)

The playcheck starts a fresh God, Real or Survival island. It draws a road with real mouse or touch events, places houses and services using the Build catalog, opens Transit in Works and Issues in City, and reloads the saved town. God was tested in desktop Chromium. Real and Survival used 390 × 844 and 360 × 740 touch emulation. These are stage 1 browser smoke tests. Automated tests cover the 100-stage thresholds, and the Idle runs exercise full progression. Full stage 20 playthroughs from blank islands and physical device checks remain outstanding.

The visual gallery compares the 92-site Porta Fluminis district across all eleven styles. The capture script checks the same placements, levels, variants, framing, and time of day. It samples roads, elevations, buildings, track, a bridge, and an aqueduct. This is a visual comparison of one world, with separate automated checks of the existing model catalog. [Eleven visual styles](../review/architecture-2026-12-02/eleven-styles.webp)

## Release and rollback

- Local gates are `npm run lint`, `npm test` and `npm run build`. GitHub **Game checks** must pass on the exact candidate. Ship through the existing `pixel-civilization` Worker with production D1 and Durable Objects bindings and the matching static asset manifest.
- Verify `/api/health` reports the deployed main SHA. Check the browser entry point, Handbook and Atlas, anonymous account boundaries and save recovery. Run functional account tests against isolated data.
- The previous Worker version is `3f110de7-0164-4033-93cc-f149345aa6f7` at source `1be54ba27b2d259992f7595578f2a57c4478fb5f`. To roll back, route traffic back to that version and verify its health SHA and static asset entry point. Keep current D1 data. Device recovery copies and the existing cloud revision history remain available.
- The old web build predates the local recovery marker. Prefer a forward repair for an issue limited to save recovery. Review recovery copies and the previous cloud revision before restoring any data after a rollback.
