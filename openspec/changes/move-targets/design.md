# Design

## Which planner gives a target

Measured 2026-12-30: each planner's line against an exact search on boards
small enough to exhaust, or a floor or a beam on larger ones.

| Planner (game) | Against the best known | Target |
| --- | --- | --- |
| toggles, brings, journeys, reaches, mends, folds | shortest by construction | `min` |
| gathers (Cube), tetrahedron and cube | shortest: 6 of 6 | `min` |
| gathers, octahedron and icosahedron | 8% and 51% over a beam | `par`, the beam's |
| slides, exact search, stated finish (Sixteen) | shortest: 60 of 60 at 3x3 | `min` |
| slides, exact search, a grown network (Netslide) | 20 of 20 at 3x3, but to one network of several | `par` |
| slides, stages, homing (Sixteen, Twiddle, Fifteen) | 2, 2.7 and 1.6 times | `par`, the arrangement beam's |
| looks (Flood) | 4 to 6% over a beam | `par` |
| pushes (Sokoban) | 2% over exact at 7x7; 9 to 14% over a floor at menu sizes | `par` |
| unhooks (Knots) | at most one move over on the four 4x4 boards settled | `par` |
| tours (Inertia) | 40% over exact | `par`, a beam's |
| untangles (Untangle) | 2 to 3 times a floor | `par`, from the points that can stay put |
| clears (Same Game) | 1.3 to 2 times a beam | `par`, the beam's |
| finishes, merges (Pegs, Pair Down) | every line is as long | `min` |
| follows (Mikado, Skein, Thrums) | a move a piece, and the pieces left are said | none |

The arrangement beam met the exact answer on all 16 3x3 boards tried of Fifteen
and Twiddle. Past 4x4 it strays (a 5x6 Fifteen from 151 to 277 moves), so its
line is capped at 1.4 times the least that tells the arrangements apart, fitted
to Fifteen's known means (53 at 4x4, about 101 at 5x5: it gives 57 and 102).
Twiddle's 6x7 board, and most of the largest Sixteen and Fifteen boards, say
the cap. Knots is measured on small boards alone.

## Decisions

- **A planner says how good its line is** (`Planner.aims`), beside the search
  that makes it so. No description states it: a game could not want it different.
- **A shuffled board's own shuffle is a line too**, so its target is the lesser
  of that count and the planner's. This replaces `(target N)`.
- **One number, never a padded one.** `min` cannot be beaten and `par` can, and
  the word says which.
- **It is worked out after the deal, never stored.** The worker that deals
  ahead does it, so a New game waits for nothing. A loaded board's is worked
  out once the board is on screen.
- **The ID does not state it.** An ID that lied about it would be believed.
- **Sokoban counts pushes.** A tap walks any distance and a key one square, so a
  count of walks measures the input used, and a target on it would be unfair.
