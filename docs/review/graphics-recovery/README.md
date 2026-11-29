# Recovering the 3D island

The 2D map remains playable when WebGL is unavailable at startup or disappears while the island is running. Retry 3D creates a fresh canvas with a smaller drawing buffer and skips the environment render and shadows. The map stays visible until the new renderer draws its first frame. A failed retry returns to the same map and leaves the retry control available.

[Before, 2D with Retry, and recovered 3D](before-after.webp)

The browser rehearsal uses a saved Colonia Alta island. It blocks WebGL at startup, tries and fails to start 3D, places a road in 2D, then restores WebGL. It checks that the same city renders in 3D, deliberately loses the real context, recovers again, and verifies that the road survives a page reload. The test covers 390 × 844 and 360 × 740 at double pixel density.

Run against a built game served on port 5262 with `node --import tsx scripts/review/graphics-recovery.mjs`. The review script uses Playwright and accepts the site origin and an optional screenshot directory.
