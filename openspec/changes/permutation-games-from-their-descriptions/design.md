# Design

## Context

Filed 2026-11-29 from `describe-the-whole-catalog` task 1.5, whose
design.md § "What every group does" binds this change. Read at `aac9d6c71`:
each game's description and TypeScript, its renderer by its list of
functions only, against `engine/position/`. The compiler
(`describe/compile-position*.ts`) was searched and not read through, so
task 1.1 checks against it what each *met* below says.

**The order is Sixteen, Netslide, Twiddle**, where `gaps.md` had Twiddle
second. Netslide shares Sixteen's move, edge arrows and planner, so it tests
at once whether those are concepts. Twiddle shares the tiles and the number
of shuffling moves, and nothing of the slide.

**Two planners, not one.** `gaps.md` names `permutation-planner` for
Sixteen. Sixteen and Netslide plan with `slide-planner`, and Twiddle alone
with `permutation-planner`. `docs/hints-search.md` § "Sliding-permutation
games" keeps a game that a search finishes on the first, since a staged plan
is longer, so neither game changes planner.

## The gap lists

**Sixteen.** Met: the slide, the finish, the parity claim, the callout and
the step's words; `tiles`, whose `hole` is optional; `arrange`, mended by a
claim; `list`; a number setting that a brief ID writes (`brief`). New:

- an arrangement of values from 1. `arranged` deals from 0;
- a start made by a number of random moves, none of which undoes or
  overshoots those before it, with another start where the number is 0.
  `scramble` plays each legal move once, by odds;
- that number as a target in the status bar;
- a move with three binders (a line, a square and a distance), given by an
  arrow at a line's end, by either button. A tap gives one binder;
- the same move given by dragging a square along its line, with no
  animation after the drag;
- the same move given by Ctrl or Shift with an arrow key, and by a cursor
  locked to a tile or to a place, which also walks the squares and arrows;
- the arrows drawn, the hinted one filled, in a border a tile wide;
- tiles that go off one end of a line and come on at the other. `tiles`
  moves each straight to its new cell;
- `slide-planner` by name, with its distance (travel, and the tangles past
  what its exact searches unwind), its budgets, and no opening move that
  undoes the player's last slide, which the state must then hold;
- steps that go on with a journey (`continuesPrevious`), and marks on
  squares beside marks on tiles. `say` marks one sort on a board of tiles;
- a step kept, with its distance cut, by a slide of its line that falls
  short. `keepTrack` takes the same move or drops the plan;
- rungs that are not the step's name (`home`, `settingUp`).

**Netslide.** Met: the slide, the finish, both claims, the callout, the
`powered` view and the words. From Sixteen: the arrows, the planner, the
number of moves and its target. The compiled moves already leave out the
source's lines, so their missing arrows need no rule. New:

- a dealt table (`beyond`) made from barriers and the wrap, and written as
  the wire desc Net shares (`parseWireDesc`, `encodeWireDesc`);
- the wrap as a ruleset, and the barriers' probability as a setting: a
  decimal written as C's `%g`, in a full ID alone, whose absence means 0
  while the default is 1;
- menu names of its own (easy, medium, hard);
- a spanning tree grown from the source as the finished board, its barriers,
  and the shuffle (`wires.ts` has the first two);
- a finished board that `finish` does not state: the deal's (`aux`, which
  `positionGame` does not return) or one recovered from the board;
- a distance between boards with identical pieces (a matching on each
  board), and a goal that is `finished` and not one board;
- facts for its steps: the piece's shape, the way it goes, whether it
  arrives where it is wanted, and whether that is beside the source;
- a cursor on the arrows alone;
- wires, barriers, the source and power drawn, power not crossing a line
  that is moving, and the count of powered tiles in the status bar.

**Twiddle.** Met: the turns, the finish, the claims, the callouts, the
words, and `moveEffect`; a flag setting (`flag.ts`). From Sixteen: the
number of moves and its target. New:

- a board's variations from its settings. `positionParts` sets
  `variations: []`;
- a finished board where values repeat and `finish` compares neighbors.
  `finishedLayers` takes one formula a cell;
- a size that is no side of the grid, with a side refused when smaller
  (`n`), and numbers with a letter for the turn as a segment;
- a number of moves the deal picks from the size where the setting is 0;
- a block as the target, named by its first square: the nearest center
  among those that hold the pressed square, the mouse's hover outline, and
  a cursor over the blocks;
- a move on each button. A tap has one, and `otherwise` is for when that
  one is illegal;
- keys that turn one fixed block (A to D and the keypad);
- tiles that turn with their block, their bevels lit as they go, and the
  orientation drawn, with the pivots, their ring and its arrow;
- `permutation-planner` by name, with facts that say a turn's part in its
  technique. Most of `twiddle/hint.ts` reads those parts off the plan's
  roles and pairs, and the planner is where they belong;
- a sentence said again without its returning tiles where it is too long.

## Measured

A throwaway probe, deleted since, at `aac9d6c71` on 2026-11-29. It asked
whether Solve could be a staged plan's line, as Fifteen's Solve is
`homing`'s. It ran `planByStage` on 20 dealt boards (seeds `probe-0` to
`probe-19`) of every menu board of Sixteen and Twiddle. Of Netslide's three
menu boards a size, it ran the bordered one with every barrier and the
wrapping one, so not the bordered one with none. Generators were the
compiled moves by `moveEffect`: the slides with `k = 1`, and Twiddle's own
(`planTwiddle`). Netslide's goal was the deal's finished board. *Finished*
is the plan's own `solves`; no line was played. *First* is the CPU time of
the first board of the row, its deal included, once, under vitest. It
includes building the planner's library for that set of moves; where a row
before it built the same one, it does not. Those times only show the size of
the cost.

