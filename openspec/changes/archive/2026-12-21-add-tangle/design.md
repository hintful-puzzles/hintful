# Design

## Context

Mikado (`add-mikado`, archived) left these on 2026-12-20 (re-read them
before leaning on them): `draw: sticks` paints straight pieces bottom to top
with dark edges (`src/engine/position/sticks-draw.ts`); taps take the topmost
piece within reach (`sticks-input.ts`); the arrows step the cursor to the
nearest piece that way; `deal: pile` scatters straight sticks
(`pile-deal.ts`); the `sticks` id segment writes `x1,y1,x2,y2` per stick and
refuses a pile that hides its order (`DESC_HIDDEN_ORDER`); `play.waits`
names a `blocks` definition that marks, the chain pull, the snag and the
`follows` planner read. `GameDrawing` has `drawLine` and `drawPolygon` and
no curve.

The owner's word (2026-12-20): the order is read at dots on ropes, and a
plain crossing says nothing; that is what sets Tangle apart from Mikado. A
pick snags as in Thrums and Mikado; there are no lives.

## Goals / Non-Goals

**Goals:** Tangle as a description with no TypeScript of its own, the
sticks board and deal generalized so that Mikado is its straight case, and
a hint that names the dot that orders two ropes.

**Non-goals:** difficulty tiers beyond size until the deal's measures are
taken (below); free-form drawing of ropes by the player.

## Decisions

### A rope is a curve through a few control points

A rope is a smooth curve from one dot to the other through a small, fixed
number of interior control points (to be measured: two or three). The
desc lists each rope's points bottom to top. Drawn as a polyline of short
`drawLine` segments sampled along the curve, so `GameDrawing` gains nothing
and Copy image and every drawing backend draw it alike. Crossing, distance
to a press, the longest uncrossed stretch (`shownAt`) and the trace all work
on that polyline, so the straight stick is the one-segment case of the same
code, and Mikado's desc stays as it is.

Alternative: a curve primitive on `GameDrawing`. Rejected for now: it
touches every drawing (canvas, call log, tinted, recording) to save a
sampling the engine can do once.

### Crossings show no order; dots do

At a crossing, the two ropes are drawn so that neither reads as higher: the
upper is not edged over the lower. Each rope's two dots are painted in the
rope's place in the stack, so a dot over a rope covers it and a dot under
one is covered by it. The desc is refused unless every pair of crossing
ropes has its order settled by the dots, directly or through a chain of
ropes, so that the player can always deduce which rope to take.

Settled by the owner's playing: ropes are thin strings with no rim, as real
ones look. At a crossing each rope's color runs in from its own two sides to
the middle, so neither is drawn over the other even on a zoomed board. A
gray patch read as a drawing fault. No joint is painted where two ropes meet
at a dot, and a higher rope is painted again, clipped, over a lower rope's
dot.

### The rope deal

Lays the ropes from the bottom up. Each rope is laid at random through four
points and then tied: a bend moved onto a lower rope's loose dot, or a dot
moved onto a lower rope's bare bend, at most one tie to each lower rope, so
two ropes never run alongside between two ties. A rope may cross only ropes
its ties show it lies above, directly or through a chain, so every pile it
deals reads. Of six candidates that fit, the one that crosses most is laid,
which keeps the pile a tangle and not a chain of ties. A dot lies on a rope
only at a point the rope bends through, which keeps "on" exact on the
integer grid, and the desc refuses anything else near a dot.

A rope is 3 to 5 tiles long at every size, so a bigger pile spreads wider,
and a box check skips the geometry of ropes far apart. Measured 2026-12-21
at density 8: 12 ropes deal in 56 ms, 30 in 119 ms, 50 in 252 ms and 100 in
839 ms (1.3 s at worst). Longer ropes (4 to 7 tiles) dealt six times slower
and crossed a fifth more. The menu is 8, 20, 50 and 100; Custom goes to 100.

### The hint names a dot

Tangle's hint follows marks as Mikado's does. Where the player has no marks,
its sentence for a free rope says why each rope that meets it lies below
it: the dots that show it, outlined, through a chain of ropes where the
order takes one. A step that asks a rope to wait for one lying on it
outlines the dot that shows that too. Words name the dots as marks the
player can see, never the deduction's method.

### Difficulty

Size first, as in Mikado. The depth of the cover graph, how few ropes are
free at once and how long a chain of dots settles an order are the measures
to take across deals at each size before a tier steers any of them.

## Risks / Trade-offs

- **Generalizing the sticks board touches Mikado.** Its cases, pins and
  saves hold the straight case; the refactor lands first, alone, with
  Mikado green.
- **A crossing that says nothing may read as a drawing fault.** The help
  page says it plainly, and the owner sees it in play before acceptance.
- **Curves crowd a board faster than sticks.** The deal's measures bound
  the sizes.
