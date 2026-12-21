# Design

## Context

The owner showed (2026-12-21) mobile games of the kind: ropes between
pegged sockets, hooked round each other; moving an end frees them; a rope
that is straight and has nothing on top of it vanishes. Each plays a move out
by physics (Verlet or particle ropes; prior art below). Skein (formerly
Tangle) left the rope drawing as thin strings on the sticks board
(`src/engine/position/sticks-draw.ts`), and Untangle the geometry of
segments crossing (`src/engine/points/`). Ball Sort is the exemplar of a
game solved by search with a hint that names what its move does.

Prior art, gathered by a subagent on 2026-12-21:

- No shipped game of the kind states its rule; every implementation found
  simulates ropes.
- With the ropes in a height order, a taut rope is the shortest path
  homotopic to it in the plane less the sockets of the ropes above it
  (Hoehn, Oversteegen, Tymchatyn, arXiv:1903.06737; Efrat, Kobourov, Lubiw,
  arXiv:cs/0204050). Two strands are in minimal position exactly when they
  bound no bigon (Farb and Margalit, *A Primer on Mapping Class Groups*,
  Prop. 1.7). A pair that is over at one crossing and under at another has
  no height order: it is a clasp, the hook of these games, and no source
  gives its taut geometry.
- Levels of move puzzles are dealt by scrambling forward and keeping those
  a search solves in a wanted number of moves.

## Goals / Non-Goals

**Goals:** a rule a player can predict and the hint can state; a drawing
that reads as taut ropes; a deal whose boards the search clears; the game as
a description, with the rope board an engine capability another game could
adopt.

**Non-goals:** simulating ropes; progression (levels, coins, lives).

## Decisions

### The rope model

Only contacts are topology; everything else is geometry and a height order.

- A rope runs between two sockets. A **contact** is where two ropes are
  wound round each other: each has one leg over the other there and one
  under. A pair with no contact has a **height order**: one lies above the
  other wherever they cross. A pair may hold several contacts (a **coil**,
  each a further turn), and its height order waits for the last to go.
- Each rope keeps its contacts in order from its first end to its second,
  and for each which of its two legs lies over the other rope. A rope with
  contacts on two ropes holds them in the order it reached them.
- A rope's shape is the polyline from its first socket through its
  contacts in order to its second socket. Two ropes cross wherever their
  polylines do, and the height order of the pair says which is on top.

A move takes one end of rope A from socket p to an empty socket q. The
stretch p→q is laid over everything. For each other rope B, with "crosses"
counted on the shapes before the move and the stretch counted against B's
shape:

| Before | Stretch crosses B (odd times) | Stretch does not |
| --- | --- | --- |
| A crosses B, under it | hooked: A passed under B and is laid back over it | unchanged |
| A crosses B, over it | A over B (slides off) | unchanged |
| A does not cross B | A over B | A over B (it was lifted) |
| Caught on B, the leg from A's nearest contact with B to the moving end over B | that contact goes; with none left, A under B | unchanged |
| Caught on B, that leg under B | wound again: a new contact beside that one, on both ropes | unchanged |

A new hook goes into A's contacts where A crossed B, and into B's where B
crossed A, so a hook made round a stretch of A that is already caught on C
comes before the contact with C: A is caught on B and then on C. The taut
drawing then pulls the three together where that is shortest, which is how
a rope wound round two at once lies. No move is refused but one to a socket
that holds an end.

A rope is **free** when it has no contact and lies above every rope it
crosses. It then has no obstacle, so it is straight: "straight with nothing
on top" in the owner's words. **Decided (the owner's playtest, 2026-12-21):
a free rope stays until the player takes it out**, a move of its own,
refused for a rope that is not free; the board is solved when every rope is
taken out. Taking one out moves no other rope's shape, since a rope with no
contact bends nothing. The player sees a rope come free and chooses when to
clear it, where ropes vanishing by themselves took the last step of every
untangling out of their hands.

The idealization: a rope whose shape changes (a contact made or let go)
slides over or under ropes, where a real rope could catch. Only a contact
holds. The help page says so in a sentence.

**A crossing a move brings about** between two ropes neither of them the
moved one, which did not cross before it, is ordered by which swept across
the other: a rope cannot pass under a pegged end, so a rope that swept over
another's socket lies over that rope, and a rope whose bend (a contact)
swept across another lies over it too. Of the two ropes' vertices, the one
nearest the new crossing says which: a socket, whose rope lies under; a
contact, whose rope lies over. A pair that crossed before keeps its order.
The player sees which rope swung across which, where a height order kept
from before is shown by nothing.

### The taut drawing

