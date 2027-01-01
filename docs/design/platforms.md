# Platform rules

Same layout and tokens, three native treatments. Never share a look by lowering to the lowest platform.

## iOS: Liquid Glass

- Floating controls (mini player, dock, bottom action bar, round buttons, switch) are glass: system blur material, 1 px lit edge, inner highlight, soft shadow. See the glass table in [tokens.md](tokens.md).
- Content scrolls **under** the top bar and the bottom bars; bars are frosted only once content is under them. Large titles collapse to inline titles.
- Backdrops: blurred, saturated cover under a tint overlay (player, show). Ambient colour blobs on pages that have no cover.
- Sheets: glass over the dimmed page, grabber, medium and large detents.
- Use `iosBlurEffect` (already used in `FullscreenPlayer.svelte` with `system-ultra-thin-material`) and the existing `statusBarStyle`. Do not fake blur with opacity.
- Reduce Transparency: fall back to opaque `colorSurfaceContainer`. Reduce Motion: cross-fades.

## Android: Material 3 Expressive

- Tonal surfaces (`colorSurfaceContainer*`), no blur. Cards 24, cookie shapes (8 or 9 lobes) for primary icons and the play button, pill buttons.
- Wavy seek bar while playing (existing `progress wavy`), flat when paused.
- Sheets are tonal, with a drag handle. Keep back handling as it is today.
- Dynamic colour ("My phone", theme `dynamic`) must still work: tokens are fallbacks only.
- Edge to edge with `windowInset` as today.

## E-ink (`colorTheme === 'eink'`, exported as `isEInk` in `~/helpers/theme`)

- Pure black and white; outlines 2 dp; inverted for pressed, selected, current.
- No animation, no blur, no shadow, no gradient, no ambient blobs. Pager `disableAnimation={isEInk}` stays.
- Paging instead of scrolling for long text and lists where the screen has room (read page 5 sentences, download list 4 rows). Always show "Page x of y".
- Larger gaps and one action per row. Tap targets 48 at least; Chapters/Queue stay 60 high on the cover page.
- Partial refresh friendly: changing state redraws the control only (inverted fill), no moving thumb. The Cover/Read switch just swaps.
- Seek bar flat and outlined; no thumb animation; do not update more than once per second.
- Detect e-ink with `isEInk` from `~/helpers/theme`. It is a `let` assigned from the saved colour theme; before relying on it at module level, check how a theme change refreshes screens today (`onColorThemeChanged`).
