# Design

## Which planner gives a target

Measured 2026-12-30: each planner's line against an exact search on boards
small enough to exhaust, or a floor or a beam on larger ones.

| Planner (game) | Against the best known | Target |
| --- | --- | --- |
| toggles, brings, journeys, reaches, mends, folds | shortest by construction | `min` |
| gathers (Cube), tetrahedron and cube | shortest: 6 of 6 | `min` |
| gathers, octahedron | 8% over a beam | `par` |
| gathers, icosahedron | 51% over a beam | none |
| slides, exact search, stated finish (Sixteen) | shortest: 60 of 60 at 3x3 | `min` |
| slides, exact search, a grown network (Netslide) | 20 of 20 at 3x3, but to one network of several | `par` |
| slides, heuristic search | about twice a counting bound at 4x4 | none |
| looks (Flood) | 4 to 6% over a beam | `par` |
| pushes (Sokoban) | 2% over exact at 7x7; 9 to 14% over a floor at menu sizes | `par` |
| unhooks (Knots) | at most one move over on the four 4x4 boards settled | `par` |
| tours (Inertia) | 40% over exact | none |
| untangles (Untangle) | 2 to 3 times a floor | none |
| stages, homing (Twiddle, Fifteen) | 2.7 and 1.6 times exact at 3x3 | none |
| finishes, merges, follows, clears | the count is fixed, or a score is the aim | none |

A par two or three times the best is no aim, so a planner gives one only where
it was measured near the best. Knots is measured on small boards alone.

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
