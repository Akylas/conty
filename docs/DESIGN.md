# Design v2 "kids"

> The full redesign brief for agents (boards, specs, implementation plan) is in [`docs/design/`](design/README.md). This file only documents the token pass.

Follows the musicplayer design v2 (`/Volumes/dev/nativescript/musicplayer/docs/DESIGN.md`): **quiet, tonal, artwork-led**. Neutral surfaces, one violet primary for actions, the story covers carry the colour. Chrome stays native: iOS = Liquid Glass (bar player), Android = Material 3 tonal surfaces. The kids twist is bigger, rounder, easier to read, with a true black and white e-ink mode.

## Tokens

One palette, written four times: `app/themes/{default,eink}.json` (iOS), `values/colors.xml` and `values-night/colors.xml` (`md_theme_*` and `md_theme_eink_*`, Android). `lunii` is untouched. `.ns-root` in `app/app.common.scss` holds the light fallbacks.

| Role | Light | Dark | Used for |
|---|---|---|---|
| `colorBackground` / `colorSurface` | `#F7F6FB` | `#0E0E14` | page |
| `colorSurfaceContainer` / `High` / `Highest` | `#ECEAF4` / `#E1DEEC` / `#D6D3E3` | `#17171F` / `#21212B` / `#2B2B37` | cards, raised, switch track |
| `colorOnBackground` | `#14131C` | `#E8E6F2` | text |
| `colorOnSurfaceVariant` | `#464455` | `#BDBACB` | secondary text |
| `colorOutline` | `#5E5C70` | `#9A97AB` | tertiary text, counts |
| `colorOutlineVariant` | `#B9B6C8` | `#403E50` | borders, dividers |
| `colorPrimary` / `colorOnPrimary` | `#5B45D6` / `#FFFFFF` | `#B7A9FF` / `#1D0F66` | filled controls (play) |
| `colorPrimaryContainer` / `On` | `#E3DEFF` / `#1D0F66` | `#3A2C94` / `#E3DEFF` | tonal controls (FAB) |
| `colorTertiaryContainer` / `On` | `#FFE29A` / `#3B2B00` | `#5A4300` / `#FFE29A` | sticker badges: age, episodes |
| `colorError` | `#B3261E` | `#FF8A8E` | destructive only |

Rule: filled = primary on onPrimary, tonal = primaryContainer on onPrimaryContainer. Every text and background pair is at least 4.5:1 (worst case 4.89 light, 5.61 dark).

## Kids rules

- Touch targets: nothing under 48, main actions 64 (FAB), play button 52 in the bar, 76 to 104 in the full screen player.
- Shapes: cards 24, folder chips 20, artwork 16, full screen cover 28.
- Type: titles 18 bold, descriptions 15, action bar title 26 bold, empty state 22. All follow the system font scale (`$fontScale`).
- Icon plus colour never carry meaning alone: the badge text is written out.

## E-ink (`eink` colour theme)

- Only `#000000` and `#FFFFFF`, in light and dark. No gray fills, no derived containers (`updateThemeColors` skips the lighten/darken step for `eink`).
- Hierarchy comes from size, weight and **2 dp black outlines**, never from tint. Cards, chips, FABs, player buttons and the cover frame are all outlined.
- No tint gradients, no wavy progress, no pager animation (`isEInk` already gates these).
- Errors are black with an outline and a text label, not red.

## Not done yet

- Figtree and IBM Plex Mono (v2 fonts) are not bundled: conty still uses the system font.
- Settings, remote list and podcast screens only inherit tokens and SCSS, they were not reworked (see `design/implementation-plan.md`).
- No bottom navigation: the structure (library, folders, player, parental gate) is unchanged.
- Visual check on device is still required (iOS and Android, light, dark, e-ink, 1.3x font scale).
