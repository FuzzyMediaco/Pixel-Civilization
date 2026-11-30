# Recovering the 3D island

When WebGL loses its context, the game pauses the island and waits for the browser to restore the existing 3D renderer. If that fails, the game starts a fresh canvas once with a smaller drawing buffer and lighter lighting. Both paths preserve the current island and camera.

If 3D still cannot start, the game shows **Reload game**. Reload waits for the active solo save to finish or for the Shared Island to confirm a pending edit. The playable 2D fallback and its retry menu were removed.

| Previous fallback | Current failure screen |
| --- | --- |
| ![Previous playable 2D fallback](before-fallback.webp) | ![Reload game after 3D graphics fail](3d-unavailable.webp) |

The phone-sized Chromium rehearsal blocks WebGL startup, deliberately loses and restores a real WebGL context, forces a restart, and checks that a committed edit survives a full reload. Run it against a built game with `CHROME_PATH=/usr/bin/chromium node --import tsx scripts/review/graphics-recovery.mjs <origin> <screenshot-directory>`.