The contact points are placed where the total length of the ropes is least,
which is what equal tension in every rope comes to at rest. The sum of
Euclidean lengths of polylines through free points is convex in those
points, so the minimum is found by a fixed iteration from a fixed start,
the same on every run: Newton's step for every contact at once on the
length with each segment smoothed, halved until the length falls, and the
smoothing narrowed in steps (§ "Measured: the search"). All at once, because the contacts of a coil, and a rope round two
others, lie at one point at the minimum, and stepping one point at a time
holds each on the other; the smoothing lets a contact leave a socket it
started on. A contact on a socket is reached within a thousandth of the
grid's spacing. The rope is drawn as a string with a dark edge, and the
sockets as holes, empty or holding a peg of the rope's color
(`src/engine/position/hooked-ropes-draw.ts`). At a crossing the rope on
top is painted again over the other: the higher of the pair, or in a twist
the one its crossing says. It is painted for as far as the other covers it,
which a shallow crossing makes long, and stops short of a crossing nearby
where it lies under, so no repaint ends on another rope in a cap.

**Decided: a pair's contacts at one point are drawn as a twist**
(`src/engine/position/hooked-ropes-twist.ts`), the owner's direction of
2026-12-21, which retired the knot bead and the turn number. The two ropes
cross over and under in turn along a short stretch: `k` contacts give `2k`
crossings, each turn a rope round the other once, and where the ropes' legs
leave on the sides that make that count's parity wrong (two ropes crossing
straight through one hook), one more. The parity is the legs': two curves
between four fixed points cross an odd number of times where the points
alternate round them, so a count that grew by one a turn (it was `k + 1`,
and `k + 2` for the wrong parity) gave a coil of two the crossings of a
straight-through hook, and "unwinds once" changed nothing drawn (task
5.10). The first crossing has the first rope over where its first
contact's leg 0 is over.

The twist keeps the length the rules read (0.3 of a hole for each contact
and one more, and one more where the legs add a crossing), so room, the
search, the deal and every ID that loads are as they were; its crossings are
spread along it, as close as 0.19 of a hole on a coil of four. To keep
those apart, a rope is drawn narrower inside a twist, a ply of the two, and
a coil is drawn longer, up to 0.3 a crossing, where that still keeps clear
of its neighbors, the pegs and the twists placed before it. Each crossing is
painted as the run of its top strand between the two points where the
strands lie furthest apart, so no paint of one ends on the other. The stretch is straight, from the side both ropes come in on to the
side they leave by: where their legs alternate round the point, as a
sharp V hooked on another does, any bend crossed a leg.

**Decided: ropes and twists keep off the pegs, in the drawing** (task 5.7
and 5.8, the second reading of the hints). The taut shapes ignore pegs, so
a rope ran across another's peg on most boards read: over it, the peg hid
the crossing; under it, the rope was held with nothing to show by what. A
twist sat on a peg, or over a hole, the hint's target hole among them.
Refusing such a lay in play, as the deal refuses a straight one, was
measured and dropped: from dealt boards played on, 40% of legal moves at
4×4 with 3 ropes left a drawn rope within a rope's half width of another's
peg, 60% at 4×6 with 4, 65% at 5×6 with 5, 73% at 6×6 with 6. So the
drawing (`hooked-ropes-twist.ts`) does it:

- A twist is drawn at the nearest place along its four legs where its
  stretch keeps clear of every peg and its crossings clear of every empty
  hole, with room to its neighbors, its strands' ends far enough from every
  peg for a rope leaving there to go round it, no other rope lying along it
  (no more than 0.72 of one within 0.24 of its middle line, what a rope
  crossing it at forty degrees has), and clear of the twists placed before
  it (in that order, where not all can be had), and
  where the ropes drawn through it cross every rope, their own other
  stretches included, as many times as
  their taut shapes do there and pass no peg on its other side. A twist on
  a peg of its pair is one case of it. A single hook with no such place at
  its length is tried at half of it, as short as it is drawn where it lacks
  room, which a hook on its pair's peg often needs, but only after every
  place at its full length round a peg (below): at a third, tried until
  task 5.15, its crossings came a tenth of a hole apart, closer than the
  strands swing, and read as a lump (the fourth reading's C1 and C4). With
  the half and the third, before the rings: twists
  left on their point, 72 played boards a size (12 deals, 7 positions each),
  went from 5 to 2 at 4×4 with 3 ropes, 16 to 9 at 4×6 with 4, 51 to 45 at
  5×6 with 5 and 55 to 35 at 6×6 with 6, of 126 to 325 twists; none at a
  deal's start. Room reads the hook's own length, but a coil's room reads
  where a twist beside it is drawn, so a coil next to such a hook may gain
  room or lose it: the same random walks took other moves from there. A hole is given up for no more than
  half a hole beyond the place that clears the pegs: a coil of five
  crossings spans a hole and a half, and a grid a hole apart has no room
  for it between holes.
- **A single hook hemmed in by a peg is drawn round it** (task 5.14). The
  taut shapes pull contacts to a peg, a rope's foot most often, where no
  place along a leg clears it: the hook is then tried on rings round each
  peg within its clearance of the point, nearest first, under the same
  checks, and round its own rope's peg only on the side that rope leaves
  by, since behind it the rope ran on past its end (B3 after its first
  move). Twists left on their point, on the same 84 played boards a size
  (12 deals, 7 positions each): 0 to 0 at 4×4 with 3 ropes, 8 to 6 at 4×6
  with 4, 6 to 4 at 5×6 with 5, 33 to 17 at 6×6 with 6; the deal's cost
  did not move past its noise. Not for a coil: its room reads where it is
  drawn, and one drawn off its ropes' lines had room it lacks, so it stays
  cramped. Tried and dropped: a hemmed twist painted over its peg, where a
  rope's ply vanished on its own peg's color and three hooks at one peg
  made a knot of plies (E3 below); and, for a rope caught on two at one
  point, its twists along its own legs, which left 41 of 55 such ropes at
  6×6 folding where 42 had, as most of them sit at a peg where no place
  along a leg clears it. What is left is the model's: see § "Risks /
  Trade-offs", a hook hemmed in.
- **No rope folds back over a twist** where any place clearing the pegs
  folds none (task 5.15). Each rope comes into the stretch at its start and
  leaves at its end, so a place where a rope's leg lies behind the end it
  joins, a turn past 120 degrees, runs that rope back alongside the twist:
  a hook at one rope's own peg drawn along the other rope's leg did so, the
  rope going on past the twist's far end and back to its peg (the fourth
  reading's C4 at its start, the twist over the hint's ringed hole
  besides). Where every place folds one, the best of them stands. And a
  twist's axis, from the side its ropes come in on to the side they leave
  by, is turned where it folds a rope to the way that turns the ropes least:
  two ropes each bent round the other come in from opposite sides, so the
  sum of their legs' ways pointed nowhere in particular, and one rope came
  in at the stretch's far end. The best way is one of the four legs' or a
  bisector of two, so ten are tried, not a ring of them (72 cost deals five
  times as much).
