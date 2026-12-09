# Design

## Context

Filed 2026-12-09 from `describe-the-whole-catalog` task 1.5, whose design.md
§ "What every group does" binds this change. Read at `638a5ac33`: each
game's description and TypeScript (`index.ts`, `state.ts`, `generator.ts`,
`solver.ts`, `hint.ts`, `render.ts`), against `engine/position/game.ts`,
`input.ts`, `look.ts`, `hint.ts`, `backward-deal.ts`, `target-verb.ts` and
the schema's `play.gestures`, `play.draw` and `hint.planner`. The compiler
(`describe/compile-position*.ts`) was searched and not read through, so
task 1.1 checks against it what each *met* below says, and where the two
differ, the draft is right.

Non-test TypeScript at `638a5ac33`: Pegs 1,858 lines (`hint.ts` 360,
`render.ts` 353, `solver.ts` 341, `index.ts` 335, `state.ts` 226,
`generator.ts` 196, `kinds.ts` 36, `catalog.ts` 11), Ballsort 1,867
(`render.ts` 626, `state.ts` 356, `index.ts` 336, `solver.ts` 251,
`hint.ts` 203, `generator.ts` 53, `kinds.ts` 31, `catalog.ts` 11).

**The order is Pegs, then Ballsort.** Both need the one gesture of
decision 1, and Pegs is the smaller ask of it: its source and target are
cells, the board has the position's own grid, and its deal and hint are
built on pieces the engine has (`backward-deal`, `finish-search`,
`rival-judging`). Ballsort's target is a column, its draw is a layout of its
own, and its search is new. Pegs proves the gesture; Ballsort is then read
against what it left.

## The gap lists

Met for both, from the flips before: the description's `moves`, `finish` and
`deadEnds` compiled into `PositionRules`, the status and the win wave,
`positionCallouts`, settings read in any order and menu boards by name,
`hint-gesture` played from the step's move (`drag`), `target-verb` and its
two-part pick (`docs/input.md` § "A move picked in parts"), `step` voice and
the hint frame, `finish-search` and `rival-judging`, a deal that retries
under `retryLimit`, and `Solve` as a planner's line.

