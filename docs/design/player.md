# Player (one screen, two pages)

Boards: `IosNowPlaying`, `AndroidNowPlaying`, `EinkNowPlaying` (cover page), `IosRead`, `AndroidRead`, `EinkRead` (read page), `IosChoose`, `AndroidChoose`, `EinkChoose` (choose a path), `IosChapters`/`IosQueue` and Android/Eink twins (sheet), `Motion` (the transition).

Code today: `app/components/FullscreenPlayer.svelte` (pager of stage covers, `storyCanvas` cover, `showLyrics` + `toggleLyrics` + `onCoverSwipe`, `LyricsView`, `PlayerSurface`, `CActionBar` with `showPlaylist` and `showAllPlayableStories`), `app/components/player/LyricsView.svelte`, `PlaylistView.svelte` (bottom sheet over `storyHandler.playlist`), `BarAudioPlayerWidget.svelte` (mini player).

## Decisions

1. **The lyrics are a page of the player, not a screen.** Today a left or right swipe on the cover toggles `showLyrics`; keep that gesture and add a visible **Cover | Read** switch. Never push a modal or a new page for the words.
2. **Cover shrinks into the header** while the words slide in. Title and chapter line follow the cover. The controls squeeze into a compact dock so the text gets the height (about 250 pt more than a stacked layout).
3. **Chapters and Queue are always visible**: under the controls on the cover page, in the dock on the read page, and in choose-a-path. They open one bottom sheet with two tabs.
4. **Chapters = the chapters/episodes of the current pack or audiobook** (the list `showAllPlayableStories` already opens, built from the pack stories, see `app/models/Pack.ts` `isEpisodic` and `app/utils/audiobook.ts`). **Queue = what plays next** (`getBGServiceInstance().storyHandler.playlist`, today shown by `PlaylistView`). Confirm both in code before building; if they are not what the boards assume, stop and ask the owner.

## Parametric layout

The boards generate every state from one parameter `e` (0 = cover page, 1 = read page). Build the screen the same way: one layout, interpolated, not two screens.

Viewport 390 x 844. Values at `e = 0` and `e = 1`:

| Element | Cover page (e=0) | Read page (e=1) |
|---|---|---|
| Header row (y 48) | close chevron, Cover/Read switch centred | same, plus **Aa** text size button (right), shown from e >= .5 |
| Cover | 320 x 320, top 112, centred | 60 x 60, top 112, left 24 |
| Title | 30 bold at y 450, x 24 | 19 bold at y 120, x 94 (next to the thumbnail) |
| Chapter line | 16, under title | 13, under title |
| Words | hidden (opacity 0, translateX 40) | top 188 to 672, scrollable under the dock |
| Seek bar | top 534 | top 686, inside the dock |
| Time row | under seek | under seek |
| Transport centre line | y 648 | y 772 |
| Transport sizes | prev/next 76, play 104 | 44 / 56 / 44 |
| Chapters + Queue | 173 x 60 pills at top 716, labelled | 48 x 48 icon buttons at top 748, Queue count as badge |
| Dock (glass capsule) | none | top 672, height 148, radius 48 (e-ink: top 664, flat, 2 dp top border) |
| iOS backdrop | blurred cover | same |
| Android backdrop | tint wash from the cover | wash fades to plain surface |

Interpolation: `value = a + (b - a) * e`. The dock fades in on the last 40% (`ew = clamp((e - .6) / .4)`), words fade/slide with `ew`, the Aa button appears at `ew >= .5`.

Seek bar by platform: iOS 6 dp rounded track with ink fill; Android 28 dp tall wavy line (amplitude 3.4, period 20) in primary with a 4 x 22 thumb; e-ink 16 dp flat outlined bar, black fill. Android keeps the existing `progress wavy` behaviour while playing; e-ink never waves.

## Read page content

