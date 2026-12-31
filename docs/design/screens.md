# Screens (everything except the player)

Every screen exists in three boards: `Ios<Name>`, `Android<Name>`, `Eink<Name>` in [boards/](boards/). Pixel values are for the 390 x 844 boards. Player screens are in [player.md](player.md).

## Library: `*Library` (`app/components/PacksList.svelte`)

- Title "My stories" (large, 34ish bold). Top row on the right: round search button (48) and a **Grown-ups** pill (lock icon, primary tonal; outlined on e-ink).
- **Folders** are a horizontal row of tiles (Bedtime, Adventures, Songs on the board; the row scrolls sideways) (icon in a cookie or circle with the folder accent colour, name, "7 stories"). Existing `FolderView.svelte`.
- **Stories** are a 2-column grid of cards: square cover (16 radius), title (18 bold, max 2 lines), sticker badges ("4+" age on `colorTertiaryContainer`, "8 episodes"). A progress bar sits on the cover bottom when started. Six sample stories on the board.
- Mini player floats at the bottom (see player.md). Content scrolls under it.
- iOS: the screen is shown scrolled. The large title collapses into a frosted top bar with the inline title; covers scroll under a masked blur bar. Android: tonal cards (24), no scroll-under. E-ink: every card has a 2 dp outline, covers are black and white line art, footer is a 132 high white area with a top border, the grid pages instead of scrolling when a pager exists.
- Do not reduce the existing behaviours: selection mode, folder moves, colour picker, pull to refresh, add FAB.

## Grown-ups gate and sheet (`app/components/security/ParentalGate.svelte`, entry in `PacksList.svelte`)

Boards: `IosGate`, `EinkGate` (the gate), `AndroidGrownups` (the sheet after the gate). There is no Android gate board and no iOS or e-ink sheet board: apply the same layout, using each platform's treatment.

- **Gate**: sheet card "Ask your parents!", "Match the numbers please", the code written in words ("four · one · eight"), three progress dots, a 3 x 3 pad of big round digits (min 64), "Not now" text button. iOS card is strong glass over the blurred library.
- **Grown-ups sheet** (after the gate): header (cookie lock icon, "Grown-ups", "Only for parents"), group **ADD STORIES** (Download stories, Import files, Podcasts), group **THIS APP** (Look of the list, Settings). Rows are 72 high with icon, title, caption, chevron.

## Podcasts: `*Podcasts` (`podcast/PodcastSearch.svelte`, `PodcastsList.svelte`)

The board is the **find shows** screen. Title "Podcasts", subtitle "Find shows for your child", a search field (example text "sleepy"), filter chips (**Calm**, **Ages 3+**, **Songs**, **Stories**, multi-select), result count caption "4 SHOWS FOUND", then rows: cover, show name, age sticker ("2+"), "124 episodes", and a trailing **Add** button, or an **Added** state (tonal, check). The list of shows already followed is `PodcastsList.svelte`; give it the same row style. Map the chips to what `app/services/podcasts.ts` can actually filter; if a chip has no data source, drop it and tell the owner.

## Show: `*Show` (`podcast/PodcastDetail.svelte`)

Header: small caption "PODCAST", big show cover, show name, publisher ("Ocean Radio Kids"), age sticker, primary **Add to my stories** button. iOS uses a blurred cover backdrop with **no** scroll-under bar. Below: "EPISODES · 124" and rows: episode title, "5 min · Today" (duration and day), and a state control on the right (download ring / check / play, with a text state for assistive tech).

## Settings: `*Settings` (`settings/Settings.svelte`)

Grouped rows in rounded containers, group label above each (small caps, outline colour):

- **LOOK**: Colours (value "Violet", opens the Colours screen), Text size (value "Big", with a two-size "Aa Aa" slider), E-ink screen (toggle, caption "Black and white only").
- **LISTENING**: Sleep timer (value "Off"), Reading speed (value "1x").
- **THIS PHONE**: Stories on this phone (value "1.2 GB"), Language (value "English").

The board shows a **short** settings list for kids and parents. The real `Settings.svelte` has about 1200 lines of settings: **keep all existing settings and keys**, regroup them into these three groups plus a "More" group for the rest, and only restyle. **Sleep timer and Reading speed do not exist in the code today** (no matching setting found): treat them as new features, build them in a separate phase or ask the owner to drop them.

## Look and colours: `*Colours`

Reached from Settings, Colours. Radio cards (two per row, 171 wide, 24 radius, 3 px primary border when selected, check at the bottom right):

| Card | Caption | Preview colours (from the board) |
|---|---|---|
| Violet | The default | page `#F7F6FB`, ink `#14131C`, container `#ECEAF4`, primary `#5B45D6` |
| Sunny | Warm and bright | page `#FFF8E6`, ink `#3B2B00`, container `#FFE29A`, primary `#B45309` |
| My phone (Android only) | Uses its colours | sample teal: page `#F1F7F5`, ink `#0B2B29`, container `#D3EAE3`, primary `#0B6F6A` |
| E-ink | Black and white | `#FFFFFF` / `#000000` |

Then **LIST STYLE**: a three-way choice **Cards | List | Big covers** (the existing library view styles), and **Age stickers**: toggle "Show 3+, 4+ on covers".

Open questions for the owner (do not decide silently): **Sunny** is a new palette that only exists as a preview here (no dark values, no full role table). The repo has a `lunii` colour theme that the board does not show. Either Sunny replaces `lunii`, or it is added next to it, or `lunii` stays and Sunny is dropped. "My phone" is the existing `dynamic` theme (Android only, hidden on iOS).

## Download stories: `*Download` (`app/components/RemoteList.svelte`, `DownloadWebview.svelte`, `app/services/importservice.ts`)

- Back arrow, **Select all** pill, title "Download stories", subtitle "From the Family server".
- **Source chips** ("Family server", "School library"): selected chip is filled primary (black on e-ink). Maps to `SETTINGS_REMOTE_SOURCES` and `selectSource` / `addSource`.
- **Storage meter**: "On this phone: 1.2 GB" left, "18 GB free" right, a 6 dp bar (16 dp outlined on e-ink).
- **Pack rows**: cover 64, title (max 2 lines), "38 MB · 5 chapters", right side a checkbox (36, rounded square) or an outlined **On phone** pill when already installed. Rows are 88 high. Already installed rows are not selectable.
- **Bottom bar** (glass capsule on iOS, tonal on Android, outlined on e-ink): "2 selected · 75 MB" and a primary **Download** button (64 high). It scrolls over the list; add bottom padding equal to its height.
- E-ink shows four rows per page.

## Import files: `*Import` (`PacksList.svelte` `openFilePicker` flow, `importService.importContentFromFiles`)

- Back arrow, title "Import files", subtitle "Add story files from this phone".
- Card "Pick files from this phone" with caption "Story packs and audio files" and two buttons: **Choose files** (primary) and **Choose folder** (tonal).
- **READY TO ADD · 3** list. Row states: *ready* (check circle, "38 MB · Ready to add"), *adding* (progress ring with stop button, "112 MB · Adding 62%"), *needs a title* (**Name it** tonal button, "9 MB · Needs a title"). Tapping Name it opens a one-field dialog.
- Footer note with lock icon: "Files are copied into the app. Your originals stay where they are." Check this against the real behaviour of `importService` before shipping the sentence; if files are moved, change the text.

## Direction board: `Main`

Overview of the visual direction and the three platform treatments. Not a screen.
