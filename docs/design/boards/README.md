# Boards

Rendered from the design file. 390 x 844 pt phones at 2x (780 x 1688), plus `Motion.png` (1480 x 844 at 2x). Standalone HTML with the exact CSS values is in [../boards-html/](../boards-html/) (open in a browser; Figtree falls back to the system font offline).

Name = `<Platform><Screen>`. Platforms: **Ios** (light, Liquid Glass), **Android** (dark, Material 3 Expressive), **Eink** (white). Light/dark shown is only what the board used; every screen must work in both.

| Screen | Boards | Spec |
|---|---|---|
| Library | IosLibrary, AndroidLibrary, EinkLibrary | [screens.md](../screens.md) |
| Player, cover page | IosNowPlaying, AndroidNowPlaying, EinkNowPlaying | [player.md](../player.md) |
| Player, read page | IosRead, AndroidRead, EinkRead | player.md |
| Choose a path | IosChoose, AndroidChoose, EinkChoose | player.md |
| Chapters sheet | IosChapters, AndroidChapters, EinkChapters | player.md |
| Queue sheet | IosQueue, AndroidQueue, EinkQueue | player.md |
| Cover turns into words | Motion | player.md |
| Parent gate | IosGate, EinkGate | screens.md |
| Grown-ups sheet | AndroidGrownups | screens.md |
| Podcasts (find shows) | IosPodcasts, AndroidPodcasts, EinkPodcasts | screens.md |
| A show | IosShow, AndroidShow, EinkShow | screens.md |
| Settings | IosSettings, AndroidSettings, EinkSettings | screens.md |
| Look and colours | IosColours, AndroidColours, EinkColours | screens.md |
| Download stories | IosDownload, AndroidDownload, EinkDownload | screens.md |
| Import files | IosImport, AndroidImport, EinkImport | screens.md |

Known board quirks (not requirements): the iOS read page lets the last sentence run under the dock on purpose (scroll under glass); the Motion board's middle frames overlap text on purpose (mid-transition).
