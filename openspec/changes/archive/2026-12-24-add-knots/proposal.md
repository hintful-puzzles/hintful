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
  and is laid back over it is hooked on it. Then every
  rope pulls straight as far as a real one could: one on top slips off
  another's end, and one beneath stays caught round its peg.
- **A drawing that is the state**: a rope is the line it lies along, and at
  each crossing one lies over, which is all the board holds.
- **A hint by search**: the first move of a short way to clear the board,
  saying what it does (unhooks a rope, frees a rope).
- Only the mechanic is taken from the boards the owner showed: no other
  game's name, look, art, coins, lives or levels.

## Capabilities

### New Capabilities

- `knots`: the game's rules, params, description, generation, controls,
  hint, status bar and look.

### Modified Capabilities

- `described-position`: a board of ropes between sockets with hooks, its
  move, its drawing, its id segment and its deal.

## Impact

`src/games/knots/`, `src/engine/position/` (the rope model, its drawing,
input and deal), `src/describe/` and the schema, a capability fixture, the
help page and the icons.
