## Context

Filed 2026-12-15 by the architecture review, as one of the changes the
route `clean-after-the-restructuring` orders; it goes first. The crash and
its reach are in proposal.md. The reproducer is a scratch vitest that deals
Word Trail's default board, presses and drags left and right on a lattice
of points with `Midend.processInput`, and redraws with `RecordingDrawing`.
Rebuild it in-tree as the regression test; it is not in the repo.

## Goals / Non-Goals

**Goals:** no dealt clue kind can crash the redraw; Word Trail's broken
clues are drawn where a player can see them.

**Non-Goals:** changing what Word Trail checks, or how other games draw
their errors.

## Decisions

- **Placement per kind, decided at build.** `setup.ts` already classifies
  clue kinds (`lineClues`, `lineLists`, `valueMargins`, `slotClues`,
  `discKinds`, `centerKinds`, `play.gaps`, `counted`/`listed`). Fold these
  into one map from kind to placement, built once, and make `errorWords`
  read it. A kind the map has no entry for throws then, naming the kind. A
  missing case is then caught by every test that builds the game, not only
  by one that breaks that clue.
- **Where Word Trail's second board kind is drawn** is for the session to
  settle by running the app. The likely answer: a broken `trail` is drawn by
  its cells, from its `pos` field, as its pieces in error; a broken
  `lengths` record is drawn in the list beneath the board, as now. Confirm
  which kind is beneath first.
- **The complexity ratchet:** `errorWords` shrinks here. Lower
  `maxAllowedComplexity` in `biome.json` to the new maximum, as every change
  that shrinks a function does (the ratchet is owned by
  `ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [The map misclassifies a kind another game relies on] → the render
  scenarios and draw snapshots of every fill game run in the gate; a moved
  error mark shows there.
