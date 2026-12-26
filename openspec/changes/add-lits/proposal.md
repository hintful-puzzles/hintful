## Why

The owner chose it (2026-12-25) from `next-games`' candidates. Its only clues are the
regions, as in Norinori, but the shapes matter, which no shading game here asks.

## What Changes

A new game. Shade four squares joined in one piece in every region. All the shaded
squares join, no 2×2 is all shaded, and two pieces of one shape, turned or mirrored,
never touch along a side.

The genre's name is used here and in the change's id. The game gets a name and art of
its own.

## Capabilities

### New Capabilities

- `fourfold`: the game's rules, params, IDs, deal, controls, hint and look.

### Modified Capabilities

- `described-fill-game`: an answer dealt as tetrominoes with a region grown round each,
  and a part's piece drawn as one body.
- `description-formulas`: the places and the shapes of tetrominoes.

## Impact

`src/games/`, `src/engine/fill/`, `src/engine/generate/`, `src/describe/`, a fixture,
the help page and icons. Norinori and Boats do not change.
