# Tokens

Machine readable copy: [tokens.json](tokens.json). One palette, written four times in the repo: `app/themes/default.json` and `app/themes/eink.json` (iOS and shared), `App_Resources/Android/src/main/res/values/colors.xml` and `values-night/colors.xml` (`md_theme_*`, `md_theme_eink_*`). `lunii.json` is not touched.

## Colour roles

| Role (theme key) | Light | Dark | Use |
|---|---|---|---|
| `colorBackground` / `colorSurface` | `#F7F6FB` | `#0E0E14` | page |
| `colorSurfaceContainer` | `#ECEAF4` | `#17171F` | cards, rows |
| `colorSurfaceContainerHigh` | `#E1DEEC` | `#21212B` | raised, switch track |
| `colorOnBackground` | `#14131C` | `#E8E6F2` | primary text |
| `colorOnSurfaceVariant` | `#464455` | `#BDBACB` | secondary text |
| `colorOutline` | `#5E5C70` | `#9A97AB` | tertiary text, counts |
| `colorOutlineVariant` | `#B9B6C8` | `#403E50` | borders, dividers |
| `colorPrimary` / `colorOnPrimary` | `#5B45D6` / `#FFFFFF` | `#B7A9FF` / `#1D0F66` | filled controls (play, OK, Download) |
| `colorPrimaryContainer` / `colorOnPrimaryContainer` | `#E3DEFF` / `#1D0F66` | `#3A2C94` / `#E3DEFF` | tonal controls, current item, selected chip |
| `colorTertiaryContainer` / `On` | `#FFE29A` / `#3B2B00` | `#5A4300` / `#FFE29A` | sticker badges (age, episodes) |
| `colorError` | `#B3261E` | `#FF8A8E` | destructive only |
| Folder accents (3, cycle) | `#5B45D6` `#0B6F6A` `#A14A08` | `#B7A9FF` `#5CD6CF` `#FFB070` | folder tiles |

Rules: filled = primary on onPrimary. Tonal = primaryContainer on onPrimaryContainer. Every text and background pair is at least 4.5:1 (worst case 4.89 light, 5.61 dark). Re-run the contrast check when a value changes.

## E-ink (`eink` colour theme, light and dark identical)

- Only `#000000` and `#FFFFFF`. No grey fills, no derived containers (the lighten/darken step in `updateThemeColors` is skipped for `eink`).
- Hierarchy = size, weight, **2 dp black outlines**. Pressed, selected and current states are **inverted** (white on black).
- Seek bar: flat, 16 dp high, 2 dp outline, black fill, no wave, no thumb glow.
- No tint, no gradient, no shadow, no blur, no animation, no scrolling lists where paging is possible.
- Errors: black, outlined, with a text label.

## Shape

| Thing | Radius |
|---|---|
| Card, sheet content | 24 |
| Folder chip | 20 |
| Artwork thumbnail in lists | 16 |
| Player cover (full) | 28 on e-ink/Android 33, iOS 26 on the board; keep the existing 28 unless a platform check says otherwise |
| Bottom sheet top corners | 28 |
| Buttons, chips, switch | full pill (999) |
| Android play button | cookie shape (clip-path polygon, 8 or 9 lobes) |

## Size

| Thing | Value |
|---|---|
| Minimum target | 48 |
| FAB / OK button | 64 high |
| Play, player cover page | 104 wide (iOS circle), Android cookie 108 |
| Play, player read page | 56 (iOS), cookie 62 (Android) |
| Prev / next, cover page | 76 (Android pills 88 wide) |
| Prev / next, read page | 44 (Android pills 52 wide) |
| Chapters / Queue, cover page | 173 x 60, label plus icon, Queue carries a count pill |
| Chapters / Queue, read page | 48 x 48, icon only, count as a badge |
| Cover | 320 on the cover page, 60 in the read page header |
| Cover / Read switch | 204 x 48 |

## Type

- Family: Figtree 500/600/700/800 and IBM Plex Mono 500 for times and durations. They are **not bundled yet**: bundle them in phase 1 or keep the system font and say so.
- Titles 18 bold, descriptions 15, action bar title 26 bold, empty states 22.
- Player: title 30 bold on the cover page, 19 in the read header; chapter line 16 regular; times 14 mono.
- Read text: 26 bold-ish (weight 700), 1.4 line height. Current sentence highlighted, earlier sentences at reduced contrast, later ones at full contrast.
- Everything follows `$fontScale`.

## Glass (iOS only, not on e-ink)

The boards draw glass in CSS; implement it natively (`iosBlurEffect`, system materials).

| Piece | Recipe on the board |
|---|---|
| Control (button, chip, switch track) | fill `gl`, 1 px border `glb`, blur 28, saturate 1.8, inset highlight (top 1 px light, bottom soft), soft drop shadow |
| Strong glass (dock, tab bar, sheets) | fill `glS`, blur 34 |
| Top bar | frosted, `barFill` over blur, appears when content scrolls under it; large title collapses to an inline title |
| Cover backdrop | the cover, blurred (about 46) and saturated (1.7), scaled 1.1, under a tinted overlay at 0.76 on dark |

Light values: `gl` white .55, `glb` white .8, `glS` white .74, `barFill` `#F7F6FB` .82. Dark values: `gl` white .10, `glb` white .22, `glS` `#242434` .66, `barFill` `#0E0E14` .74. Text on glass must still pass 4.5:1: raise the overlay, never lower the text contrast.

## Ambient blobs

iOS and Android pages (not e-ink) carry two or three large blurred colour blobs from the cover or brand colours behind the content, at low opacity, so glass has something to refract. They are decoration only: `aria-hidden`, never under text without the overlay above.
