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
- **Where Word Trail's kinds are drawn**, settled 2026-12-15 by the
  reproducer and the app. Neither is the `beneath` of the old code: Word
  Trail's list is `play.boxes`, not `play.list` or `play.counts`, so the
  kind that broke the redraw is `lengths`, once every edge is decided and
  the pieces miss a listed length. A broken length is drawn on the boxes
  beneath the board, each of its boxes with a thick red border (a 1px one
  was too faint to see in the app). `trail` is a spelled kind, never in
  `deal.universes`; its `means` reads only the dealt letters, so no mark
  breaks it, but it is placed all the same: along its squares, as the edges
  joining them on an answer on the edges, else as its cells.
- **A score of a board of rows is never broken** (Guess, Wordguess): the
  build-time check named it on its first run. Only the held answer ever
  fills such a board's values, so its probed kind's place is `never`.
- **An edge kind on an answer on the edges** (Net's and Path's walls) is now
  drawn as its edge; the old fall-through set `ERR_AT` on the tile whose
  index was the edge's, wrong though unreached, as a wall is fixed.
- **The complexity ratchet** (measured 2026-12-15): `errorWords` is 85
  after the change, but three other functions sit at the cap of 130, so it
  stays. Otherwise: lower
  `maxAllowedComplexity` in `biome.json` to the new maximum, as every change
  that shrinks a function does (the ratchet is owned by
  `ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [The map misclassifies a kind another game relies on] → the render
  scenarios and draw snapshots of every fill game run in the gate; a moved
  error mark shows there.
