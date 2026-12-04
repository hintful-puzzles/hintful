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

## After Sixteen (2.1, 2026-11-29, against `1f4a74973`)

**Lines**, from `8ec008141`, tests, JSON, YAML and `testing/` excluded:

- `src/engine/` and `src/describe/` gain 1,424 net (+1,610 −186): 255 in
  1.2, 465 in 1.3, 243 in 1.4, 84 in 1.5, 377 in 1.6 and none in 1.7.
- `game-lines` falls by 1,726, from 95,985 to 94,259: Sixteen's 1,687 (25 of
  them in 1.4, when its arrow became the engine's, and 1,662 at its flip) and
  39 net of Netslide's renderer, which draws the same arrow since 1.4.
- So Sixteen removes more than it adds, by 1.2 to 1, and is not the family's
  2 to 1. Netslide has 2,733 such lines left and Twiddle 1,921. If both go
  whole, 6,380 go in all, the engine may gain 3,190, and 1,766 of that is
  left for the two.

**What Sixteen used of what was built before it**: `tiles`, `arrange` mended
by a claim, the `list` segment, the number setting with `brief`,
`finishedLayers`, `moveEffect` (the shuffle's), the callouts on tiles and the
step's words, beside the compiled rules. **What it added**, each with its
concept and who else has it in their list:

| Added | Concept | Next |
| --- | --- | --- |
| `deal.shuffle`, its target | a start some random moves from finished | both |
| `omitted` | a number an ID leaves out at its default | both |
| a layer arranged from 1 | values numbered as the player reads them | Twiddle |
| the `line` gesture, its arrows, input and drawing | a line that slides | Netslide |
| `play.places` | a Solve that places the board | both |
| `slides` and its facts | a planner of slides | Netslide |
| a ring of several sorts | squares ringed beside tiles | none yet |
| a step kept by part of its slide | a slide made in parts | none: Netslide's are one square |
| `within` and `slow` in a case | a hint that finishes in so many; a slow case | any |

**Its cost** is in § "Sixteen's flip (1.7)".

**The lists read again.** *Met* is by code that is there at `1f4a74973`, read
and not run. *New* is the rest. Where this differs from § "The gap lists",
this is right.

*Netslide.* Met:

- the arrows' input, only where a line may slide, and the cursor on the
  arrows alone, which skips the source's lines and turns the corners: the
  gesture without `squares`;
- the slide as a move, with its way, and the planner not taking back the last
  one;
- the shuffle and its target for a number that is given, and its one layer;
- the wrap as a choice that gives a size, with the codes `""` and `w`;
- `{ place }`, whose check compares the pieces as a multiset, so identical
  ones need nothing;
- the moves, finish, claims and callout's formula, as before.

New:

- the arrows' drawing: the compiler refuses the gesture without `tiles`;
- `beyond`: a deal refuses any table, and no segment writes one. Reading it
  needs the wrap as well as the desc;
- the barriers' probability: no setting is a decimal, and none is read as
  something other than its default where it is absent;
- a menu's own names: `positionParts` gives the menu its boards alone;
- the spanning tree and its barriers as the finished board a deal shuffles;
- a number of moves from the size where the setting is 0: a shuffle that may
  be 0 must have an `arrange`;
- a finished board from elsewhere than `finish`. `slides`, `shuffle` and
  `places` all read `finishedLayers`, which refuses this finish;
- `slides` on identical pieces: the compiler wants an arranged layer, and
  `homesOf` keeps one home a value, so a distance, a goal of `finished` and
  the choice of the piece a step is told by are all new. Netslide picks that
  piece by where the plan leaves it, and Sixteen by whose home is first;
- *not in the list*: a term that is one of several words. `say` takes a
  number or a flag, and the step's `shape` and `heading` are words;
- a fact for whether the piece arrives where it is wanted. With word terms,
  its shape and its way may be formulas over `tile(moved)`, `moved` and
  `lands`, which the draft is to check, rather than facts;
- the board's drawing, as listed, and the powered count: the rules compile
  the `powered` view, and the status bar reads none.

*Twiddle.* Met:

- the turns, finish, claims, callouts and words, and `moveEffect` with its
  turn layer;
- the shuffle's rule, which is Twiddle's own, and its target, for one layer
  and a number that is given;
- the block's side as a number that gives a size, which a position's rules
  read as dealt.

New:

- *listed as met, and not*: a flag. The engine has the kind
  (`flag.ts`), and `positionSettings` compiles only a number and a choice;
- *not in the list*: `r`, `o` and `m` read in any order. `paramsCodec` reads
  its segments in one order and refuses the rest, so an ID that loads today
  would not, which the change may not do;
- *not in the list*: a side with no `max`, since a number that gives a size
  has one, and a side refused only where it is less than the block's
  (`under` refuses an equal one too);
- variations from the settings (`variations: []`, still), which the deal's
  own rules need too;
- a finished board where values repeat, which `finishedLayers`, the `list`
  segment and `arrange` each refuse;
- a second layer in `shuffle`, `places` and the desc, with its letters;
- a number of moves from the size: new for Netslide first, so met here if
  that is built as one rule;
- the block as a target, the hover, a move on each button, the fixed keys,
  the turning tiles with their pivots, `stages` with its facts, word terms
  (from Netslide) and the shorter sentence.

**Where that leaves the order**: Netslide stays next. Two of its new needs, the
number of moves from the size and the word terms, are Twiddle's too. Its
finished board from elsewhere is the largest, and three parts wait on
it, so task 3.1 decides it first, as it says.

## Netslide's finished board (3.1, 2026-11-29, against `1f4a74973`)

**The deal's board is kept as `aux`, and a board without one is recovered.**
A throwaway test, deleted since, dealt 100 boards (seeds `finish-0` to
`finish-99`) of each of the nine menu boards and compared
`reconstructSolution`'s with the deal's. On all 900 it found a board, the
rules call it finished, and `isReachable` accepts the deal's. *First out of
reach* is where `findSolutions`' first board fails `isReachable`, so the
recovery passes over it. The times are CPU time for one recovery each,
under vitest, in one run: they show the size of the cost and no more.

| Board | The deal's own | First out of reach | Median, 90th, most, ms | Over 100 ms |
| --- | --- | --- | --- | --- |
| 3x3, barriers | 100 | 0 | 0.04, 0.30, 1.40 | 0 |
| 3x3 | 99 | 0 | 0.03, 0.19, 0.99 | 0 |
| 3x3, wrapping | 48 | 4 | 0.04, 0.12, 0.99 | 0 |
| 4x4, barriers | 100 | 0 | 0.17, 0.51, 2.14 | 0 |
| 4x4 | 69 | 0 | 0.87, 2.93, 5.76 | 0 |
| 4x4, wrapping | 3 | 0 | 0.26, 1.68, 7.86 | 0 |
| 4x6, barriers | 100 | 0 | 0.69, 1.61, 9.29 | 0 |
| 4x6 | 10 | 0 | 6.17, 22.91, 106.86 | 1 |
| 4x6, wrapping | 0 | 0 | 1.73, 55.33, 2,966.85 | 7 |

- Either board would do as a goal, so what differs is the cost. With no
  `aux`, the 8 boards over 100 ms would pay it on a dealt board, which pays
  nothing today, and `docs/descriptions.md` § "Judging a family moved onto its
  description" forbids that. A pasted board pays it today.
- The check for what moves can reach is still needed, for the 4 boards on
  wrapping 3x3.
- The recovered board is the same for a whole game, so it can be held once a
  board rather than found again by each hint, as now. Whether its search can
  be made quick enough to drop `aux` was not looked into.
- **A guard that checked nothing.** `netslide-reconstruct.test.ts` took its
  boards from the menu's top level, whose entries are the rulesets' sections,
  so it had none: two of its tests looped over nothing, and a third had only
  its two typed boards. It now takes `leafPresets`, and passes on all nine.
  The first run of the comparison above copied the same lines and compared
  nothing too, which its printed count of boards showed.

## Netslide's draft (3.1, 2026-11-29, against `74f96d7aa`)

What it adds to `netslide.description.yaml`, its `catalog:` and help aside.
`sizes` becomes `w: { min: 2 }`, `h: { min: 2 }` and
`wrap: { min: 0, max: 1 }`. The space, rules, claims, steps and callout stay.

```yaml
network: # new
  wires: tile
  across: beyond
  source: source
  lit: powered
  wraps: wrap
settings:
  wrap:
    kind: choice
    gives: size
    choices:
      - { name: Bordered, code: "", rule: (as now) }
      - { name: Wrapping, code: w, rule: (as now) }
  barriers:
    kind: number
    decimal: true # new
    letter: b
    kw: barrier-probability
    name: Barrier probability
    doc: (as now)
    min: 0
    max: 1
    default: 0
    omitted: true
    words: "{percent}% barriers" # new
  shuffles:
    (as Sixteen's, with its own doc)
deal:
  start: (as now)
  network: { barriers: barriers } # new
  shuffle:
    times: shuffles
    unset: "2 * (w - 1) * (h - 1)" # new
id:
  - { network: tile } # new
play:
  gestures:
    slide: { line: L, to: t, by: k }
  draw:
    - { network: tile, sort: tile, count: Active } # new
  boards: # new: a name for each list
    easy: [3x3b1, 4x4b1, 4x6b1]
    medium: [3x3, 4x4, 4x6]
    hard: [3x3w, 4x4w, 4x6w]
  default: 3x3b1
  noMistakes: (as now)
  hintMarks: { ring: (as now) }
hint:
  planner:
    slides: slide
    layer: tile
    distance: travel
    budget:
      states: 6000
      exact: { depth: 14, states: 1200000 }
  say:
    - step: next
      when: continues
      ring: "{moved}"
      terms: &piece
        shape: # new: the first whose formula holds
          loose end: "arms(moved) = 1"
          T-piece: "arms(moved) = 3"
          cross: "arms(moved) = 4"
          straight: >-
            (arm(moved, 1) and arm(moved, 4)) or (arm(moved, 2) and arm(moved, 8))
          corner: "true"
        heading:
          right: "L = row(moved) and <on>"
          left: "L = row(moved)"
          down: "<on>"
          up: "true"
        home: "belongs and lands = ends"
    - step: besideSource
      when: >-
        belongs and ends in adj4(source)
        and not exists M in lines: moved in cells(M) and source in cells(M)
      ring: "{moved}"
      terms: *piece
    - step: working
      ring: "{moved}"
      terms: *piece
```

`<on>` stands for
`index(lands, cells(L)) = (index(moved, cells(L)) + 1) mod |cells(L)|`, which
is right across an edge too.

**What each new key means, and who else could use it:**

- `network`: wires that join across the sides of the cells, said once. The
  deal, the desc, the drawing and the recovered board all read it. Net is the
  next user. The compiler holds `wires` to be a layer of `range(0, 15)`,
  `across` the one dealt table from a cell and a number to a cell, `source` a
  cell that reads no layer, `lit` one of the `views`, and `wraps` a size of 0
  and 1 that a choice gives. Reading the desc needs that size, so
  `decodePosition` is given the board's sizes.
- `deal.network`: the finished board is a spanning tree grown on the network
  (`growSpanningTree`), and `across` has a barrier on the named setting's
  share of the sides it leaves bare (`placeBarriers`). It is the goal that
  the shuffle starts from and that `newDesc` returns as `aux`.
- `decimal`: a number written as C's `%g` and read as `atof` reads it. Only
  the deal reads it. `{percent}` in its `words` is a hundred times it,
  rounded. Net rounds what it decodes to single precision and Netslide does
  not. `placeBarriers` rounds where it counts, so the kind does not.
- **No key says what an absent `b` means.** `default: 0` with `omitted` says
  it, and the default *board* names `b1`. So the default params stay `3x3b1`,
  and `3x3` still reads as no barriers. Net's default is 0 as well.
- `shuffle.unset`: how many moves where the number is 0, from the sizes. It
  stands in place of an `arrange`, and where the number may be 0 there is one
  of the two. The target is still shown only for a number that is given.
  Twiddle.
- `boards` by name: a board's title is its size and its list's name. The
  words are the game's, and no tiers. Any game with no tiers could use it.
- A term of words: the step's own words, each with a formula, the last
  `"true"`. The compiler holds them to be the words that the step declares.
  Twiddle.
- `draw: network`: wires, barriers, the source and the lit tiles. `count` is
  what the status bar calls the lit tiles, over all of them.

**What has no key, and comes from what is stated:**

- *The finished board's source.* With `deal.network` it is `aux` where
  `placedBoard` accepts that, else the board recovered, held once a game by
  its `PositionBoard` and found from `start`. Without, it is
  `finishedLayers`, as now. Solve, the planner and the deal read this one
  source (decision 2). Today's `parseAux` checks only length and digits.
- *The recovery.* It is `reconstruct.ts` on the network. What it knows of
  Netslide's moves comes from their effects (`moveEffect`): the cells that no
  move changes keep their pieces, and where every move is an even
  permutation and the pieces that move all differ, so must the way to the
  board be. The rules check the board it finds.
- *Its refusal.* Netslide's spec has Solve and the hint say
  `SOLUTION_UNKNOWN` where nothing is recovered, and the placing Solve says
  `NO_SOLUTION`. A game whose board is recovered says `SOLUTION_UNKNOWN`, as
  that spec has it, and any other keeps its own.
- *The planner on a layer that is not arranged.* `travel` is the least total
  travel of a matching of like pieces, taken on each board. Where pieces all
  differ it is today's sum, which stays as it is. `tangles` is refused, since
  such pieces have no one home. Where the finished board is not read off
  `finish`, the goal is `rules.finished`.
- *The piece a step follows.* Where pieces have one home, it is chosen as
  now. Where they have not, it is `chooseFocus`'s: the whole plan is played
  first, and the place a piece is going to is where that leaves it. A journey
  goes on while its piece gets nearer, for any number of slides. There `ends`
  is that place, however many slides away.
- `belongs`, a fact both kinds have: the finished board holds the piece's
  value on `ends`. The gap list's other facts are formulas, as above.
- *The way a planned slide goes.* **This gap was in neither list.**
  `plannedSlides` takes the way that keeps the piece on the grid. At an edge
  of a line of four that gives 3 where the search took one square back, so
  the hint would ask for three clicks in place of one. A game with no
  `squares` has only its arrows, so there the way is the shorter one, and on
  where both are as long. Sixteen's stays as it is.
- *Power and a moving line.* The drawing asks `lit` of the position with the
  moving line's tiles at 0, which have no arms, so power does not cross them.
  No second flood says what is lit. The win flash spreads by `wireDistance`,
  which only orders tiles.
- *The hint's mark on a moving tile.* Like tiles have no name, so a mark
  names a cell. While the hinted slide is shown, as `slideBetween` finds, the
  mark is on the cell the slide lands the tile on, drawn at the tile's
  offset. A callout's mark is on its cell as well.
- *`besideSource` and the source's lines.* `frozenLine` is tried first today,
  with the plain words, so a tile on a line of the source never gets
  `besideSource`'s. Its `when` has to say so.

**Differences at the flip**, beside saves, the generator and the rungs (a
later leg's is `next`, and `frozenLine` becomes `working`):

- The border is a tile and not `floor(3 * tileSize / 4) + 1`, as Sixteen's is,
  and a press is read from the border and not from one pixel inside it.
- A bare `{n}` may have letters after it, as in the other games on
  `paramsCodec`. The spec has them refused today, so it needs a delta.
  `w`, `b` and `m` stay in that order, and the shared codec does not change.
  By the code read, no string that is read today would be refused or read
  otherwise, which 3.2's comparison is to show.
- Barriers are placed before the shuffle, because the rules that find a start
  unfinished read them. So on one seed a higher share no longer keeps the
  shuffle. The app deals no board by its seed, and the spec does not promise
  it.
- The shuffle keeps a count for each move and not for the last slide alone,
  and a start is never finished. Task 3.2 checks that every size from 2x2 up
  has such a start: where a tree has none, a new tree is grown. That is not
  enough on 2x2 (§ "Netslide's settings, desc and deal (3.2)").
- On a line of two squares the planner's veto also covers a second slide the
  same way, which takes the first one back.
- No frame has been compared. Task 3.4 looks at them side by side.

**Checked:** a temporary test, deleted since, loaded the real description and
put formulas in its `finish`, over `L`, `moved`, `lands` and `ends` bound by a
`forall`: the shapes but `corner`, the headings but `up`, `lands = ends`, and
`besideSource`'s without `belongs`. All nine compiled, and so did `unset`'s,
compared with 0. An unknown name, a number compared with a set and an unclosed
bracket were each refused. The description also compiled with a `wrap` size
that no rule reads, and with sides from 2 and no `max`. `belongs` and
`continues` are facts, so they need the planner and were left out. The
compiled formulas were not run. Written again by hand in the test, the shape
rule agreed with a copy of `shapeOf`'s on all 15 tiles with an arm, and `<on>`
with a slide's `delta` on all 52 one-square slides of lines of 2 to 7. The
same test gave the 3 above, by `plannedSlides`' arithmetic and not by a plan.
The new keys have not been run, since the schema does not have them. `b` past
1 (`3x3b2`) is refused in the same words, by the code read and not run:
`paramsError` checks a field's `bounds` first, on a full ID and a brief one,
and a number's field has them. What the `wrap` size adds to the technique
checks was not looked at, and is 3.2's.

**A file the flip breaks:** `research/technique-check/boards/netslide.ts`
makes the claims' boards with `newState` and `dealtOf` of Netslide's
`state.ts`, which goes. 3.5 has it read a desc by the new segment instead.
It also makes boards one square wide, and the sides are now from 2.

**Its size**, guessed and not measured: the recovery, the matching, the choice
of piece and the drawing may be about 1,000 lines in the engine, and the
compiler, the settings and the menu 300 more. That would leave Twiddle about
450 of the 1,766. Each of 3.2 to 3.4 records its own net lines. If Netslide
passes 1,300, say so before Twiddle's draft and judge the two together, as
§ "After Sixteen (2.1)" counts them.

## Netslide's settings, desc and deal (3.2, 2026-11-29, on `a937aebec`)

Built on the `wiring` fixture, which has no `play:` until 3.4 draws it.

**Where it differs from the draft:**

- The deal's key is `deal.network`, not `deal.tree`: `tree` is one of the
  notes in words of Tents' `deal`.
- `network` has no `lit` yet. 3.4 adds it with the drawing that reads it.
- **A new tree is not enough on 2x2.** Its only two moves undo themselves,
  so a shuffle that takes none back alternates them, and six do nothing,
  whatever the tree. `2x2m6` and `2x2m12` ran out of tries in the
  comparison below. After 100 finished starts (`STRICT`), a shuffle's moves
  may take each other back. That holds for a shuffle of `finishedLayers`
  too, Sixteen's. Netslide's spec has the shuffle decline such a slide, so
  3.5's delta says this.
- A menu's named lists are put in order of area, and of the lists where areas
  are equal. Taken a list at a time, they would have moved the menu's boards.
- `unset` and `source` read the grid's geometry alone, and not the sizes
  beyond it.

**Compared** by a throwaway test, deleted since, with the hand-written game:

- *Params.* 13,440 strings made from a grammar (10 sizes by 3 by 14 by 8 by
  5), by both encodings and by `paramsError`, full and brief, or by the
  error thrown. The old codec read 1,276. 1,488 differed, and each is a bare
  size with more after it, which the old codec refused, as the draft lists.
  No string it read differed. Four labels were the same.
- *Descs.* 375: the upstream corpus's 15, and 360 the old game dealt on 36
  params (6 sizes, wrapping or not, `b` of 0, 0.3 and 1). On each, the wires
  and the table were the old game's, and the desc was written back the same.
  Each was also broken in seven ways. The old game and the new reader gave
  the same verdict on all 2,625, some of which a way left unchanged. The
  words of the refusals were not compared.
- *Starts.* On the fixture, whose source is the first square and not
  Netslide's: 3,600 deals, on every size from 2x2 to 6x6, round and not,
  walls of 0, 0.5 and 1, 0 to 6 and 12 turns, 3 seeds each. Each gave an
  unfinished start from a tree the rules call finished. The most trees grown
  for one were 105 on 2x2, and 4 on any other size. Sizes past 6x6, and
  Netslide's own source, were not tried.

**The `wrap` size adds nothing to the technique checks**, by reading
`worlds` in `dead-end-check.ts`, and not by a run: where a game deals a
table, its boards and sizes come from its boards file, and the description's
sizes are not enumerated. Whether it changes the claims' hashes was not looked
at, and 3.5 checks them again anyway.

**Not yet run:** `positionGame`'s own branch for this deal, which writes the
desc and returns `aux`. It needs a hint and a drawing, so nothing calls it.
Its parts are tested and it typechecks. 3.4, whose fixture is the first with
both, adds its test: a dealt desc is read back, and its `aux` is a finished
board of the same pieces. `aux` is the wires with commas between them, and
3.3 reads it. The recovered board is 3.3's too.

**Its size:** 406 net lines (+483 −77) of `src/engine` and `src/describe`,
counted as § "After Sixteen (2.1)" counts them. The draft guessed about 1,300
for all of Netslide, which leaves about 890 for 3.3 and 3.4, with the
recovery, the matching, the choice of piece and the drawing still to come.

**Probes:** `npm run probe` caught 14 of 14 in `deal.ts`, 5 of 5 in
`network.ts`, 11 of 11 in `number.ts` and 4 of 4 in `game.ts`.

## Netslide's finished board, distance and facts (3.3, 2026-11-29, on `e3aff6d57`)

`finished.ts` is the one source that Solve and the planner read (decision 2),
and `positionGame` picks it: `grownFinish` where the deal grows a tree, else
`statedFinish`. The deal still starts from its own tree or `finishedLayers`.

**Where it differs from the draft, or settles what that left open:**

- Which way a game is planned and told goes by its description and not by the
  board. A 3x3 board may have pieces that all differ, and is told as the rest
  are. There the matching's distance is the plain sum.
- A grown tree's `aux` is checked as a placed board is: finished, and of the
  same pieces. It is not checked for what moves can reach. The one found is.
- The shorter way round is for any gesture with no `squares`.
- `chooseFocus` puts a piece that arrives before one that gets nearer, and
  then takes the nearest. One that arrives is the nearest, so the first rule
  is not kept.
- A matching no longer charges for a piece the goal has no place for:
  `placedBoard` refuses an `aux` of other pieces.

**Compared** by a throwaway test, deleted since, with the hand-written game, on
Netslide's own compiled rules and all nine menu boards:

- *The board found.* 900 boards (seeds `finish-0` to `finish-99` a menu board):
  each was `reconstructSolution`'s. With no check for parity, the first tree
  differed on 4, all of them 3x3 and wrapping, as 3.1's table has it.
- *The plan.* 72 plans, 946 steps: the first four seeds of each menu board,
  asked for with `aux` at the start and after the first step, with that step
  as the last slide. Each step had the same line, way, piece, landing square,
  destination, `belongs` and `continues`. Told and steered as a game whose
  `finish` states its board, 2 of the 72 were the same. Of the 36 boards, 32
  have like pieces.
- *The cost of finding a board* is CPU time under vitest, once, and shows its
  size alone: over the 100 boards of each kind, the new code took 3 to 3,428
  ms and the old 4 to 8,884. The old code ran first on each board, so this
  does not show that the new one is quicker.

Not compared: the words and rungs, which have no `say` yet; plans past the
second ask; and plans to a board that was found, not dealt.

**What is owed:**

- *3.4.* The compiler takes `slides` on a grown tree, but still wants tiles
  drawn for a line that slides, so no description compiles whole with both.
  `network-finish.test.ts` runs `positionGame` on the fixture with its play,
  planner and `say` written in the test and another fixture's words. That
  covers the desc, `aux`, Solve and the hint, with an `aux` and without, and
  `SOLUTION_UNKNOWN`. The fixture's own `hint:` goes in when it can be drawn.
- *3.5.* The terms of words, which had no task.

**Its size:** 548 net lines (+654 −106) of `src/engine` and `src/describe`,
counted as § "After Sixteen (2.1)" counts them. With 3.2's 406 that is 954, so
of the 1,300 guessed for Netslide about 350 is left for 3.4's drawing and 3.5's
terms of words. § "Netslide's draft (3.1)" says what to do if they pass it.

**Probes:** `npm run probe` caught 8 of 8 in `slide-plan.ts`, 5 of 5 in
`slide-follow.ts`, 2 of 2 in `like-travel.ts`, 4 of 4 in `network-finish.ts` and
2 of 2 in `finished.ts`. On the first run two of these survived, and each got a
test: like pieces matched in order, and a piece followed on once it had
arrived. Two other plants were replaced, as they change no result: every row
and column is matched, so the matcher may start from any duals. `npm run probe`
finds tests of `src/engine` alone, so three defects in
`compile-position-hint.ts` were planted by hand, and
`compile-position.test.ts` caught each.

## Netslide's drawing (3.4, 2026-11-29, on `dd22061bc`)

`network-draw.ts` draws the board, and `line-draw.ts` holds what it shares with
`tiles.ts`: a line on its way, and the arrows. `wiring` now states its own
`play:` and `hint:`, and `network-finish.test.ts` runs on them.

**Where it differs from the draft, or settles what that left open:**

- `network` gained `lit`, the view of a cell alone that the drawing lights and
  the status bar counts. The draft had the drawing ask `lit` with no key for it.
- A drawn network takes arrows alone. The compiler refuses `squares`, and any
  gesture that is no line slide.
- A planned slide there is one square, as Netslide's are, and the hint throws
  on any other. No test makes it throw.
- A mark may be a ring or an outline of a piece, and a callout's as well.

**Differences at the flip**, beside § "Netslide's draft (3.1)"'s:

- The status bar has three spaces before its count, as for losses (one today).
- The arrows' gray is `mkhighlight`'s lowlight.
- A wall runs one pixel past both its ends, with no corner pieces of its own.
- With the wider border, a square is smaller in the same window: 81 pixels
  for 88, on 4x4 at 1100 by 800.

**Looked at** in Chrome, in a throwaway copy where `wiring` had its source in
the middle and was registered as Netslide, beside the hand-written game:

- At rest, light scheme: one 4x4 board with every barrier, and one 4x4 that
  wraps, beside the hand-written game. The wires, light, ends, source and walls
  look the same. By eye, not by pixel.
- A slide of the top row of the wrapping board and its undo, partway (with
  `SLIDE_TIME` at 2 seconds) and landed. After the undo no pixel differed.
- A hint's ring and filled arrow, and the ring during its slide, beside the
  hand-written game's. The two plan different first slides there, as their
  finished boards are found or their searches go differently; which was not
  looked into. 3.3's plans were compared with `aux`, and this board had none.
- Dark scheme, the new drawing alone: the barrier board with a hint, and its
  win flash in one frame. The hand-written flash was not looked at, nor a drag
  of a line.

**Two defects it found**, neither in this drawing, and each its own task: a
ring seen twice during a hinted slide (3.4a), and the 3 pixels 1.7 left open
(3.4b).

**3.4b, the 3 pixels**: a raised tile's two triangles are antialiased, reach
past its corner and had no ground, so a tile painted again blended onto
itself. Every row slide of Sixteen on a 3x3 board and its undo left 3 pixels
(12 of 12, at 4 window sizes), and no column slide did (0 of 8). With the body
painted opaque and clipped to, two runs of those 20 slides left none, and all
40 moved. The first run on the new server is not counted: one slide did not
move and two frames differed over the whole canvas, as a page still loading or
its first-visit dialog would, which was not confirmed. At rest, the first
board differs from before in 6 pixels, by 21 levels at most. Fifteen was
looked at once, after a hinted move. Dark scheme was not.

**Its size:** 422 net lines (+617 −195) of `src/engine` and `src/describe`,
counted as § "After Sixteen (2.1)" counts them. With 3.2's 406 and 3.3's 548
that is 1376, which is 76 more than the 1,300 guessed, before 3.5's terms of
words. So Netslide and Twiddle are judged together before Twiddle's draft, as
§ "Netslide's draft (3.1)" says: of the 1,766 the two may gain, 390 is left.

**Probes:** on its first run `npm run probe` caught 3 of 3 in `tiles.ts`, 4 of
4 in `line-draw.ts`, 5 of 5 in `network.ts` and 6 of 10 in `network-draw.ts`.
Three of the four that survived got a test: power across a moving line, whose
first test could not fail, as its line landed joined to nothing; a moving
square met by its neighbors; and a square that only its light changes. The
fourth took the neighbors' arms out of a square's cache key, which changes
nothing drawn, so they are out of it. A second run caught 9 of 9 there. It did
not run on `hint.ts`, `game.ts`, `look.ts` or `text.ts`. Seven defects were
planted by hand in the compiler's refusals of what is drawn and lit, and `compile-position.test.ts` caught each.

**What 3.5 owes:** the terms of words, the flip, `compare-cost`, and a look at
what this one left out: the hand-written flash, a drag, and why the two hints
began differently.

## Marks a move carries off (3.4a, 2026-11-29, on `1796fba04`)

The app repaints a hint's marks where it measured them at rest, so a ring that
rides its piece was seen twice. Now `movedMarks`, in the status bar's message,
names the references whose marks the move carries off or takes down. The
repaint, the flash and the leader leave those out. The pills read all the
marks, as before, so their colors stay.

**How it is found:** as a move starts with a step shown, the midend draws the
board apart at a third and at two thirds of the move, whole and without each
reference, into `CallLog`. A reference is still where its calls are the same
at both points, and there are some. A message goes out at each landing too,
whether or not the step shown changes.

**What was weighed:**

- Hiding the whole overlay for the move. Built first, and dropped on a frame
  of Sixteen: the target's ring went from teal to blue under a teal pill. Each
  role's ink is its first reference's color, so only later ones change.
- A flag on the mark's kind. Ball Sort's tube mark stays in some steps and
  goes in others, and Untangle's spot includes a line from the point that
  moves, so a kind cannot say, and each new game would have to.
- Measuring again each frame: 3(n+1)+1 reads of the canvas for n references.

**A census**, by a scratch test since deleted: up to 8 steps on each board of
the gate slice, of every game with a hint. It compared recorded frames at 0.15
and 0.3 seconds. 23 games had animated steps with references.

- Riding: the first ring in Fifteen, Netslide, Sixteen and Untangle, where a
  second point and the spot also did, and the outline of one Inertia gem.
- Not drawn: all of Target's (`numgame`), Inertia's arrow, and 9 of Ball
  Sort's 16 tubes.
- `movedMarks` agreed on all of these, and called every other one still. Two
  Mosaic references seemed to differ. Those steps had lost a reference to the
  move, and the census still counted it.
- Some still marks are drawn by other calls than at rest (Mosaic, Light Up,
  Pattern, Kakurasu, Singles, 7 Ball Sort tubes). Their repaint stays as
  measured, as before.

**Its cost** is once a move. The worst of one timing a step in that census, on
a busy machine, was 37 ms in Mosaic and under 5 ms in every other game.

**Planted:** six defects by hand, in the midend and `hint-presentation.ts`. The
two test files failed on each and passed unplanted. Which test failed was read
for one only, the message on landing. Nothing was planted in `view.ts` or
`puzzle-screen.ts`, which only the browser checked. `bevels.test.ts` now
counts only the helper calls made on a recorded frame, since frames drawn
apart call the helpers too.

**Looked at** in Chrome at 1100 by 800, one frame partway through each move:
Sixteen (3x3) in both schemes, and Netslide, Target and Untangle in light. In
Sixteen, pressing the tile's words during the slide gave a hidden flash and no
line, and pressing the square's gave both. No landing frame was looked at with
the final code, nor `wiring`, Fifteen, Inertia or Ball Sort, nor a move of the
player's own.

**After all of that**, `CallLog` was made to keep no call the canvas paints
nothing for (`drawing-rules.ts`). A plant of it, in rects, failed its test.
The census, the timing and the look in Chrome were not run again.

**CI failed on it**: `warm-repaint.test.ts`, in 8 games. Its spy on a game's
`redraw` took each frame drawn apart for one of the screen's. It now compares
only those drawn on its own drawing, and all 69 of its tests pass. The commit
and push hooks had both passed. After a change to what the midend draws, run
that guard whole.

**CI then failed on its cost** (3.4d, on `e45da0157`): `hint-gesture.test.ts`
took 191 s of CPU against its 120. 3.4a's own run had stopped at the failure
above. (The fix's commit message says it took 46 s before. That was wall time,
which this is not to be compared with.) On the fix, `c66cdcc2b`, it took
119 s, 37 s of them dealing boards that other files deal too. That is near its
budget, and what is left was not profiled. Nearly all of it was Mosaic, which a player paid for
too: 1,294 hinted moves at 42 ms each, each drawn whole about six times at
12,000 calls. Now the board is drawn whole once at each point and not logged.
Each reference is left out and put back on that draw state, which draws only
what its marks change. That is 13 ms a move there, measured once in one run.

- On the gate slice's boards, at most 150 steps each (60 in Mosaic), a scratch
  test since deleted ran both ways at each ask. They agreed in all 23 games
  with animated steps: 15 have no carried marks, and the other 8 had 167.
- A midend test counts the frames: two whole ones, and two more at each point
  for each reference. With a draw state of its own for each frame, it failed
  (10 whole frames, not 2).
- `markCalls`, which runs each frame, still draws whole. No cost of it was
  measured; 3.4c has when it runs.

## A carried mark's color (3.4c, 2026-11-29, on `12a9abcc0`)

While a move carries off a reference that is not its role's first, the worker
draws each frame through `TintedDrawing`. `Midend.markCalls` draws that frame
apart, whole and without each such reference, and says whose each call is. A
call that is a reference's is painted with the hint inks in its color. The
page sends its scheme with the palette, and both sides take the colors from
`reference-colors.ts`. No frame is drawn apart where every carried reference
has its ink's own color. What a frame costs where some do not was not timed.

- **Calls alike are told by their order.** Both of Untangle's rings draw the
  move's line, each clipped to itself, so `CallLog.notIn` takes the one out of
  step. Where a game leaves out calls it has cached, and one of those is like
  a mark's, the wrong one of the two could be tinted. None was seen.
- **Nothing is tinted while marks are measured**, as Copy image may do during
  a move: it would end the white and black the inks are measured in.
- **A ring hands what it draws inside itself the palette's ring ink**, and
  `CallLog` handed it 0, so those calls matched none of the frame's. The unit
  tests passed. The first look in Chrome showed the spot's disc and line still
  blue. `CallLog` now takes the ink, and a test of Untangle through the real
  midend, worker and `Drawing` failed before that and passes since.

**Planted**, before that fix: five defects by hand, in `notIn`, the tint put
back after a ring's inside, the measuring, the frame's time and the scheme.
Each was caught by a test of its own module.

**Looked at** in Chrome with the final code, at 1100 by 800, in both schemes:
two hinted moves each of Untangle (6 points) and Sixteen (3x3), at rest,
partway and landed. Each mark was the color of its words partway, and none was
left on landing. In Untangle the spot was the third ring in one move and the
second in the other. The carried marks have no edge of their own, as before.
Not looked at: a move of the player's own, a press on the words during a move,
point numbers shown, or Copy image during a move.

## Netslide's flip (3.5, 2026-11-29, against `c66cdcc2b`)

- **Lines**: `game-lines` falls by 2,733, from 94,259 to 91,526. The terms of
  words are 42 net lines of compiler and schema, so Netslide's are 1,418 and
  348 of the 1,766 are left. Judge it with Twiddle before Twiddle's draft.
- **Terms of words**: a term that its step says is one of several words takes
  a formula for each, and says the first that holds. The last one's is
  `"true"`. The compiler's tests and the `wiring` fixture's hint cover them.
  Eight defects were planted by hand, one of them in the throw on a network's
  slide of more than one square, which now has a test. Seven failed the
  tests. The eighth, words tried in the step's order and not the entry's,
  stopped vitest before any test ran, so it shows nothing of them.
- **The same hint** (decision 5), with the budget both games had, 6,000
  states: one test, which read the game through the `Game` contract, recorded
  the hand-written game and then compared the born one. It is deleted. There
  were 117 cases: 54 dealt boards on 16 params strings, each with and without
  its `aux`, and nine typed boards without. Each was asked at its start, after
  the first step and after a slide of the player's, and again where a plan
  stopped short: 375 plans, 3,932 steps (580 a journey's later leg) and 96
  sentences. It compared the moves, rungs, words, `continues`, each
  reference's role, kind and cells, the status, status bar, callout, claim,
  Solve and text, and, in one more test, ten params strings and the menu. It
  took the rungs' new names as the old, and any run of spaces in the status
  bar as one. 103 cases matched as they were. The other 14 have a side of two,
  where a slide either way is the same. The born game always says right or
  down there, and the old one said either. With that alone taken as the same,
  all matched. A T-piece formula of two arms made 105 of the 118 tests fail.
  No frame was compared there. `4x4w:83b245462cb59da5`, without `aux`, has the
  same hint in both. Why the fixture's differed (3.4) was not looked into.
- **A refusal that both games had**: `compare-cost` found
  `4x6:9d813a54e3bc6d3d68e68122` unsolved in both. Each plan followed to its
  end, as the midend plays it, led to a board where the hint refused, 40 moves
  in. Asked after each move, it finished in 39. On 18 boards dealt on the
  three 4x6 menu boards, each with and without `aux`, 2 of 36 such walks were
  refused, one of them with its `aux`. With 24,000 states, 0 of 36 were, 0 of
  150 on 25 more seeds of each, and none of three boards asked without `aux`,
  two of which 6,000 refuses. A board's two walks are not independent. The
  slowest hint's CPU time, one run on a busy machine, was 1.0 s before, and
  1.8 s and 1.6 s in the two runs after. Two of the positions refused are
  cases now, one on every commit. That one is refused at 12,000 states too. No
  5x5 was walked so, but for one slow case asked after each move.
- **What differs**, besides those and § "Netslide's draft (3.1)"'s list: the
  status bar's count comes after three spaces, which the page shows as one.
  The help's Controls are written out, as Sixteen's are: the paragraph a game
  with `targetVerbs` has built for it needs those, and a line's gesture has
  none. The dev server had not shown that, and the gate's build did.
  Saves break. The corpus's strings are unchanged, its fields have new names
  and it gains `bump:diff`. The generator is new, so the two hint-walk
  snapshots moved. They did not move again with the budget.
- **The claims** are sound, and both planted defects unsound, on 2x2 boards
  alone: the sides are from 2, and 2x3 has more positions than the checker
  searches. They used to be checked on boards one square wide too.
- **Its tests as data**: 38 cases, the slow ones included. Every commit walks
  one 4x6 position to the end, where the old test walked two boards of each of
  the nine on the menu. The slow cases walk three dealt 4x6 boards and a 5x5.
- **CI**: the Gate failed on `c66cdcc2b`, as Netslide's own tests took 32 s of
  a game's 25. They had taken 25 to 29 s on the runs since `74f96d7aa` that
  passed. They are deleted here. The run on this commit is to confirm it.
- **Cost**, `compare-cost --quick`, one round with no spread, at 6,000 states:
  the walk's instructions +0.1% and its cycles -17.3%, with 177 steps on each
  side; the deal's instructions +166%, 0.031 to 0.082 G for all nine boards.
  It was not run again at 24,000, where a hint costs more, as above.
- **The hint sweeps**, with the guards the flip touches and `warm-repaint`
  whole, gave 2,042 passed and 67 skipped, at 6,000 states.
- **Played** in Chrome at 6,000 states. On a 4x4 in light: an arrow by each
  button and a column's, the source's row and column, a tile, the cursor over
  the source's column and round a corner, and Enter and Space. A slide's undo
  gave the first frame to the pixel. By touch on a 3x3: two arrows tapped, the
  source's row, a drag along the tiles, which does nothing, and an arrow held,
  which slides the other way. Then, at 24,000, a 3x3 was finished by hints
  beside the hand-written game in both schemes. At rest, with the marks,
  partway through the first slide, and in the win flash, they looked the same
  by eye on reduced frames, but for the border. Solve was not pressed, and no
  console log was read beyond the touch page's errors (none).
- **Still not looked at**, from 3.4a to 3.4b: the words pressed during a move,
  Copy image during one, and `wiring`, Fifteen, Inertia and Ball Sort in
  Chrome. A hinted slide was looked at partway, and not as it landed.

## The sizes judged, and Twiddle's draft (4.1, 2026-11-29, on `057d51214`)

**Twiddle goes ahead, and these three games will miss two to one.** Sixteen
and Netslide took 4,459 lines from `src/games/` and added 2,842. Twiddle's
1,921 make 6,380, so 348 may still be added, and this draft guesses about
1,350: Twiddle removes more than it adds, and the three come to about 1.5 to
1. The reasons to go on:

- `describe-the-whole-catalog` has no game stay hand-written. A game that does
  not fit may move to a later group that builds what it needs, and `gaps.md`
  has no such group for a block that turns.
- The archived `a-position-game-from-its-description` (§ "The two together")
  missed it too, and judges two to one when the planning games are done. 5.1
  gives both figures, the three games' and the planning games' so far.
- About 340 of the guess is `hint.ts`'s reading of the planner's roles, which
  moves to the engine nearly as it is.

Where a choice below was between a key and a rule with no key, it is the one
that adds less.

**The guess**, not measured: the parts and the plan's facts 340, with 70 to
join them to the hint; the drawing 400; the block's input 130; variations, the
finished board, the shuffle, Solve and the desc 150; the settings 60; and the
compiler and schema 200. Each of 4.2 to 4.5 records its own net lines. If 4.2
and 4.3 together pass 500, say so in design.md before 4.4.

What the draft adds to `twiddle.description.yaml`, its `catalog:` and help
aside. The moves, `define`, claims, phrases, steps and callouts stay. The
variation `Rows only` goes, as a ruleset is a size here, as Netslide's wrap
is. `orientable` stays a variation, since it only adds.

```yaml
sizes:
  w: { min: 2 }
  h: { min: 2 }
  n: { min: 2 }
  # 1 where the squares of a row all carry the row's number.
  single: { min: 0, max: 1 }
position:
  value:
    domain: "range(1, (1 - single) * w * h + single * h)"
    arranged: "1 + single * (w - 1)"
finish:
  - >-
    forall c in cells: value(c) =
    (1 - single) * (index(c, cells) + 1) + single * (y(c) + 1)
settings:
  n:
    kind: number
    gives: size
    letter: n
    (kw, name and doc as now)
    min: 2
    default: 2
    atMost: side # new
    zero: default # new
    words: "rotating {n}x{n} blocks"
    unsaid: default # new
  single:
    kind: choice
    gives: size
    choices:
      - { name: Standard, code: "", rule: (as now) }
      - { name: Rows only, code: r, rule: (as now) }
  orientable:
    kind: flag # new here
    gives: variation
    letter: o
    (kw, name, words and rule as now)
  shuffles:
    (as Sixteen's, with its own doc)
deal:
  start: (as now)
  shuffle: { times: shuffles, unset: "2 * w * h * n * n" }
id:
  - { list: value, turned: { layer: turn, letters: uldr } } # new
play:
  gestures:
    anticlockwise: # new
      block: b
      side: n
      does: rotate it anticlockwise
      back: { move: clockwise, does: rotate it clockwise }
  draw:
    - { tiles: value, sort: tile, turned: turn } # new
  boards: (the nine of now)
  default: 3x3n2
  noMistakes: (as now)
  hintMarks: (the three of now)
hint:
  planner: { stages: anticlockwise, layer: value, turned: turn } # new
  say:
    - step: home
      when: "free and lands"
      ring: "{b}"
      marks: &served { outline: { tile: "{at}" } }
      terms: &free
        n: "value(at)"
        rowsOnly: "single = 1"
        clockwise: inverse
    - { step: carry, when: free, ring: "{b}", marks: *served, terms: *free }
    - step: tuckLift
      part: tuckLift # new
      ring: "{b}"
      marks: &run
        outline: { tile: "{at}" }
        stripes: { lifted: lifts, returned: returns }
      terms: &fx
        n: "value(at)"
        rowsOnly: "single = 1"
        clockwise: inverse
        lifting: "|lifts| > 0"
        lifts: "|lifts|"
        returning: "|returns| > 0"
        returns: "|returns|"
        lands: lands
    # One such entry for each other part, named as its step is, with the
    # terms its step adds: lineUp (inner, undone), tuckMiddle (bringsIn),
    # small (which, back), twist (back). The last is plain (carries,
    # searched), with no part.
```

**What each new key means, and who else could use it:**

- `atMost: side`: a number no more than the shorter side of the grid, beside
  today's `area`. A position's number that gives a size may have no `max`, as
  its sides may.
- `zero: default`: 0, or a letter with no digits after it, is read as the
  default, as upstream's `atoi` and its check for 0 have it. Any setting
  ported from such a decoder.
- `unsaid: default`: a board's name leaves a size out where it is its default.
  A size is always named today. Any game with a usual size of its own.
- `flag` with `gives: variation`: `flag.ts` as it is. `positionSettings` takes
  it, and `newState`, `newDesc` and the shuffle pass on `variationsOf(p)`,
  where three places pass none today. Any planning game with a variation.
- `turned`, in all three places, is one layer: how far each piece is turned,
  of `range(0, k - 1)`, so a piece has `k` ways to face. A move that moves
  pieces moves it with them, so the compiler holds each move to assign both
  layers or neither, and `moveEffect` takes both. It may be a layer that a
  variation adds. In the desc, `letters` has one for each way to face, which
  follows each number in place of the commas while the variation is on.
- `block`: the binder that is the first cell of a square block of `side`
  cells, and `back`, the move that undoes it. The compiler holds both moves to
  the one binder and to the cells where the block fits. The select keys and
  the two buttons are its target verbs, so `{{controls}}` works, as it does
  not for `line`. Any game that turns or flips a block.
- `stages`: `planByStage`, with the move named as a generator and its `back`
  as the inverse. Any permutation game with no search of its own.
- `part`: an entry is said of a step whose `part` fact is this word. Formulas
  have no words, and 14 flags in their place would say the same thing less
  clearly. The compiler holds it to a word of that fact. An entry has `part`
  or `when`, and the last has neither.
- A fact of one of several words, which the facts have no kind for. A term
  with the same words takes it by name: `inner: inner`.

**The facts of `stages`**, every one about the planner's sequences or the
effect of the moves, and none about a block:

| Fact | Kind | What it says |
| --- | --- | --- |
| `at` | cell | where the piece being put in place stands |
| `free` | flag | the move leaves every finished piece alone, and is no run's |
| `lands`, `carries` | flag | it puts that piece in place for good; moves it only |
| `lifts` | cells | finished pieces a run first takes out, where they stand |
| `returns` | cells | those it puts back for good, where they stand before it |
| `inverse` | flag | it is the generator's inverse |
| `part` | words | its part, one of `hint.ts`'s 14 `Part` kinds |
| `inner` | words | what a lining up is for, read of `lineUp` alone |
| `undone`, `bringsIn`, `second`, `back`, `searched` | flag | what `Part` holds beside its kind, false for any other |

`which` is two words, `second: second` and then `first: "true"`.
The parts come from `partsOf`, `bracketParts`, `linedUp` and `matesOf`, which
go beside `permutation-planner.ts`. Where a move's piece goes comes from its
effect, and `clear` becomes a test of the effect, whether it changes a cell
before the stage.

**What has no key, and comes from what is stated:**

- *The block's other ways in* (decision 3): the press that turns the block
  whose center is nearest, the hover's outline, a cursor over the blocks, A to
  D with their capitals, and the keypad's nine digits.
- *The finished board.* `finishedLayers` also takes a formula that a
  variation adds, for a layer that the same variation adds. With the variation
  off the layer is 0, as the position holds it.
- *Pieces that repeat.* The desc's reader, Solve and the planner take the
  pieces from the finished board and hold the desc to them, so `list` needs no
  count of copies. Its two refusals stay: a number past the largest, and one
  given too often. `arranged` may be any number for `list` and the tiles. The
  deal's `arrange` still needs each value once.
- *Solve's turns.* `{ place }` places the pieces, and every other layer is
  the finished board's. The rules check the whole position, as now.
- *The shuffle* takes both layers. `unset` reads the sizes beyond the grid's
  too.
- *One more move, or not.* Where `unset` gives the number, every game's
  shuffle plays that many or one more, at random. Twiddle does this today. A
  turn of a 2x2 block is an odd permutation, so without it a fixed even
  number would never deal half the arrangements. It moves Netslide's deals,
  and so its walk snapshots.
- *Settings in any order.* Twiddle reads `r`, `o` and `m` in any order, and a
  letter given twice as its last. `positionParams` reads every game's
  settings so, after the size. No two settings share a first letter, so a
  string has one reading. It is for planning games alone. It would read
  strings that are refused today, `4x4rn3` among them. 4.2 compares what the
  other planning games read before and after, and checks their specs for a
  promise to refuse.
- *Marks.* Where pieces may repeat, a mark names a cell, as a network's does.
  The ring's `block` is the gesture's, drawn at the pivot with its arrow. The
  tiles of such a game carry stripes, under any of the step's sorts.
- *A sentence too long* is said again with `returns` empty, as `hint.ts` does.
- *The run* sets `continuesPrevious` on each step after its first.

**Differences at the flip**, beside saves and the generator:

- A rung is its step's name, so `run` and `fill` become the parts' names.
- The refusal of a block too large has the setting's words and not "Width
  must be at least the rotating block size.", and 4.2 writes its delta. Sides
  less than 2 are refused as the sizes are.
- On a board that is one block, a shuffle follows the engine's rule (any move
  where none is open), where today's has no rule there.
- The shuffle's rule is otherwise the one Twiddle has. The border, the
  turn's time, the text's arrows and the tiles' palette are to be compared
  with `tiles.ts` in 4.4. No frame has been compared.

**Checked:** a temporary test, deleted since, put the sizes, `value`, `finish`
and no `Rows only` in the real description, which compiled. So did `unset`'s
formula compared with 0, `value(at)` with `at` bound by a `forall`,
`single = 1`, and `|lifts|` and `|returns|` with each bound to a set of cells,
each joined to `finish`. An unknown name, a set given for a cell and an
unclosed bracket were each refused, for those reasons. The size was first
called `rows`, which did not compile, as that name is already a set of lines.
`free`, `lands`, `inverse` and the other facts need the planner, and the new
keys are not in the schema, so neither was compiled. No compiled formula was
run, and the claims were not checked sound again: their text stays, but what
they are checked on changes, so 4.6 does that.

The same test read 15 params strings with today's decoder. These load:
`4x4n2or`, `4x4n2m5ro` and `4x4n2om5r` (any order), `4x4n2rr` and `4x4n2m5m6`
(the last counts), `4x4n0` and `4x4n` (a block of 2), `4x4n2m` (no number),
and `120x3n2`. `4x4rn3` and `4x4n2x` are refused. Repeats were in no gap list.

**What cites Twiddle, for 4.6**, beside `npm run flip -- twiddle`:
`hint-resume.test.ts` excuses it by its own tests' walks, `hint-quality.test.ts`
has it as the one `JOURNEY` game, and `retry-bound.test.ts` names its
`newDesc`. `palette-games.ts` has its gentle bevels, which the engine's
turning tiles take under a name of their own.

## Settings, turns and pieces that are alike (4.2, 2026-11-29)

**Lines**: `src/engine/` and `src/describe/` gain 281 net (+421 −140), counted
as § "After Sixteen (2.1)" counts them. The draft put no figure on this part
alone. 4.3 has 219 before the two pass the 500 that is to be said here before
4.4.

The fixture is `whirling`, which has Twiddle's letters, so its decoder and
desc reader could be compared with Twiddle's. Its tests are
`position/turned.test.ts`. It has no planner until 4.5, so they give it one
that is never asked, and `variations.test.ts`, which shows a hint, leaves out
a planning fixture without one.

**Where it differs from the draft:**

- *Which layer turns the pieces is stated once*, on the layer (`turns: value`),
  and the ID gives its letters alone (`turned: uldr`). The draft named the
  layer in the ID, the drawing and the planner too. 4.4 and 4.5 read it off
  the layer, so they need no `turned` of their own.
- *Any order is an option of `paramsCodec`*, and not `positionParams`' own
  loop. A segment that reads nothing is tried on a copy of the params, since
  it would set its field to what its absence means.
- *`list` reads the finished board's pieces only where they may be alike.* A
  list of each value once is as it was. The reader has the sizes and nothing
  the board deals, so a board that deals a relation or table is refused.
- *`zero: default` is refused where the number may be 0*, and `unsaid` on all
  but a size.
- *`{n}` more than once in a setting's words* was filled in once, in
  `number.ts` and `choice.ts`. `{n}x{n}` needs both, and now gets them.

**Promises changed**, each by a delta, since the settings of every planning
game are now read alike: Netslide's spec refused `w`, `b` and `m` out of their
order, `engine-params` read every segment in order, and Twiddle's read `nN`
only after the size. A search of the params requirements of Slide, Sixteen,
Flip, Fifteen and Thrums found no such promise. They were searched, not read
through. No ID read before is refused, so the owner was not asked.

**Compared**, by throwaway tests, deleted since. The strings are a size and up
to four tokens of 22, 178,480 in all, with all the deeper ones only after
`4x4`: a large sample, and not every string.

| Decoder | Read before | Read otherwise now | Read only now |
| --- | --- | --- | --- |
| Fifteen, Thrums | 37 each | 0 | 0 |
| Flip | 89 | 0 | 144 |
| Netslide | 1,399 | 0 | 10,599 |
| Sixteen | 226 | 0 | 1,036 |
| Slide | 394 | 0 | 3,214 |

Of those read only now, the first eight of each game were looked at, and all
repeat a setting or have it out of order.

Twiddle's own decoder reads 6,105 of the strings. The fixture's reads every
one as the same board, and writes each back as Twiddle does. Strings the
fixture reads and Twiddle does not, such as `4x4rn3`, were not counted. 280
descs dealt by Twiddle's code, 40 for each of seven params with each variation
on and off, load on the fixture and are written back unchanged. No saved game
was loaded.

**Differences at the flip**, beside § "The sizes judged"'s:

- A board's name has a comma before a variation's words: `4x4, orientable`
  where today's is `4x4 orientable`. It is how every flag's words are said.
- A board with a side less than 2, or a block too large, is refused in other
  words.

**Planted**: 23 defects, 11 in the engine's position code (the shuffle's
among them), 4 in the number setting, 2 in the codec and 6 in the compiler. Two
got through
at first: a shuffle's key without the turns, and an inverse without them. The
deal plays again where it comes out finished, which hid a move taken straight
back. The tests now play one whirl and three, and both plants are caught.
The engine's are in `npm run probe`'s cases where they change what a game
does, and all 38 cases of the five modules it probed were caught. Two of the
number setting's were caught only by `turned.test.ts` at first, which is not
one of its own tests, so `params.test.ts` now has a test of each.

**In Chrome**: *Show solution* was pressed on a new 3x3 Netslide board and a
new Sixteen board, at each game's default. Each finished in one move, and
Netslide's frame was looked at. No more was tried there, and no reordered ID
was opened in it.

**Not done here**: the
tiles of a game whose pieces repeat compile and are not drawn or marked by
cell until 4.4. Netslide's deals moved, as the draft said, and with them its
walk snapshots and a `wiring` test's seed, whose board no longer had the
third kind of piece it names.

## A block and its move back (4.3, 2026-11-29, on `2dc82ae07`)

**Lines**: `src/engine/` and `src/describe/` gain 200 net (+219 −19), counted
as § "After Sixteen (2.1)" counts them. The draft guessed 130 for the input
alone, whose module is 144; the other 56 are its wiring and the compiler's
checks, which the draft's 200 for the compiler and schema covers in part. With
4.2's 281 that is 481, under the 500. The outline of the cursor's and the
hover's block is not in it: 4.4 draws it, with the tiles that carry it, and
its lines count there. Nothing says the two would have stayed under with it.

`block` is as the draft has it, in `block-input.ts`. What the draft left
open:

- *The cells where a block fits* are one written form, `b in cells where
  x(b) <= w - n and y(b) <= h - n`, its two bounds in either order. A move
  over fewer would give the cursor blocks that do nothing. A rule that stops
  some goes in `when`, and no control makes a move the rules refuse.
- *That `back` undoes the move* is not checked. The compiler can hold it only
  to the same binder. 4.5's planner takes it as the inverse, so 4.5 is where
  to check it, on the moves' effects.
- *Only a board of tiles has a block*, as nothing else will draw one.
- *The hint's target* is the block too, so its click uses whichever button
  makes the step's move. The test is on both moves.

**Compared** with the hand-written Twiddle by a throwaway test, deleted since,
on eight sizes (blocks of 2 to 4, one of them the whole board) at tile sizes 48
and 31. There was no difference in: 346,672 presses, drags and releases, every
third pixel each way (110,216 made a move); 86,668 hovers; 61,360 keys, every
code from 1 to 767 bare and with four sets of modifiers, the cursor shown at
the first block (768 made a move), and where each left the cursor; 6,400
random arrows and selects (2,304 made a move); and the point a press aims at,
for all 120 blocks. Two planted differences, in the letters and the hover, gave
288 and 28,529. Only boards without `r` and `o` were compared. Neither variation
changes the input's code.

**Planted**: 11 defects in `block-input.ts`, as cases of `npm run probe`, and
11 by hand, 9 in the compiler and one each in `game.ts` and `hint.ts`. One
of the 11 by hand got through: the binder's name was checked twice, and the
second check is gone.

**Not done here**: nothing of it was tried in the app, as the fixture is not
in it and no game is played by blocks until 4.6. The outline is not drawn
(4.4). Until then the tiles draw a cursor on the block's first cell alone.

## Tiles that turn with their block (4.4, 2026-12-04, on `c963b60ed`)

**Lines**: `src/engine/` and `src/describe/` gain 649 net (+704 −55), counted
as § "After Sixteen (2.1)" counts them. `block-draw.ts` is most of it, and
117 are Twiddle's pivot ring and turn arrow moved to `render/pivot-ring.ts`,
which Twiddle draws with until its flip, so `game-lines` falls by 106 now.
The draft guessed 400 for the drawing. With 4.2 and 4.3 that is 1,130 of the
1,350 guessed for Twiddle, before 4.5's `stages` (guessed 410), so Twiddle
will pass its guess by about 200 and the three games will miss two to one by
more than § "The sizes judged" said.

**What it settled**, each a point the draft and 4.3 left open:

- *A turning look of its own.* `look.ts` takes the gesture's blocks beside the
  sliding lines, and a board of tiles played by blocks is drawn by
  `block-draw.ts`; every other board of tiles is as it was.
- *Which block turned is recorded*, as `slid` records a slide: the state's
  `block`, the first cell and whether by the move back, which `positionPlay`
  sets for the gesture's two moves. Reading it off the two positions instead
  cannot tell two blocks apart where pieces are alike, nor show a turn that
  changes nothing. A line of moves records its last, so the drawing turns the
  block only where that move accounts for the whole change.
- *Which way a move turns* is read off its effect: where the first block's
  corner tile comes from. A move that turns no block a quarter throws on the
  first frame that asks.
- *The turning layer* is read off the ID's `list` segment (`turnedOf`), as
  4.2 had it stated once; no key was added and `play` holds nothing new.
- *A move's time* is a function of the board in `look.ts`, and a turn takes
  `SLIDE_TIME * sqrt(n - 1)`, as Twiddle's does.
- *Marks name cells on a board of blocks*, whether pieces repeat or not, as
  Twiddle's do: a ring names a block by its first cell, drawn at the pivot
  with its arrow the way the hint's move turns, and outlines and stripes
  stand still while the tiles turn under them. `markedOn` lets such tiles
  carry stripes and no squares, and the hint and the callouts name cells.
- *The gentle bevels* are `gentleHighlight` and `gentleLowlight` in
  `palette.ts`, and Twiddle's own pair in `palette-games.ts` is gone.
- *The text format* writes `^<v>` after each number where the tiles turn four
  ways, else the ID's letter.

**Differences at the flip**, beside § "The sizes judged"'s:

- A tile at rest is the engine's raised tile, whose bevel is `ts / 16` wide,
  where Twiddle's is `ts / 20`; its hint outline is the one Sixteen's tiles
  have. The border, the turn's time, the arrows of the text and the palette
  are Twiddle's.

**Looked at** in Chrome at 1100 by 800, the fixture registered as Twiddle in
a throwaway, beside the hand-written game, on `3x3n2o` with two tiles
turned, with each turn slowed to about 4 s: a turn each way partway, by the
left and right buttons with the mouse's block outlined, a landing, and an
Undo partway and landed, in light; a turn partway in dark. Partway, the two
games' frames are alike by eye, gentle edges included. The hint's ring was not
seen in the app, as the fixture has no planner until 4.5; its tests draw it.

**Planted**: 10 cases of `npm run probe` in `block-draw.ts`, all caught after
one test was added (a frame past the turn's end, which the midend's last tick
can give). By hand: 3 in `board.ts`, `text.ts` and `game.ts`, and one in
`markedOn`, each caught.

**What 4.5 owes from here**: the hint's marks by cell, and the callouts by
cell, are not tested, as no step or callout of the fixture makes them; and
the ring in the app.

## The staged planner and its facts (4.5, 2026-12-04, on `0e3368701`)

**Lines**: `src/engine/` and `src/describe/` gain 581 net (+624 −43),
counted as § "After Sixteen (2.1)" counts them, 209 of them
`permutation-parts.ts`. Twiddle's `partsOf`, `bracketParts`, `linedUp` and
`matesOf` are now `solve/permutation-parts.ts`, which Twiddle's `hint.ts`
imports until its flip, so `game-lines` falls by 190. The draft guessed 410
for `stages`; with 4.2 to 4.4 that is 1,711 against the 1,350 guessed for
Twiddle, before 4.6 removes its 1,625 lines left, so Twiddle alone removes
about as much as it adds.

**Where it differs from the draft:**

- *The planner is `{ stages: M, layer }`.* The turning layer is the ID's, as
  4.4 reads it (`turnedOf`), and the move back is the gesture's `back`.
- *Each plan checks that the move back undoes the move*, on their effects,
  and throws where it does not: what 4.3 left to here.
- *The facts are the draft's, `which` is `second`, and `continues` is
  added*, as `slides` has it, so a run goes on as one with no key.
- *A fact of words is no formula's.* An entry's `part:` names a word of the
  fact `part`, and is tested before its `when`; a term of words takes a fact
  of words by name, and is refused where the fact may say a word the term
  lacks. An entry has `when`, `part`, both, or (the last) neither.
- *On a board of blocks a step's mark sort names a set*, as a callout's does
  (`markedOn`'s `onCells`), so the pieces a run lifts and those it puts back
  stay two sets, and the words tell them apart. Such a board has no squares:
  the ring's sort `block` was first taken for one.
- *A sentence too long for a glance* is said again with `returns` empty by
  the engine's hint, where a planner's facts have it.
- *The fixture's hint has Twiddle's words*, so the two could be compared word
  for word, and 4.6 takes them as they are.

**Found, and fixed in both**: a remainder of a run may put the finished
pieces back and leave its stage's cell wrong, and its last move was said to
put the piece in place ("it is in place"), and a finished piece that did not
come back to return. A cell now goes in only where it is right at the run's
end. Twiddle's walk tests and pins did not move.

**Compared** (decision 5) by a throwaway test, deleted since: the fixture's
hint, asked again after each move, walked from 6 dealt boards of each of
`3x3n2`, `3x3n2r`, `3x3n2o`, `4x3n3ro`, `4x4n2o`, `4x4n2`, `5x5n3`, `4x5n3`,
`3x5n3` and `5x3n2r`, and 2 of each of `5x5n4`, `4x4n3o`, `5x4n3ro` and
`6x6n4`, with Twiddle's hint asked of the same desc at every position: 5,636
positions and 645,435 planned steps. Moves, `continuesPrevious`, marks (each
role and cell) and words were the same, but in 973 steps, whose words name
another number. There the plan is a remainder whose stage lies past the
first wrong cell, and its piece is not the stage's: Twiddle names the
stage's number, and the fixture `value(at)`, the number on the tile both
outline. A planted difference in the words gave 24 of 24 positions. Both
refused the same 7 boards partway, 5 of the 6 `4x3n3ro` (two 3×3 blocks, each
over every row, so no move keeps the first row) and both `5x5n4`; the second
was not looked into.

**Tested**: `stage-plan.test.ts` walks the fixture's 3x3 boards with every
step of the first plan and the played step of each later one checked (its
ring the block, its outline the piece it names, each stripe a piece the move
lifts or puts in place), plans one `4x4n3o` board with small cycles and a
twist, has the planner refuse `4x3n3ro`, the long sentence said again, and a
move back that does not undo refused. A swap's start is unpaired in its run,
which 4,819 plans of five shapes never had, so `permutation-parts.test.ts`
has it on a segment of its own. `block-draw.test.ts` draws both callouts by
cell.

**Planted**: 14 cases of `npm run probe`, 10 in `stage-plan.ts` and 4 in
`permutation-parts.ts`. The first run let 4 through (a lift striped a move
late, a run's second move not going on, the move and its back swapped, a
remainder's cell said to land), which `stage-plan.test.ts` now checks of
every step it walks, and a pinned remainder. Of the second run's 2
survivors, a remainder's inherited roles now has a test, and a lone move
said free whether or not it is clear is marked equivalent, with its
argument: both were planted again by hand, and the first was caught.

**Looked at** in Chrome at 1100 by 800, the fixture registered as Twiddle in
a throwaway, on a dealt 3x3: the hint's ring at the pivot with its arrow the
way the words say, the outlined tile, a run's "step 1 of 3" with the lifted
tile striped, and the hinted turn applied. The marks were not looked at in
dark, where `block-draw.ts` draws them in the hint's roles, as on any board.

**Differences at the flip**, beside those above:

- A rung is its step's name (§ "The sizes judged"): `run` and `fill` go.
- In a remainder whose piece is not its stage's, a step names the number on
  the tile it outlines.

**What 4.6 owes from here**: Twiddle's description takes the fixture's
`hint:`, its steps and phrases as they are, and `hintMarks`; its tests as
data, and its walk pins at their new rungs.

## Twiddle's flip (4.6, 2026-12-04, against `4fad542be`)

- **Lines**: `game-lines` falls by 1,625, from 91,230 to 89,605. The engine
  gains one word (`stages` among the planners that search, below). With 4.2
  to 4.5's 1,711, Twiddle added 86 lines more than it removed, and the
  three games 4,553 against 6,084 removed: 5.1 judges that.
- **The same hint** (decision 5): one test, which read the game through the
  `Game` contract alone, recorded the hand-written game and then the born one
  on the same descs, and is deleted. 75 boards: 6 typed, one with no solution
  among them, and 69 dealt by the hand-written generator on 18 params strings
  (every menu board, `4x3n3ro`, `4x4n2o`, `4x4n3o`, `3x5n3`, `5x3n2r`,
  `2x2n2o`, `5x4n3ro` and two with a shuffle target). The hint was asked after
  each move to the end, following each plan's first step: 3,760 plans, 442,691
  steps. Moves, `continuesPrevious`, marks (each role and cell), the status
  bar at every position, the start's text, status, dead end, callouts and
  refusals were the same, and so were the 7 refusals (`4x3n3ro` four times,
  `5x4n3ro` once, and the two boards with no solution). The words were the
  same but in 361 steps, all on `4x3n3ro` and `3x5n3`, which name another
  number: 4.5's remainder whose piece is not its stage's. Rungs are the
  steps' names. 29 params strings, the menu and the settings' keys and names
  were compared too, and differ only as below. The first recording of the
  born game dealt its own boards, so its walks did not line up; it was run
  again on the recorded descs.
- **What differs**, besides § "The sizes judged"'s, 4.2's and 4.5's lists: a
  board name with `orientable` has its comma, and the setting's words come
  after the block's (`4x5, rotating 3x3 blocks, orientable`). `4x4rn3` is
  read. A side less than 2 is refused as the block too large for it. Solve's
  move is `{ place }`. The width's doc lost "Neither may be smaller than the
  rotating block.", which the block's doc now says. Saves break. The
  generator is new, so the two hint-walk snapshots moved; the params corpus
  gains `bump:diff`, its fields have new names, and its strings are
  unchanged. The capability surface's hover field is `hovered`.
- **A guard the flip broke**: `SEARCH_REACH_GAMES` took a born game only by
  `journeys` or `slides`, so Twiddle, whose `stages` refuses with
  `SEARCH_OUT_OF_REACH`, dropped out of it and `hint-resume.test.ts`'s
  ledger failed. `stages` is now one of them.
- **The claims** are sound again, on the same positions as before under the
  size `single` in place of the variation `Rows only`, and each planted
  defect unsound.
- **Its tests as data**: `twiddle.cases.yaml`, 69 cases, 5 of them slow
  (every larger menu board and `4x4n3o`, 5 s at most). The no-solution test's
  boards are ID cases, and its walks over every board turns reach are the
  dead-end check's. A planted wrong turn letter failed 7 of them. The press
  that turns a block from anywhere on a square is `block-input.test.ts`'s.
- **Cost**, `compare-cost --quick`, one round with no spread: the walk's
  instructions +0.3% and its cycles +2.0%, with 792 steps on each side; the
  deal's instructions +27.0%, 0.170 to 0.216 G for all nine boards.
- **The hint sweeps**, after the shared change, gave 678 passed and 67
  skipped.
- **Played** in Chrome at 1100 by 800: on `3x3n2` in light, a hint's ring at
  its pivot with its arrow and outlined tile, the hinted turn partway and
  landed, a block outlined under the mouse, a right-click turning it
  clockwise, and Undo. On `3x3n2o` in dark, a run's first step ("Step 1 of
  4") with its marks, and its turn partway. The help page's text was read.
  Touch and the keys were not tried in the app; the cases send them. 5.1
  tried both on `3x3n2` in Chrome: the arrow keys showed the block's
  outline, and Enter and B each turned their block anticlockwise, as the
  left button does; a tap on a phone's window, 412 pixels wide, turned the
  block whose pivot is nearest anticlockwise.

## The three judged (5.1, 2026-12-04, against `8ec008141`)

By `docs/descriptions.md` § "Judging a family moved onto its description",
from the commit that filed this change to `c53332251`.

1. **Lines: the family misses two to one, at 1.3 to 1.** The three games'
   directories lose all 6,380 lines of their TypeScript (Sixteen 1,687,
   Netslide 2,772, Twiddle 1,921), and `src/engine/` and `src/describe/`
   gain 4,744 net (+5,195 −451), tests, test support, `testing/`, JSON and
   YAML excluded: `git diff --numstat 8ec008141 c53332251`. The flips'
   own tallies above came to 6,084 and 4,553. They left out the 296 lines
   that went from Twiddle to the engine in 4.4 and 4.5, and 3.4a to 3.4d's
   209, and each was a line or so off the commits' own counts.
   Sixteen came to 1.2 to 1 and Netslide to 1.9 to 1, and Twiddle added
   more than it removed. What Twiddle added is a block that turns, tiles
   that turn with it and a staged planner, and no game in `gaps.md` has
   them yet (item 2). The other games that could take them are new ones,
   in the turning or flipping kind of puzzle. **The planning games so far**:
   Flip and Fifteen removed 2,177 and added 3,137 (the archived
   `a-position-game-from-its-description`'s design.md § "The two
   together"). Slide removed 2,170, and its change recorded no engine
   figure. With these three that is at least 10,727 removed against 7,881
   added and Slide's: 1.4 to 1 at most. The ten moving-piece games
   left are what the shared part was built for, as that change said, and
   two to one is judged again when they are done.
2. **Every capability is a concept.** Sixteen's table is in § "After
   Sixteen (2.1)". Netslide's: `network` (wires across the sides of cells,
   for Net), `deal.network` (a spanning tree and its barriers, Net),
   `decimal` (a number written as `%g`, any setting ported from such a
   decoder), `shuffle.unset` (moves from the sizes, Twiddle), `boards` by
   name (any game with no tiers), terms of words (Twiddle), `draw: network`
   with its count (Net), a finished board recovered from the board (any
   game whose finished board is not one formula), and `travel` on pieces
   that are alike (any slide game whose pieces repeat). Twiddle's: `atMost:
   side`, `zero: default` and `unsaid: default` (settings from upstream's
   decoders), `flag` as a variation (any planning game), settings in any
   order (every planning game now), a layer that turns with its pieces
   (`turns`), `block` with its `back` (any game that turns or flips a
   block), the turning tiles' drawing, `stages` (any permutation game with
   no search of its own), `part` and facts of words, and the sentence said
   again shorter. None names a game. `network` and `block` have the fewest
   games in sight: Net for the first, and no other game yet for the
   second.
3. **What earlier flips built is used, less along the family.** Counted on
   each game's gap list as § "After Sixteen (2.1)" read it, with what
   Netslide built marked met for Twiddle: Sixteen 9 of 20 needs met (45%),
   Netslide 6 of 17 (35%, four of them Sixteen's), Twiddle 5 of 18 (28%,
   two of them Netslide's). The share fell, as the order chose: Netslide
   shares Sixteen's line, and Twiddle shares the tiles alone (§ "Context").
   **The family's next order**: Samegame and Flood, whose tap is Flip's and
   met, so their lists should start higher, then a cell to another (Pegs,
   Ball Sort). `gaps.md` § "Moving pieces" records it.
4. **Cost.** `compare-cost --base 8ec008141`, five rounds, one board of
   each menu entry of at most 100 squares:

   | Game | Walk, instructions | Deal, instructions | Steps |
   | --- | --- | --- | --- |
   | Sixteen | 185.3 → 183.5 G, −1.0% | 0.041 → 0.056 G, +37% | 427 / 427 |
   | Netslide | 168.0 → 295.6 G, +76% | 0.076 → 0.193 G, +155% | 662 / 652 |
   | Twiddle | 63.5 → 63.0 G, none | 0.412 → 0.571 G, +39% | 3,168 / 3,168 |

   Netslide's walk is dearer because its hint's budget went from 6,000
   states to 24,000 at the flip. That was the price of finishing the 4x6
   walks that 6,000 refused (§ "Netslide's flip (3.5)"), and at 6,000 the
   walk had been +0.1%. The baseline refused two of these boards, and the
   born game finished them. Each deal rises and has no technique tries:
   the compiled moves and shuffle cost more a move than the hand-written
   ones. The dearest is Twiddle's, 0.571 G for nine boards, about 63
   million instructions a board. `--quick --times 12` timed every menu
   board's deal on 12 seeds in each tree. The slowest was 4 ms in both,
   Twiddle's 6x7n4, and none was near 100 ms. A walk is a whole game of
   hints and is past 100 ms in both trees. The slowest single Netslide hint
   was 1.0 s before the flip and 1.6 to 1.8 s after (3.5, one run each on a
   busy machine). That is the budget's price, and nothing here measures it
   better.
   **What CI found**: the Gate failed on 4.6's commit, as
   `emittable-keys.test.ts` found no binder of `MOD_NUM_KEYPAD`. Twiddle's
   keypad had been the last one under `src/games/`, and its keys moved to
   `block-input.ts`, which tests the bit and does not or it with a code.
   The guard now scans the engine's modules too, and takes a test of the
   bit on the button as a binding. It counted `digitOf` as a bare-key
   route wherever it was called. `block-input.ts` calls it only where the
   bit is set, so that let through a keypad-only binding planted there by
   removing the target verbs. A call under such a test no longer counts,
   and the same plant fails. The commit's hook had not run the guard.
5. **The hint does no less a step.** On each flip's compared boards the
   moves were the same at every step: Sixteen 605 steps on 59 boards,
   Netslide 3,932 on 117 cases, Twiddle 442,691 planned steps on 75
   boards. `compare-cost` walked as many steps in both trees for Sixteen
   and Twiddle, with the steps under their new rung names (item 4).
   Netslide's walk took 652 steps against 662: the baseline's 662 include
   its walks of the two boards it refused partway, and the born game
   finished both. Which steps make the ten was not looked into: the two
   trees' walks of those boards are not the same walks.
6. **No game was born here.** This change's goal was the three flips
   (§ "Goals / Non-Goals"). The kind has its first born game when a new
   permutation puzzle is written, and its cost is recorded then. Twiddle's
   block and Netslide's network are what one would start from.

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
