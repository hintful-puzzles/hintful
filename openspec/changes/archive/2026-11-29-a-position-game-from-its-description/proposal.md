## Why

A fill game can be its description alone; a planning game cannot. All
fifteen games whose description has `position:` still write their own
state, input, drawing, deal, game ID and hint, though their moves and
finish are compiled already (`describe-the-whole-catalog/gaps.md`
§ "Moving pieces", 2026-11-28). `one-model-for-moving-pieces` would put
pieces of several cells on an engine board that does not exist yet, so the
board comes first, as that gap list says.

## What Changes

- **`positionGame`**, the planning games' `fillGame`: the whole game built
  from a compiled planning module. A description with `position:` and
  `catalog:` is born, and its directory holds no TypeScript but its tests.
- **What a description names, each a capability**: the gesture for each
  move, painters for its layers, its deal strategy, its planner, its game
  ID and its menu.
- **Flip, then Fifteen, moved onto it.** Flip proves a tap, a dealt
  relation, a ruleset and a planner by name. Fifteen proves a guarded move,
  arrow keys that act at a piece, and animation that follows each piece.
- **Their saves break**: a saved move becomes the compiled move. The owner
  approved this for every game moved onto its description
  (`docs/descriptions.md` § "The file"). Their game IDs still load, the
  ones upstream writes included.

## Capabilities

### Modified Capabilities

- `described-position`: a planning game may be born from its description.
- `engine-input`: a declaring game's arrow keys may make its move.
- `engine-helpers`: `permParity` goes, as no game calls it.
- `flip` and `fifteen`: each is played from its description alone, and
  Fifteen's Solve plays its hint's slides.

## Impact

A new `src/engine/position/`, `src/describe/` (the planning description's
new keys, `compile-position.ts`, `bornFiles`), `src/games/flip/` and
`src/games/fifteen/`, whose TypeScript goes, and the guides for
descriptions, rendering, input and search hints.
