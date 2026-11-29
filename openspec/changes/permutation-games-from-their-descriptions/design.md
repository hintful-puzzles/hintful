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

§ "Sixteen's draft (1.1)" corrects Sixteen's list: where the two differ, it
is right.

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

## Sixteen's draft (1.1)

Drafted 2026-11-29 at `8ec008141`, with the position compiler, the engine it
compiles for, and the shuffles of Netslide and Twiddle read. What it adds to
`sixteen.description.yaml`, its `catalog:` and help aside:

```yaml
settings:
  shuffles:
    kind: number
    letter: m
    kw: number-of-shuffling-moves
    name: Number of shuffling moves
    doc: (as now)
    min: 0
    default: 0
    words: "{n} shuffles"
    brief: true
    omitted: true # new
deal:
  start: (as now)
  arrange: { layer: value, mend: parity, swap: "true" }
  shuffle: # new
    times: shuffles
    only: { slide: "k = 1 or k = |cells(L)| - 1" }
id:
  - { list: value }
play:
  gestures:
    slide: { line: L, to: t, by: k, squares: true } # new
  draw:
    - { tiles: value, sort: tile }
  boards: [3x3, 3x4, 4x4, 4x5, 5x5]
  default: 4x4
  noMistakes: (as now)
  hintMarks: { ring: (as now) }
hint:
  planner: # new
    slides: slide
    layer: value
    distance: { tangles: 4, past: 2 }
    budget:
      states: 6000
      exact: { depth: 10, states: 2500000 }
      deep: { forward: 5, back: 4 }
  say:
    - step: next
      when: continues
      ring: &journey
        tile: "{moved}"
        target: "{lands}"
        onward: "{c in cells where c = ends and c != lands}"
      terms: { tile: "value(moved)" }
    - step: home
      when: "value(moved) = index(ends, cells) + 1"
      ring: *journey
      terms: { tile: "value(moved)" }
    - step: settingUp
      ring: *journey
      terms: { tile: "value(moved)" }
```

**What each new key means, and who else could use it:**

- `omitted`: a number an ID leaves out where it is its default (`4x4`, never
  `4x4m0`). Netslide and Twiddle.
