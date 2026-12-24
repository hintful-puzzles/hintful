## Context

What was measured, the prior art, and why it is a game of its own are
`openspec/changes/next-games/design.md` § "Rubber bands, the measurements". The
dealer, counter and solver behind them are `prototype-solver.ts.txt` here: rename
it and run it with `npm run scratch`. The owner has a page of twenty of its boards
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
- **The deal is crowded, and refuses narrow angles.** Each band is the best of
  many tries at sharing pegs, and no two lines meet at a peg or cross at under 15°.
  Without crowding most boards are shallow; without the angle, lines run together.
- **A line runs from peg to peg with none between**, and no two bands share a line.
- **An ID never lists lines in the order the bands were laid**, nor a band's lines
  together: either gives the answer away.
- **Tiers, from the solver's three outcomes**: shape alone; shape and the order; and
  a third for boards neither finishes a peg at a time, offered only if a technique
  a person can follow is found for it.

## What the engine gains

Read from code on 2026-12-24 and not run; re-check before relying on it.

1. **A deduction board of dealt lines.** `src/describe/compile.ts` refuses
   `space.cells` on one ("a planning game's"). The board is the lines, by their
   ends, the pegs, which crosses which and which is on top, and the pairs that share
   a peg. A tiling will not do: `Grid` is planar and made of faces.
2. **An ID segment** for it, and a `deal` that makes the lines before the answer, as
   Map's `divide` makes its regions.
3. **A mode of its own** (`src/engine/fill/mode.ts`), as `src/engine/fill/tiling/` is
   one. Mikado's board has most of what it needs: painting from the bottom up, the
   nearest line to a press, the cursor's walk (`src/engine/position/sticks-draw.ts`,
   `sticks-input.ts`, `sticks.ts`). Move what both use to a place both may import.
4. **A built-in for an order that never goes round in a circle**, over groups, with
   its reading in the soundness check. No operator says it now. Convexity needs
   none: every line of a band lies on one side of each of its lines, which
   Mikado's formulas already say of two sticks.

## To settle first

**How a player paints, and whether the colors run out.** The hint finds pairs all
over the board, so there can be more pieces than bands on the way to the answer.
Count, over dealt boards walked by the solver, the most pieces at once against the
colors that can be told apart (twelve, `src/engine/color/colors.ts`). If they run
out, have the hint go on from painted lines first and count again.

Proposed: a color is picked from a row and lines tapped; a drag that starts on a
painted line paints with its color; and painting a line of one piece in another's
color, where they share a peg, asks nothing and joins only that line.

## Risks

- **It may read as a tangle and not as a puzzle.** The owner judges it by playing.
  Boards past 6×6 are the likeliest to be cut.
- **Bands told apart by color alone.** A symbol or a dash must tell them too, as
  Knots' ropes have in Plugs.
- **`through` and the edge code may assume planar edges.** Not checked.
