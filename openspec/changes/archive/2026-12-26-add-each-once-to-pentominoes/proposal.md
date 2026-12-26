## Why

Pentominoes has one ruleset, and `2026-12-26-add-pentominoes` listed more. The owner asked
for those that fit what the engine can do today with little new code, and to leave the
rest (2026-12-26). One does.

## What Changes

A modifier, **Each shape once**: no two regions of the board have the same shape, anywhere
and not only side by side. Letters as now. All squares of one letter are then in one
region, however far apart, which is a deduction the first ruleset has none of. At most
twelve regions, so boards of up to sixty squares, to 6x10.

Today's boards, IDs and saves stay as they are: with it off nothing changes.

On such a board a shape that is laid is faint on its key. And Ctrl with a letter no longer
reaches a game: Ctrl+Z undid, and picked the Z too.

## Not built

- **One of each symbol** is Separate, which the collection has.
- **Marks on a border, alike or not alike**, need a clue on an edge of a board whose
  answer is its edges, its picture and its hint.
- **Walls counted** needs a second clue on a square, and Palisade's techniques beside
  these.
- **A choice of shapes** and **walls given** change little of the thinking for a setting
  each.

## Capabilities

### Modified Capabilities

- `pentominoes`: the modifier, its hint and its keys. `described-fill-game`: a division with every piece of
  another shape.

## Impact

`src/games/pentominoes/`, `src/engine/generate/pentomino-division.ts`, the deal's division
by variation, the `shaping` fixture, the help page, `view-interactive.ts`.
