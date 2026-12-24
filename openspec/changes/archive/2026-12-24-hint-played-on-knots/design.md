# Design

## The deal cannot tell the boards that refuse

Measured 2026-12-24 with the search as it was, ten deals a size, five walks of
moves at random on each, the hints found of five by board:

| Board | After 3 moves | After 8 |
| --- | --- | --- |
| 4×4, 4 ropes | 4 5 5 4 5 5 4 5 5 5 | 4 5 5 4 3 5 3 1 4 4 |
| 5×6, 5 ropes | 5 4 5 5 5 5 5 4 5 5 | 4 5 0 5 4 5 3 2 4 2 |
| 6×6, 6 ropes | 5 5 5 5 3 5 5 5 5 3 | 5 2 4 3 2 2 4 3 3 2 |

Nearly every board refuses on some walk and is hinted on others. A check at the
deal would have kept boards by luck, and most would have failed a strict one.

## Decided: weigh each crossing left

The guess of what is left was twice the hooks, the ropes that stay and the ropes
on. Between two moves that let go of a hook the search saw no difference between
a tangle coming undone and one getting worse. With the places ropes cross
counted too, and all of it weighed at twice a move made, one search with one
closed set replaces the legs that each went on from the nearest position and
forgot what the last had seen. Compared on 360 positions, after 3, 8 and 15
moves at random at five sizes, with other weights (crossings alone, turns wound,
bends), with legs, and with a second guess tried where the first failed: none
did better.

| | Before | After |
| --- | --- | --- |
| After 1 to 8 random moves, six sizes | 57 of 300 refused (3 and 8 moves, three sizes) | 0 of 1,776 |
| After 15, five sizes | 48 of 72 refused (three sizes) | 3 of 400 |
| Play that follows the hint but for one move in three | 19 of 545 hints refused, the slowest 5.6 s (6×6) | 0 of 3,417, the slowest 0.8 s (five sizes) |
| A dealt board's hint, on average by size | 9 to 398 ms | 7 to 260 ms |

Following the hint from each of 360 positions played on at random cleared the
board, no position met twice.
One 4×4 board came to where no move is allowed at all, after 14 at random: the
hint proves it a dead end and goes back. Its lines on dealt boards are as long as the old search's or
shorter, so the deal asks what it did.

**The budget counts every move brought to rest**, refused and repeated ones too:
each costs as much, and uncounted, a budget of 160 let one hint run 25 s. It is
400: at 160, 4 of 288 positions were out of reach, all after 15 moves.

## Decided: past its reach, a hint goes back

What still refuses is a tangle nobody plays to on purpose. There the hint
offered to show the whole answer, which ends the puzzle. It now goes back to the
last position it finds a way from, as it does out of a dead end, and Redo puts
the moves back. The dealt position is always such a one. A board typed in whose
first position is past the search too is shown the answer, as before.

Of the other searched games (Ball Sort, Pegs, Sokoban, Slide, Sixteen, Netslide,
Same Game, Cube, Inertia, Twiddle, Fifteen, Flood, Flip), played by random input
on every preset, twelve boards a preset, only Pegs refused so: one board of
5×9.

**Not taken: an Unreasonable tier for Knots.** No dealt board needs one.

## Decided: a hint marks its move alone

The owner (2026-12-24), of a step with four outlined pegs beside its two rings:
"showing way too much". The outlines named the ropes a move freed or unhooked,
which the board shows once it is made. Worse, where to look takes outlines
before rings, so the first beat pointed at the ropes that stay and not at the
one to move. A step rings its end and its hole, and says in words what the move
is for.

## Decided: a cut rope ends at the edge over it, and slanted crossings get room

The owner, the same day, of three ropes in one spot: "looks weird". They lay in
a ring, which no painting order shows, so one was cut halfway between its two
crossings. Those were nearer than the ropes overlap on a slant, and the cut end
lay on the rope that should cover it. Now a rope is cut where it goes under,
its end following the edge of the rope over it, bends and all, so any distance
draws right. Two such crossings are also asked for the room their slant needs,
by the deal and by what moves bends apart after a move. By one count of tight
rings, dealt boards with one went from 10 in 96 to 5; the rest have no bend to
move.

Bends moved farther apart rest elsewhere, and a save replays its moves, so a
Knots save from before may open a little otherwise, or stop at a move now
refused. The owner (2026-12-24): "no harm in breaking old saves; the game is
still in active development". So the committed save of Knots, and no other
game's, was written anew.

## Decided: a hint keeps to clear holes

The owner, on hints to a hole a rope runs over: a player "actually can't tell if
it wouldn't entangle the rope". Hinted moves from 32 boards a size, some played
on, that went to such a hole, by what one costs in the search's queue (2 to a
crossing left):

| Cost | 4×4 | 6×6 | 6×8 | 8×10 |
| --- | --- | --- | --- | --- |
| 0 | 34% | 47% | 39% | 42% |
| 4 | 12% | 11% | 15% | 8% |
| 8 | 4% | 3% | 2% | 1% |

At 8 a line is 0.2 to 0.5 moves longer on the smaller sizes, no longer on the
largest, and as quick to find.

## Decided: a loose drop lands

Every point of the board was some hole's square, and a drop in the square of a
taken hole, or one the end may not go to, sent it back though a free hole lay
beside it. It now lands in the nearest it may go to. A drop on the middle of
a hole it may not go to still sends it back, and says why where the board does
not show it: there the player meant that hole. Only pieces that may land
anywhere do this; a peg that jumps has one or two squares to go to.

## What is shared, and what only looks alike

Shared: the facts of the plane (which side of a line a point lies on, whether
two segments meet, the distance to a segment or a line of points, a point along
a line by length, the points a fast drag passed), and the bucket queue.

Apart, each looked at:

- **Painting order.** A pile of sticks is in one order, by which it is painted.
  Hooked ropes lie over and under each other in rings, so `layering.ts` cuts one
  open; on a pile it would do nothing.
- **What is readable.** A pile's crossings must show an order, or its dots; a
  rope board's must keep a hook's two crossings apart. No limit is common.
- **The deal.** Piles are laid piece by piece. Ropes are tangled by moves kept
  by a score, which no other deal does.
- **The search loops.** The slide planner drops a repeated position before it is
  queued, which costs it nothing; the rope search cannot know one until its
  ropes are brought to rest. They share the queue and not the loop.
- **Glides.** Only the rope board's line changes shape on its way.
- **Where segments cross.** A stick's crossing is exact and has an angle; a
  rope's is a fraction on a board where no three points are in line.
- **`testing/polygon-yardstick.ts`** measures the engine, so it keeps its own
  distance.

**The directory stays**: `position/hooked-ropes/` is one helper of many parts,
the rope board, which a description takes by drawing `ropes`. It names no game,
and what in it was not about ropes is now in `board/`.
