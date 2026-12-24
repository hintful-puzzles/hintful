## Why

The owner (2026-12-24), on Knots hints that take many seconds or give up: "our
philosophy is that only Unreasonable boards would have un-hintable positions;
so we need to identify this at the board drawing phase"; and, on the rope
code, whether there is nothing to share with other games.

Every dealt board was hinted at once. The refusals were on boards played on
from the deal, and they went by the moves made and not by the board: after
eight moves at random 23 of 30 deals refused somewhere in five walks, so a
deal that threw such boards out would have thrown out most (design.md). The
search was blind: it counted hooks, and most moves that loosen a tangle let go
of none.

## What Changes

- The rope search counts every crossing left, as one best-first search and not
  several in turn. It clears boards played far from their deal, in a fraction
  of the time.
- In every game whose hint searches, applying a hint past its reach goes back
  to the last position it finds a way from, where it showed the answer.
- A press where two ropes cross takes the top one.
- A Knots hint marks only the move, and says in words what it is for.
- A hint takes an end to a hole no rope covers, where one will do.
- An end let go of between holes lands in the nearest it may go to.
- Ropes in a ring in one spot are drawn as they lie, and crossings on a slant
  are given more room.
- `board/plane.ts` holds the plane geometry the rope board, the piles of
  sticks and ropes, Untangle's points, the path arrows, the tubes and the
  pointer sweeps each had a copy of, and `board/bucket-queue.ts` the queue of
  the rope search and the slide planner.

## Capabilities

### Modified Capabilities

- `knots`: what the search weighs, and that it clears boards played on.
- `engine-hints`: the way forward past a search's reach.
- `described-position`: the rope a press takes where two cross.
