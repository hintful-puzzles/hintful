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

**Non-goals:** simulating ropes; a rope wound round another more than once;
progression (levels, coins, lives).

## Decisions

### The rope model

Only hooks are topology; everything else is geometry and a height order.

- A rope runs between two sockets. Each pair of ropes is either **hooked**,
  or has a **height order**: one lies above the other wherever they cross.
- A hook bends both ropes into one contact point. Each rope keeps the order
  of its hooks from its first end to its second, and for each hook which of
  its two legs lies over the other rope.
- A rope's shape is the polyline from its first socket through its hooks'
  contact points in order to its second socket. Two ropes cross wherever
  their polylines do, and the height order of the pair says which is on top.

A move takes one end of rope A from socket p to an empty socket q. The
stretch p→q is laid over everything. For each other rope B, with "crosses"
counted on the shapes before the move and the stretch counted against B's
shape:

| Before | Stretch crosses B (odd times) | Stretch does not |
| --- | --- | --- |
| A crosses B, under it | hooked: A passed under B and is laid back over it | unchanged |
| A crosses B, over it | A over B (slides off) | unchanged |
| A does not cross B | A over B | A over B (it was lifted) |
| Hooked, A's moving leg the over-leg | unhooked, A under B | unchanged |
| Hooked, A's moving leg the under-leg | refused: it would wind A round B twice | unchanged |

A new hook goes into A's hooks where A crossed B, and into B's where B
crossed A. Where A holds another hook between that crossing and the moving
end, the move is refused too: A would wrap round two ropes at once, which
the model does not hold. How often the two refusals meet a player is the
first measure (Risks).

A rope **comes off** when it has no hook and lies above every rope it
crosses. It then has no obstacle, so it is straight: "straight with nothing
on top" in the owner's words. Coming off moves no other rope's shape, since
a rope with no hook bends nothing; ropes come off by themselves after each
move, as many as are free.

The idealization: a rope whose shape changes (a hook let go) slides over or
under ropes as its height order says, where a real rope could catch. Only a
hook holds. The help page says so in a sentence.

### The taut drawing

The contact points are placed where the total length of the ropes is least,
which is what equal tension in every rope comes to at rest. The sum of
Euclidean lengths of polylines through free points is convex in those
points, so the minimum is found by a fixed iteration (Weiszfeld's, per
point) from a fixed start, the same on every run. A hook drawn this way
reads as two V's caught in each other, as in the owner's screenshots. The
rope is drawn with Skein's thin string where it suits, and the sockets as
holes, empty or holding a peg of the rope's color.

### The board, the id and the deal

The board is a grid of holes (the owner's: 4 by 4 with 3 ropes; the size
menu is measured). The id writes each rope's two sockets and its hooks in
order, each with its leg bit, and each pair's height order; it refuses a
hook the shapes cannot hold. The deal lays straight ropes at random with a
random height order, then makes random moves with coming off turned off,
and keeps a board whose shortest clearing, found by the hint's search, is
in the size's range and has no rope free at the start.

### The hint

A search over boards (sockets, hooks, height orders), as Ball Sort's
`reaches` planner, gives the first move of a shortest clearing. Its words
say what the move does on the board: lets a hook go, lays the rope over
another, frees ropes that then come off. A rope's coming off is no step:
it happens by itself.

### Input

Drag an end to an empty socket, or tap the end and then the socket (Ball
Sort's carry). The arrows move a cursor between sockets; Enter lifts the
end on it and drops it on another. The lifted end is drawn raised over
everything, its rope following, before it lands.

### Measured: the pairwise model refuses too often (2026-12-21)

`src/engine/position/hooked-ropes.ts` holds the model above, with its
cases. Random walks of 40 moves from straight ropes at random heights, 200
walks a size, the move's end, rope and empty socket drawn at random:

| Board | Refused: winds twice | Refused: round two at once | Hooks let go | Of those, another pair's crossings changed |
| --- | ---: | ---: | ---: | ---: |
| 4×4, 3 ropes | 8.0% | 1.8% | 483 | 48 (10%) |
| 5×5, 5 ropes | 10.3% | 6.1% | 490 | 153 (31%) |
| 6×6, 8 ropes | 12.7% | 11.0% | 396 | 201 (51%) |

Random moves are not a player's, but a refusal in one move of six to
four is too many: the refusals are what the model cannot hold, not rules a
player would guess. **Decided: the model grows to hold them.** A rope's
state becomes its word, the sequence of (rope, over or under) it is wound
through from its first end, reduced by canceling neighbors alike (the
free-group word of the prior art); a hook is the word `u o` with one rope,
a coil `o u o`, a wrap round two `u B, u o C, o B`. What is open is the taut
shape of a word longer than a hook: the next task finds it (a contact per
wind, ordered along both ropes, still by least total length) and measures it
against hand-drawn cases.

**Open: a crossing that appears when a hook lets go.** When a rope
straightens, a pair that did not cross may come to, and which lies on top
is then the height order, which nothing on the board shows. Of the changed
pairs above, those that came to cross are what needs a rule a player can
see; count them apart from those that stopped crossing, then choose (for
example: the rope that straightened passes under, as a rope springing back
along the table would).

## Risks / Trade-offs

- **The refusals may read as arbitrary.** Measure, over random play on
  dealt boards, how often a legal-looking move is refused. If often, the
  model grows a coil (a rope wound round another twice) instead.
- **Geometry may change which ropes cross when a hook lets go**, where a
  real rope would catch. Measure how often letting a hook go changes
  another pair's crossings; the help page states the rule.
- **Search size.** Two ends per rope times the empty sockets is the
  branching; measure the search's cost at each size before the menu.
