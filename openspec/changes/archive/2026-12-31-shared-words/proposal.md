## Why

The owner asked which concerns were still each game's own and should not be, and
approved moving what can be moved into the engine "so that these inconsistencies
can't happen" (2026-12-30). Three were found:

- **What Unreasonable means.** Help says it is the only name for a level that
  takes guesswork. Lamps used it for boards its hint finishes (6 of 6 tried).
- **What a help page says of that level.** 28 games had it in a dozen wordings,
  some telling the player to save first and some not, and Path said nothing.
- **How the status bar is joined.** Some games put " · " between two things,
  others three spaces, and the moves came first in some and last in others.

## What Changes

- Lamps' level is Hard. A link that says `u` still opens. A guard deals boards of
  every game's Unreasonable level and holds that the hint does not finish them.
- The help build writes the paragraph for every game with the level. A game's
  description keeps only its advice on what to try (`help.tryFirst`).
- A game gives the status bar its parts (`Game.statusParts`), and the engine
  says the moves, the target and the gaps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ts-engine`, `engine-difficulty`, `help-pages`, `described-fill-game`,
  `engine-hints`, `repo-layout`, and the games whose status bar or level is
  named: `lamps`, `inertia`, `mines`, `blackbox`, `palisade`, `cube`, `sixteen`,
  `slide`, `sokoban`, `numgame`

## Impact

- Players see Hard for Unreasonable in Lamps, the same help paragraph in 29
  games, and the moves first in every status bar.
- Lamps' IDs are written with `dh`; `du` is read.