- **A single hook is first sought clear of the holes and other ropes**,
  unfolded, within half a hole of its point, at full length or half, along
  its legs or round a peg; then as above. Where it lacks room it is only
  drawn shorter, but over a hole it hides a place an end may be moved to,
  as the hint's ringed hole in C4 at its start.

  Measured with the other changes of task 5.15, on 84 played boards a size
  (12 deals, 7 positions each, a scratch test), before and after, at 4×4
  with 3 ropes, 4×6 with 4, 5×6 with 5 and 6×6 with 6: twists whose
  crossings come closer than 0.15 of a hole, 5, 28, 63, 55 to none;
  twists folding a rope past 120 degrees, 59 to 35, 93 to 68, 118 to 73,
  109 to 66; with a rope within its clearance of an end, 8 to 5, 56 to 27,
  131 to 83, 141 to 92; positions with a rope drawn over a peg, 4 to 1, 13
  to 8, 13 to 17, 15 to 17. Moves refused as cramped went from 33.1% to
  33.4%, 20.1% to 18.5%, 17.8% to 17.9% and 20.5% to 20.7%. A deal (25 a
  size, 16 moves, line 3 to 6, budget 500) costs more, 82 to 108 ms at
  4×4, 131 to 232 at 4×6, 162 to 244 at 5×5, 632 to 765 at 6×6, its
  rejections
  much as they were: the placing passes are more.
- **Decided: clear of ropes is a preference, not a rule.** A coil whose only
  places with room have another rope along them (B1 of the third reading,
  a coil of three on a peg, teal through it) would be refused as cramped if
  it were binding, a refusal for a reason only the drawing has. Measured on
  84 played boards a size (12 deals, 7 positions each): 0 of 66 coils at
  4×4 with 3 ropes had a rope along them, 2 of 86 at 4×6 with 4, 2 of 58 at
  5×6 with 5 and 3 of 35 at 6×6 with 6. Breaking ties among equally clear
  places by the least rope alongside was tried and raised twists with a rope
  along them from 13 to 23, 13 to 30 and 10 to 26 at the three larger sizes.
  A rope within a twist's own clearance of either end of its stretch, where
  the strands part, is along it too, however steeply it crosses: it read as
  one of them (the fourth reading's C1, a coil's end on purple). A twist
  moves for clear ropes no further than for clear holes, half a hole past
  the nearest place that clears the pegs: further, the two ropes ran side by
  side down a leg to it (C2 after its first step). So where the taut point
  lies on a third rope, as in C2 after its first step and C1 after its
  first, no place near it is clear, and that rope still crosses the twist.
- A rope that would run across another's peg goes round it, on the side it
  passes; through the peg's very center, on the side the peg's rope leaves
  by, so the two cross beside the peg as the taut shapes count them to (a
  segment through a socket meets that rope), or the other side where the
  two are hooked and cross only in their twists. Where the peg's rope
  leaves on the side the strand goes round, the two cross beside the peg,
  and the strand goes round wider (0.48 of a hole from the peg's center, not
  0.33) so a stretch of the peg's rope shows before the crossing: at the
  rim, the rope on top hid where the other starts (task 5.12). Going round
  on the side it passes crosses nothing new, so the drawing shows the board the model
  holds, and the crossing beside the peg is painted over or under as the
  pair's order says. The strand leaves its line two radii before the peg
  and comes back two after, or halfway to the next peg it goes round, along
  tangents to the arc (task 5.15): an arc from the line itself went half
  round a peg on its line, and a rope through two pegs whose ropes leave on
  either side wound an S that read as caught on both (the fourth reading's
  C4, its last steps). Where an end of the strand's segment lies inside the
  wide arc, as a twist's end beside the peg may, the arc spirals out from
  it; the arc there had been the rim's (C3 after its third step).
