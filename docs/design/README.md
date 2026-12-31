# Conty design v2 "kids edition" — implementation brief

Status: **design approved by the owner, code not started** (except the token pass listed under "Already in the tree").
Source of truth for look and behaviour: the boards in [`boards/`](boards/) (PNG, one per screen and platform) plus the numbers in this folder. When a board and a doc disagree, the board wins; fix the doc.

## What this is

A redesign of conty (Svelte-NativeScript kids story app, Lunii-like packs, podcasts, audiobooks) that is:

- **Quiet and artwork-led**: neutral surfaces, one violet primary, story covers carry the colour. Same language as `musicplayer/docs/DESIGN.md`.
- **Native per platform**: iOS = Liquid Glass (blur, lit edges, content scrolling under bars). Android = Material 3 Expressive (tonal cards, cookie shapes, wavy seek bar). E-ink = flat black and white, no animation, paged.
- **A kids app**: big targets (48 min, 64 to 104 for play), large rounded shapes, big text, few choices per screen, an always reachable parent area behind a gate.

## Read in this order

| File | Read it for |
|---|---|
| [tokens.md](tokens.md), [tokens.json](tokens.json) | colours, radii, sizes, type, glass recipe |
| [platforms.md](platforms.md) | what differs on iOS, Android, e-ink (and how e-ink is detected) |
| [player.md](player.md) | the unified player: cover page, read page, motion, Chapters and Queue sheet, choose-a-path |
| [screens.md](screens.md) | every other screen: library, grown-ups gate, podcasts, show, settings, colours, download, import |
| [components.md](components.md) | shared pieces to build once |
| [implementation-plan.md](implementation-plan.md) | ordered tasks, files to touch, acceptance checks |
| [boards/README.md](boards/README.md) | which PNG shows what |

## Rules for agents working from this folder

Follow `.claude/CLAUDE.md` (minimal diff, verify against the current code, yarn 4, Conventional Commits through the commit skill). In addition:

1. **Do not commit or push** unless the owner asks. Work on a branch, never `main`.
2. **One phase per change set** (see the plan). Do not mix token work with layout work.
3. **Never put a hex value in a component.** Use theme colours (`$colors`, `colorPrimary`, ...) so light, dark, `lunii` and `eink` keep working. New roles go in `tokens.json` first, then the theme files.
4. **E-ink is a first class target**, not a fallback. Every phase is done only when the e-ink board for that screen is matched (`isEInk` from `~/helpers/theme`).
5. **Text scales**: use `$fontScale`; nothing may clip at 1.3x. Targets stay at least 48 dp.
6. **Meaning is never colour or icon alone**: badges, states and toggles carry text.
7. **No visual verification is possible from the docs alone.** Say so in the PR when no device or simulator run was done; the owner checks light, dark, e-ink, 1.3x font on iOS and Android.
8. Boards are 390 x 844 pt phones. Pixel numbers in these docs are dp/pt at that size.

## Already in the tree (uncommitted when this brief was written)

A first token pass was made before the design existed: `app/themes/default.json`, `app/themes/eink.json`, `values/colors.xml`, `values-night/colors.xml`, `app/app.common.scss`, small edits in `PacksList.svelte`, `BarAudioPlayerWidget.svelte`, `player/PlayerSurface.svelte`, `app/variables.ts`, and `docs/DESIGN.md`. Check `git status` and `git diff` before starting phase 1: keep what matches [tokens.md](tokens.md), correct what does not. Never edited: `lunii.json`.

## Not covered by the boards

Landscape and tablet layouts, the Android Dynamic (Material You) colour theme beyond keeping it working, the Lunii hardware flow, translations (new strings go to `app/i18n/en.json` first). Keep the existing behaviour there and do not regress it.
