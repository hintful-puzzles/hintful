## Why

The owner chose it (2026-12-25) from `next-games`' candidates, for how it plays: a
puzzle of moves, near the rope games. **No capability that one game alone names gets a
second user from it** (`npm run fan-in`, 2026-12-25). It widens Inertia's slide to
several pieces, which another game could take.

## What Changes

A new game, of the kind known from the board game Ricochet Robots. Several robots
stand on a grid with walls between some squares. A robot moved goes straight on until
a wall or another robot stops it. Bring the marked robot to its target, using the others
as stops.

The genre's name is used here and in the change's id. The game gets a name and art of
its own.

## Capabilities

### New Capabilities

- The game's own, named with it.

### Modified Capabilities

- `described-position-game` and `description-formulas`, for what the engine gains. Their
  deltas are written with the code.

## Impact

`src/games/`, `src/engine/position/`, `src/engine/generate/`, `src/describe/`, a
fixture, the help page and icons. Inertia does not change.
