## Why

The owner (2026-12-25): "it is very confusing that there's no usual indication for
which go vertically and which horizontally", of Slide's Lengthwise ruleset, and asked
"to see about bigger boards".

On a Lengthwise board a block slides only along its longer side. Every block but the
key one is the same gray, and most shapes dealt are bent ones three squares by two, so
a player has to count squares to know which way one goes (seen in the app at 7x7 and
7x9, both schemes). The largest board is 7x9, its wall included: five squares by seven
to play in.

## What Changes

- **A block on a Lengthwise board shows which way it slides**, at rest and in the hand,
  without color alone saying so. "Any direction" boards look as they do.
- **Bigger Lengthwise boards**, as large as the deal and the hint are measured to bear.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `described-position`: a piece that shows the ways it can go.
- `slide`: its look, its bounds and its menu.

## Impact

`src/games/slide/` with its help, and `src/engine/position/` (`pieces.ts`, `journey.ts`).
The icon shows "Any direction" and stays. No ID or save changes.