- `shuffle`: the start is the finished board after `times` random legal
  moves, those of a move `only` names being the ones its formula holds of.
  Where the number is 0 the start is the `arrange` beside it. Netslide and
  Twiddle take a number from the size instead, which their drafts add. The
  moves come from their effects alone, so no key names an axis or a block.
  Each move has a count, and the rule is Twiddle's:
  - a move is not played where its inverse has a count, or where one more
    would pass half its order;
  - playing a move forgets the counts of the moves that change a cell it
    changes, but its own and its inverse's;
  - where that leaves no move, any is played (Twiddle's one-block board).

  Built in 1.2 for `freedom: permute` and one layer, its pieces, since only
  such a move does the same on every position. Moves that do the same are
  one. Twiddle's second layer is for its own draft.

  For Sixteen this refuses the same slides as now: every row crosses every
  column, and parallel lines share no square. It draws among moves and not
  among lines and ways, so a line of two squares, whose two ways are one
  move, is drawn half as often as a longer one. Netslide now counts only
  its last slide, so its shuffles would change too. Neither changes how a
  board loads.
- The status bar's target has no key: it is `shuffle.times`, where that is
  not 0.
- `line`, `to` and `by`: the binders that are the line, the square and the
  distance. The compiler holds `to` to be a cell of the line and `by` its
  place along it, which together are the whole move. `squares: true` has
  the squares slide their lines too: the drag, the cursor over the squares,
  its locks, and Ctrl and Shift with an arrow. Netslide leaves it out.
  Built in 1.3 for `freedom: permute`, so an arrow is there for a whole
  game: where its line may slide one square toward it. A move that does not
  turn its line whole throws. A drag goes on by either button, since a held
  finger becomes the right one (`docs/input.md`). Sixteen's is the left
  button's alone, which is a difference at its flip.
  Drawn in 1.4 on a board of tiles alone, and the compiler refuses the
  gesture on any other, whose arrows nothing would draw. A change is drawn
  as a slide where `slideBetween` finds that the last slide accounts for all
  of it, so a Solve's tiles and its undo's go straight. Three things differ
  from Sixteen at its flip: a slide takes 0.13 s, as Fifteen's and
  Netslide's do, and not 0.4; the cursor's fill wins on the hint's arrow,
  as Netslide's does; and a drag begun over a moving slide ends what is
  shown of it.
  As with `hold`, there is no `does`: the target verbs do not play it,
  so its controls stay written.
- `slides`: the line and the distance are the gesture's, as `journeys`
  reads its hold. `distance` is the pieces' travel round the edges, and
  `tangles: 4, past: 2` adds 4 for each cycle of misplaced pieces past the
  second. `distance: travel` is travel alone. Its facts are four:
  - `moved` (a cell): where the piece the step follows stands before it;
  - `lands` (a cell): where this slide takes that piece;
  - `ends` (a cell): where the next slide takes it, where that slide goes
    across this one and takes it to neither `moved` nor `lands`, else
    `lands`;
  - `continues` (a flag): whether this step goes on with the last one's
    journey.

  `moved` is the piece of that journey, else the one on the line that is
  out of place and whose own place is first, else the one on it whose own
  place is first. The engine gives the step its `continuesPrevious` from
  `continues`.

  Built in 1.6. A slide that crosses this one never takes the piece back to
  `moved` or leaves it on `lands`, so `ends` needs no such test. `say` binds
  the move's line alone. `budget.deep` may be left out, as Netslide has none.
  `layer` is the game's one layer, as for `shuffle`, and Solve places it
  (`play.places`). Two things differ from Sixteen at its flip: a slide of the
  hinted line that goes past it, or the other way, drops the plan, where
  Sixteen keeps the step with a new distance; and a step asked for again
  after part of a journey starts a new one, as Sixteen's does.
- A `ring` given by sort, which `say` takes as a mark's sets are given. On a
  board of tiles the tiles' own sort marks the tile on the cell, and any
  other sort the square. Built in 1.6 for a step's ring of several sorts
  alone; its other marks stay on tiles. The hint's arrow is filled only where
  a tile is ringed, as Sixteen's is, so it goes with the words.

**What the check changed in the gap list:**

- *The setting was not met.* The compiler refuses a number only a shuffle
  reads, and one with no `max`. `brief` writes `m0` where the number is 0.
  So `shuffle.times` counts as reading it, as a limit does. A number that
  no rule reads needs no `max`, since a full ID may hold any count today.
- *A slide's way was missing.* `k` is modulo the line, so a slide one left
  and a slide the rest of the way right are one move. The animation, the
  hint's arrow and its number of clicks all need the way. On a line of two
  squares it cannot be told from `k` at all. So the player's move is the
  engine's own, as a journey is: `{ slide: line, by: distance }`, with `by`
  signed, not 0, and less than the line's length either way. It is legal
  where the compiled move with `by` modulo the line is, and is played as
  that move. The last one is what the state holds for the planner and the
  animation. The hint gives each slide the way that keeps its piece on the
  grid, and a step kept has its `by` cut to what is left.
- *The rungs need no key.* `step` becomes three steps, `next`, `home` and
  `settingUp`, with the words of now, and each is its own rung. A
  continuation was its journey's rung and is now `next`, which decision 5
  lists as a difference at the flip. The flags `home` and `continues` go.
- *The border is the gesture's.* `border` is half a tile for every position
  board, and the input, the size, the hint's clicks and the drawing all read
  it. Where the gesture slides lines it is a tile, in all of them.
- *`swap: "true"`* compiles as a formula, so the arrangement needs only its
  values from 1: the layer's own domain says so, for `arrange` and `list`.
- *`planner.slides` joins what reads `finishedLayers`*, as `shuffle` does.
  `finish` has the shape it needs.

The gaps of § "The gap lists" that name no key here have none: they follow
from the gesture (the arrows, the drag, the keys, the locked cursor, the
tiles that go round the edge and a step kept by part of its slide) or from
the planner (a Solve that places the board, and no opening move that undoes
the last slide).

**Checked:** a temporary test, deleted since, put `home`'s `when`, `value(moved)`,
each ring's set, `only` and `true` through `compilePlanning` in Sixteen's
description. `only` was its move's `when`, and the others were in its
`finish`, over cells named as the facts are. All seven compiled, and so did
the description with no `max` on its sides. An unknown name, a number
compared with a set and an unclosed bracket were each refused. `continues` is
a fact's name alone, which needs the planner. The setting, with and without
a `max`, was refused as "gives no size or ruleset"; that no `max` is refused
as well, and that `brief` writes `m0`, were read in `numberOut` and `num`,
not run. The new keys have not been run, since the schema does not have them
yet.

## Sixteen's flip (1.7, 2026-11-29, against `6323a3e3a`)

- **Lines**: `game-lines` falls by 1,662, from 95,921 to 94,259.
- **The same hint**: one test, which read the game through the `Game`
  contract alone, recorded the hand-written game and then compared the born
  one. On 59 boards (605 steps, 138 of them a journey's later leg) the moves,
  words, ringed tiles and squares, text, status, status bar and claim were the
  same, and so was the board each plan ends on. The boards were 50 dealt by
  the old generator, on ten params strings with three that shuffle, and nine
  typed by hand, one with no solution among them. Nine params strings were
  written, labeled and refused the same. No hint among them was refused, and
  no frame was compared. A word changed in the born game's sentences made 55
  boards differ. The test is deleted.
- **What differs**: a later leg's rung is `next` (the comparison took it as
  such); a drag goes on by either button; a slide takes 0.13 s and not 0.4;
  the cursor's fill wins on the hint's arrow; a drag begun over a moving slide
  ends what is shown of it; a slide of the hinted line past the step or the
  other way drops the plan. Saves break. The generator is new, so a seed deals
  another board, and the two hint-walk snapshots moved. The params corpus
  gains `bump:diff`, as Fifteen's did, and every string in it is unchanged.
- **Descs**: each of the 59 boards' is written back byte for byte, and a
  planted `03` is not.
- **A guard 1.6 had broken**: its renderer reads ringed squares on every board
  of tiles, and Fifteen's hint rings none, so `warm-repaint` failed on CI for
  Fifteen. It is now excused there, as Wordtrail's unused edges are.
- **The claim** is sound again without the 99s, and its planted defect is
  unsound.
- **Its tests as data** needed two things of the engine: `within`, the hint
  asked afresh after each move finishing a board in so many, and `slow`, a
  case for the slow tier alone. Both are any game's. The boards that need the
  deep search or the tangles were in the slow tier already, and stay there:
  they pass, and with `distance: travel` the four-tangle board is refused.
  That the planner's own slide is the compiled one is now the fixture's test.
- **The lists** `SEARCH_PLANNING_GAMES` and `SEARCH_REACH_GAMES` still take
  Sixteen.
- **Cost**, `compare-cost --quick`, one round with no spread: the walk's
  instructions +4.3% and its cycles +5.2%, with 102 steps on each side; the
  deal's instructions +26.5%, 0.042 G for all five boards.
- **Played** on 3x3 in Chrome: arrows by each button, a corner, a row dragged
  and let go short, Ctrl and Shift with an arrow from a hidden cursor and a
  shown one, Enter's lock on and off, an arrow touched and a column dragged by
  touch, in light. A hint's marks were looked at in light and dark, and its
  words in light. Solve placed the finished board as one move, and undo
  brought the deal back. A slide's undo, shot twice, gave the frame before it:
  exactly the second time, where the slide itself changes 580 pixels, and the
  first time, on the page's first frame, but for 3 pixels by up to 19 of 255
  on the seam of two rows, whose cause was not looked for.
  `play-smoke` finished a 3x3 by hints. It
  exited 1 for six font requests alone, which Vite refused because that
  checkout's `node_modules` was a link out of it.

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

   Built in 1.5 for one layer, its pieces, as `shuffle` is. The move is
   `{ place: values }`, so Netslide's recovered board needs no other move,
   and it counts 1, as it does in the three now. Solve runs the same check on
   the board it offers, and fails with `NO_SOLUTION` where it does not pass.
   Only a game whose module has `play.places` takes the move, and a `line`
   holds none. Twiddle's second layer is for its own draft.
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
   moves. A distance the rules do not allow is given by no input. The
   description says whether the squares slide their lines too, by the drag
   and the keys. That was to be read off the distances (no drag where every
   slide is one square), but on Netslide's 3x3 board one square either way
   is every distance, so it would have had a drag there and none on 4x4.
   Every control stays, so there is nothing to ask the owner.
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