**Pegs.** Met: the jump, the least fixed point `arrive`, the `frozen` claim,
the steps and phrases (all already in the description); the search for a
finish and the judging of its rivals (`finish-search`, `rival-judging`, as
Same Game's `clears`); a `hasNoSolution` refusal that outlines the pegs it
names. New:

- a gesture whose move binds a source and a target: a press on a peg, a drag,
  and a release on the hole two away; its `ignoresSecondaryButton`, since a
  held press must not become the other button (decision 1);
- the keyboard's two-part pick: Enter or Space picks the peg up, an arrow
  jumps it that way, Enter or Space again puts it down; the arrow names a
  *direction*, so the target is read off the move's binders, never listed;
- a draw of discs on a board whose shape is the squares that hold no hole,
  with the peg under the pointer while it is dragged, a ring on a held one,
  and the hint's arrows on jumps (decision 2);
- a board's shape as a part of the ID: the squares that hold 2, which no
  move changes, written in the desc as letters (`P`, `H`, `O`) one a cell;
- the deal by shape: Cross and Octagon are fixed shapes with one hole
  (Octagon's placed away from the middle for parity), Random is jumps played
  backward from one peg until the board reaches all four edges, a new
  backward deal that plays a *move* in reverse, where `deal.backward` builds
  a board layer cell by cell (decision 3);
- `hint.planner` facts the steps need: the jump that cuts a peg off or
  strands it (`victim`, `soon`, `samePeg`), a package (`shape`), and the
  jumps with arrows, each of which a search of the *position* settles, not a
  planner already named (decision 3);
- Solve as one move that places the finished board from the last jump's
  landing square, the way `places` does for a permutation.

**Ballsort.** Met: the pour, its `top`, `slot` and `run` defines and the
`stuck` claim, the steps and phrases; `target-verb`'s tap then tap on a tube
(the hand-written game already uses it); the shuffle's own deal and its
retry; a Solve placing the sorted board. New:

- the same gesture with a column as the target: a press on any slot of a
  tube is the tube, and the binder `f` (the top ball) or `t` (the lowest
  empty slot) is found from it by the legal pour (decision 1);
- the press that lifts a tube's run at once and decides on the release
  whether it was a tap or a drag, which `docs/input.md` § "A button with two
  meanings resolves on the release" says in general;
- a draw of tubes: each a column of slots filling from the bottom, the
  tubes reflowed into the fewest rows that keep the board's shape, a ball's
  color *and* a symbol of it (the palette is limited and color alone is not
  enough), the run picked up rising out of its tube, the pour in flight, and
  the cursor as a bar under a tube (decision 2);
- the pour's animation, a flight a ball at a time with a lag, as a concept
  of any move that carries pieces from one place to another (Pegs' jump is
  the same carry, over two cells);
- a search of *every* reachable position from the board, kept as a table
  with each position's fewest pours (Slide's journey search is near, for
  pieces over several cells, not for a position of whole tubes), the line it
  gives and the proof that none sorts it (decision 4);
- the steps' effects as facts of the line: fills a tube, frees balls, empties
  a tube, leaves the most pours, lands on its own color, starts a tube;
- a Solve that places the sorted board as one move, each tube's color.

## Decisions

1. **One gesture takes a source and a target** (`play.gestures`, beside
   `tap`, `hold`, `line` and `block`): `carry: { from: f, to: t, does: … }`.
   The pointer presses a cell the position says holds a source, follows the
   drag, and on release asks which legal move has that source and the cell
   under the pointer as its target; the tap then tap is `target-verb`'s
   (`primary`), the first tap picking up, the second putting down, a tap that
   cannot put down picking that one up instead; the cursor has `select` pick
   up and an arrow put down in its direction, or `select` again put it back.
   A binder the player did not name (Pegs' `o`, the peg jumped; Ballsort's
   `f` once a tube is named) is the one the legal move fixes, and where
   several moves fit the press the gesture is refused rather than guessed
   (`docs/doctrine.md`: no game logic bent to fit a contract). A target
   that is a *unit* (`target: col`) lets Ballsort's tube be one press; where
   it is left out, the cell is the target, as Pegs'.
2. **A draw is a look, as `colors` and `tiles` are** (`engine/position/
   look.ts`): `discs` for Pegs, `tubes` for Ballsort. Each asks the
   description for what it can't derive: the layer, the value that is a hole
   and the one that is off the board, the symbol set, and the palette slots,
   and it takes the cursor, the hint's marks and the win wave from the
   engine. Neither names a game: a board of discs is peg solitaire, Halma,
   Hi-Q or Nine Men's; a board of tubes is any game that fills a column.
3. **A backward deal plays a move in reverse** (`deal.reverse: jump`): the
   engine undoes legal moves of the named move from a finished board, picks
   among them as the game's generator does (cheapest first, by position, by
   index), and stops when the description's condition holds (Pegs: the board
   touches all four edges). It is the concept `backward` is for a layer, for
   a game whose moves can be run backward by the compiler. Where a move
   cannot be (a removal with gravity), the layer's own deal stays. The hint's
   facts a search settles (`cutOff`, `strands`, `package`) are named in
   `hint.planner.facts`, each one a formula over the position so that it is
   judged by the same checker as `deadEnds`, never a game's code.
4. **A search of every reachable position is a planner by name**
   (`hint.planner: { reaches: pour, budget }`): breadth first from the
   board's position, positions keyed by their layers, the fewest-moves table
   it keeps serving Solve (the line), the hint (the first move of one), the
   `deadEnds`' proof (nothing sorts it) and the rival judging (a rival's
   distance is read from the table). A budget past which the hint says the
   position is out of reach. Slide's two-ended search is a second user, and
   the position store (`hint/position-store.ts`) is what it keeps its table
   in.
5. **A flip may change what it plays**: Pegs and Ballsort may differ from
   their hand-written games where the engine is simpler, never significantly
   worse. Each difference is listed in its flip's task (the rule of
   `describe-the-whole-catalog`).

## What was not read

The compiler's handling of `moves` with a target that is a unit, the
schema's `deal` and `hint.planner` shapes for a backward deal over a move,
and `engine/position/hold.ts` (a held piece may already carry the gesture of
decision 1 for a piece of one cell). Task 1.1 reads them, and decision 1 is
revised there if `hold` can carry it with a binder.