- Sentence list from the transcript (existing `LyricsView` data). Current sentence: tonal highlight behind the words (iOS and Android), **4 dp underline on e-ink**. Past sentences dimmed on iOS and Android; on e-ink nothing is dimmed.
- Tap a sentence seeks to it (existing `on:seek`).
- **Aa** opens a small text size control. *(Proposed: the board only draws the button. 3 steps, stored in `ApplicationSettings`.)*
- **E-ink**: five sentences per page above the dock, "Page 4 of 12" in the time row, auto-advance with the audio, no scroll animation. *(Proposed, not drawn: page turn by tapping the right or left half.)*
- *(Proposed, not drawn)* When the transcription setting is off (`SETTINGS_TRANSCRIPTION`), keep today's `toggleLyrics` guard behaviour (it explains where to enable it) and show the Read segment as usual.

## Cover | Read switch

204 x 48 pill, two 96 x 40 segments, thumb slides 96 pt times `e`. Glass track on iOS, tonal on Android, 2 dp outline with inverted thumb on e-ink. Real buttons with accessible names "Cover" and "Read", selected state exposed. The swipe gesture and the switch drive the same `e`.

## Motion

- 360 ms, decelerating (fast start, soft stop), driven by one value `e`; a drag on the cover scrubs `e` and settles to 0 or 1 on release (threshold 0.5, velocity wins).
- Frames shown on the `Motion` board: 0, 90, 180, 360 ms.
- **Reduce Motion** (iOS) and **animations off** (Android): cross-fade 150 ms, no movement.
- **E-ink**: no animation at all. Set `e` to 0 or 1 and redraw once.

## Chapters and Queue sheet

- One bottom sheet (iOS: glass sheet over the dimmed player; Android: tonal sheet; e-ink: a full page with a back arrow). Header: title, subtitle ("5 chapters · 8 min 40 s" / "Plays next: 3 stories"), close button.
- Segmented tabs "Chapters 5 | Queue 3" (counts as pills). The tab opened is the button that was tapped.
- **Chapters tab**: rows with state circle (check = listened, speaker = playing now, number = to come), title, caption ("Listened", "Playing now"), duration in mono. Current row uses primaryContainer (inverted on e-ink). Tap a row to jump there; footer "Tap a chapter to listen".
- **Queue tab**: "Playing now" (current story card), "Up next" (cover 56, title, age plus duration, grip handle to reorder), "Clear queue" outlined button. *(Proposed: empty state "Nothing is waiting", not drawn.)* Reordering and removal use the existing playlist splice logic in `StoryHandler`.
- Rows are at least 64 high. Sheet detents: medium and large on iOS; draggable on Android.

## Choose a path (packs with options)

Boards `IosChoose` etc. A pack in "pick one, then press OK" mode keeps the full screen player in its pack mode:

- Header: close chevron, "STEP 2 OF 4" above the story name.
- Big cover pager with left and right arrow buttons (64) over the cover edges, neighbouring covers peek.
- Name of the option (26 bold) and "Pick one, then press OK".
- Page dots (current dot is a pill).
- Controls: **Home** and **Listen** as labelled circular buttons, **OK** as a wide primary button (64 high, check icon). These keep the existing `canHome`, `canOk` logic.
- **Chapters and Queue stay visible** under the controls (same pair as the cover page, top 752). Bottom padding of the controls goes from 56 to 124 to make room.

## Mini player

`BarAudioPlayerWidget` keeps its role. On iOS it is a floating glass capsule over the library (cover 48, title, `3:12 / 8:40`, play 52, close). On Android a tonal card with a thin progress line. On e-ink a 2 dp outlined card on a white footer with a top border. Tapping it opens the player on the page it was left on.

## Accessibility

Switch, Chapters, Queue, Aa, and every icon-only button have labels. Chapters/Queue counts are read as "Queue, 3 stories". The words page is a list with the current sentence announced as selected. Respect Reduce Motion and font scale.
