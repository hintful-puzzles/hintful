# Design

## Context

Split from `one-model-for-moving-pieces` on 2026-11-29, as
`describe-the-whole-catalog/gaps.md` § "Moving pieces" planned. Read at
`672bb8556`: `compile-position.ts` gives a game `PositionRules` (`moves`,
`legal`, `play`, `finished`, `lost`, `deadEnd`, `witnesses`, `callouts`),
and `bornFiles` (`describe/sources.ts`) writes a `fillGame` module for any
description with `catalog:`, so it has to choose by kind.

## The gap lists

**Flip.** Met: the press and the finish, the callout, the words of its
steps, `target-verb` on a square grid, the pair of pieces
(`render/piece.ts`), the win wave. New, by concept:

- a board dealt with a relation, and the relation's two sources (a formula
  of the grid, Crosses; a grown random pattern, Random), by ruleset;
- a deal that plays random moves from the finished board, dealt again
  until it is not finished;
- a planner for moves that commute and undo themselves (GF(2)), which also
  says whether a board has an answer;
- a step chosen by a planner's facts, with the cells its words mark;
- a hex bitmap segment, for a relation and for a layer;
- a painter of a relation's diagram on a piece, and a piece that changes
  by shrinking and growing;
- a text format that shows a relation.

**Fifteen.** Met: the slide and the finish, the dead-end claim (which is
`hasNoSolution`), the callout, the words of its steps, the numbered tile
(`render/numbered-tile.ts`). New, by concept:

- a press on a cell that gives a move's free binder, its other binder
  found by the rules (the gap);
- arrow keys that move the piece next to a `once` cell, with `keysActAt`
  there;
- a random arrangement, two pieces swapped where a claim calls it a dead
  end;
- a separated list of a layer's values, each used once, as a segment;
- animation that follows each piece, by an `arranged` layer's values;
- a hint mark on a piece rather than a cell, filling its face;
- a move count weighed by a formula (the tiles a slide moves);
- a planner that brings pieces home one at a time. Its move depends on the
  position, so `permutation-planner` cannot plan it.

## Goals / Non-Goals

**Goals:** Flip and Fifteen as descriptions alone, no worse to play, and
each capability usable by a later planning game without a change to its
name or vocabulary.

**Non-Goals:** pieces of several cells, a mover, and Slide, which are
`one-model-for-moving-pieces`'s; the other planning games; merging this
board with the fill board. A planning game has a path through positions,
and no answer, ladder or notes.

## Decisions

1. **A state is the compiled `Position`, what the board deals, its size,
   its variations and its count.** A layer is never copied into another
   shape. A layer no move assigns is shared between states, as `play`
   already shares it.
2. **A move is the compiled move, or a line of them for Solve.** A saved
   move is checked by `legal` before it is played, so a bad save is
   refused with one message for every game. A line is played a move at a
   time by the same code, so Solve cannot reach a position the rules do
   not. This changes Fifteen's Solve, which jumps to the finished board and
   counts one move: it would play its planner's line. Its flip says what
   its count then shows, and checks that line's cost on the largest menu
   board.
3. **Gestures are declared for a move, and refused where they do not fit
   its binders.** The compiler checks that a gesture gives every free
   binder, so a move no input can make does not compile. A gesture names
   which binder the pressed cell gives, and the rules find the rest among
   `moves(p)`. Where more than one move fits the press, none is made.
4. **Planners are named and read only `PositionRules` and the description's
   layers and relations.** The GF(2) planner reads a layer of two values and
   a relation, and a test holds its presses to the compiled move. The
   planner gives facts and the description's `steps:` give the words. How
   a description picks the step from those facts is decided in task 1.2,
   against both games' hints, before either planner is written.
5. **What the fill board lends is imported, and moved out of
   `engine/fill/` where it does not read an answer**: the params settings,
   the codec's segments, the frame and the tile. Nothing is copied. A
   module that moves keeps its one definition, and the fill games' tests
   and snapshots are unchanged by the move.
6. **Two games, in this order.** Flip has no moving piece, so the board is
   built before animation. Fifteen then adds to it. Slide is not used as
   the pilot: its search, its held block and its drawing would shape the
   board before a plain game had tested it.

## Risks / Trade-offs

- [Two games add more engine than they remove] → each flip records its
  lines as `docs/descriptions.md` § "Judging a family moved onto its
  description" asks, and names the later games each addition is for.
- [Flip's random pattern or Fifteen's corner table is one game's code under
  an engine name] → each is stated without naming its game, in the guide,
  before it is written. One that cannot be is designed again.
- [A general planner is slower than the game's own] → `compare-cost`
  against the commit before each flip. A fast copy of a move is kept only
  as `described-position` allows, measured and held to the compiled move.
- [Game IDs change] → the descs each game's tests hold, and descs dealt
  by the hand-written code before its flip, are read and written back
  unchanged. Dealt boards themselves may change.
