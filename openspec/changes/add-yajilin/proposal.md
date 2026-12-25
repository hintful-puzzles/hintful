## Why

The owner chose it (2026-12-25) from `next-games`' candidates. It is one of the best
loved loop puzzles, and the only one here where shading and a loop force each other.
It gives a second user to what only Tracks names, a mark on a square beside lines on
the edges (`play.squares`).

## What Changes

A new game. Shade some squares and draw one loop through the middle of every other
one. No two shaded squares are side by side. A square with a number and an arrow is
neither shaded nor on the loop, and counts the shaded squares that way as far as the
edge.

The genre's name is used here and in the change's id. The game gets a name and art of
its own.

## Capabilities

### New Capabilities

- The game's own, named with it.

### Modified Capabilities

- `described-fill-game` and `description-formulas`, for what the engine gains. Their
  deltas are written with the code.

## Impact

`src/games/`, `src/engine/fill/`, `src/engine/generate/`, `src/describe/`, a fixture,
the help page and icons. Pearl and Tracks do not change.
