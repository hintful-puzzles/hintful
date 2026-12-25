## Why

The owner asked for it by name (2026-12-25), after the mobile game Sort Streak: "a
variant of our Ball Sort, with some aspects of Free Cell, allowing you to pick up strings
of different shapes, as long as you can land them".

## What Changes

A new game. Beads of several colors are threaded on strings, and each color has a string
of its own; one string or more is of no color.

- **Pick up a bead and every bead below it**, whatever their colors.
- **Put the run down** on an empty string, or where its top bead matches the last bead of
  the string, if all of it fits.
- **A string full of its own color is done**, and its beads leave it. A string full of
  another color is not.
- The board is solved when every bead is gone.

A player can get stuck, so the order of moves matters.

## Capabilities

### New Capabilities

- `string-sort`: the game, under a name of its own.

### Modified Capabilities

- `described-position`, for what design.md § "What the engine lacks" names.

## Impact

`src/games/`, `src/engine/position/`, `src/describe/`, a fixture, the help page and icons.
Ball Sort does not change.
