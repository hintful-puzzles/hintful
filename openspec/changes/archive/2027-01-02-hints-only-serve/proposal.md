# Proposal

## Why

The owner found two hints that bring a player no closer to solving (2027-01-02):
Pentominoes said an edge inside a finished, walled-off region can't be a wall,
and Galaxies said the four squares under a dot belong to its galaxy. The owner
asked that the engine hold every hint to being useful, with no choice left to a
game, and that a useless deduction be impossible to define.

## What Changes

- Every hint step makes some of the answer, or is a note a later such step
  cannot be made without. The engine proves it by replay, for every game with a
  deduction ladder.
- What the rules give for free is read off the board before any technique is
  asked: the squares under a dot, and no wall inside one region.
- A technique that concludes only what is known already is refused by a check.
  Seven go: Galaxies' squares under a dot, Palisade's joined region, Rectangles'
  walled-in clue, Boats' squares beside a dealt segment, Net's side fixed by a
  stuck neighbor, and two of the test fixtures'.
- The per-game `showable` judgment goes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `engine-hints`, `engine-helpers`: which deductions are steps is the engine's.
- `described-fill-game`: two facts are given from the start.
- `galaxies`: the step for a dot's own squares goes.

## Impact

`src/engine/hint/serving.ts` (new), `src/engine/solve/`, every hint builder under
`src/engine/fill/`, five games' descriptions. No save, ID or preference changes.
A seed may deal a different board in the games whose ladder changed.
