# Design

## A note's need is replayed, never read off its marks

A step's marks name what its sentence points at, which leaves out what a player
sees at a glance, so a premise inferred from them misses notes the step rests
on. `servedPlan` leaves each note out in turn and makes the plan's firings again.
What is near a firing says only which notes to try first.

A trial asks the techniques built on its own marks, and does to them what the
walk does before each firing. On a board opened a square at a time a technique
reads the numbers shown so far, and the walk's own has gone on past them.

## The plan is walked again among the firings that serve

Dropping firings from a finished walk would leave sentences worded from a board
the player does not have, and an order that jumps about. The builder walks again
from the player's board, taking only firings that serve, so the walk's own
continuity applies. A plan that held nothing useless is not walked again.

A technique asked earlier than it was concludes less, and another must then make
the rest. So two walks choose their own order, and may take a note the last did
without where they are offered none of the serving firings; a third takes them in
the order they were proved in, where each is offered as it was. That ends the
exchange two techniques could otherwise keep up for ever.

## The replay is bounded by count

A plan ends at the last step proved within `MOST_OFFERS` trials, and the next is
made from the board it leaves.

## Givens are seeded, not hidden

Hiding a technique's firings would leave it stated and its sentence written. With
the fact in the marks, the technique has nothing to conclude and its pin fails.

## Left alone

A technique with no sentence (Pearl's `closed`, Rectangles' `uncovered`) is the
solver's check and can become no step. Group's `wing` comes from the shared Latin
library, whose other games speak it.
