# Design

## Context

Split from `free-form-games-from-their-descriptions` (2026-12-10), whose
design.md § "The gap lists (task 1.1, 2026-12-10)", § "Untangle" is this
change's gap list, read at `709ebd44b`, and whose rules
(`describe-the-whole-catalog/design.md` § "What every group does") bind this
one. It starts once that change is archived, so that the list board is built.
Its first task reads the list again against the engine as it then is.

## What the list found that a builder must not miss

- **The compiled `place` is never listed**: it binds over every integer, so
  nothing in the engine that lists moves (rival judging, shuffles, `still
  allowed`) can serve; the planner makes every move.
- **The ID holds only the lines.** The start is laid round a circle from `n`,
  so the compiler's rule that `id` writes every layer bends for a laid start.
- **The crossing test's order is load-bearing**: `cross()` is not symmetric
  where a point lies on a line, and the description's `crosses` and
  `hint.ts`'s `crossingsAt` both read the later line first. A crossing pass
  that does not keeps the hint's counts one off the red lines.
- **The compiled view `crossed` costs 10 to 13 times `findCrossings`**: the
  draw needs a pass of its own.
- **The hint reads the snap preference and pixel constants** (`TS_MIN` 16,
  the 12 px grab, `PLAY_MARGIN` 8); the engine's planner is given no `Ui`.
- **Planners moved, none kept as the game's own**, as the owner chose for
  `pushes` and `tours`: `planar.ts` (626), `solution.ts` (280),
  `geometry.ts` (60), the search of `hint.ts`, `endgame.ts` (703) and
  `landing.ts` (55), and the generator's planar graph (171).
