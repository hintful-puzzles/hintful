# Design

## Context

The owner's request (2026-12-20) was Tangle: pairs of dots joined by ropes,
where a rope comes off once no rope lies over it. They proposed building a
straight-stick game first, as the simplest form of the rule. They chose to
pick a rope by tapping anywhere on it, to have Thrums' snag and Undo in
place of lives, and to have Thrums' wait marks between pieces.

Engine survey (2026-12-20, line numbers as of that day; re-read them before
leaning on them):

- **Wait marks are generic, but tied to the grid.** `chainOf`
  (`src/engine/position/waits.ts`) is a pure function of the marks.
  `toggleWait`, `waitsLeft`, `falseWaits`, `pathUnder`/`squareOf` in
  `wait-input.ts`, and `pathsOf`/`tapped`/the snag in
  `src/engine/position/game.ts` all read a piece's number from a `{paths}` id
  segment, index cells as `y*w+x`, or take blockers from `module.wayOut`.
  The compiler emits `module.wayOut` from `deal.lay.out` alone.
  `compile-position-play.ts` refuses `play.waits` without `deal.lay`, and
  `compile-position-hint.ts` (`followsHead`) holds `follows` to the same
  shape. The `follows` planner's `nearest()` measures Manhattan distance
  along the way out.
- **A points board cannot be tapped.** `look.ts` throws when `points` are
  drawn without a `puts` gesture. `under()` in `points-input.ts` hit-tests
  points only. `segDist2` in `src/engine/points/geometry.ts` already gives
  the distance from a point to a segment. `tapInput` takes a custom
  `TargetGeometry` (`input.ts`), and cards boards use that seam.
- **No deal scatters pieces.** `arrange` deals a permutation of one layer;
  nothing places random segments.
- **Drawing has `drawLine` with a thickness** and no halo, curve or stacking
  helper. `spreadColors` gives pieces colors that differ from their
  neighbors.

## Goals / Non-Goals

**Goals:** Mikado as a description with no TypeScript of its own. The
engine pieces it needs, each generic and each with a capability fixture:
blockers named by the description, a segments board drawn and tapped, and a
scatter deal. Thrums unchanged in behavior.

**Non-goals:** curves and dots, which belong to Tangle (`add-tangle`, filed
after this change); difficulty tiers, see below.

## Decisions

### Blockers come from a definition, not from the deal

`play.waits` is `{noun, blocks, present?}`. `blocks(a, c)` is a definition
of the cell `a` a piece is keyed at and a cell `c`, true where a piece on
`c` blocks it; the compiler emits it as the module's `blockers`, which the
mistake check, the planner's next blocker and the hint read. The snag reads
the rules, as before. It is per cell and not per piece so that `follows`
can still take the nearest cell of a blocker, which keeps Thrums' plans as
they were. Thrums' `blocks` is its way out, `out`, and `deal.lay` now reads
the way out from there and states none of its own, so there is one source
(decided 2026-12-20).

A piece is a path (the `{paths}` segment, keyed by its head) or, on a board
with no paths, a place while the layer `present` is not 0 on it, numbered
one more than its index, because `toggleWait` treats 0 as none
(`WaitPieces` in `waits.ts`). On a list board `follows`' nearest blocker is
the nearest by index, which for Mikado is the lowest stick above; whether a
hint should name another is settled when the hint is read in 3.4.

*Alternative:* a dealt relation `over`. Refused, because the cover relation
follows from the coordinates and the stacking order. A second copy in the
description could disagree with the board.

### Mikado's position: four coordinate layers and a present flag

