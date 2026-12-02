# Pixel Civilization UI style guide

Every screen in Pixel Civilization should feel like one game: warm paper, deep green, DM Sans,
icon-first controls and the same sheet and popup anatomy everywhere. Follow this guide for any new
screen or change. If it doesn't cover your case, extend the shared kit (`src/components/ui/`) first,
then use what you added. Don't style one screen by hand.

Reference screen: **Build** (`src/components/BuildSheet.tsx`). When in doubt, match it.

---

## 1. Tokens (`src/styles/interface.css`)

| Token | Value | Use it for |
|---|---|---|
| `--ui-font` | DM Sans → Segoe UI → system-ui | All text. No other families. |
| `--ui-ink` | #19392f | Body text, titles |
| `--ui-muted` | #52665b | Secondary text, captions, unselected tabs |
| `--ui-green` | #235944 | Primary buttons, the selected state, links, icons, focus of attention |
| `--ui-leaf` | #dce9d8 | Soft fills: tags, icon tiles, info panels, progress tracks |
| `--ui-paper` | #faf9f1 | Sheet and popup backgrounds |
| `--ui-card` | #fffef9 | Cards, rows, inputs, secondary buttons |
| `--ui-line` | #cfd8c9 | Every border and divider |
| `--ui-good` / `--ui-warn` / `--ui-bad` (+ `-bg`) | | Status only: never decoration |
| `--ui-focus` | #a45312 | 3px keyboard focus ring (global) |
| `--ui-t-xs / sm / md / lg` | 11 / 13 / 15 / 19 px | The only four text sizes |
| `--ui-radius / --ui-radius-sm` | 14 / 10 px | Containers / cards and inputs. Chips and pills use 999px. |
| `--ui-tap / --ui-tap-lg` | 44 / 48 px | Minimum control height |
| `--ui-shadow` | `0 6px 22px #142f2930` | Floating sheets and popups. Rows use `0 3px 10px rgba(17,42,35,.12)`. |

**Never** write a raw hex color, a pixel font size outside the scale, or a new font family in
component CSS or inline `style={{}}`. Inline style is fine only for truly dynamic values, such as a
progress width or a model's own accent color.

**Weights:** 700 for labels and buttons, 800 for titles and numbers, 400 for body copy.

## 2. Icons
- **lucide-react only.** Stroke icons at 15–20px (16 in rows, 18–20 in tiles and headers).
- Icons are `--ui-green` on paper, or white on a green selected state.
- **Icon first:** every button, tab, tile and row leads with an icon. Labels are 1–2 words.
  Longer explanations go in subtitles or reading views (Handbook, Store descriptions).

## 3. Components (`src/components/ui/`)

| Need | Use | Notes |
|---|---|---|
| Action | `Button` / `.ui-btn` | Variants: `is-primary` (one per view), default secondary, `is-quiet`, `is-danger`. Add `is-small` or `is-block` as needed. Icon before the label. |
| Icon-only action | `IconButton` / `.ui-iconbtn` | Always has an `aria-label`. Reversible actions only. |
| Switch between views | `Tabs` / `.ui-tabs` | Segmented control on a frosted track. Selected = green. Use `role="tablist"` plus `aria-selected`. |
| Filters and toggles | `Chip` / `.ui-chip`, `ChipRow` | 44px pills; selected uses `aria-pressed` + green. |
| Status label | `Tag` / `.ui-tag` (`is-bad`, `is-warn`, `is-info`) | 28px pill. |
| List item | `ListRow` / `.ui-row` | Icon, title and subtitle, then trailing value or action. |
| Bottom sheet | `BottomSheet` | Build, Layers, City, Sculpt, More, Settings, Account and View all use it. |
| Popup | `GameDialog` + `className="ui-dialog"` + `DialogHeader` | Store, Saves, Example islands, PixBuilder, Rail, Atlas. |
| Confirm | `ConfirmDialog` | Destructive confirmations. |
| Toast | `Toasts` | Tones `normal`, `alert`, `gold`. |
| Select | native `<select>` (styled globally) | Wrap with `<label className="ui-field">` for an inline label. |

## 4. Anatomy

**Bottom sheet:** a transparent frame over the island with a handle, title and close button.
Use local paper or frosted surfaces for tabs, rows, and controls. Place the scrollable body after the
header and keep its actions clear of the dock with `--above-nav`.

Build opens tall enough for the category grid and four item rows where space permits, with the
HUD and dock setting its maximum height. Sculpt Studio opens at half height. More, its submenus,
and Settings fit their visible controls up to the HUD. Layers opens compact and fits its legend
when an overlay is active. City opens just below the top HUD. Scrolling moves the content. Pull
down from the sheet handle to dismiss. Detail inspectors retain their manual resizing.

**More** has at most four columns of three rows. Nest any new destination or action under an
existing tile. Tutorial contains Handbook, and Downloads contains app installation and downloads.

