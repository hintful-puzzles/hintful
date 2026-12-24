## Why

The owner chose this game (2026-12-19, `next-games`) as the second user of what
only Loopy uses: the tilings, the loop drawn along their edges, and the loop's
techniques. It is also a puzzle of its own. An animal says which side of the
loop its cell is on and nothing of the edges round it, so the player colors
cells as much as they draw lines.

## What Changes

- A new game, **Sheepfold** (the genre is known as Slitherlink "Sheep and
  Wolves"): draw one closed fence along the edges, with every sheep inside it
  and every wolf outside. A number counts the lines round its cell, as in Loopy.
  A cell shows a number, an animal or nothing.
- The player can mark a cell as inside or outside by pressing its middle, and
  the hint reasons with those marks.
- The engine gains what it needs, each as a capability another game could adopt:
  a mark on a tiling's faces, a formula for the way out of a face, clues drawn
  as pictures on a face, and a deal that gives a face one of two kinds of clue.

## Capabilities

### New Capabilities

- `sheepfold`: the game.

### Modified Capabilities

- `description-formulas`: the way out of a face.
- `described-fill-game`: marks on a tiling's faces, pictures on its faces, and
  one kind of clue a place picked at random.

## Impact

`src/games/sheepfold/`, `src/engine/fill/` (its `tiling/` most of all),
`src/engine/render/pieces/`, `src/describe/`,
`research/technique-check/describe-check.ts`, a fixture, the help page and
icons. Loopy's boards, saves and hints do not change.