Each stick is a place of a list board of `n` places. Its layers are
`x1, y1, x2, y2` (whole numbers on a fixed square of coordinates; nothing is
dragged, so no denominator is needed); its height is its place. A pick sets
`present` to 0, a `blank` layer that starts at 1 (`start: 1`). `covers(a,
c)` is "`c` present, above `a`, and the two cross", written in the
description; since the desc refuses an end on another stick, two sticks
meet only by crossing properly. The finish is "no stick present". Solve is
Thrums': take off any stick that can come off, until none is left
(`leavingLine`, now counting any board's pieces).

### The sticks drawing

A new `draw: sticks` reads a place's two ends from named layers. It is
`sticks` and not `segments`, the word the desc codec already uses for its
parts (`src/engine/position/segments/`). It paints in the order of the
places: the desc lists the pile from the bottom up, so a stick's place is
its height and no `z` layer is needed (decided 2026-12-20, while building).
The square is `extentOf(n, density)` tiles a side, as a board of points is. For each stick it draws a wide line in the
background color, then the stick's own line, so that the stick below breaks
at each crossing. A stick is no line of `INK`: its color comes from
`spreadColors` over the crossing graph, so that two sticks that cross never
share a color. Removed sticks are skipped. A press held on a stick traces it
thinly over the pile, so that a buried stick can be followed, which is the
counterpart of Thrums' way-out line. Wait knots sit at a stick's middle.
Arrows run from the knot to the nearest point of the stick waited for,
using the collection's path arrow.

Two sticks that cross at their middles share a middle, so the arrow keys
step between the middles of each stick's longest stretch clear of every
crossing, which is where the cursor and a hint's ring are drawn, so that a
ring never sits on two sticks (`shownAt`).

### Taps hit the topmost stick within reach

The sticks board supplies a `TargetGeometry` to `tapInput`. It returns
the place index of the highest-`z` present stick whose `segDist2` from the
pointer is within reach, as `{x: i, y: 0}`. The reach is a fixed size in
screen pixels, so that a finger hits a thin stick. The tap, its `otherwise`
move (`catch`, the snag) and `waitInput` then run unchanged, once
`wait-input.ts` stops indexing places as `y*w+x`. `look.ts` stops requiring
`puts` where a board draws segments.

### The pile deal

`deal: pile` places (`scatter` already names the sliding blocks' deal,
`scatter.ts`) `n` segments with random ends, and lengths within a
band of the board's side. It rejects a candidate segment that has an end
within a margin of another segment, or that crosses another at an angle
under a bound (about 20°), or within a margin of either's end. It retries a
candidate a bounded number of times, then re-deals. Every stacking order of
straight sticks is solvable, top first, so the stacking order is a uniform
permutation and needs no check. The deal writes the coordinates and `z`
into the description. Coordinates are on a 1000-unit square, so exact
crossing tests stay within doubles: products stay under 2^53.

### Tangle reads its order at dots on ropes, and Mikado does not

In the board the owner showed (2026-12-20), a rope runs through another
rope's dot, and whether the dot lies over the rope or under it says which
rope is higher; a plain crossing says nothing. The owner holds that this is
what makes Tangle a game of its own, apart from Mikado. So `add-tangle`'s
generator puts dots on ropes on purpose, its drawing paints a dot in its
rope's place in the stack, and its hint may give such a dot as why one rope
covers another. Voronoi corners may still guide the routes, but not to keep
ropes off dots. It refuses ropes running along each other and a dot where
two ropes cross. Mikado keeps refusing an end on another stick; its order is
read at crossings, where the stick on top runs whole over the other, edged
in a dark line. (A halo in the background color, which broke the lower
stick either side of the upper, was tried and dropped at the owner's word
on 2026-12-20, for the sticks to lie as real ones do.) Only the mechanic is taken: no other
game's name, board outlines, art or lives.

### Difficulty is the number of sticks, for now

Like Thrums, size is the only setting. The depth of the cover graph (its
longest chain) and how few sticks are free at once are the natural
measures of hardness. Whether a tier should steer them is decided by
playing the game, and by measuring their spread across deals at each size.
It belongs in `add-tangle`, where curves give the generator control over
them.

### The description format

The desc is the sticks bottom to top: `x1,y1,x2,y2` per stick, sticks
separated by `;`, written by a new `sticks` segment of the id codec. Four
`values` segments could carry the numbers, but the segment is also where a
pile a player could not read is refused on load (`DESC_HIDDEN_ORDER`): a
planning game has no other place that refuses a desc by what it lays out.

## Risks / Trade-offs

- **Generalizing waits touches Thrums.** Its cases, hint pins and save
  fixtures pin the behavior. The refactor lands first, alone, with Thrums
  green before Mikado starts.
- **Thin sticks are hard to tap on a phone.** The screen-pixel reach and the
  topmost-wins rule answer this. A tap near two sticks takes the upper one.
  To pick up the lower one, the player taps along its length away from the
  crossing.
- **Many sticks crowd the board.** The deal's margins bound how many fit.
  The size menu stops where the deal rate falls.
