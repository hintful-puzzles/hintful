## Context

What was measured, the prior art, and why it is a game of its own are
`openspec/changes/next-games/design.md` § "Rubber bands, the measurements". The
prototype behind them is in this change's git history (`prototype-solver.ts.txt`,
removed once `banding.test.ts` counted answers in its place). The owner has a page of twenty of its boards
(<https://claude.ai/artifact/UbjULoEtNSHWTicAPGZYDF>).

## Decisions

- **The answer is which lines are joined, never which color each has.** A color per
  line would give each board as many answers as its colors have orders, and the
  mistake check, the uniqueness search and the ladder all compare values
  literally. Joined or not, for two lines that share a peg, has one answer, as
  Palisade and Galaxies hold a partition on edges. A band is what is joined.
- **Color is how the player says it.** Two lines painted alike are said to be one
  band. Two painted differently are not said to be two: the player may find later
  that two pieces are one band. So only a wrong likeness is a mistake.
- **The deal is crowded, and refuses narrow angles**, a band's own among them, which the
  prototype let through. Each band is the best of
  many tries at sharing pegs, and no two lines meet at a peg or cross at under 15°.
  Without crowding most boards are shallow; without the angle, lines run together.
- **A line runs from peg to peg with none between**, and no two bands share a line.
- **An ID never lists lines in the order the bands were laid**, nor a band's lines
  together: either gives the answer away.
- **Two tiers**: Easy by shape alone, Normal by shape and the order. A technique asks
  which others one line at a peg could join, never how all the peg's lines pair off:
  of 200 boards of one answer a size, that finishes 160 of the 169 the pairings do at
  4×4 with 5 bands and 181 of 189 at 5×5 with 8. No third tier, as no technique a
  person can follow was found for the rest.

## What the engine gains

As planned on 2026-12-24. Built so but for one thing: Mikado's strokes stayed where
they are, only the cursor's walk being shared (`input/nearest-step.ts`).

1. **A board that is a line graph.** Its cells are the lines, its edges the pairs of
   lines that share a peg, its faces the pegs. The answer is on the edges, 1 joined and
   2 not, as Palisade's. `through` and `cut_edges` walk `edgeAdj` alone, so crossing
   lines do not trouble them. `connected`, `cuts`, `reaches` and `matched` read `adj4`,
   which a tiling leaves empty, so the compiler refuses them here, with `way_out` and
   the angles.
2. **Relations fixed by the picture**: the lines above and below each line where they
   cross, and those wholly on its left and on its right. A line in neither side cannot
   share its band. In the soundness check they are constants of each small board, never
   free.
3. **The lines go before the rest of the ID**, and the board is dealt as `dealOnPatches`
   (`src/engine/fill/deal/patches.ts`) deals a patch: draw the lines, make the space
   from them, then run the ordinary deal. Map's `divide` will not do, since its count of
   cells is a param. They are listed in an order worked out from the picture alone.
4. **A built-in for the order**: `upward(c, E)`, the lines reached from `c` by joined
   pairs and by stepping onto a line that lies over. The rule is that no line above `a`
   reaches `a`. It covers two crossing lines of one band, and a hint can mark the set.
5. **A mode of its own**, its state modeled on `src/engine/fill/turning/state.ts` and its
   record on `src/engine/fill/hubs/mode.ts`. `play.lines` is taken.
6. **Mikado's geometry moves down**, since `fill` may not import `position`: the sticks'
   geometry to `board/`, the strokes to `render/`, the cursor's walk to `input/`. A press
   takes the nearest line and not the topmost, as lines share pegs.

Three things the answer on pairs leaves to the mode:

- **Paint never says "not joined"**, so every hint step must end in a join. The 2s
  follow silently: a pair joined at a peg rules out both lines' other pairs there.
- **Two bands that share no peg can be painted alike**, which no edge shows. The check
  for solved and Check & Save must both read the paint and not only the pairs.
- **Uniqueness comes from sound techniques**, a board being kept only if the ladder
  finishes it, so there is no counter in the engine; a test holds dealt boards to one.

Order of work: the space, the ID and a `through` test; the checker's boards; `upward`;
one shape technique timed in the solver and in the check (a peg of 8 lines has 105
pairings); and only then the mode.

## How a player paints

Settled 2026-12-24 by walking dealt boards of one answer that the solver finishes a
peg at a time, 200 a size, crowd 60, one forced pair a step. The most painted pieces
at once, two painted alike counting as one:

| Board | Peg order, median (most) | Painted lines first, median (most) | Boards past 12, painted first |
| --- | --- | --- | ---: |
| 4×4, 5 bands | 5 (7) | 5 (7) | 0 |
| 5×5, 6 bands | 6 (8) | 6 (8) | 0 |
| 5×5, 8 bands | 8 (12) | 8 (11) | 0 |
| 6×6, 8 bands | 8 (12) | 8 (10) | 0 |
| 6×6, 10 bands | 11 (14) | 10 (13) | 1 |
| 8×8, 12 bands | 12 (15) | 12 (14) | 39 |

- **Twelve colors, `FREE_TWELVE`**, the set made for ropes that must be followed, with
  Plugs' symbols to tell them without color. Bands a board: at most 8, so the colors
  do not run out on a hint's walk. This also cuts the sizes past 6×6 that § "Risks"
  doubts.
- **The hint goes on from painted lines first**, an easier technique still before a
  harder one.
- **A step may join two painted pieces**, up to 4 times a board (median 0 or 1). It then
  repaints one whole piece in the other's color, since a line left behind would say
  nothing of the join.
- **A tap selects a line and a color's key paints it, and a drag joins**: the lines it is
  traced along, or the one it ends on, take the color of the line it began on, each
  with its whole piece. So a hint's step is one drag, whatever is painted already. The
  right button starts a band in a color no line has, or clears a line.
- **The order is shown at crossings alone.** Lines leaving a peg close together
  overlapped in the first picture, which a reader took for one lying on the other, so
  each now keeps to its own side of the way between them.

## Changed after the owner's first play, 2026-12-25

- **A piece is pale until its band closes.** "It seems to imply that this rope is
  different from the others", the owner said of a piece in a color of its own. Of 23
  games read for how they show an unfinished piece, Signpost had met the same
  question and answers it so: a pale fill and a letter for a chain that may join
  another. Path and Wordtrail give no color until a number or a word does, and Loopy
  none at all, but their joins can be seen where a peg hides these. If two pale
  colors still read as two bands, the next step is theirs: no color until a band
  closes, the joins shown at the pegs.
- **The line first, then its color.** Every other game that offers a set of values
  works so, and the colors drawn beneath the board, picked before a line, were the
  only exception. The keypad has them now and the board has the room.
- **No two lines run straight on through a peg, or within 15° of it.** The rules
  always parted them, a band bending at every peg it touches, but a player cannot see
  an exact 180° ("I think we should avoid perfectly straight lines in an
  intersection, because of this confusion"). Of 400 boards dealt over the menu, 326
  had such a pair. Refusing them costs no time and no lines. IDs that have one are
  still read.
- **What a target's values need is the engine's** (`TargetVerbs.values`), so the next
  game declares its values and chooses none of this.

## Risks

- **It may read as a tangle and not as a puzzle.** The owner judges it by playing.
  Boards past 6×6 are the likeliest to be cut.
- **Bands told apart by color alone.** A symbol or a dash must tell them too, as
  Knots' ropes have in Plugs.
- **The pairings at a crowded peg may cost too much** in the solver or the check.
