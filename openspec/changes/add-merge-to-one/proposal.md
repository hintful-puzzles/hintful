## Why

The owner asked for it by name (2026-12-25), after LinkedIn's daily puzzle Sumbreak.

## What Changes

A new game. The board is full of numbers, or nearly. Drag a number onto an equal one
beside it: the two become their sum on the square dropped on, and the other square is
empty for good. Finish with one number. Nothing slides, an empty square is a wall, and
corners do not touch. A player can get stuck.

## Capabilities

### New Capabilities

- `merge-to-one`: the game, under a name of its own.

### Modified Capabilities

- `described-position`, for what design.md § "What the engine lacks" names.

## Impact

`src/games/`, `src/engine/position/`, `src/describe/`, a fixture, the help page and icons.
Pegs and Number Game do not change.