- Where neither found room, the painter's order stands, and the deal
  rejects such a board (`ropeOverPeg`).

Measured, before and after, on 72 boards a size: 12 deals each played 6
random moves on (a scratch test). Drawn ropes within a rope's half width
of a foreign peg: 73 to 15 at 4×4 with 3 ropes, 149 to 5 at 4×6 with 4,
149 to 11 at 5×6 with 5, 216 to 27 at 6×6 with 6. Twists over a peg: 48 to
14, 82 to 5, 55 to 12, 94 to 22. Twists with a crossing on a hole: 27 to
19, 26 to 26, 47 to 45, 57 to 19, what is left mostly the long coils, which
no place between holes holds. No dealt board holds a rope over a peg, which
the deal now rejects. The coil's room rule reads the place, so a coil with
no place clear of the pegs is cramped; moves refused as cramped fell, the
place giving more room than it takes: 40% to 32% at 4×4, 26% to 15% at
4×6, 46% to 37% at 5×6, 31% to 24% at 6×6.

**Decided: turns take up length in the drawing, not the model.** The model
keeps its contacts at the taut point, so the move rules, the search and
every measured table above stand; the twist's length, a crossing every
0.3 of a hole, is a fact of the drawing in hole units, and the rules that
read it (room, § "The board, the id and the deal") read the same module,
so a refusal and the picture agree. Putting length in the model would
make the taut minimum place a coil as a stretch, a new solver, for no
change a player sees that the drawing does not already give.

### The board, the id and the deal

The board is a grid of holes (the owner's: 4 by 4 with 3 ropes; the size
menu is measured). The id writes each rope's two sockets and its hooks in
order, each with its leg bit, and each pair's height order; it refuses a
hook the shapes cannot hold. The deal lays straight ropes at random with a
random height order, none lying over another's peg, then makes random
moves of an end, and keeps a board whose clearing, found
by the hint's search within its budget, is in the size's range and has no
rope free at the start (`src/engine/position/hooked-ropes-deal.ts`). The
range's low end is exact at two, since the search tries every first move,
and above that a guess: the search's line is short, not proved shortest.

**Decided: two turns at most, and no rule of room** (the owner's second
playtest, 2026-12-21, replacing room as a rule for a coil). Room refused
moves for a reason the board showed nowhere: the owner, moving an end to
take its rope's crossing with another away, was refused in silence, the
move winding that pair a second time in a crowded middle. More than two
turns of one pair is tedious, with no puzzle in it. `moveEnd` refuses a
carry that leaves a pair wound more than twice, and more than before
(`"wound"`), so play, the search, the deal and the hint follow at once; it
counts contacts and solves no shape. The ID loads any board, and play on
one wound more is toward fewer. A twist with no room is drawn shorter, a
coil as a single hook was, never with its crossings closer than half
`CROSSING_GAP`, or round a peg. A refused drop says why in the status line
until the next input (`PositionRules.refusal`), the engine's, since a carry
refused in silence reads as broken in any game. Under random play from a
deal, 12 deals a size and 20 moves each, the rule refuses 10.6% of
candidate moves at 4×4 with 3 ropes, 4.9% at 4×6 with 4, 5.7% at 5×6 with
5 and 6.4% at 6×6 with 6; random play winds more than a solver does.

**Decided: a deal hooks a pair once at most** (the owner's third look,
2026-12-21). A pair hooked twice is drawn as a coil of four or five
crossings, and unwinding it is one move made twice: the owner found it
repetitive, with no puzzle in it. The deal's random walk refuses a move
that winds a pair past `DEALT_TURNS`, one; play keeps two. Rejecting a
dealt coil afterwards instead was slower at every size (4×4 with 3 ropes
1.8 s a deal, median of 12). With the walk's limit, 4×4 with 3 ropes took
0.8 s (4 s at worst), as three ropes hooked once a pair are seldom all
caught; with 4 ropes, 70 ms, so the smallest preset and the default have
4. Medians at 4×6, 5×6 and 6×6: 150, 95 and 105 ms, against 50, 55 and
105 with coils.
The deal also rejects a board with more than two crossings within 0.15 of
a hole, a rope and a half's width, of one spot (§ "Measured: twists and
room"), and one with a rope caught on two ropes at one point of the taut
shapes. The drawing moves those two twists apart along the rope's legs, so
the pile-up rule, which reads the drawing, does not see them, and the rope
folds back between them into a cluster (the third reading's B4, task 5.13).
That rule costs a deal up to a third more: 56 to 67 ms at 4×4 with 3 ropes,
82 to 79 at 4×6 with 4, 198 to 264 at 5×6 with 5, 466 to 571 at 6×6 with 6,
25 deals a size, under load.

**The board as layers** (`hooked-ropes-layers.ts`). A planning position is
a value a cell in each layer, and a rope's contacts are a list as long as
its winding, which no formula can state or play. So the holes are the
grid's cells, and the board is two layers. The **pegs**, a value a hole (0
empty, else the rope and which end), are what the description's move
carries from hole to hole, as Ball Sort's carry does, so the move, its
gestures and `finish` (no peg left) stay formulas. The **tangle**, each
rope's contacts in order and each pair's height order, is one layer of
numbers as long as it needs, which only the rope board writes and no
formula reads; after the compiled move carries a peg, the rope board lays
the rope (`moveEnd`), and after one that empties a rope's two holes it
takes the rope out, which it refuses unless the rope is free. A capped encoding in
layers of a value a cell was weighed and refused: it would refuse a move
past the cap, and the spec refuses none.

