## Why

Pentominoes has one ruleset, and `2026-12-26-add-pentominoes` listed more. The owner asked
for those that fit what the engine can do today with little new code, and to leave the
rest (2026-12-26). One does.

## What Changes

A second ruleset, **Each once**: no two regions of the board have the same shape, anywhere
and not only side by side. Letters as now. All squares of one letter are then in one
region, however far apart, which is a deduction the first ruleset has none of. At most
twelve regions, so boards of up to sixty squares, to 6x10.

Today's boards, IDs and saves stay as they are, and theirs is the default ruleset.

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

- `pentominoes`: the ruleset. `described-fill-game`: a division with every piece of
  another shape.

## Impact

`src/games/pentominoes/`, `src/engine/generate/pentomino-division.ts`, the deal's division
by ruleset, the `shaping` fixture, the help page.
