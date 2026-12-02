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

## Release and rollback

- Local gates are `npm run lint`, `npm test` and `npm run build`. GitHub **Game checks** must pass on the exact candidate. Ship through the existing `pixel-civilization` Worker with production D1 and Durable Objects bindings and the matching static asset manifest.
- Verify `/api/health` reports the deployed main SHA. Check the browser entry point, Handbook and Atlas, anonymous account boundaries and save recovery. Run functional account tests against isolated data.
- The previous Worker version is `3f110de7-0164-4033-93cc-f149345aa6f7` at source `1be54ba27b2d259992f7595578f2a57c4478fb5f`. To roll back, route traffic back to that version and verify its health SHA and static asset entry point. Keep current D1 data. Device recovery copies and the existing cloud revision history remain available.
