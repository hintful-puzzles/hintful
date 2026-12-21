# Proposal

## Why

The owner asked by name (2026-12-21) for a game in which ropes, each with
its two ends in sockets on a board of holes, are hooked round each other,
and the player frees them by moving ends between sockets. A rope that is
straight with nothing on top of it comes off. In the games the owner showed,
a move is played out by a physics simulation, which no player can predict
and no hint can explain. The owner agreed (2026-12-21) to replace it with an
exact model: only the drawing looks physical.

## What Changes

- A new game, **Knots**. Ropes run between sockets on a grid of holes, some
  holes empty. A move lifts one end of a rope and drops it into an empty
  socket. A rope that lies on top of every rope it crosses, and is hooked on
  none, comes off by itself. The board is solved when every rope is off.
- **Moves follow rules, not physics** (design.md § "The rope model"): an end
  lifted goes over every rope in its way; a rope that passed under another
  and is laid back over it is hooked on it; a hooked rope whose over-leg is
  laid over the other again slides off it, and one whose under-leg is laid
  over it again is wound round it once more. Ropes otherwise slide freely
  over and under each other: only a hook holds.
- **A taut drawing**: each rope is straight between the hooks it is caught
  on, and each hook sits where the ropes through it are shortest, a convex
  problem the engine solves the same way every time.
- **A hint by search**, as Ball Sort's: the first move of a shortest way to
  clear the board, saying what it does (unhooks a rope, frees a rope).
- Only the mechanic is taken from the boards the owner showed: no other
  game's name, look, art, coins, lives or levels.

## Capabilities

### New Capabilities

- `knots`: the game's rules, params, description, generation, controls,
  hint, status bar and look.

### Modified Capabilities

- `described-position`: a board of ropes between sockets with hooks, its
  move, its taut drawing, its id segment and its deal.

## Impact

`src/games/knots/`, `src/engine/position/` (the rope model, its drawing,
input and deal), `src/describe/` and the schema, a capability fixture, the
help page and the icons.