| Boards | Finished | Line: least, median, most | First, ms |
| --- | --- | --- | --- |
| Sixteen 3x3 | 20 of 20 | 8, 13, 16 | 55 |
| Sixteen 3x4 | 20 of 20 | 15, 36, 45 | 291 |
| Sixteen 4x4 | 20 of 20 | 42, 48, 61 | 892 |
| Sixteen 4x5 | 20 of 20 | 52, 70, 80 | 3,601 |
| Sixteen 5x5 | 20 of 20 | 74, 87, 103 | 1,957 |
| Netslide 3x3, barriers | **17 of 20** | 5, 10, 20 | 21 |
| Netslide 3x3, wrapping | **16 of 20** | 5, 11, 15 | 0 |
| Netslide 4x4, barriers | 20 of 20 | 28, 43, 56 | 334 |
| Netslide 4x4, wrapping | 20 of 20 | 21, 46, 66 | 0 |
| Netslide 4x6, barriers | 20 of 20 | 59, 76, 87 | 4,099 |
| Netslide 4x6, wrapping | 20 of 20 | 50, 78, 93 | 2 |
| Twiddle's nine menu boards | 180 of 180 | 4 to 468 | 26 to 1,949 |

Every later board of a row took at most 11 ms. Lines are over the boards
finished. Why seven Netslide boards were not finished was not looked into:
a plan that stops short may go on if asked again from its end, which the
probe did not do. The searches' own lines were not measured.

## Goals / Non-Goals

**Goals:** the three games as descriptions alone, with their game IDs,
controls and hints kept, and each capability usable by another game.

**Non-Goals:** another planner for any of them, or a better plan; Net, whose
wires Netslide shares, beyond keeping `wires.ts` good for both; Samegame,
Flood and the rest of the moving pieces.

## Decisions

1. **Solve places the finished board in these games.** It is what each does
   now: at once, as one move, in Netslide on any board whose finished grid
   is known or recovered. Considered: a line, as in Flip and Fifteen. The
   staged plan's took up to 4 s of CPU time to find first and up to 468
   moves, and was not found for seven Netslide boards (§ "Measured"). The
   slide planner's is not always found, as the hint's refusal says.

   `described-position` promises that each move of a Solve is legal, so that
   Solve reaches no position the rules do not. This gives that up for a
   board Solve places, and two checks on the move, a saved one too, replace
   it: the rules call the board finished, and it holds the same pieces as
   the position. They do not show that moves reach it, and nothing does
   today. A game whose planner always gives a line keeps its line.
2. **The finished board has one source a game**, which Solve, the planner
   and the deal all read. Sixteen's is `finishedLayers`. Twiddle's is its
   values in order with every turn at 0, which `finishedLayers` learns to
   read or the description states. Netslide's is the deal's, else recovered.
   Task 3.1 decides whether the deal's is kept as `aux` or every board is
   recovered, by comparing the two on dealt boards. With no `aux`, Solve and
   the hint would be the same for a pasted board and a dealt one.
3. **A gesture that slides a line is one gesture, with its ways in.** It
   names the move and which of its binders are the line, the square and the
   distance. The arrows drawn, a click on one, the drag, the keys, the
   cursor and the hint's own gesture all come from that and from the legal
   moves. A distance the rules do not allow is given by no input, so a
   description whose slides are one square has no drag. The description
   says whether the cursor also walks the squares. Every control stays, so
   there is nothing to ask the owner.
4. **A planner keeps its search and gives facts.** `slides` and `stages`
   join `PLANNER_FACTS`, and the description says each step from them, as
   the archived pilot's decision 8 has it. The budgets are the
   description's, since each was measured for its game. The exact search
   runs on every board, as `engine-hints` has it. Which tile a step follows,
   and a turn's part in its technique, are read off a plan, so they are
   facts. A distance is a named measure another game could take, and never
   a game's name.
5. **The hint is compared before each flip**, as Fifteen's was: the
   hand-written game and the born one on the same boards, for moves, rungs,
   words and marks, with a planted difference to show it can fail. A rung
   may take its step's name. Any other difference is listed with the flip.
6. **`max: 99` goes from the sizes**, as it did for Flip and Fifteen, and
   each claim is checked sound again.
7. **A part is drafted before it is built.** Task 1.1 drafts Sixteen's
   `play:`, `id:`, `deal:` and `hint:`, and each later game's first task
   drafts its own, against what the flips before it built. A draft names
   each key by its concept, with the games that could use it.

## Risks / Trade-offs

- [Netslide's wires and barriers, or Twiddle's turning tiles, are one
  game's art under an engine name] → each is drawn from a layer, a table or
  a move's own effect. Net draws the same wires, and is the next user
  `gaps.md` has in sight.
- [A fact for each of Twiddle's parts makes `stages` Twiddle's planner]
  → the parts are the techniques `permutation-planner` builds its sequences
  by, which its `Role` names. One that cannot be said of any permutation
  game stays out, and its step says what the turn does.
- [The planners run slower on compiled moves] → each takes a move's effect
  once, as data, and is not given the rules to play. `compare-cost --quick`
  runs before each flip, against the commit before it.
- [A desc that loads today is refused, or read as another board] → each
  game's fixture descs, and descs dealt by the hand-written code before its
  flip, are read and written back unchanged. Params strings too, Netslide's
  with no `b` among them.
- [The three add more engine than they remove] → each flip records its
  lines, and the family is judged by `docs/descriptions.md` § "Judging a
  family moved onto its description".
