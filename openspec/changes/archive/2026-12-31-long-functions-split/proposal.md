## Why

Route: `types-carry-the-rest`, step 6.

A function a change writes is held to 40 lines, and one it edits to the length
it had. Older ones are long, and adding a line to one means shortening another
line to pay for it. By Biome's count over production (2026-12-31), 371
functions run past 40 lines, 124 past 60 and 56 past 70; none passes 80, which
is the tree-wide cap. The two split
while `absent-values-fail-by-name` was done, `isLoss` and `reached`, read better
than what they came from.

## What Changes

- The functions past 60 lines are read. One with a part that has a name is split
  there; one that is a flat list, such as a table or a template, is left.
- The tree-wide cap on length in `biome.json` comes down from 80 to what is
  reached.
- Those between 40 and 60 are left to the change that next edits each.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: the target for a function's length is 70 lines.

## Impact

`src/`, `scripts/`, `research/`, `vite-plugins/`, `biome.json`. The replay
that compared the split code with the old found hints that failed after a
player's own input; those are mended too, and a guard plays every game so.
