# The Hintful identity: a logo, a board and a player's color of our own

## Why

Most boards are gray and most player marks on them are gray, black or a weak
green, so the collection looks bland and unlike the app around it. The review
behind this change (2026-12-30) measured it on every dealt board in the app: 26
of the 45 games from the original collection deal with under 2% of the board in
color, against 6 of our own 21. The gray is a leftover: the engine darkens the
host's white so that a white bevel highlight shows, and 4 of 79 games declare a
bevel pair. The player's digits read at 2.96:1 on a light cell. The logo, a
grid with a lit cell, says nothing about hints.

The owner chose the direction and the logo on 2026-12-30, from drawings.

## What Changes

- **The logo**: a 3x3 grid whose seven violet cells form an H, the other two
  white, in an amber speech bubble. A hint, speaking, with a puzzle in it.
- **The board**: pale blue paper in the light scheme and deep navy in the dark,
  owned by the engine, in place of a gray computed from the page. Cells, given
  cells, grid lines and walls follow it.
- **Ink**: navy on the light board and near-white on the dark one, in place of
  pure black and white. A piece that is black or white stays so.
- **The player's entries**: violet, the color of the pieces a player places, in
  place of green. Green is left to the cursor and what is held.
- **The catalog icons** are recolored with the boards.

No save, game ID, preference or control changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `engine-colors`: the engine owns the board's color; the bevel trio takes the
  board as it is; a player's entry is the pair's first hue.
- `project-identity`: what the logo shows.

## Impact

`src/engine/color/`, the engine's painters that draw a bevel, the palette path
to the app (`Midend`, `src/puzzle/components/view.ts`), the snapshots that
record colors, `public/favicon.svg`, `src/assets/icons/`, `docs/rendering.md`.