**The id** (`segments/ropes.ts`): each rope's holes `a-b`, then its
contacts in order, each a number the other rope writes too and `a` or `b`
for its leg over, then `/` and each pair's height order as a bit. It
refuses two ends in a hole, a contact not on two ropes once each (the
"hook the shapes cannot hold": any other contacts the taut drawing places).
A straight rope over another's peg loads: play reaches one, and every
position play reaches loads from its ID; the drawing takes the rope round
the peg, so its order shows. A rope free at the start loads, though a dealt
board never has one: free ropes are a state play reaches.

### The hint

A search over boards (sockets, hooks, height orders) gives the first move
of a short clearing: best first, guessing a move for each contact left and
one for each rope to take out (`src/engine/position/hooked-ropes-search.ts`).
Where a rope is free, the one move it tries is taking out the first free
one: a free rope is held by nothing and holds nothing, so it only waits, and
the order free ropes go in changes no other. A line's take-outs are no part
of its length as the deal and the hint's `left` count it, so the measures
below still read in moves of an end. A shortest one is out of
reach past three moves (§ "Measured: the search"), so the words never say
"fewest". Its words
say what the move does on the board: takes a free rope out, lets a hook go,
lays the rope across another on top, frees ropes. The planner is `unhooks`
(`planners/unhooks.ts`), with a budget of 3,000 positions.

**Decided: another rope is shown by its pegs, never named by its color.**
Ball Sort names a ball's color because each color has a symbol of its own;
a rope has none, and `docs/hints.md` forbids telling marks apart by hue.
The step outlines the other rope's two pegs and says "the rope on the
outlined pegs". The ring and the outline are drawn round the peg, not the
hole's square, which would sit over the ropes and twists beside the peg.
The outline is a box and the ring round, as in every game: drawn both
round, they differed by color alone, and the where-to-look tier's lone
outline read as the move.

**Where to look shows the outlined rope, as the engine orders it.** The
outline names what the move is for: the rope it frees, unhooks its rope
from, or lays its rope across. That is the pointer Slide's "makes room for
the outlined block" and Inertia's outlined gem give, and it leaves the move
itself (which end, which hole) for the player to find; ringing the end
first would give half the answer. A step with no outline shows its end
alone.

**The target hole's ring is the engine's.** It reads dark because the app
rims a light ink in black (`edgeFor`, `puzzle/mark-flash.ts`) so that a
mark reads on any content. It sits on the board clear of the dark hole,
and in Chrome it stands apart from it.

**"Lays it across" is a new crossing, not a change of order.** Under the
move's rules a rope that crossed under another and is laid back over it is
hooked, never simply over it; what a move can do without a hook is bring
its rope to cross one it did not, on top. That holds on 77 of 1,200 legal
moves from 20 dealt 4×4 boards, and the search's line seldom opens with
one: 2 of the 258 positions the scan walked, one of them pinned.

### Input

A free rope shines, a light halo round its body, and is taken out by a tap
on it: on either peg, or anywhere along it as Skein picks a rope up, a press
held on it drawing it over the rest until it is let go; or by Enter on
either peg. The carry states its take-out (`takes`), so the engine's carry
input makes it, and a rope's body is found by the rope board's drawing
(`ropeAt`). A tap on a peg of a rope that is not free picks its end up as
before.

