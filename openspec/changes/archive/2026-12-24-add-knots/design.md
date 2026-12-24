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

**Decided (task 5.26, the owner: "moving this node down would not physically
untangle it"): a rope is the line it lies along, and at each place two ropes
cross the board holds which lies over.** That is the whole state, so what is
drawn is what is held (`hooked-ropes.ts`). It replaced contacts and a height
order a pair, which forgot the crossing a hook let go leaves behind: the moved
rope still lies under the other once, and slid out from under it past its peg.
On 30 deals at each of four sizes, 181 of the 309 hooks the hint's lines let go
went so (2026-12-22).

- **A move** lays the end's stretch straight from its old hole to the new one,
  over everything. Then every rope pulls straight as far as a real one could.
- **One step makes every change of shape** (`hooked-ropes-sweep.ts`): a
  stretch taken across a triangle. It goes over each strand there that it lies
  over, and under each it lies under, and is refused where a strand has it
  over at one place and under at another (a hook), where one it lies under ends
  there (that rope's peg holds it), and where it lies over one strand and
  under another beneath the first. These are Reidemeister's moves with the ends
  fixed, so a rope that passes them goes nowhere a real one could not, and a
  bend that stays is held.
- **A rope on top slips off another's end; one beneath does not**, and stays
  caught round the peg (the owner's word, 2026-12-22).
- **A rope is free** where it lies under none. It may hold another by its peg,
  which is let go when it is taken out.
- **A bend rests against what holds it**: the two bends of a hook either side
  of the middle of the four points they run on to, one round a peg close to it,
  one round a rope that cannot give past it, where the hook shows. Where it
  rests is no part of which position it is.
- **A rope a move has nothing to do with lies still** (the owner, 2026-12-22:
  a rope that shifted when one lying across it was taken out was "surprising
  and attention grabbing"). Only the rope moved is pulled, with those it holds
  or lets go and those their pull moves. Where one of them is kept far from its
  rest, or the move would be refused as cramped, the rest give way. A rope a
  taken-out rope's peg held, and another still holds within half a hole of
  there, stays too: on the owner's board it was that.
- **Crossings piled up in one spot are spread** (the owner, 2026-12-24: a
  "triple intersection point where it's not clear what's on top"). Ropes pulled
  tight rest where they are tightest, readable or not. After a move, a bend by
  crossings nearer than 0.22 of a hole is moved a little, by the same step as
  any (`hooked-ropes-apart.ts`). Of positions in sensible play, 2.7% had such a
  spot, and 0.8% then. A deal goes without, as it keeps no such board.
- **No three points are in line**: pegs and bends stand a hair off the grid,
  by their numbers, so a rope always passes a peg on one side. Which side never
  matters to a carried end, since a rope on top slides over a peg.

**The proof is apart from the engine** (`testing/rope-coloring.ts`): which
colors a tangle's ends may have, by Alexander's coloring of its drawing, is
the same for any two drawings of one tangle. Over 39,812 random moves from 4×4
to 8×8, pulling straight never changed it, and it tells a move's tangle from
the one before.

### The drawing

Each rope is drawn along its line with a loop at each bend
(`hooked-ropes-loops.ts`), and ropes are painted from the lowest up
(`hooked-ropes-layering.ts`), so they lie on each other. Where they lie over
and under in a ring, as two hooked do, one is cut where it runs clear longest
and painted in two. Each crossing painted again over the last, as it was, left
a rope ending in the middle of the next where three met (the owner's
playtest, 2026-12-22). A rope across a peg lies on it as on the peg's rope at
the crossing nearest.

**Nothing marks a rope that is free** (the owner, 2026-12-22: "identifying
them is part of the fun"). The halo it had cut a gap in the ropes beneath,
like a bridge.

**Every motion is a glide from what the screen shows** (the owner, 2026-12-22:
"all animations continuous and smooth"; `hooked-ropes-picture.ts`). A frame is
of a picture: each rope's line and who lies over at each crossing. A glide goes
from the picture painted last to the board's in 0.25 s, both told by how far
along a rope they are, each crossing on the way ordered as the nearest at
either end. So a move, an undo, a move made before the last came to rest, and
an end let go of where it has no move (`Game.uiAnimLength`) all start where
the rope is. A dragged end stays in its hole until the pointer leaves it and
comes under the pointer a little way out; its stretch lies over everything and
the rest of its rope as it lay. A rope taken out thins into its middle.

### The board, the id and the deal

The board is a grid of holes, 4 to 12 a side, with 3 to 12 ropes, one to every
four holes at most: the colors that tell ropes apart are twelve.

**Decided: a board's hooks block each other** (the owner's playtest, 2026-12-22:
"still a bit too easy"; interesting is "spooky action at a distance", an element
"dependent (often through a chain) on something seemingly unrelated at the
opposite side of the board"). A hook is blocked where no one move of an end
undoes it without making another (`hooked-ropes-blocked.ts`). Of the hooks of
deals picked for their number alone, 3 to 20% were blocked, so a larger board was
more small puzzles and no order mattered; longer lines alone cost up to a minute
a deal. Now a board has one blocked at least, and the tangling ends at half of
them, or three.

The description says only that ropes are dealt (`hooked-ropes-deal.ts`).
Straight ropes are laid, four in five with ends within 3.7 holes of each other,
since ropes that all run across the board tangle in its middle. They are tangled
a move at random at a time, kept by what it does for the hooks, the ropes free,
and the hooks' legs that lie under a third rope that is not free: such a leg's
end cannot be carried out, which is what blocks a hook and costs no move to
count. A step for the worse is taken at times. The search is given four boards a
round at most, those with most blocked. A board still takes a move of an end for
each two ropes, and one more, at least.

**A large board may have a rope or two free at the start**, one in six at most:
nothing marks them, so they are there to be found. A small board has none.

**Plain to read, by rule** (`crowded`): both ropes of a hook bend at it, no
bend is sharp or at a peg, no rope lies over a peg or itself, and no two
crossings lie within 0.2 of a hole. **Spread out, by preference** (`bunched`):
ropes past a hook's two that run by it count against a step.

Ten deals a size (2026-12-24), in ms, with the search's lines:

| Board | Median | Longest | Hooks blocked | Moves of an end |
| --- | ---: | ---: | --- | --- |
| 4×4, 4 ropes | 517 | 2,775 | 1 or 2 of 2 to 4 | 3 to 5 |
| 4×6, 4 ropes | 653 | 1,043 | 1 to 3 of 2 to 4 | 3 to 5 |
| 5×6, 5 ropes | 593 | 3,435 | 1 or 2 of 2 to 5 | 3 to 5 |
| 6×6, 6 ropes | 1,676 | 4,799 | 1 or 2 of 4 to 6 | 4 or 5 |
| 6×8, 8 ropes | 3,936 | 6,750 | 1 to 3 of 5 to 7 | 5 to 9 |
| 8×8, 10 ropes | 6,098 | 32,951 | 1 to 3 of 6 to 9 | 6 to 8 |
| 8×10, 12 ropes | 6,702 | 10,637 | 1 to 3 of 6 to 10 | 7 to 9 |

The app deals the next board while one is played, so the wait shows only on the
first board of a size.

**Decided: no rope over another and under it in one spot** (the owner,
2026-12-22: "should be rejected as invalid"). No order of painting shows both
crossings. Bends drawn to a point put them there often, so a rope makes a loop
at each bend, 0.15 of a hole in radius (`hooked-ropes-loops.ts`), and the rule
and the drawing read the same loops. `moveEnd` refuses a carry that leaves more
such spots than before (`"cramped"`), with its reason in the status line, and no
deal has one. One spot is 0.15 of a hole, a rope with its edges: at 0.13 a
crossing was still painted over. It is 0.2 where a third rope runs through. Of moves at random it refuses 4% on a new
board and 4 to 17% after a few more at random.

**Decided: two turns at most, and no rule of room** (the owner's second
playtest, 2026-12-21, replacing room as a rule for a coil). Room refused
moves for a reason the board showed nowhere: the owner, moving an end to
take its rope's crossing with another away, was refused in silence, the
move winding that pair a second time in a crowded middle. More than two
turns of one pair is tedious, with no puzzle in it. `moveEnd` refuses a
carry that leaves a pair wound more than twice, and more than before
(`"wound"`), so play, the search, the deal and the hint follow at once; it
counts contacts and solves no shape. The ID loads any board, and play on
one wound more is toward fewer. A refused drop says why in the status line
until the next input (`PositionRules.refusal`), the engine's, since a carry
refused in silence reads as broken in any game. Under random play from a
deal, 12 deals a size and 20 moves each, the rule refuses 10.6% of
candidate moves at 4×4 with 3 ropes, 4.9% at 4×6 with 4, 5.7% at 5×6 with
5 and 6.4% at 6×6 with 6; random play winds more than a solver does.

**Decided: a deal hooks a pair once at most** (the owner's third look,
2026-12-21): unwinding a pair hooked twice is one move made twice, with no
puzzle in it. Play keeps two turns, five crossings.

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
the rope (`moveEnd`), and after one that empties a rope's two holes it takes
the rope out, which it refuses unless the rope is free. A capped encoding in
layers of a value a cell was weighed and refused: it would refuse a move
past the cap, and the spec refuses none.

**The id** (`segments/ropes.ts`): each rope's holes `a-b`, then each bend
`:x.y` in hundredths of a hole; then `/` and for each crossing, in order along
the ropes, whether the earlier lies over. It refuses two ends in a hole and a
rope bent twice in one place; any order of crossings is a tangle ropes can lie
in. Every position play reaches loads from its ID. IDs of before task 5.26 do
not load (the owner, 2026-12-22: "don't worry about backwards compatibility").

### The hint

A search over boards (sockets, hooks, height orders) gives the first move
of a short clearing: best first, guessing a move for each contact left and
one for each rope to take out (`src/engine/position/hooked-ropes-search.ts`).
Where a rope is free, the one move it tries is taking out the first free
one: a free rope is held by nothing and holds nothing, so it only waits, and
the order free ropes go in changes no other. A line's take-outs are no part
of its length as the deal and the hint's `left` count it, so the measures
below still read in moves of an end. A shortest one is out of
reach past three moves, so the words never say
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

A free rope is taken out by a tap
on it: on either peg, or anywhere along it as Skein picks a rope up, a press
held on it ringing its pegs until it is let go; or by Enter on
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

**A press judges one piece's moves.** The carry input asked a position's
every move on a press that met it first, 288 at 6×6 with 6 ropes, which the
owner found too slow. Now `PositionRules.moves` takes a `keep` the input
fills with the pressed piece, asked before legality; `ropesLaid` keeps each verdict per position.

### Measured: the search (2026-12-22)

Best first, by the moves made, two for each pair hooked, one for each rope that
would stay however the free ones are taken out, and one for each rope to take
out. Counting the ropes that would stay took the worst search on 10×12 with 12
ropes from 13 s to 2. Weighing a hook two and not one found a deal's line in 13 ms and
not 76 (medians of 24 deals), of 3.08 moves and not 3.00. Children are ranked
as laid, with what nothing holds pulled straight, and brought to rest only
when taken. Boards moved on at random from a deal are another matter: of 864,
after one to four such moves, the hint found a line on 765, in 23 ms at the
median and 0.67 s at the 95th of 100. It searches 40 positions at a time, four
times at most, each going on from the nearest the last came by.

## Risks / Trade-offs

- **A large deal takes seconds.** The owner judges the wait and the lengths
  (task 4.5).
- **A tangle may rest in two shapes.** Pulling straight goes a step at a time
  and may stop short of the simplest drawing, on 5% to 8% of positions after
  14 random moves. Both are drawings of the same tangle, so no rule is wrong,
  but a rope may look more held than it is.
- **The hint may give up** on a board played far from its deal: it then says
  it is out of reach, as other searched games do.