**Popup** (`GameDialog`):
```tsx
<GameDialog label="Island Store" className="pc-shop ui-dialog" onDismiss={onClose}>
  <DialogHeader icon={<Store size={20}/>} title="Island Store" subtitle="…" onClose={onClose} closeLabel="Close store"/>
  <div className="ui-dialog-body"> …tabs, cards, rows… </div>
  <footer className="ui-dialog-foot"> …secondary actions and links… </footer>
</GameDialog>
```
On phones (≤560px) popups become bottom-anchored full-width sheets automatically.

**Tiles:** cream card, `--ui-line` border, and 10px radius. Build items show the name above a large
voxel thumbnail, with the construction price below it outside God mode. The Build category grid
has six columns and three rows of labeled monochrome stroke icons. The full selected name stays
in the header. Search opens from the top-left icon, and Custom has a separate direct action for
players with custom elements. Sculpt tools and More tiles lead with a stroke icon.

**Cards** (Store products, Example islands): cream card, 14px radius, image on top, 15px/800 title,
price or status as a pill, muted description, one primary button at the bottom.

## 5. Paid surfaces
Paid screens follow exactly the same rules as everything else. Change their visuals only: prices,
product lists, entitlements, consent and terms text, legal links (Privacy, Support, platform terms)
and **Restore purchases** must stay exactly as they are and reachable.

## 6. Tutorial and progressive reveal
- New players start in the tutorial (`src/game/tutorialFlows.ts`, `tutorialProgress.ts`).
- Each step lists `visibleNav`. Menus, Pix and the quick menu stay hidden until they're taught.
- A step finishes when the player does the thing (`completeOn` events), never by reading alone,
  except the welcome step.
- × pauses the tutorial (all menus unlock). More → Tutorial → Resume tutorial resumes at the saved step.
- When you add a new top-level menu or tool, add a tutorial step that teaches it, or explain why it doesn't need one.

## 7. Motion and accessibility
- Transitions are 150–200ms ease-out, on sheets, selection and progress only. Global
  `prefers-reduced-motion` turns them off.
- 44px targets, a visible 3px focus ring, `aria-pressed` on toggles and `aria-selected` on tabs, and
  ≥4.5:1 text contrast.
- Check every change at **390×844 and 360×740 first**, then desktop at 1440×900. Nothing may overflow
  sideways, every sheet scrolls, and no primary button sits under the bottom nav.

## 8. Checklist for a new or changed screen
1. Built from kit components; no new one-off button, card or tab styles.
2. Tokens only: no raw hex colors, sizes outside 11/13/15/19, or new fonts.
3. Icon-first, with 1–2 word labels.
4. Sheet or popup anatomy as in section 4; `DialogHeader` on popups.
5. Phone checks at 390×844 and 360×740, then desktop; reduced motion; keyboard focus.
6. If it's a new feature, the tutorial teaches it.
7. Before/after screenshots in the PR (`docs/review/ui-consistency/` shows the format).

## Opening screen
`src/opening/` runs before the game bundle loads (main.tsx starts it, then imports `boot.tsx`).
- Sequence: the island rises in, the voxel title drops in letter by letter, and the Modernist house grows on
  the island's empty lot while the game loads.
- New players (the hosted site needs an account): the title rises, the island sinks and the real
  `PlayerAccount` entry card appears between them.
- Returning players: once the island draws its first frame (`pixelciv:first-frame`), the title lifts away and
  the scene dives into the island. If the game is ready before the letters land, they land at once; nobody
  waits on the animation.
- Art is baked from the game's own models by `scripts/opening/` (`bake-title.mjs`, `bake-island.mjs`,
  `dump-house.mjs`) into `public/opening/`. Re-bake after changing the elements they use.
- `?noopening` skips it; automation skips it unless `?opening` is set. Reduced motion shows it without movement.

## Owner and staff workspace

Use the native dialog full screen, with a persistent header, a desktop section rail or a
mobile section picker, and one independently scrolling content area. Keep Back to game in
the header and keep the Studio draft action visible while scrolling. Inside the workspace,
`--ui-font` becomes the locally
bundled Pixelify Sans with the standard stack as a fallback for additional characters.
Controls use a four-pixel corner and keep the normal 44px minimum tap target. A narrow
grass, dirt, or water strip marks the header. Loading uses the Modernist opening house.
Activated buttons show one 200ms pixel ripple at the press point or centered for keyboard
activation. Reduced motion uses the pressed inset and a still loader.

## Moving parts (art)
Design parts can spin (`addRotor` with `speed`) and/or follow a keyframed path (`path`, see `src/game/partMotion.ts`):
`keys: [t, dx, dy, dz, show]` over a loop of `period` seconds. Use the helpers in `src/game/designs/packs/packKit.ts`
(`part`, `flickerPath` for lightning or sparks, `travelPath` for falling or conveyed items, `loopPath` for vehicles,
`hoverPath`). Still pictures and reduced motion use the first key's position. Set its visibility to 0
or use `hideAtRest` to omit transient effects or alternate frames. Review deterministic animation poses
in the dev gallery with `motionSec`, and use `reducedMotion=1` for the still pose.

## Five-style elements
The invention, wonder and waste packs (`src/game/inventionsCatalog.ts`) and the Spaceport offer five styles;
everything else has four. Always use `styleCount(id)` instead of a literal 4.