Drag an end to an empty socket, or tap the end and then the socket (Ball
Sort's carry). The arrows move a cursor between sockets; Enter lifts the
end on it and drops it on another. The lifted end is drawn raised over
everything, its rope following, before it lands. A carry on a grid had an
arrow name the target that lies that way, which suits a hop and not an end
that may go to any empty hole. **Decided:** a carry whose target is any of
the board's cells, read apart from the source, walks the cursor while the
end is lifted; the compiler derives it from the move, as Ball Sort's tubes
walk theirs.

**A press judges one piece's moves.** A move's legality lays it and, for
room, solves the laid board's shapes and places its twists. The carry input
asked a position's every move on a press that met it first, 288 at 6×6 with
6 ropes, which took 90 to 360 ms in the dev process (the owner found moving
an end too slow; the view drops drag events while a press is pending). Now
`PositionRules.moves` takes a `keep` the input fills with the pressed
piece, asked before legality; `ropesLaid` keeps each verdict per position;
and a laid board with no coil, the most, has room without its shapes
solved, the sweep's height orders, which room never reads, left out. A
press measured 0 to 13 ms on the same boards, the drag and the drop 1 to
3 ms (2026-12-21).

### Measured: one hook a pair refuses too often (2026-12-21)

The model first held one hook a pair, and refused the two moves that would
wind a rope further: laying a hook's under-leg over again, and hooking a
rope round a stretch already caught on another. Random walks of 40 moves from straight ropes at random heights, 200
walks a size, the move's end, rope and empty socket drawn at random, no
rope coming off:

| Board | Refused: winds twice | Refused: round two at once | Hooks let go | Of those, another pair's crossings changed |
| --- | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 8.0% | 1.8% | 483 | 48 (10%) |
| 5×5, 5 ropes | 10.3% | 6.1% | 490 | 153 (31%) |
| 6×6, 8 ropes | 12.7% | 11.0% | 396 | 201 (51%) |

Random moves are not a player's, but a refusal in one move of six to
four is too many: the refusals are what the model could not hold, not rules
a player would guess. **Decided: the model holds them** (§ "The rope
model"): a pair holds any number of contacts, and a new hook goes where its
rope crossed. The cases of each, worked by hand, are in
`hooked-ropes.test.ts`, the taut shapes checked against the point where the
pulls on each contact cancel.

### Measured: contacts hold every move (2026-12-21)

The model above, the same walks (`hooked-ropes.ts`, the walk a scratch
test, 8,000 moves a size):

| Board | Refused | Contacts made | Of those, a coil's further turn | Most on one pair | Most on one rope | Cost of a move |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 0 | 1,354 | 715 | 8 | 9 | 0.35 ms |
| 5×5, 5 ropes | 0 | 2,255 | 1,056 | 7 | 12 | 0.98 ms |
| 6×6, 8 ropes | 0 | 3,443 | 1,246 | 6 | 11 | 2.2 ms |

Random walks wind ropes far more than a deal of a few moves will; the deal
(task 2.2) bounds the turns it keeps. A move's cost is mostly the taut
drawing, solved again for every move and every coming off: the search
(task 2.1) measures whether that bounds its depth.

**A crossing that appears when a contact lets go.** When a rope
straightens, a pair that did not cross may come to, and which lies on top
is then the height order, which nothing on the board shows. In the walks
above, of the pairs neither of them the moved rope, with no contact, whose
crossings a contact let go changed:

| Board | Moves letting a contact go | Of those, another pair's crossings changed | Pairs that came to cross | Pairs that stopped |
| --- | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 908 | 104 (11%) | 68 | 35 |
| 5×5, 5 ropes | 1,149 | 443 (39%) | 298 | 289 |
| 6×6, 8 ropes | 1,246 | 823 (66%) | 923 | 876 |

Counted over every move, not only those letting a contact go, the pairs
that came to cross (the same walks, by what the move did; and of all of
them, how many of the two ropes changed shape, and whether the crossings
came odd, a rope swept over a socket, or even, a bend swept across):

| Board | On a contact made | Let go | Neither | Both changed shape | One | Odd | Even |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 59 | 68 | 55 | 85 | 97 | 162 | 20 |
| 5×5, 5 ropes | 272 | 298 | 304 | 538 | 335 | 707 | 167 |
| 6×6, 8 ropes | 1,149 | 923 | 737 | 1,898 | 901 | 2,250 | 559 |

"The rope that straightened passes under" would leave the larger part
undecided, both ropes having moved, and the crossings come on every kind
of move. **Decided:** the rope that swept lies over (§ "The rope model"),
which every case decides. It solves the taut drawing once more a move:
0.73 ms on 4×4, 1.9 ms on 5×5 and 4.3 ms on 6×6, which the search (task
2.1) brings down by keeping each board's shapes.

### Measured: the search (2026-12-21)

Boards dealt from straight ropes at a random height order by 8 or 16
random moves, none coming off, and kept where no rope is free, in a
scratch test, counting work rather than time.

**The drawing first.** Weiszfeld's step, which the drawing used to take,
hit its 200-round cap at each of the four finest smoothings on a third of
the boards a search met: two contacts closing on one socket together
converge slowly under it. Newton's step on the same smoothed length takes
37 to 42 rounds a board, against 468 to 532 (109 to 189 boards a size, from
random walks), and is the more accurate: at the cap Weiszfeld left contacts
up to 0.01 to 0.03 of a spacing off the socket the minimum puts them on,
which changed how many times a pair crosses on 1, 2 and 12 pairs at 4×4,
5×5 and 6×6. The drawing takes Newton's step.

**Breadth first is out of reach.** Every move from a 4×4 board with 3 ropes
leads to about 60 positions, and a 6×6 one with 8 ropes to about 320. A
breadth-first search of 250 positions finished on 12 of 20 boards at 4×4,
none deeper than 2 moves.

**Best first.** The search takes positions in order of moves made plus a
guess at moves to come, one a contact and one to take the ropes off. That
guess is no bound, since one move can let go of contacts on several pairs,
so a line is short and not proved shortest. Solving every child's shapes,
it found breadth first's length on each of those 12 boards, and finished
the other 8 in 3 to 133 positions. It now ranks a child by the contacts it
leaves, counted from its parent's shapes, and builds the child's board and
solves its shapes only when it takes it. Of the 32 boards from 4×4 to 6×6
both finished within 300 positions, that found the same length on 31 and
a shorter one on the other, and on one 6×6 board solved 513 shapes against
85,202. Ten boards a size and depth, 3,000 positions allowed:

| Board | Line | Out of reach | Positions taken, median / most | Children ranked | Shapes solved |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 1–4 | 0 | 2 / 21 | 96 / 1,141 | 6 / 34 |
| 5×5, 4 ropes | 1–5 | 0 | 2 / 275 | 218 / 36,827 | 7 / 319 |
| 5×5, 5 ropes | 1–6 | 0 | 13 / 718 | 1,810 / 103,606 | 23 / 1,083 |
| 6×6, 6 ropes | 1–5 | 1 | 14 / 3,001 | 3,698 / 860,152 | 52 / 4,402 |
| 6×6, 8 ropes | 3–8 | 1 | 18 / 3,001 | 5,428 / 911,856 | 72 / 11,416 |

A search ranks 15 to 200 children for each shape it solves. A deal keeps
only a board the search finishes within its budget, which task 2.2 sets by
size with the menu.

### Measured: the deal and the menu (2026-12-21)

Forty candidates a row, the search allowed 1,000 positions. "Free" is a
board with a rope free at the start; the lines are the search's:

| Board | Moves | Free | Lines found (length: boards) | Positions, mean / most |
| --- | ---: | ---: | --- | ---: |
| 4×4, 3 ropes | 8 | 28 | 1:7 2:1 3:3 4:1 | 21 / 181 |
| 4×4, 3 ropes | 16 | 19 | 1:5 2:5 3:8 4:1 5:2 | 8 / 59 |
| 4×4, 3 ropes | 24 | 16 | 1:4 2:12 3:3 4:5 | 27 / 253 |
| 5×5, 4 ropes | 16 | 24 | 1:2 2:4 3:4 4:5 5:1 | 25 / 258 |
| 5×5, 4 ropes | 24 | 22 | 1:1 2:3 3:6 4:5 5:3 | 24 / 202 |
| 5×5, 5 ropes | 16 | 20 | 2:4 3:4 4:7 5:2 6:1, 2 past | 135 / 1,001 |
| 5×5, 5 ropes | 24 | 22 | 2:4 3:5 4:5 5:3 6:1 | 24 / 136 |
| 6×6, 6 ropes | 16 | 18 | 2:2 3:4 4:7 5:7 6:2 | 41 / 203 |
| 6×6, 6 ropes | 24 | 22 | 3:1 4:5 5:7 6:3 7:1, 1 past | 185 / 1,001 |

All 640 candidates were dealt and searched in under six seconds under
load, so a deal's cost is no constraint at these rates.

**Decided: one deal for every size**, 16 moves, a line of 3 to 6, a budget
of 500, which the description states once. Forty candidates a size:

| Board | Kept | Free | Past the budget | Line out of range |
| --- | ---: | ---: | ---: | ---: |
| 4×4, 2 ropes | 6 | 20 | 0 | 14 |
| 4×4, 3 ropes | 7 | 24 | 0 | 9 |
| 5×5, 4 ropes | 14 | 16 | 0 | 10 |
| 5×5, 5 ropes | 7 | 29 | 1 | 3 |
| 6×6, 6 ropes | 14 | 22 | 1 | 3 |
| 4×4, 6 ropes | 16 | 22 | 0 | 2 |
| 8×8, 3 ropes | 6 | 23 | 0 | 11 |
| 8×8, 6 ropes | 12 | 20 | 3 | 5 |
| 7×4, 4 ropes | 6 | 22 | 2 | 10 |

So a side is 4 to 8 holes and a board 2 to 6 ropes, and no size of those
needs a table of its own. The menu offers half its boards taller than wide,
as every game's does: 4×6 with 4 ropes kept 9 candidates in 40, and 5×6
with 5 kept 12, in place of 5×5 with 4 and with 5. The table before, by
size, at a deal budget of 500 positions:

| Preset | Board | Ropes | Moves | Line | Candidates kept |
| --- | --- | ---: | ---: | --- | ---: |
| Small (the owner's) | 4×4 | 3 | 16 | 3–5 | 11 of 40 |
| Medium | 5×5 | 4 | 24 | 3–5 | 14 of 40 |
| Large | 5×5 | 5 | 24 | 4–6 | 9 of 40 |
| Huge | 6×6 | 6 | 16 | 4–6 | 16 of 40 |

The menu stops at six ropes: with eight on 6×6 the search's worst board
costs a thousand times its median and ran past 3,000 positions on one of
ten (§ "Measured: the search"), which a player's position can stray into. How many turns a coil
may keep is the drawing's question (task 3.2): the deal rejects none yet.

### Measured: twists and room (2026-12-21)

Deals of 25 boards each at 4×4 with 3 ropes, 4×6 with 4 and 5×5 with 5,
16 moves, line 3 to 6, budget 500 (a scratch run of `hookedStart`). Before
the room rule: 1, 3 and 1 of the 25 had room for every twist, single hooks
counted, and the most crossings within 0.15 of one spot ran to 12, 30 and
72, contacts the taut minimum pulls to one point. With every move of the
deal one that leaves room, and the pile-up rejected: 25 of 25 at each
size, the most at one spot 2.

The deal as it stands (room binding coils, one spot 0.15 of a hole), 25
deals a size, 16 moves, line 3 to 6, budget 500, with what it rejected a
deal on average:

| Board | ms a deal | Lines (length: deals) | Free | Over a peg | Piled up | Line out of range |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 78 | 3:23 4:2 | 52.0 | 35.6 | 17.5 | 13.2 |
| 4×6, 4 ropes | 58 | 3:21 4:4 | 17.9 | 18.8 | 8.1 | 1.7 |
| 5×5, 5 ropes | 132 | 3:22 4:2 5:1 | 32.6 | 71.4 | 17.7 | 1.8 |
| 6×6, 6 ropes | 173 | 3:20 4:5 | 22.6 | 60.9 | 14.4 | 0.3 |

Within what a deal may cost (a large preset up to a second). The lines
are shorter than before the rules: a tangle long to clear is mostly one
whose crossings pile up at a point, a rope caught on two others at once,
and the pile-up rejects it (of 300 candidates at 5×5 with 5 ropes, those
with a line of 3 or more numbered 9 unpiled and 49 piled). A dealt board
still draws a single hook short where it lies near a peg
(`hooked-ropes-twist.test.ts`).


**A move glides** (the owner's third look, 2026-12-21: ropes re-laid at
once jumped in surprising ways). For 0.2 s every rope is drawn along its
line from the board before to the board after, each resampled to 64 points
by length, plainly, in the new height order, with its pegs at its ends; a
rope taken out shrinks into its middle and one an undo puts back grows from
it. A drag showed its end where it lands already, so that end starts there
(`PositionUi.dropped`, kept by the carry input until the move lands). The
glide draws no twist's over and under: they come back at rest.
## Risks / Trade-offs

- **Shorter lines.** Since room and the pile-up, nine deals in ten clear
  in a line of 3 moves of an end, the range's low end (§ "Measured: twists
  and room"); before them the lines ran 3 to 6. The owner judges whether
  the boards are still hard enough (task 4.5): a longer range would
  reject more, the deal's cost growing with it.
- **A twist may be drawn short.** No move is refused for room (the
  owner's second playtest): where a twist's stretch has none its crossings
  are drawn closer, down to half their gap. Two single
  hooks at one point (a rope caught on two at once) are allowed in play,
  their twists drawn apart along the rope, which folds back between them;
  the deal keeps none. The owner judges the look (task 4.5).
- **Geometry changes which ropes cross when a contact is made or lets
  go**, where a real rope would catch: in a third to two thirds of the moves
  that let one go, by size. The help page states the rule a new crossing
  follows.
- **No proof that every board clears.** The search's positions are many,
  a pair wound up to twice, and it never proves a board lost; a board with no clearing, if there is one, loads and the hint
  says it is out of reach. Measured: from 40 boards each at 4×4 with 3
  ropes and 5×5 with 4, played 40 random moves past the deal (ropes coming
  off), the search allowed 20,000 positions found a line from every one,
  of 1 to 8 moves (`no-solution-load.test.ts`'s `ALWAYS_SOLVABLE`).
- **A rope drawn round a peg, a twist drawn off its point.** The drawing
  bends a rope where the model has it straight, and moves a twist up to a
  hole and a half from where the taut shapes put its contacts. Both keep
  every crossing the model counts (§ "The taut drawing"), but a rope bent
  round a peg reads as if the peg held it, which it does not: moving that
  peg leaves the rope as it was. Where no place has room a rope still runs
  over a peg (13 to 19 in 72 played boards a size) and the painter's order
  shows which lies on top. The owner judges the look (task 4.5).
- **A hook hemmed in.** Contacts pulled to a peg, a rope caught at another's
  foot or on two ropes there, may find no place clear of it even round it
  (17 twists in 84 played boards at 6×6 with 6 ropes, 4 to 6 at 4×6 and
  5×6, none at 4×4, none at a deal's start): drawn at its point under the
  peg, the hook shows no crossing. E3,
  `6x6r6:13-1:0b;22-7:1a2b;21-35:3a;16-10:4a3a0a;4-9:2a;26-20:1b4b/001100111011110`,
  has three at teal's peg. A rule of room for a single hook would end it,
  refusing 1.9% of legal moves at 4×4 to 15% at 6×6; the owner chose
  fewer refusals, and no rule of room at all (2026-12-21).
- **Search size.** Two ends per rope times the empty sockets is the
  branching, and the search's worst board at 6×6 costs a thousand times its
  median (§ "Measured: the search"). The deal keeps only boards it finishes
  within budget, but a player's position can stray beyond: the hint then
  says it is out of reach, as other searched games do.
