## Context

`research/technique-check/candidates/kakuro.description.yaml` states the rules, a
play and a deal. It moves to `src/games/kakuro/` and the candidate goes. Its runs
are Crossing's.

## What the screen found, 2026-12-31

- **Digits at random do not settle a board**: 4 of 300 at 3x3. Redrawn one at a
  time where a second answer differs, 14 of 20 did (`redrawn` in
  `research/technique-check/screen-deal.ts`). The engine has no such mend.
- **Nearly every draw is refused from 4x4 on**, a run holding a digit twice. The
  engine's `uniform` sample draws each square by itself, so it needs a draw that
  keeps runs apart. Nothing above 3x3 is shown yet: ask that first.
- **Every square is in two runs.** On Crossing's walls most are in one, and no board
  of 60 had one answer.
- **No inherited technique reads a sum.** Killer Solo's and Keen's read cages, a
  partition, where a run is a term; ask whether they could be read of both before
  writing them again.
- The screen wrote each sum on its run's first square. Where a player sees them, in
  the wall before the run, is still to design.
