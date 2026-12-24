## Why

By the rule adopted on 2026-10-31 (`docs/new-game.md` § "Before you start"), a
variation that only adds a rule is a modifier. Sheepfold's answer, shape and
rules are Loopy's word for word (compared 2026-12-24), and it adds one clue, the
animals, so every technique of Loopy's stays sound in it. It was built as a game
without asking that. The owner chose to move it (2026-12-24), the day it went
public.

## What Changes

- Loopy gains a modifier, **Animals**: a cell may show a sheep, which is inside
  the loop, or a wolf, which is outside. "Sheepfold" and "Sheep and Wolves"
  become search aliases of Loopy.
- The player can mark a cell inside or outside where the modifier is on. Whether
  plain Loopy offers it too is decided in the design: coloring cells is a
  standard Slitherlink technique, and a hint uses only marks the player can make.
- A board, ID, save and link of today's Loopy stay as they are.
- **Compatibility break, approved by the owner**: Sheepfold's page, icon and
  catalog entry go, and its saves and links no longer open.

## Capabilities

### Modified Capabilities

- `loopy`: the modifier, its marks, its techniques and hint.
- `described-fill-game`, `description-formulas`: what `add-sheepfold` gave the
  engine, whose deltas this change takes over.

## Impact

`src/games/loopy/`, `src/games/sheepfold/` (deleted), `src/engine/fill/tiling/`,
`src/describe/`, `src/describe/soundness.json`, the help page and icons. The
change `add-sheepfold` ends with this one.
