# Mobile rendering stability

The December 5 report showed Chrome's tab failure screen during play and heat on a phone. The previous web release was `51530596be8241a0901c613b7859ace129503ff5`. The screenshot supplies no crash code. The local comparison reproduced memory pressure during a camera sweep and sustained graphics work in a storm.

## Changes

- Phone mesh workers send compact attributes. Position, indices, bounds, and motion use the original values. Axis normals and integer UVs remain exact. Linear colors use 16-bit normalized channels. The phone uses one geometry worker and a 20 MiB reusable mesh cache.
- The phone renderer trims old, offscreen parcel buffers when the working set exceeds 52 MiB. It keeps meshes drawn in the current frame and keeps the CPU geometry available for picking and exact re-upload. Terrain, framebuffers, textures, and driver allocations are outside this parcel budget.
- The phone starts with a smaller drawing buffer, reflection map and shadow map. Shadow redraws follow scene changes and meaningful sun movement. Idle views draw up to 30 frames per second. Touch input can draw up to 60 while a GPU fence keeps one submitted frame in flight. A hidden tab stops drawing. After a WebGL context loss, restoration uses smaller phone budgets.
- Rain uses one instanced draw. Phones have fewer decorative walkers, visible ambient cars, patrol planes and boats, and smoke puffs. Ambient car paths and road demand still advance. Scheduled services, the simulation clock, the existing building models, and save records use their original paths.

## Matched Chromium test

The 776-site redesign fixture ran at 390 × 844 with a reported DPR of 3 in SwiftShader. Both builds loaded all 776 exact parcels before a stationary sample and the same sequence of camera views. The heap reading below follows garbage collection. The GPU figure counts WebGL buffer storage observed by the test harness.

| End of camera sweep | Previous | Updated |
| --- | ---: | ---: |
| Active scene geometry buffers | 146.9 MiB | 96.3 MiB |
| Tracked GPU buffers | 125.5 MiB | 71.1 MiB |
| Browser heap measurement | 232.6 MiB | 182.3 MiB |

A separate 238-site storm walkthrough exercised the hardware graphics settings on SwiftShader. Initial drawing-buffer DPR went from 2 to 1.35 and the number of shadow refreshes went from 53 to 4 over the cold walkthrough. These measurements describe workloads on the Cloud machine. Phone temperature and the cause of the specific Chrome tab exit require measurements from the phone.

`scripts/review/architecture-benchmark.mjs` supplies the trusted-touch interaction cases. `scripts/review/graphics-recovery.mjs` exercises WebGL context loss. The paired buffer traces and workload driver are in the workspace mobile stability audit.
