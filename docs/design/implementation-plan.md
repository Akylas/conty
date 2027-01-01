# Implementation plan

Do phases in order, one change set per phase, never on `main`, no commit unless the owner asks. Each phase lists the files to read first, what to build, and when it is done. All paths are relative to the repo root. Where the plan says "confirm", stop and ask the owner if the code disagrees.

Definition of done for every phase: matches the iOS, Android and e-ink boards for the screens it touches; light, dark and `eink` all render; nothing clips at 1.3x font; targets >= 48; `yarn svelte-check` and `npx eslint <changed files>` pass; relevant Vitest tests pass (`npx vitest run <path>`); and the PR says plainly whether a device run happened. A visual check on device is always required by the owner.

## Phase 0: reconcile the token pass

- Read: `git status`, `git diff` on `app/themes/*.json`, `values*/colors.xml`, `app/app.common.scss`, `app/variables.ts`, `docs/DESIGN.md`.
- Do: make every value match [tokens.md](tokens.md). Bundle Figtree and IBM Plex Mono (iOS `UIAppFonts`, Android `res/font` or assets) or record that the system font stays.
- Do not touch `lunii.json`. Do not take the unrelated `.github/workflows/release.yml` change into this work.
- Done: contrast script passes (4.5:1 text, all roles), `eink` has only `#000000` and `#FFFFFF`.

## Phase 1: shared components ([components.md](components.md))

- Read: `app/components/player/PlayerSurface.svelte`, `app/components/common/*`, `@shared/components/CActionBar.svelte` usage.
- Build: `GlassSurface`, `SegmentedSwitch`, `StickerBadge`, `CountPill`, `PillButton`, `StateRow`, `SheetHeader`, `ProgressRing`, `ChoiceCard`.
- Done: each renders in the three treatments on a scratch page or in the screens that adopt it in phase 2; no screen behaviour changes yet.

## Phase 2: library and grown-ups

- Files: `app/components/PacksList.svelte`, `common/FolderView.svelte`, `common/ListItemAutoSizeFull.svelte`, `BarAudioPlayerWidget.svelte`, `security/ParentalGate.svelte`.
- Do: library layout per [screens.md](screens.md), the Grown-ups pill, gate sheet, grown-ups sheet (Download, Import, Podcasts, Look of the list, Settings), floating mini player (iOS glass, Android tonal, e-ink outlined). Keep selection mode, folder moves, colour picker, FAB behaviour.
- Done: library and gate boards matched; existing e2e in `e2e/` unaffected.

## Phase 3: the player (biggest phase, split into PRs)

- Files: `app/components/FullscreenPlayer.svelte`, `player/LyricsView.svelte`, `player/PlayerSurface.svelte`, `PlaylistView.svelte`, `app/handlers/StoryHandler.ts` (read only unless a queue API is missing).
- 3a: restyle the cover page: title block, seek, transport sizes, new Chapters + Queue footer pair, keep pager and shared-element transitions. Confirm what Chapters and Queue map to ([player.md](player.md), decision 4).
- 3b: the single parameter `e` layout, Cover | Read switch, swipe drives `e`, cover thumbnail and compact dock, words on the same screen (reuse `LyricsView` data and `seek` event, remove the swap `{#if showLyrics}` hard switch), Aa control. Reduce Motion cross-fade, e-ink instant page change and paged text.
- 3c: one bottom sheet with Chapters and Queue tabs (extend `PlaylistView`, reuse `showAllPlayableStories` content), reorder and clear queue through the existing playlist API.
- 3d: choose-a-path layout with the footer pair, 124 bottom padding.
- Done: all player boards and `Motion` matched; swipe on the cover still toggles the words; tapping the cover no longer opens anything extra; shared element transitions from the library still work; no regression for podcasts and audiobooks.

## Phase 4: podcasts and show

- Files: `components/podcast/PodcastSearch.svelte`, `PodcastsList.svelte`, `PodcastDetail.svelte`, `app/services/podcasts.ts` (read).
- Do: boards per [screens.md](screens.md). Confirm filter chips against what the search can do.
- Done: podcast boards matched, download rings show text state.

## Phase 5: download and import

- Files: `components/RemoteList.svelte`, `DownloadWebview.svelte`, `app/services/importservice.ts`, import flow in `PacksList.svelte` (`openFilePicker`, `importService.importContentFromFiles`).
- Do: new Download screen (source chips, storage meter, selectable rows, bottom bar with count and size) and Import screen (choose files/folder, queue of states, name-it dialog). Confirm the footer sentence about copying files, and whether multi-select download and "Name it" are possible with the current services; if not, list what service work is needed and stop.
- Done: both screens matched; import and download still produce the same packs as today.

## Phase 6: settings and colours

