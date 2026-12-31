## Context

`research/technique-check/candidates/nurikabe.description.yaml` states the rules, a
play and a deal, and the engine deals from it. It moves to
`src/games/nurikabe/` and the candidate goes.

## What the screen found, 2026-12-31

Twenty boards a size, islands grown at random and a number on each:

- **One answer on 7, 7 and 5 at 3x3 to 5x5, and 1, 2 and 0 at 6x6 to 8x8.** A deal
  that throws boards away will not reach a playable size: it needs a mend, such
  as moving a number within its island or a square between island and sea where a
  second answer differs. Fourfold's and Norinori's mend regions so
  (`engine/generate/mend-division.ts`); ask first what a mend for both would be.
- **Four inherited techniques move something and finish nothing**:
  `fourfold.square`, `norinori.partner`, `norinori.alone`, `range.capped`. They were
  not proved sound here, only never wrong on 19 boards.
- **`range.cut` and `range.reach` are refused as stated.** Keeping one group
  joined is the sea's rule too, so look at what they read before writing anew.

## Settle first

- Whether it is a game of its own beside Range, Mosaic and Fourfold
  (`docs/new-game.md` § "Before you start"). The screen's answer is yes: it keeps
  none of their ladders.
