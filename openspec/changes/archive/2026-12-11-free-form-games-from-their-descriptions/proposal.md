## Why

Numgame, Cube and Untangle are the last moving-pieces games, the kind
`describe-the-whole-catalog/gaps.md` § "Moving pieces" calls free-form: each
near a model of its own. Numgame has six places and no grid, Cube rolls a
solid over square and triangle tilings, and Untangle moves points at real
coordinates joined by edges. Their rules and hint words are described and
compiled already, and the rest of each is its own code (about 7,900 lines of
TypeScript beside the descriptions at filing: Numgame 1,634, Cube 2,061,
Untangle 4,187), against `docs/doctrine.md` § "Where the engine is heading: a
game is its description". `describe-the-whole-catalog` takes them next (its
task 1.5), a mover with walls being archived.

## What Changes

- **Numgame and Cube become their descriptions alone**, each in its own
  commit, in that order (task 1.1). Their directories keep no
  TypeScript.
- **The position board gains what they need, each as a concept**, found by
  that gap list: a list board (places that are not a grid), a solid's faces
  rolled over a tiling, the gesture `pick` and the planners `folds` and
  `gathers`.
- **Untangle is split off** by 1.1 into `untangle-from-its-description`:
  it shares only the list board with the other two, and needs as much new
  again as both together (design.md § "The order, and the split").
- **BREAKING**: saves of the three games break, as the owner allows for a
  game moved onto its description. Game IDs still load as the same boards.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: a position game whose places are not a grid's
  cells, and what the board draws, deals and plans for it. A flip adds its
  game's delta with it (`numgame`, `cube`).

## Impact

`src/engine/position/`, `src/engine/input/`, `src/engine/hint/`,
`src/describe/` and its schema, the three games' directories, specs and help,
and the guides for what each flip adds.
