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

Settled by playing: each rope keeps its dark rim, every rim is painted
before any body, and the overlap of two bodies at a crossing is patched in a
neutral gray of its own. A flat crossing let one rope's color run into the
other's, which read as the upper rope; the gray patch reads as "no order
here". No patch is painted where two ropes meet at a dot, and a higher rope
is painted again, clipped, over a lower rope's dot.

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

Measured 2026-12-20 at density 8 and ropes 30 to 55 hundredths of the side:
8 ropes deal in 19 ms, 12 in 39 ms, 16 in 111 ms and 20 in 328 ms (613 ms at
worst). The menu is 8, 12 and 16, and Custom goes to 20.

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
