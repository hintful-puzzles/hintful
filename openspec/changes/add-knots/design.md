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
- **One rule for every tie**: an end exactly on a rope's line lies on the
  side its own rope comes from, at the hole it leaves and the one it goes
  to; so a path or a rope exactly over a peg crosses nothing there. A hole's
  neighbors on a grid are in line, so ties are common: one legal move in six
  carries an end exactly over a peg (2026-12-22). They were settled by a
  hair's nudge of the path, which made the owner's move of task 5.24 unhook
  a rope the path never crossed.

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
comes before the contact with C: A is caught on B and then on C. No move is refused but one to a socket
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

### The shapes and the drawing

**Decided (task 5.24, the owner's "something is overcomplicated"): what is
drawn is what the model holds.** Each contact rests at the middle of the four
points its two ropes run on to, as if each stretch pulled by its length: one
linear system, one answer (`tauten`). A pair's contacts next to each other on
both ropes are one knot, at one point. The ropes were drawn as short as they
go before, by Newton's method, and the shortest shape slides a hook down onto
a peg wherever it can: 29% to 44% of hooks lay exactly on one, so the drawing
moved 67% to 84% of twists elsewhere and bent ropes round pegs, and the
player read one board and the rules another. At rest among its pegs, 3 of
1,885 hooks lie on one, and none has to be moved. The owner's references
(two screenshots of games of the kind, for their layouts) show the same: a
hook in the open between its pegs, each rope bent once through the other.

**A knot is drawn as a twist centered on its point**
(`hooked-ropes-twist.ts`), the ropes crossing over and under in turn: `k`
contacts give `2k` crossings, and one more where the legs stand so that no
even twist takes them (two ropes crossing straight through a hook). The
twist's axis is the one its four legs run into clearest; each rope goes
straight along its leg into the first crossing, bends between crossings, and
its corners are rounded. A leg that would fold back over the twist comes in
round its end instead. With less room the crossings come closer, down to 0.2
of a hole. No twist is moved off its point and no rope bent round a peg: a
rope across a peg is painted over it where it lies over the peg's rope.

**A move glides** (the owner's third look, 2026-12-21: ropes re-laid at once
jumped in surprising ways). For 0.2 s every rope is drawn along its line from
the board before to the board after, each resampled to 64 points by length,
plainly, in the new height order, with its pegs at its ends; a rope taken out
shrinks into its middle and one an undo puts back grows from it. A drag
showed its end where it lands already, so that end starts there
(`PositionUi.dropped`, kept by the carry input until the move lands). The
glide draws no twist's over and under: they come back at rest.

### The board, the id and the deal

The board is a grid of holes (the owner's: 4 by 4 with 3 ropes; the size
menu is measured). The id writes each rope's two sockets and its hooks in
order, each with its leg bit, and each pair's height order; it refuses a
hook the shapes cannot hold. The deal lays straight ropes at random with a
random height order, then makes random moves of an end, up to 40, each
leaving the board plain to read, and keeps the first board with no rope free
whose clearing, found by the hint's search within its budget, is in the
size's range (`src/engine/position/hooked-ropes-deal.ts`). The range's low
end is exact at two, since the search tries every first move, and above that
a guess: the search's line is short, not proved shortest.

**Plain to read** (`crowded`): every knot crosses twice a turn, its legs
running clear into it, off every peg, with no other rope through it; no rope
lies over a peg; no more than two crossings lie at one spot. Of tangles made
freely about half the hooks are so, and next to no board, so the walk keeps
to such boards at every step rather than rejecting its last. Play may come to
any board. Medians of 12 deals (2026-12-22): 97 ms at 4×4 with 4 ropes, 68 at
4×6 with 4, 198 at 5×6 with 5, 299 at 6×6 with 6, the longest 1.04 s. Every
one of those deals clears in 3 moves of an end: asked for 4 or more, the four
sizes' 48 deals did not finish in 280 s.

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
2026-12-21). A pair hooked twice is drawn as a coil of four or five
crossings, and unwinding it is one move made twice: the owner found it
repetitive, with no puzzle in it. The deal's random walk refuses a move
that winds a pair past `DEALT_TURNS`, one; play keeps two.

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
position play reaches loads from its ID. A rope free at the start loads, though a dealt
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

**A press judges one piece's moves.** The carry input asked a position's
every move on a press that met it first, 288 at 6×6 with 6 ropes, which the
owner found too slow. Now `PositionRules.moves` takes a `keep` the input
fills with the pressed piece, asked before legality; `ropesLaid` keeps each verdict per position.

### Measured: one hook a pair refuses too often (2026-12-21)

This and the measures below were taken on the shortest shapes, before task
5.24; what they decided stands.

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
`hooked-ropes.test.ts`.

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

## Risks / Trade-offs

- **Short lines.** Nearly every deal clears in 3 moves of an end, the range's
  low end, as nine in ten did before. The owner judges whether the boards are
  hard enough (task 4.5): boards both plain to read and longer are rare.
- **Play may come to a crowded board**, which only a deal avoids: a leg that
  folds back at a knot, a rope through one, a knot over a peg. It is drawn as
  it stands. The owner judges the look (task 4.5).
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
- **Search size.** Two ends per rope times the empty sockets is the
  branching, and the search's worst board at 6×6 costs a thousand times its
  median (§ "Measured: the search"). The deal keeps only boards it finishes
  within budget, but a player's position can stray beyond: the hint then
  says it is out of reach, as other searched games do.
