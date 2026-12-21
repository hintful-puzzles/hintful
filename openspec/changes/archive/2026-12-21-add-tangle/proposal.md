# Proposal

## Why

The owner asked by name (2026-12-20) for Tangle: pairs of dots joined by
ropes that cross over and under each other, where a rope comes off only once
nothing lies on top of it. Mikado (`add-mikado`) built the same rule with
straight sticks first, and gave the engine what Tangle shares with it: wait
marks off the grid, the snag, the chain pull, a board of pieces painted in
stacking order and tapped at the topmost, and a deal that scatters pieces in
a random order. Tangle adds what makes it a game of its own (owner,
2026-12-20): ropes that curve, and an order read at dots. A rope runs through
another rope's end dot, and whether the dot lies over the rope or under it
says which rope is higher. A plain crossing says nothing.

## What Changes

- A new game, **Tangle**. Ropes, each with a dot at both ends, lie in a
  pile. A rope is picked up by tapping it anywhere along it, and comes off if
  no rope that crosses it lies above it; otherwise it snags, as in Mikado,
  and Undo takes it back. Wait marks, the chain pull and the hint work as in
  Mikado. Where two ropes cross, neither shows which is higher; where a rope
  passes through another's dot, the dot shows it, painted over the rope or
  under it.
- **Curved pieces on the sticks board.** A piece may be a curve through a
  few control points, drawn as a smooth line in its place in the stack, and
  tapped, traced and crossed as a curve. A rope's dots are painted in its
  place in the stack, so a dot over a rope covers it and a dot under a rope
  is covered.
- **A deal for ropes** that routes curves between pairs of dots and places
  some dots on other ropes on purpose, so that the order can be read. It
  refuses ropes that run along each other, a dot where two ropes cross, and
  a pile whose order the dots do not settle.
- **The hint may give a dot as why one rope covers another**, as Mikado's
  gives a crossing.

## Capabilities

### New Capabilities

- `tangle`: the game's rules, params, description, generation, controls,
  hint, status bar and look.

### Modified Capabilities

- `described-position`: curved pieces on a board of pieces in stacking
  order, the dots that read their order, and the rope deal.

## Impact

`src/games/tangle/`, `src/engine/position/` (the sticks drawing, input and
geometry generalized to curves; a new deal; the id segment for ropes),
`src/describe/` and the schema, a capability fixture under
`src/engine/testing/fixtures/`, the help page and the icons. Mikado's cases,
pins and saves hold the straight case unchanged. Only the mechanic is taken
from the board the owner showed: no other game's name, outlines, art or
lives.