- Files: `components/settings/Settings.svelte`, `app/helpers/theme.ts` (`selectColorTheme`, `ColorThemes`), `ColorPickerView`.
- Do: regroup and restyle, new Colours screen with cards, list style and age stickers. **Ask the owner first** about "Sunny" versus `lunii`, and about the new Sleep timer and Reading speed settings (see [screens.md](screens.md)).
- Done: every existing setting still reachable with the same key; theme switching works including `dynamic` and `eink`.

## Phase 7: e-ink pass and polish

- Walk every screen on an e-ink device or with the `eink` theme: no gray, no animation, paged lists, inverted states.
- Run at 1.3x font scale, long French and German strings (`app/i18n/fr.json`), RTL not required.
- Add strings to `app/i18n/en.json` first; other locales fall back until translated.

## Tests worth adding (Vitest, pure logic only)

- The interpolation helper for `e` (clamp, `ew`, size lerps) extracted into a plain `.ts` module.
- Paging: sentences per e-ink page and "Page x of y".
- Queue reorder and clear logic if added outside `StoryHandler`.
Modules that import the NativeScript UI layer cannot be imported under Vitest: keep the maths in separate files, as `.claude/CLAUDE.md` describes.

## Open questions for the owner

1. **Sunny** theme versus existing `lunii`: replace, add, or drop? Sunny has only a preview palette on the boards (no dark values).
2. **Sleep timer** and **Reading speed**: new features or remove from the Settings board?
3. **Chapters and Queue**: confirm Chapters = chapters/episodes of the current pack and Queue = `storyHandler.playlist`.
4. **Fonts**: bundle Figtree and IBM Plex Mono, or stay on the system font?
5. **Podcast filter chips** (Calm, Ages 3+, Songs, Stories): real filters or placeholders?
6. **Import footer text**: are originals copied or moved?

## Status (branch `feat/design-v2`, nothing committed, no device run)

Checked with `svelte-check` (only the old `iosGlassEffect`/`iosBlurEffect` typing gap of the svelte-native JSX types remains) and `eslint`. No Vitest config exists on this branch, so `app/utils/playerLayout.ts` (pure maths) has no test yet.

- Phase 0: tokens match [tokens.json](tokens.json). System font stays (Figtree / IBM Plex Mono not bundled; mono uses `Menlo` / `monospace`).
- Phase 1: `PillButton`, `SegmentedSwitch`, `CountPill`, `SheetHeader`, `StateRow`, `RoundButton` in `app/components/common/`. `GlassSurface` = existing `player/PlayerSurface.svelte`. Not built (no screen needs them yet): `StickerBadge` (library badges are drawn on the canvas), `ProgressRing`, `ChoiceCard`, `CookieIcon`.
- Phase 2: library (default list style is now `card`: square cover, 2 line title, age and episode badges, progress on the cover), Grown-ups pill + `GrownUpsSheet`, restyled gate (the FABs are gone, their actions live in the sheet), mini player capsule. Android still has no gate (as before).
- Phase 3a/3b/3c: `FullscreenPlayer.svelte` is one layout driven by `e` (transforms only), Cover | Read switch, Aa control (3 sizes, `lyrics_text_size`), swipe on the cover still toggles, Chapters + Queue footer pair that morphs, `ChaptersQueueSheet` (tabs, jump to chapter, reorder, remove, clear queue).
- Phase 4: restyle of the podcast search and list rows only (cards 24, cover 16, **Add** button on search rows). Filter chips dropped (no data source in `podcastIndex`). Show screen untouched.

Not done: 3d choose-a-path layout (step label, arrows, dots), e-ink paged words ("Page x of y"), drag-to-scrub of `e`, Reduce Motion cross-fade, cookie shapes on Android, landscape layout of the player (the absolute layout assumes portrait), phases 5, 6, 7 (Download, Import, Settings, Colours, e-ink walk). Phase 5 needs the owner to confirm copy versus move on import; phase 6 needs the Sunny and Sleep timer / Reading speed decisions.

### Update (emulator pass, Android 17)

- Material segmented bar (`@nativescript-community/ui-segmentedbar`, new dependency) for the Chapters / Queue tabs; the Cover | Read switch stays custom (icons).
- Cookie shapes on Android through the `cookie9` css class (clip-path polygon in `app.android.scss`): play buttons (`CookieButton`), sheet and row icons. A clip-path only shapes the background of a view, so the mini player cover is not a cookie.
- Library: card, list and condensed styles drawn the same way (tonal card, cover 16, title, badges); folders are tonal tiles with a cookie icon. Podcast search has the new header and a pill search field, podcast detail has the show header, the episodes caption and tonal episode rows. Download has source chips and a storage meter instead of the outline textfield. Settings groups are tonal segments with big outer corners.
- Not verifiable on the emulator: the Download screen with the RMUH webview (the emulator's Chrome crashes on GL). Not done: multi-select download with the bottom bar (needs `downloadStories` to take several packs), Colours screen, iOS pass.
