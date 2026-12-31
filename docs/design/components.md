# Shared components

Build these once, in `app/components/common/` (new files) or by extending the file named. Each has to work in light, dark, `eink`, and at 1.3x font. Names are suggestions; match repo naming.

| Component | Used by | Notes |
|---|---|---|
| `GlassSurface` (extends `player/PlayerSurface.svelte`) | dock, mini player, bottom bars, sheets, switch, round buttons | iOS: `iosBlurEffect` material plus 1 px lit border; Android: tonal container; e-ink: white, 2 dp black outline, no shadow. Props: `strong`, `radius`, `elevated`. |
| `SegmentedSwitch` | Cover/Read, Chapters/Queue tabs, List style | pill track, sliding thumb (animated except on e-ink), real radio semantics, min height 48 |
| `StickerBadge` | age (`4+`), episodes, counts | `colorTertiaryContainer` on `colorOnTertiaryContainer`; e-ink: 2 dp outlined pill. Always text. |
| `CountPill` / `CountBadge` | Queue count, tabs | small filled pill; badge variant sits on an icon's top right |
| `CookieIcon` | Android folder icon, lock, play | clip-path polygon, 8 or 9 lobes; iOS uses a circle, e-ink a circle with outline |
| `WavySeek` | player, mini player | iOS flat, Android wavy (existing `progress wavy`), e-ink outlined flat |
| `SheetHeader` | Chapters/Queue, Grown-ups, Gate | grabber, title, subtitle, close button 48 |
| `StateRow` | chapters, queue, downloads, imports, episodes | leading state circle (check, speaker, number, ring), title, caption, trailing value or action; min 64 high |
| `ProgressRing` | download and import rows | ring plus stop button, text state beside it |
| `ChoiceCard` | Colours | radio card with preview, selected border 3, check |
| `PillButton` | filled, tonal, outlined, text | min 48; sizes 48/56/64; e-ink: outlined, pressed = inverted |
| `PlayerFooterPair` | Chapters + Queue | morphs between labelled (173 x 60) and icon-only (48 x 48) from `e` |
| `Backdrop` | player, show screen | iOS blurred cover plus overlay; Android tint wash; e-ink none |

Existing pieces to reuse, not duplicate: `CActionBar` (`@shared/components`), `ListItemAutoSize(Full)`, `SelectedIndicator`, `FolderView`, `ColorPickerView`, `PlayerSurface`, `showBottomSheet` from `@nativescript-community/ui-bottomsheet/svelte`.

## Rules for every component

- Colours only from `$colors`; `isEInk` branches stay at the style level (outline, inverted state), never a separate component tree unless the layout truly differs (paged text, full-page sheet).
- Accessibility: `accessibilityLabel` on icon-only buttons, `accessibilityRole` on switch/radio/tab, announce state.
- Reduce Motion and e-ink disable movement; the end state must still be correct.
- No emoji; icons come from the existing `mdi-*` font (`mdi-playlist-music-outline`, `mdi-folder-music-outline` are already used by the player action bar).
