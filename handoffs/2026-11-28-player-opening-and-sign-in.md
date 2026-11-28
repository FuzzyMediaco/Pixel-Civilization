# Player opening and sign-in · 2026-11-28

This release fixes the loading screens for new players, returning signed-out players and players who already have a session. It follows the voxel opening introduced in commit `c667c5c` and ships as a web assets update. The phone screenshot showed the skyline and only “PIXEL” while the second word was still loading. [Fix and production release receipt](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/70) · [Phone comparison](../docs/review/opening/phone-before-after.webp)

## Expected behavior

| Player or condition | Expected result |
| --- | --- |
| First hosted visit | Both words appear together over the island. Create account is selected, and Sign in is available. Successful registration opens the tutorial in the same page. |
| Returning signed-out player | Sign in is selected. Account creation remains available. |
| Valid session | The player’s own island opens directly. A valid cookie also restores the matching profile when the device has no profile selection. |
| Refresh or account switch | An active tutorial resumes at its saved step. A paused one stays paused. Another player on the same browser gets their own tutorial. |
| Offline or interrupted startup | A remembered player can open a locally saved island. A missing initial copy or inaccessible account check offers recovery. A failed game download offers Reload game. |
| Limited graphics or reduced motion | The 2D map dismisses the opening on first paint. Reduced motion shows the still title and skips the opening transition. |
| Public example or installed offline edition | Existing guest entry rules apply. Examples open without starting the personal-island tutorial. |

## Implementation

- `src/main.tsx` owns startup recovery. `src/boot.tsx` chooses the profile before loading the game. `src/openGame.tsx` prepares the chosen island and waits for the first rendered frame.
- `src/opening/` presents the title and island independently of the decorative house. The title is a single baked image at `public/opening/title.webp`. Keep the old letter files available to previously cached editions. The browser service worker caches the opening art, and its edition includes the content of those files.
- `src/game/accountSync.ts` and `deviceSaves.ts` restore or activate the verified profile before simulation starts. Preserve the account check, pending sign-out, per-profile saves, recovery copies, guest-import choice and store-access check. In-game account switching still flushes the running island before a reload.
- `src/game/tutorialProgress.ts` migrates the old device-wide checkpoint once, to its active device profile. Keep a paused tutorial paused and scope new progress to its player.

## Verification and resumption

1. Use `bun install --frozen-lockfile`, `npm run lint`, `npm test` and `npm run build`. The release requires green GitHub Game checks on the merge commit.
2. Run `node scripts/review/player-entry.mjs` against the built `dist/`. It exercises registration, sign-out, profile switching and tutorial resume using isolated local accounts. With a production build served locally, run `node scripts/review/opening-offline.mjs http://127.0.0.1:PORT`. Both scripts use the repository’s existing Playwright setup and accept `CHROME_PATH`.
3. Browser coverage for this fix included 360×740, 390×844, landscape and desktop, failed account and save downloads, failed code chunks, an expired session, offline return, disabled WebGL and reduced motion. Registration and session restoration were also exercised against the Worker account handlers using isolated SQLite.
4. The production target is the Cloudflare Worker `pixel-civilization` on pixelcivilization.app. The previous deployed version was `5651901d-e9ce-460c-a181-c7ba1d477788`. The PR records the released commit, active Worker version and verified edition. Compare the live `/offline-index.json` with the build and verify both title and island load in a fresh profile.

Physical iOS Safari and Android device testing remain outside the browser-emulation coverage. If another opening fails, record the viewport, session state, online status and which of the title, island, form and map actually appeared.

## Signed-in house and voxel exit · 2026-11-28

A mobile viewport resize used to erase the loading house, and a long wait sent the fully built house back to level one. The house now builds once through five levels, holds its final pose, and keeps the current frame through resizing. The title, island and visible house break into colored voxel pieces over the first rendered game frame. Reduced motion goes directly to the island. [Motion preview](../docs/review/opening/voxel-exit-preview.webp)

The house frames are baked by `scripts/opening/bake-house-frames.mjs`. The layout and small starter image are in `src/opening/`, and the animation sheet is at `public/opening/house-frames.webp`. Cache the sheet with the offline shell when changing the art. `src/opening/voxelExit.ts` samples the visible artwork for the flying pieces. The 3D renderer holds its first frame until the opening releases it, which keeps further GPU draws from starving the transition. Keep the timeout, reduced-motion path, and immediate disposal when the tab is hidden.

After a production build, run `node scripts/review/voxel-exit.mjs` with the same Playwright settings as the player-entry test above. It reloads a signed-in profile and checks the first-frame handoff, missing art, viewport changes and reduced motion. The web release record is in [PR #71](https://github.com/FuzzyMediaco/Pixel-Civilization/pull/71).
