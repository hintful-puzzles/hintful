# Design

## Context

Filed 2026-12-04 from `describe-the-whole-catalog` task 1.5, whose
design.md § "What every group does" binds this change. Read at `40fc95a8f`:
each game's description and TypeScript, against `engine/position/game.ts`,
`input.ts`, `look.ts`, `desc.ts` and `planners.ts`, and the schema's
`hint.planner`. The compiler (`describe/compile-position*.ts`) was searched
and not read through, so each game's draft task checks against it what each
*met* below says.

Non-test TypeScript at `40fc95a8f`: Flood 1,068 lines (`index.ts` 292,
`solver.ts` 270, `render.ts` 256, `state.ts` 240, `catalog.ts` 10), Same
Game 1,571 (`state.ts` 446, `render.ts` 335, `hint.ts` 285, `index.ts` 279,
`solver.ts` 203, `kinds.ts` 12, `catalog.ts` 11).

**The order is Flood, then Same Game**, where `gaps.md` § "Moving pieces"
had Same Game first and gave no reason. What Flood needs, Same Game needs
too, or something near it: a layer of colors drawn flat, a count on the
board said in the status bar, a deal that runs the planner, and a planner by
name with Solve as its line. Same Game adds to that a press that shows its
move first, a removal with gravity, a deal built backward from empty and a
search whose step judges the other moves. Flood is the smaller game and
proves the shared part first; Same Game is then read against what it left.

## The gap lists

Each game's draft task corrects its list: where the two differ, the draft is
right. Met for both, from Flip: the tap (`play.gestures` with `tap`), the
cursor and its keys, settings in any order with a number setting, a choice
setting, the `play.boards` menu with names, `unusedLetters`, the win wave,
`positionCallouts`, the `hint-gesture` played from the step's move, and the
hint's refusals of a lost or finished board.

**Flood.** Met: the fill, `flat`, the `short` claim and its proof of no
solution, the step `fill` with its `color` term said by the palette's name,
the `moves` layer `over: board`, menu boards by name (Netslide's `boards`).
New:

- a desc of one digit a cell with no commas, then a comma and the limit: a
  layer of free values as a segment (`list` is an arrangement, each value
  once), and a size the desc writes (`limit`), as `par` is a number the desc
  writes;
- the size `colors` read off the desc (one more than its greatest digit),
  where the setting `c` is only the deal's;
- `extra-moves` as a setting that only the deal reads: the limit is the
  planner's count from the start plus it;
- a deal of each cell a random value, dealt again while `finish` holds of
  it, the limit then made from the planner's line;
- `lose: moves >= limit and not flat`, with the status bar's `FAILED!` on a
  lost board (decision 2);
- the status bar's `3 / 23 moves`: the board layer of moves against the
  limit. The engine's says `Moves: 3 (target 23)`;
- a planner by name that looks a fixed number of moves ahead and picks the
  move whose position scores best by a measure (`looks`), the measure
  Flood's: how many fills the furthest square is from the corner's region,
  then how many squares are that far, then the region's size. Its facts:
  the cells the move joins to the region (`joins`), which `fill` rings;
- Solve as the planner's line, refused where it ends past the limit;
- a layer of colors drawn as flat squares, one palette color a value, with a
  thin line where two neighbors differ (`draw: colors`, `bounds: unlike`);
- the defeat blink on the fill that loses the board;
- the cursor drawn inside the tile in black, against a tile of any color.

**Same Game.** Met: the removal, its group `joined`, `stays`, `left` and
`below`, the claims `stuck` and `last` with `last`'s witnesses outlined on a
board that loads with no solution, the ten steps and their words, the score
words; `finish-search` and `rival-judging` in the engine, which its hint and
solver already call. From Flood: a layer of colors drawn flat, a count on
the board in the status bar, Solve by the planner's board. New:

- a desc of one value a cell with commas between, each `1..colors`: the free
  values segment with commas;
- `s` (the scoring) and `c` (colors) settings in upstream's spellings, `s`
  written as `scoresub` itself and not its choice index;
- a score on the board, `over: board`, that the move adds
  `max(0, |group| − sub)²` to, said in the status bar as `Score: 12`, and
  `Cannot move!` before it on a stuck board;
- a press that first selects the cells its move takes (the view `joined`),
  and makes the move on a second press on them; the other button lets go of
  them; the status bar says how many are selected and what they would score;
  a press on a lone square selects nothing;
- the cursor that wraps round the board's edges;
- a deal built backward from the empty board, placing blobs of two whose
  removal gives back the board before (upstream's `gen_grid`): a strategy by
  name, `deal.backward`, whose blobs fall and whose columns close as the
  move's do;
- a planner by name that searches for a line of moves that finishes the
  board (`clears`, on `finish-search`), lost at a glance where a dead-end
  claim holds, trying first the move whose position has fewest squares that
  a claim's witness counts; a step that judges the other moves within an
  allowance (`rival-judging`), and facts for what it settled: which claim a
  rival springs and its witness, and the rivals that keep the board
  clearable;
- the fact `joins` of a square with no partner that the move brings one
  beside: a cell read on the board after the move, named where it is now;
- Solve placing the empty board (`places`, met from Netslide), checked by
  the search first, and else from the dealt board;
- tiles drawn with a gap between them and joined across it to a neighbor of
  their color (`bounds: joined`); a selected tile white with its color at
  its middle;
- the stuck flash, which lifts the field and leaves the tiles, and the timer
  held on a stuck board;
- transposing refused, since squares fall down.

## Flood's draft (1.1, 2026-12-04, against `1bef26261`)

Checked against the compiler: `gains` and `lose` below were added to
Flood's description and compiled by `npm run describe`, then taken out
again. A view of `gains` was refused (`num = cell`): a view's parameters
before the last are cells, so the ring reads `gains` in `say`, as a
formula, and needs no view and no fact.

```yaml
catalog:
  name: Flood
  aliases: [Flood It]
  description: Flood-filling puzzle
  objective: Turn the grid the same color in as few flood fills as possible.
  collection: original
  family: moves
sizes:
  w: { min: 1 }
  h: { min: 1 }
  colors: { min: 1, max: 10 }
  limit: { min: 0 }
define:
  # The squares a fill of k joins to the region: of color k, outside it,
  # and reached from it through squares of color k.
  gains(k, c): >-
    color(c) = k and not flooded(c) and
    exists n in adj4(c): flooded(n) or gains(k, n)
lose:
  - "moves >= limit and not flat"
settings:
  colors:
    kind: number
    gives: size
    letter: c
    kw: colors
    name: Colors
    doc: How many different colors the grid is filled with.
    min: 3
    max: 10
    default: 6
    words: "{n} colors"
  extra:
    kind: number
    letter: m
    kw: extra-moves-permitted
    name: Extra moves permitted
    doc: (as today's)
    min: 0
    default: 5
    words: "{n} extra moves"
    unsaid: 0
deal:
  start: (as today's)
  random: { layer: color, again: finish }
  limit: { size: limit, extra: extra }
id:
  - { values: color }
  - { number: limit, before: "," }
play:
  gestures:
    fill: { tap: k, of: color, does: flood-fill the top left corner with that square's color }
  draw:
    - { colors: color, bounds: unlike, from: corner }
  boards:
    Easy: [12x12c6m5]
    Medium: [12x12c6m2, 14x18c6m2]
    Hard: [12x12c6m0, 14x18c6m0]
    (unnamed): [12x12c3m0, 12x12c4m0]
  default: 12x12c6m5
  limit: limit
  noMistakes: (as today's notApplicable.findMistakes)
  hintMarks:
    ring: (as today's)
hint:
  planner: { looks: fill, layer: color, from: corner, depth: 3 }
  say:
    - step: fill
      ring: "{c in cells where gains(k, c)}"
      terms: { color: k }
```

**Each key, by concept** (*met* is in the engine at `1bef26261`):

- `values: L` (new), an `id:` segment: layer `L` a value a cell in reading
  order, a digit each where its domain fits one, else with commas (Same
  Game). `list` is an arrangement, each value once, so it is not this.
  Any position game whose start is free values: Same Game, Ball Sort.
- `number: limit` (new beside `par`): a size the desc writes, read back as
  the board's. Any game whose desc carries a bound the deal found.
- `colors` as a setting that `gives: size` (met). The hand-written game
  takes `colors` from the desc's greatest digit instead, so on a desc that
  holds fewer colors than the setting the born game offers fills of a color
  no square has. The planner never picks one where another fill gains a
  square, and input cannot make one, since a fill is a tap on a square of
  its color. A desc with a digit at or past the setting is refused, as
  today.
- `extra` (new role): a number setting that only the deal reads, as the
  slack it adds to the planner's count. `docs/descriptions.md` § "A
  planning game's position and moves" lists what a setting may be; this is
  one more. Any game whose limit is a par plus a leniency.
- `deal.random` (new): each cell of a layer a value of its domain at random,
  dealt again while `finish` holds. Any game dealt by chance and judged by
  its planner: Same Game's upstream `r`, Ball Sort.
- `deal.limit` (new): the planner's line from the start counted, plus the
  setting, written as the size. Needs the planner in the deal, which only
  `carve` and `scatter` have now, by their own searches.
- `tap: k, of: color` (new): a tap whose binder is not a cell but the
  tapped cell's value of a layer. `gaps.md` § "Moving pieces" named it ("a
  move binding no cell read from the cell tapped"). Any game whose move
  names a value shown on the board: a color, a number to play.
- `draw: { colors: L, bounds: unlike }` (new): layer `L` as flat squares,
  one palette color a value (the palette's `FREE`, whose names the hint
  says), with a line where two neighbors differ; Same Game's `bounds:
  joined` draws a gap that like neighbors bridge. The cursor and a mark on a
  tile are black in both schemes. A term that is a value of `L` is said by
  its color's name. Any game of colored cells: Same Game, Ball Sort.
- `play.limit: limit` (new): a size the status bar says beside the count,
  `Moves: 3 (limit 23)`, as it says `(target 23)` and `(min 12)`. Today's
  `3 / 23 moves` and `FAILED!` go: the app says a lost board is lost, and
  consistency needs no ask. The fill is counted twice, by `moves` in the
  rules and by the engine's count; Solve's line counts each fill in both.
- `lose` (met, Inertia), and the blink on the fill that loses (new): a
  board the player's move loses blinks, three beats, the first and third in
  the mark color. Inertia and Thrums can be lost too and do not blink; 1.3
  decides whether the blink is every losing game's, which would change what
  their players see (consistency, no ask).
- `looks: M` (new planner): from the position, try every move of `M`, look
  `depth` moves ahead, and take the one whose position is best by its
  measure, a finish at the least depth best of all. The measure is fixed: on
  `layer` from the cell `from`, the most fills any square is away (a step to
  a neighbor of the same value costs none, of another one), then how many
  squares are that far, then the size of `from`'s component, the larger
  better. It plays the compiled move and keeps no fill of its own (§ "The
  compiled fill, measured"). Its line is the hint's plan
  and Solve's, and Solve is refused where a move of the line is not legal,
  which `lose` makes so past the limit. No fact: the step's ring is a
  formula. Any game of growing a region from a cell by recoloring.
- `ring: "{c in cells where gains(k, c)}"` (met): a `say` ring read by a
  formula of the move's binders on the position before it.
- The cursor starts on the corner (`newCursor(FILLX, FILLY)`, 0,0): met,
  since a cursor starts there.

**The compiled fill, measured** (a throwaway vitest file, deleted since, at
`1bef26261`; wall time under vitest on a busy machine, so only the ratios
mean anything). Ten dealt boards of 12x12 and of 14x18, six colors, every
fill from each 400 times: `solver.ts`'s fill on a copy took 0.31 and 0.36
µs, the compiled `fill` 1.48 and 2.12 µs, 4.7× and 5.9×, near the 5× to 8×
of 2026-11-01. One `choosemove` took 0.59 and 0.99 ms, of which its 258
fills are 0.08 and 0.09 ms by hand, and would be 0.38 and 0.55 ms compiled:
the look-ahead about 1.5× slower. A whole plan is some twenty choices, so a
deal or a hint of 12x12 goes from about 12 ms to about 18 ms, far under the
100 ms bar. **So `looks` plays the compiled move**, and decision 1 keeps no
copy for Flood: no test then holds a copy to the move, and the engine has no
flood fill of its own. 1.5 times its deal and hint with `compare-cost`.

**What 1.2 starts from** (read at `d13739d28`, `engine/position/desc.ts`
and `segmentsOf` in `compile-position-play.ts`):

- No layer's domain reaches the compiled module: the compiler reads a
  domain's text for `isBit`, the pieces and the paths, and `list` bounds its
  values by the finished board's. A `values` segment has nothing to refuse a
  digit by. Flood's desc refuses a digit at or past `colors` today
  (`DESC_OUT_OF_RANGE`), and Same Game's a value outside `1..colors`. So the
  compiler emits each `values` layer's bounds as formulas over the sizes,
  from a domain of the form `range(a, b)`, and refuses any other domain
  there. Same Game's `0` is the empty cell, which a desc never holds, so its
  segment states its least value (`least: 1`) where the domain's is 0.
- Whether a segment is digits or commas is stated (`digits: true`), since a
  domain of at most 9 does not say it: Same Game's has commas.
- `number` is typed `"par"` in the schema, and `writtenBy` already returns
  its name. Read as a size, it goes into `dealt`, which `newState` spreads
  over the setting's sizes; `positionSettings` refuses a size no setting
  gives (`play: no setting gives the size`), and has to let a size the ID
  writes through.
- Flood's `moves` is a layer `over: board` of `domain: integers`, a
  `Float64Array` of one value; `blank` makes an `Int32Array` of a cell's
  each and only takes a bit layer. The ID writes it as `blank`, so `blank`
  learns a board layer.
- A setting only the deal reads is let through by `positionSettings`'
  `read` (the carve's limit, the shuffle's times, the barriers); `extra`
  is read by `deal.limit`, and joins that list.

**What 1.2 built** (on the `tinting` fixture): `values` with `digits: true`
or commas, bounded by `valueBounds`, which the compiler emits from the
domain's `range(a, b)` over the grid and the sizes; `number` of a size,
carrying the size's range and read into the board's `dealt`; `blank` of a
count `over: board` of `integers`. `least` waits for Same Game (3.2), the
one game that needs it. **The deal-only setting moved to 1.5**: a setting
the compiler lets through only because a deal key names it is checked
against nothing until `deal.limit` reads it, and the limit needs the
planner, so `extra`, `deal.random` and `deal.limit` land together there.

**Flood's descs, compared** (2026-12-04, a throwaway vitest file): the 17
descs of Flood's tests and 30 dealt by its hand-written generator on each of
its seven menu boards were read by both readers, on the fixture's params
with `m` taken off (1.5 adds it). All 227 agreed: 219 read as the same
colors and limit and written back unchanged, with the params string, and the
8 malformed ones refused by both with the same error.

**What 1.3 built** (on the `tinting` fixture, 2026-12-04): `play.limit`,
which the compiler holds to a size the ID writes, said as `Moves: 3 (limit
23)`; and the blink on the move that loses a planning board, which is every
such board's, so Thrums' snag blinks now too, as Inertia's and Mines' deaths
do. Three things differ from the draft:

- **The blink is in the error color, not the mark color.** It is the
  engine's (`lossBlink` in `win-wave.ts`), a third tone beside the win's two
  that `winSlot` paints, so every way a planning board is drawn shows it with
  no code of its own; the error role is in every palette, and a game's mark
  slot is its own. Seen in Chrome on a Thrums snag: the threads and the bare
  cloth red, then the board again with the snag marked.
- **Redo blinks**, as the hand-written Flood's and Mines' do: the midend
  asks for a flash on a redo as on a move. Undo does not.
- **Flood states `losses`**, since the compiler holds a game with a `lose`
  to one: its status bar counts the boards the player ran out of moves on,
  as Thrums' counts snags. The word is 1.6's.

**What 1.4 built** (on the `tinting` fixture, 2026-12-04): `draw: colors`
(`engine/position/colors-draw.ts`), refused unless its layer is free values
the ID writes from 0, and a board with more values than the ten colors does
not load. A step's number term is said by its color's name. One key more
than the draft: **`from`, the cell the win flash spreads from**, a formula
of the grid as the network's `source` is, since `docs/rendering.md` §
"The win flash" has Flood's wave spread from its corner and Same Game's
sweep the diagonal; Flood's draw is `{ colors: color, bounds: unlike, from:
corner }`. Compared with the hand-written `render.ts` (a throwaway vitest
file, deleted since): a 4×3 board of six colors with the cursor, a fill's
ringed squares and an outlined square drew the same rects, lines and rings,
at the same places in the same colors, in the light and the dark scheme
(each through `darkModePalette`), and looked the same in Chrome. What still
differs is the loss blink's color (1.3) and the preferred tile, 48 where
the hand-written game asks 32, which 1.6 sees in the app.

**What 1.5 built** (on a fixture of its own, `pouring`, 2026-12-04): the
planner `looks` (`engine/position/looks.ts`), the deal `random` with its
`limit`, the deal-only setting, and the tap `of` a layer, which no task had
named and the fixture's hint needs, since its press names a value and not a
cell. The fixture pours from the bottom right corner and looks two moves
ahead, so `from` and `depth` are held by its tests to what they say. What
differs from the draft:

- **`deal: { random: L, limit: { size, extra } }`**, with no `again`: every
  start is dealt again while finished, as every other deal is.
- **The look-ahead plays the rules' legal moves**, so a position past the
  limit, which `lose` leaves with none, scores worst of all; the hand-written
  solver looked through it. Within the limit, and in the deal, where the
  limit is unbounded while it is found, the two choose alike. Where the line
  runs out before the finish, the hint and Solve refuse with "No solution can
  be found from this position", where the hand-written hint led on past the
  limit; `GAME_OVER`'s comment still says Flood plays on, for 1.6.
- **The hint presses a square of the color beside a square the fill
  changes**, the first in reading order, where the hand-written one pressed
  the first square its ring held. Both are squares the fill joins.
- **A menu board may write a setting of 0** (`12x12c6m0`): the schema's
  pattern took digits from 1 after the size, which Flood's Hard boards need.

Compared with the hand-written Flood (a throwaway vitest file, deleted
since): on 40 seeds of each of its seven menu boards, `randomStart` and
`looksLine` on Flood's compiled rules dealt all 280 descs and limits as
`newDesc` did, and each line, 5,037 fills in all, was the hand-written
hint's. A deal costs the same: 13 ms on 12x12 and 29 to 33 ms on 14x18,
0.92× to 1.08× the hand-written one's, so the compiled fill keeps no copy.
Nine of Flood's params strings with `m` read and were written back as
`floodGame` writes them. **The short form differs**: a born game writes the
size `c` in it (`12x12c6:` where Flood writes `12x12:`), since its desc is
read within it. Flood's IDs still load, as their boards, with six colors
offered; 1.6 says so with the flip.

**Not drafted, for 1.6:** the menu's titles are today's `12x12 Easy` and
none on the three-color and four-color boards. Netslide's lists by name give
a title to every board in a list, and an unnamed list is new. The help's
`{{controls}}` and the callout are met.

## Flood's flip (1.6, 2026-12-04, against `2fe37fd45`)

What the flip is held to, from decisions 5 and 6 and § "Risks":

- **Compared** (decision 5): a throwaway test reads Flood through the
  `Game` contract alone, records the hand-written game, and after the flip
  the born one on the same descs. The boards: six dealt by the hand-written
  generator on each of the seven menu boards, four on each of six custom
  ones (`3x3c3m0`, `5x4c4m1`, `2x1c3m0`, `6x6c10m0`, `1x5c3m2`, `8x3c5m0`),
  and four typed. Each is walked twice: following the hint's first step to
  the end, and playing a fill the plan did not name until the board ends,
  which reaches the limit. At every position: the plan's every step (its
  color, words and marks), the status, the status bar's count and limit,
  and Solve's answer; at the start the text and the dead-end claim; and
  fourteen params strings read and written back. A planted difference in
  one step shows it can fail. Each difference is listed below, and those
  the design expects are: a lost board's hint and Solve (decision 2, and
  1.5's line that runs out), the status bar's words (decision 4), the short
  params form's `c`, and a refusal's words.
- **Counted**: `game-lines` before and after, and the engine's lines 1.2 to
  1.5 added, for § "The change so far" (2.1).
- **The claims** (decision 6): `max: 99` and `max: 9999` go from the sizes,
  and `short` is checked sound again, its planted defect unsound.
- **Cost** (§ "Risks"): `compare-cost --quick` against `2fe37fd45`.
- **Tests as data**: `flood.cases.yaml` holds what Flood's five test files
  held that no engine test does: its IDs and refusals, its params strings
  and menu, a fill by each control, the claim's boards, and the hint's
  words.
- **Played** in Chrome: a board by mouse, keys and touch in both schemes,
  a hint's ring and its press, the loss blink and a lost board's refusals,
  the menu, and the help page.
- **A board of one square** is refused, as today: a random deal of one
  square is always finished, so it would be dealt again for ever. The
  planning game's `play.bounds` takes a least area for it, as a fill game's
  does.

What it found:

- **Compared**: 70 boards, 2,030 positions asked, the hand-written game's
  plans 26,989 steps and the born one's 10,892. Of the steps both gave, none
  differed in its color, words, marks or `continuesPrevious`; the status at
  every position, the count and limit, the text and the claim at the start
  were the same, and so was Solve but where the line overruns the limit. The
  planted step failed it. The differences, all the design's:
  - 827 positions on the off-plan walks, and one typed board with no
    solution (`3x1c3m0:010,1`), where the hand-written hint led on past the
    limit and the born one refuses as Solve does. At every one of them the
    hand-written plan ran past the limit. Hence the fewer steps.
  - 60 lost boards, where the born hint refuses with `GAME_OVER` and the
    hand-written one gave the fills past the limit (decision 2).
  - 79 finished boards, where the born hint says `NO_MOVE_WORTH_MAKING` and
    the hand-written one `GAME_OVER`. The midend answers a finished board
    before it asks, so no player sees either.
  - The status bar's words (decision 4), and a loss counted after it, `Out
    of moves: 1`, which Undo and Redo leave alone. The count's word is the
    draft's `losses`, and says what ran out.
  - The short params form writes `c` (`12x12c6`), and 14 params strings
    differ only so. A board of one square is refused as "The number of
    squares must be at least 2." where it was "Grid must contain at least two
    squares."
  - The first run made a difference of its own: the off-plan walk chose its
    fill from the plan it was given, so a born refusal sent the two walks
    apart. Replayed with the recorded fills, the one Solve that differed
    (`12x12c3m0`, three fills in) is the same.
- **What else differs**: the menu offers the boards smallest first, so the
  12x12 boards of three and four colors come before the 14x18 ones, as a
  menu of lists by name does (`(unnamed)`, new, names those two by their
  settings). The extra moves go unsaid at 0 and are said at the default, 5,
  as Flood's labels have them: `unsaid` takes a value (new). The blink is
  the error red, every tile, on the fill that loses and on its Redo (1.3).
  Saves break. Seeds deal the boards they did (1.5), and the hint-walk
  snapshot's boards, step counts and rungs are as they were; its hashes
  moved, since they hold the move as written, `{ move: "fill", k }` where
  it was `{ type: "fill", color }`.
- **The hint sweeps**, with the snapshot taken again, gave 678 passed and
  67 skipped. The capability surface gains `animLength`, `uiCodec` and
  the losses count, and has `hint.targets` for `hint.gesture`.
- **Counted**: `game-lines` falls by 1,068, from 89,605 to 88,537, all of
  Flood's TypeScript. The engine and compiler gained 863 lines net from
  `74e47ee8f` (984 added, 121 removed, tests and test helpers left out),
  and the schema 85.
- **The claims**: `short` is sound on every board the checker searches with
  the sizes unbounded, and its plant unsound. The checker's positions past
  the limit went with `lose`: a lost position has no move.
- **Cost**, `compare-cost --quick`, one round with no spread, 84 steps a
  side: the walk's instructions +32.0% and its cycles +10.3%; the deal's
  instructions +43.3%, 0.666 to 0.954 G for five boards, about 0.19 G a
  board, under the 100 ms a deal may cost.
- **Its tests as data**: `flood.cases.yaml`, IDs and refusals, params and
  labels, fills, a loss, Solve, the hint's words with their `within`, the
  controls, and the wording of a fill that joins nothing. That last needed
  the cases' `wordings` to read a planning game's steps, which they now do
  through the game's own voice; a planted color and a planted wording each
  failed it. The render and planner tests are the engine's (1.4, 1.5).
- **Played** in Chrome at 1100 by 800, light: a hint's ring and words on a
  3x3, applied; the cursor by the arrow keys, black on a tile, and Enter's
  fill; the win's wave from the corner. On `3x1c3m0:012,2`, a wasted fill
  then the losing one: the board blinked red, the status bar said `Moves: 2
  (limit 2)   Out of moves: 1`, a press after it did nothing, and the hint
  opened the app's "Out of moves" offer to go back; Undo and Redo blinked
  again and kept the count. Dark: a dealt `12x12c6m5` with the hint's ring,
  and the menu. A tap on a phone's window, 412 wide, filled. The help page
  was read, with its new line on a lost board.
- **A guard's words**: `docs/hints.md`, the midend's and the contract's
  comments said a lost Flood board plays on and its hint leads home. Every
  game that can be lost now refuses its own hint there, and they say that.

## The change so far (2.1, 2026-12-04, against `774219a48`)

**Flood, tallied.** Its 1,068 lines of TypeScript went, and the engine,
compiler and schema gained 948 (§ "Flood's flip (1.6)"), so the flip alone
is about 120 lines lighter. What its description uses that it added, each a
concept another game can take: the `values` segment and a `number` the desc
writes (1.2); `play.limit`, `losses` and the loss blink, every lost
planning board's (1.3); `draw: colors` and its wave's `from` (1.4); the
planner `looks`, `deal.random` with its `limit` and the deal-only setting,
and the tap `of` a layer (1.5); a planning game's `play.bounds` beyond a
largest area, the `(unnamed)` menu list and `unsaid` at a value (1.6). Its
cost is 1.6's: the walk +32% in instructions, a deal about 0.19 G.

**Same Game's gap list, read again** against `engine/position/game.ts`,
`input.ts`, `colors-draw.ts`, `board.ts`, `compile-position-play.ts` and
the schema. *Met* means a key does it today; *new* that 3.x builds it.

- Free values with commas: **met** (1.2's `values` without `digits`). Its
  least value `1` beside the empty `0`: **new**, `least`, as 1.2 left it.
- `c` as a setting that `gives: size`: **met**, as Flood's. `s`: **met** as
  a choice that `gives: size`, a size `sub` of `min: 1, max: 2`, which
  writes its letter and `from` (the size's least) plus the index: `s1`,
  `s2`, as upstream. 3.2 checks it against the params strings. `r`:
  **met**, `unusedLetters`.
- The score, a board layer the move adds to: **met** as a formula, the
  gain `max(v in {0, n - sub} of v)` squared, `n` the group's count. Said in
  the status bar as `Score: 12`: **new**; the bar says only `Moves`, its
  `(min)`, `(target)` and `(limit)`, and the losses.
- The press that selects first: **new**, with what rides on it: a press on
  any square of the group giving the move's `s` (as a path's press gives
  its head, `along`), the other button letting go, a press on a lone square
  selecting nothing, the selection said in the status bar with its score,
  and the hint pressing twice where nothing is selected.
- The cursor that wraps: **new** on the planning board, whose `squareGrid`
  takes no `wrap`; the fill board's `play.wrap` (Singles) is the key it
  would take.
- `deal.backward`: **new**.
- `clears`: **new** as a planner; its parts `finish-search` and
  `rival-judging` are **met**. Its facts, and `joins`, a cell read on the
  board after the move: **new**, since a `say` formula reads the position
  before the move.
- Solve placing the empty board: **met**, `places`, since `finish` is
  `forall c in cells: tile(c) = 0`. Checked by the search first, so a typed
  board that cannot be cleared refuses: **new**, as `places` takes
  precedence over the planner's Solve and never asks it.
- `bounds: joined`, the selected tile, and an empty square drawn as the
  field: **new**; `draw: colors` takes values from 0, each one a color.
  The win's diagonal sweep: **met**, a `colors` draw with no `from`.
- The stuck flash and the timer held: **met by `lose`**, if a stuck board
  is lost. 1.3 gave every losing board its blink, and the midend holds the
  timer on any board not `ongoing`. Upstream's stuck board is not lost,
  but Undo rescues a lost planning board as it does a stuck one, and so it
  is for Flood, Inertia and Thrums: consistency, no ask (decision 2's
  reason). The blink is red where upstream lifts the field, and the bar
  counts the boards stuck (`losses`) where it says `Cannot move!`. 3.4
  states `lose` and judges the two.
- Transposing refused: **new**. The engine refuses it only on a gated
  board; Same Game's reason is its gravity, which no key says.

## Same Game's draft (3.1, 2026-12-04, against `ebd6cfdd1`)

Checked against the compiler: `sub`, `score`, `gain`, `lone`, `stuck` as a
definition, `lose` and the view `lone` below were added to Same Game's
description and compiled by `npm run describe`, then taken out again. A
definition and a claim may share the name `stuck`, and `max` over a set of
two terms gives the gain. The rest is what the description states today.

```yaml
catalog:
  name: Same Game
  aliases: [Chain Shot]
  description: Block-clearing puzzle
  objective: Clear the grid by removing touching groups of the same color squares.
  collection: original
  family: moves
  similar: Chain Shot, Clickomania, Mahki
sizes:
  w: { min: 1 }
  h: { min: 1 }
  colors: { min: 1, max: 9 }
  # What a removal's size is less before it is squared.
  sub: { min: 1, max: 2 }
position:
  tile: { domain: "range(0, colors)" }
  # The points scored; the checker reads no claim of it.
  score: { domain: "integers", over: board, checked: "range(0, 0)" }
define:
  # (joined, stays, left, below as today's)
  # What removing s's group scores, before it is squared.
  gain(s): "max(v in {0, count(c in cells where joined(s, c)) - sub} of v)"
  # A square with no square of its color beside it.
  lone(c): "tile(c) != 0 and forall n in adj4(c): tile(n) != tile(c)"
  # Squares are left, and none can go.
  stuck: "(exists c in cells: tile(c) != 0) and forall c in cells where tile(c) != 0: lone(c)"
views: [joined, lone]
moves:
  remove:
    for: (as today's)
    set:
      - (as today's two)
      - score: "score + gain(s) * gain(s)"
finish: (as today's)
lose:
  - "stuck"
deadEnds:
  stuck: "stuck"
  last: (as today's)
settings:
  colors:
    kind: number
    gives: size
    letter: c
    kw: no-of-colors
    name: No. of colors
    doc: (as today's)
    min: 3
    max: 9
    default: 3
    words: "{n} colors"
  sub:
    kind: choice
    gives: size
    letter: s
    kw: scoring-system
    name: Scoring system
    doc: (as today's)
    choices:
      - { name: "(n-1)²", rule: A group of n squares scores (n-1)². }
      - { name: "(n-2)²", rule: A group of n squares scores (n-2)². }
    default: "(n-2)²"
    words: alt. scoring
unusedLetters: { r: (upstream's scattered colors, which no board here is) }
deal:
  start: (as today's)
  backward: tile
id:
  - { values: tile, least: 1 }
  - { blank: score }
play:
  gestures:
    remove: { tap: s, selects: joined, does: remove its group }
  draw:
    - { colors: tile, bounds: joined, empty: 0 }
  bounds: { area: { min: 2 } }
  wrap: true
  boards: [5x5c3s2, 5x10c3s2, 10x15c3s2, 10x15c4s2, 15x20c4s2]
  score: score
  losses: Stuck
  places: tile
  noMistakes: (as today's notApplicable.findMistakes)
  noTranspose: (as today's notApplicable.transposeParams)
  hintMarks: (kinds.ts's three)
hint:
  planner:
    clears: remove
    layer: tile
    fewest: lone
    budget: { states: 60000, restart: 500, tries: 110 }
    rivals: { allowance: 4000, proof: 400 }
  say:
    - step: last
      when: "left = 0"
      ring: &group "{c in cells where joined(s, c)}"
    - step: lastOfColor
      when: "springs = last"
      ring: *group
      terms: { color: "tile(victim)" }
      marks: { outline: { square: "{victim}" }, stripes: { rival: "{rival}" } }
    - step: stuck
      when: "springs = stuck"
      ring: *group
      marks: { stripes: { rival: "{rival}" } }
    - { step: none, when: "verdict = none", ring: *group }
    - { step: anyGroup, when: "verdict = every", ring: *group }
    - { step: only, when: "verdict = only", ring: *group }
    - step: onlyThese
      when: "verdict = onlyThese"
      ring: *group
      terms: { groups: kept }
      marks: { outline: { groups: "{goods}" } }
    - step: alsoThese
      when: "verdict = alsoThese"
      ring: *group
      terms: { groups: kept }
      marks: { outline: { groups: "{goods}" } }
    - step: joins
      when: "joins != s"
      ring: *group
      terms: { color: "tile(joins)" }
      marks: { outline: { square: "{joins}" } }
    - { step: plain, ring: *group }
```

**Each key, by concept** (*met* is in the engine at `ebd6cfdd1`):

- `sub` as a choice that `gives: size`, written `s1`, `s2` (met, 2.1);
  `colors` as Flood's (met); `r` (met, `unusedLetters`). 3.2 holds them to
  the params strings.
- `score`, a layer `over: board` the move adds `gain(s)²` to (met, as
  Flood's `moves`), written `blank` (met). `play.score: L` (new) says it in
  the status bar after the count, `Moves: 7  Score: 12`, where Flood's limit
  is said. Any game that scores its moves.
- `values` with `least: 1` (new, 1.2 left it): the segment's least value is
  1 where the domain's is 0, the empty square, which no desc holds. Any game
  whose layer of free values has a value for nothing.
- `selects: V` (new), on a tap: a press on a square selects the cells view
  `V` holds of with it as its parameter, where a legal move's binder is
  among them, and a second press on one of them makes that move; the other
  button lets go, and a press on a square no move can take selects nothing.
  The status bar says how many are selected and what the move would add to
  the `play.score` layer, read by playing it, `Selected: 5 (9)`. The hint
  presses twice where its cells are not selected, once where they are. Any
  game whose move takes a group the player should see first.
- `play.wrap` (met on the fill board, Singles) takes the planning board's
  cursor round the edges too (new there).
- `draw: { colors, bounds: joined, empty: 0 }` (new beside 1.4's `unlike`):
  tiles with a gap between them, bridged to a neighbor of the same value;
  the value `empty` drawn as the field and named by no color, so value 1 is
  the first free color; a selected tile white with its color at its middle,
  read from the selection with no key. No `from`: the win sweeps the
  diagonal (met).
- `lose: stuck` (met, Inertia), and with it the blink and the timer held
  (met, 1.3), `losses: Stuck` the status bar's count where it says `Cannot
  move!` today. 3.4 judges the two against upstream's flash.
- `places: tile` (met) for Solve, asked of the planner first (new): Solve
  places the empty board only where `clears` finds a line from the player's
  board, or else from the dealt one, as `solveBySearch` does today, so a
  typed board that cannot be cleared refuses. Any game whose Solve places
  and whose planner can prove a board has no line.
- `noTranspose` (new), the reason a board turned on its side is another
  puzzle, as `noMistakes` is the reason there is no answer check. Any game
  whose moves read a direction: gravity, a falling piece.
- `deal.backward: L` (new): upstream's `gen_grid`, the board built from
  empty by dropping in blobs of two whose removal gives back the board
  before. It undoes the engine's falling removal below, so it reads no
  formula, and each board it deals is cleared by the line it built. Any
  game of groups that fall.
- `clears: M` (new planner), on `finish-search` and `rival-judging` (met):
  a search for a line of `M` that finishes the board, lost at a glance where
  a claim of `deadEnds` holds (compiled), trying first the move after which
  `fewest` holds of the fewest cells, with its budget and its restarts. The
  first move's rivals are read for a trap first, a claim that holds on the
  board a rival leaves, and only then judged within `rivals`' allowance.
  Its facts: `left`, the removals after this one on the line; `springs`,
  the claim a rival springs, by its id, or `none`, a fact whose words are
  the description's claims (new: every fact's words are the engine's
  today); `rival`, that rival's cells; `victim`, the claim's first witness
  on the board it leaves, named where it stands now; `verdict`, the rival
  judging's claim (`unsettled`, `none`, `every`, `only`, `onlyThese`,
  `alsoThese`); `goods` and `kept`, the other moves that keep the board
  clearable, their cells and how many; and `joins`, a cell `fewest` held
  of that it does not hold of after the move, the nearest to the move's
  cells, named where it stands now, else the move's own `s`. So the
  2.1 list's fact `joins` is the planner's, read off the definition its
  search already orders by, and no formula restates a removal. Any game of
  clearing a board by moves that judge each other.
- The planner's removal (decision 1): the search plays the engine's own
  removal of a component with what is above falling and emptied columns
  closing, `deal.backward` undoes it, and each plan's first removal is
  played by the compiled move too, which throws where the board differs
  from the planner's. The compiler cannot see that `M` is such a removal,
  so a test holds the two alike on every removal of dealt boards, as the
  guide's other kept moves are held.

**The compiled removal, measured** (a throwaway vitest file, deleted since,
at `ebd6cfdd1`; wall time under vitest on a busy machine, back to back, so
only the ratios mean anything). Six boards dealt by `newDesc` on each of the
five menu boards; every removal from each start, 30 times:

| Board | Removals | One removal, compiled ÷ hand | Listing the groups | The hint's search, compiled | Today's search with compiled claims |
|---|---|---|---|---|---|
| 5x5c3 | 50 | 3.0× | 1.4× | 1.4× | 1.0× |
| 5x10c3 | 91 | 10.4× | 8.8× | 5.4× | 1.5× |
| 10x15c3 | 248 | 16.9× | 26.4× | 10.6× | 1.2× |
| 10x15c4 | 241 | 18.4× | 33.7× | 6.8× | 1.3× |
| 15x20c4 | 453 | 22.1× | 49.9× | 18.3× | 1.3× |

The compiled move grows with the board, since a group is a fixed point the
compiled code sweeps the whole grid for until it stops growing, once for
each square the move list asks of: near the 18× to 42× of 2026-11-01. The
search was run whole both ways, with the same order and the same
tie-break, and both found a line on all 30 boards; on 15x20 it took 12 ms
by hand and 213 ms compiled a board, and a search that spends its whole
budget would cost some twenty times what it does. **So the planner keeps a
removal of its own**, in the engine as the concept the bullet above names.
The compiled claims are as quick as `hasLastOfColor` (0.6× to 1.0×), since
`last` stops at the first square of the same color, so the search's glance
is the description's and keeps no copy. A worklist for the fixed point
would make the compiled removal cheaper, not the listing, which builds a
group for each square it asks of; it was not measured.

**What the draft leaves to its tasks.** The words of a selecting press, and
how the status bar sets out the moves, the score and the selection (3.3);
whether a rival that springs a claim naming cells leads one that names none,
as today's `lastOfColor` leads `stuck`, or the claims' order does (3.6); and the
menu's titles, read against today's (3.7).

**What 3.2 built** (on a fixture of its own, `scoring`, 2026-12-04, whose
settings and ID are Same Game's): `least` on a `values` segment, which
`valueBounds` carries, so the random deal keeps to it too; `play.score`, a
count `over: board` said as `Moves: 7   Score: 12`; and two things 2.1
called met that were not:

- **`r` was read by no planning game.** `unusedLetters` was in the schema
  and dropped by the compiler, so `5x5c4s1r` was refused. It is now the
  planning params' `unused`, read anywhere among the settings.
- **A choice that gives a size was always the ruleset field**: "Game mode",
  its kw `ruleset`, its name before the board's (`(n-2)²: 5x5, 3 colors`).
  Same Game's scoring is not another puzzle, so a choice of a size that
  states its own `kw`, `name` and `doc` is now that field, said by its
  choice's `words` where it is not the default, and a game may have a
  ruleset beside it. No description had such a choice before. So the
  draft's `sub` states no `rule` on its choices, and its first choice has
  `words: alt. scoring`; the setting has no `words`.

Compared with the hand-written Same Game (a throwaway vitest file, deleted
since): the 21 descs of its tests and 30 dealt by `newDesc` on each of its
five menu boards and four custom ones (`2x1c3s2`, `1x5c3s1`, `4x3c9s1`,
`7x2c5s2`), 291 in all, read as the same tiles and were written back
unchanged; 10 malformed ones were refused by both with the same words.
Sixteen params strings, the menu's and custom ones with and without `s`
and `r`, were written alike in the full and the short form and named
alike, and the Custom dialog's fields are the same. One widening: the born
game reads its letters in any order (`10x15c4rs1`), which the hand-written
codec refused.

**What 3.3 built** (on `scoring`, 2026-12-04, whose move now takes every
square of a color, two or more, so a press has a group to select):
`selects: V` on a tap, the view compiled as the module's `selection`; the
selection in the `Ui`, let go by the other button, by a press where no move
is and by every change of the board; the status bar's `Selected: 3 (4)`;
the hint's two presses, or one; and `play.wrap` on a tap's cursor. A tap
that selects keeps the other button's meaning, so a long press lets go on a
phone. What 3.7 compares against the hand-written game, as the born one
differs:

- A press on an empty square lets go of what is selected, as a press on a
  lone square does in both; the hand-written game ignored it. The engine
  cannot tell an empty square from a lone one, and nothing is lost: the
  selection is a press away.
- The controls say "Click a square to highlight the squares that go with
  it, or remove its group once they are highlighted. Right-click it to
  highlight them, or let go of them once they are highlighted." where they
  said "highlight its group, or remove the group once it is highlighted".
- The selection is not drawn until 3.4, which reads it from the `Ui`.

The hint's presses are tested on `toggling` made to select, as no planner
reads `scoring`; Same Game's hint walk plays them at 3.7.

**What 3.4 built** (on `scoring`, 2026-12-09, now drawn `bounds: joined,
empty: 0` and given Same Game's `lose: stuck` and `losses: Stuck`):
`joined-draw.ts`, the hand-written renderer's tiles as the engine's: the gap,
the bridge right, down and across, the field, the frame, the selected tile
read from the `Ui`, the lost board's ink middles, the hint's ring, outline
and stripes in the gap. Measured against the hand-written `redraw` (a
throwaway vitest file, deleted since): the same draw calls, in order, with the
same colors, for 54 cases: three boards (one lost), at tile sizes 20, 32 and
48, in the light and a dark scheme, plain, with a group selected and with the
cursor, and the same `computeSize`. So the born game paints as the old one,
bar these, which 3.7 compares:

- **The stuck flash**: upstream and the hand-written game lifted the whole
  field for two beats of 0.13 s. The born game blinks as every lost board does
  (`lossBlink`, three beats of 0.3 s in the loss's color on the field), a
  consistency the owner pre-approved. A stuck board is not a win for the
  timer to count past: a lost board holds it already
  (`timerRunning` asks the status), so `timerHolds: isStuck` has nothing left
  to say, and the old rescue by Undo is what Undo does on every lost board.
- **Value 1 is the first color**: the layer's domain starts at the empty
  value, so a hint says value `v` by color `v - 1`; `colorWordOf` is the one
  place that says it, and `MOST_COLORS` bounds `most - 1` there.
- **The board is a gap smaller than its tiles and border**
  (`joinedSize`), as the hand-written game's was.

**What 3.5 built** (2026-12-09, on a fixture of its own, `falling`, which is
Same Game's removal of a group with its settings and ID, as `scoring`'s move
takes a whole color and so does not undo the deal): `deal.backward: L`,
upstream's `gen_grid` moved out of Same Game's `state.ts` into
`engine/position/backward-deal.ts` with its random calls in the same order,
the hand-written game now calling it, so one copy. The layer's values must
start at 1 (the compiler refuses otherwise); the colors are the layer's
most, and every other layer is dealt 0. Held by `backward-deal.test.ts`: the
born deal is the hand-written deal from the same seed on every menu board,
and Same Game's planner finds a line on 6 seeds of each of the five menu
boards (30 of 30). The fixture plans nothing, so the test lends it a planner
it never asks; 3.6 gives Same Game's own and 3.7 repeats the line check on
the flipped game.

**What 3.6 built** (2026-12-09, on `falling`, which now plans and says what Same
Game's hand-written hint says): `clears.ts`, the planner `clears: M` with its
`layer`, `fewest` (a view the planner counts the cells of), `budget` and
`rivals`; the facts `left`, `springs`, `rival`, `victim`, `verdict`, `goods`,
`kept`, `joins` and `relation`; the removal it plays itself, held to the
compiled move on the first move of each plan and by a test on every group of
dealt boards. Beside it, in the compiler:

- **A fact of words in a `when`**: `springs = last` compares a fact of words to
  one, refused where the fact lacks the word. `springs`' words are `none` and
  the description's own claim ids, which the compiler adds, so no list of
  claims is kept by hand.
- **`relation: judged`** says the relation the rival judging gave, from the
  planner's `relation` fact: "so" only where every rival was judged lost
  (`rival-judging.ts` is still the only maker of that), and none where it
  claimed nothing. The step's marks are all of the board's one sort, `cell`,
  as any board of colors' are.
- **A rival's trap** is read over the description's claims in their order:
  the first that names a cell on the board the rival leaves, else
  `deadEnd`'s. This is the 3.1 question settled: a claim that names cells
  leads one that names none (`namesCellFirst`), then the nearest rival, then
  the lowest cell, so `lastOfColor` leads `stuck` as it did, with no rung
  order of its own.

Measured against the hand-written hint on the same boards (a throwaway
vitest file, deleted since): the first thirty hints of each menu board, back
to back, the born planner took 0.78×, 1.14×, 1.27×, 1.24× and 1.25× the
hand-written one's time (5x5, 5x10, 10x15c3, 10x15c4, 15x20c4), about
0.28 s against 0.23 s a hint on 15x20: the compiled claims and view, as
3.1 predicted. Step by step, on 3 seeds of each menu board (the whole game
on the small ones, the first four hints of the large), the born hint's move,
rung, text and marks equal the hand-written one's; the rungs those boards
reach are `anyGroup`, `joins`, `last`, `lastOfColor`, `none` and
`onlyThese`. `stuck`, `only`, `alsoThese` and `plain` are rare on a dealt
board and are pinned at 3.7 on Same Game's own positions.

What 3.6 leaves to 3.7: Solve through `places: tile` asked of the planner first
(so a typed board that cannot be cleared refuses), and the menu's titles.

## Same Game's flip (3.7, 2026-12-09, against `4faf5851a`)

Compared (a throwaway vitest file, deleted since) through the `Game` contract
alone: the hand-written game recorded, then the born one on the same boards
with the same picks. 90 walks, 900 positions (4 dealt boards on each menu
board, 3 on each of five custom ones, ten typed, each walked following the
hint and playing off it), the hint asked at every position and Solve at every
sixth, 772 steps, plus 21 IDs, their refusals and 21 params strings. Every
step's move, rung, words and marks were the same, Solve's board was the same,
and every ID read, refused and wrote back alike. The differences:

- A board with squares left and no move is `lost`, where it was `ongoing`
  (3.4's `lose: stuck`); 31 positions, all of that.
- Params: letters in any order are read; colors outside 3 to 9 and a scoring
  system outside the two are refused by `validateParams` (the hand-written one
  checked the colors in the Custom dialog alone and let `s3` through); the
  area words are the engine's.
- `textFormat` prints an empty square as `0`, not a space.
- **Solve plays the line the planner found** (`clears.solve`, with `restart`
  where it begins from the dealt board) and not a move that empties the board,
  so a typed board no search clears refuses as before and the score is the
  line's. 3.1's `places: tile` was not needed: the planner already had it.
- The status bar says `Moves: 0   Score: 0`; Same Game's rules read the same.

Found on the way: Same Game's score, as 3.1 drafted it (`checked: range(0, 0)`),
cut every move that scores out of the dead-end checker, so `sub=1` was "not
checked" and `last`'s plant was NOT CAUGHT. The layer is `carried`, and the
checker holds a carried tally at 0 after each move; both claims are sound on
the same boards as before and both plants are caught. `play.noTranspose` is new
(a falling board is never turned), on the `falling` fixture. `clears` is a
planner that may refuse out of reach, so `hint-games.ts` counts it among the
games with a reach and the ledger keeps Same Game's line.

The rare rungs (`stuck`, `only`, `alsoThese`, `plain`, and the rest) are pinned
in `samegame.cases.yaml` on the positions the hand-written test pinned.
`game-lines` falls from 88,302 to 86,966. Played in Chrome (light, 1100 by
800): the board, a press selecting a group white with its color at its middle
and `Selected: 2 (0)`, the second press removing it with the tiles above
falling, and the hint's ring. A dark scheme, a phone's touch and the stuck
blink were not looked at.

## The two judged (4.1, 2026-12-09, against `ff73d0a25`)

By `docs/descriptions.md` § "Judging a family moved onto its description".

1. **Lines: the family fails the bar.** Flood removed 1,068 and the engine,
   compiler and schema gained 948 (1.6). Same Game removed 1,587 of its own
   TypeScript, and `src/engine/` and `src/describe/` gained about 1,720 net
   (`git diff --numstat ebd6cfdd1..ff73d0a25`, tests, JSON and snapshots
   left out; 3.2 to 3.7, whose largest files are `clears.ts` 299,
   `joined-draw.ts` 282, `backward-deal.ts` 265). Together about 2,655 removed
   against 2,668 added: 1.0 to 1, where the bar is 2 to 1. Same Game alone
   adds more than it removes, and says so here: its additions are the
   planner, the backward deal and the joined tile, each for the later games
   below, none yet used by another.
2. **Concepts, none a game's.** Flood added: free values and a size the desc
   writes (any board of digits with a count), `play.limit`, `losses` and the
   loss blink (every lost planning board), `draw: colors` (any board of
   colors), `looks` (any look-ahead on a measure), `deal.random` with
   `limit`, `play.bounds`. Same Game added: `least` on free values, a score
   on the board and in the bar, a press that selects first with the other
   button letting go (a board of groups), the wrapping cursor on the position
   board, `bounds: joined` and the selected tile, `deal.backward` (any board
   built back from empty), `clears` with its facts (Pegs' and Ballsort's
   search could take it), `play.noTranspose`. No name or shape is one game's.
3. **What was built is used.** Flood: 6 of 17 listed needs met (about a
   third). Same Game: about half of its list was met, 3 of them by Flood's
   engine (flat colors, a count in the bar, Solve by the planner's board).
   The share rose, as asked of it.
4. **Cost** (`compare-cost --quick --times 12`, against `4faf5851a`, Same
   Game): walk +29.2% in instructions, deal +44.6% (0.047 to 0.068 G), steps
   20 and 20; no menu board's deal over 100 ms in either tree (the slowest
   23 ms and 19 ms on 10x15c3s2). Flood's (1.6): walk +32%, deal about
   0.19 G a board, under 100 ms. Both are the compiled move's price
   (decision 1), explained, and under the bar.
5. **No less a step.** Same Game's 772 steps were the same in move, rung,
   words and marks. Flood's 10,892 born steps against 26,989 are fewer for
   the reason 1.6 gives (a lost board's hint is refused, and the line that
   runs out), and none of the steps both gave differed.
6. **No game was born new**: both had hand-written games, so there is no
   figure for it; the first game born in this kind has not come.

**Verdict:** the family does not meet the lines bar, as Flip and Fifteen
before it did not. The player gains are real (a lost Flood board takes no
fill; a stuck Same Game is lost and its hint explains rivals), and the
engine capabilities are all concepts. The next order of this kind should be
a game that uses `clears`, `deal.backward` or the joined tile, so they pay
off; that is `describe-the-whole-catalog`'s gaps.md.

## Goals / Non-Goals

**Goals:** the two games as their descriptions alone, with their game IDs,
controls and hints kept, and each capability usable by another game.

**Non-Goals:** a better planner for either, or another hint; upstream's
Flood `soln` stepping, which the hint plan replaced; the other moving-piece
kinds.

## Decisions

1. **Each planner keeps its own fast move where the compiled one is too
   slow**, as `docs/descriptions.md` § "A planning game's position and
   moves" allows, held to the compiled move by a test. Flood's fill was 5×
   to 8× the compiled one's speed, and Same Game's groups and removal 18×
   to 42× (2026-11-01). A copy kept goes into the engine as a concept
   another game could take: a component removed with what is above it
   falling and emptied columns closing. Each draft measures the compiled
   move again before keeping a copy, and Flood's keeps none (§ "Flood's
   draft (1.1)").
2. **A Flood board out of moves is lost, and takes no more fills**, by
   `lose`. The engine's lost position has no moves, as Inertia's and
   Thrums' have none, and Undo plays on. Today the board stays lost and
   takes fills, and the hint still gives them; making it consistent with
   the other games that can be lost needs no ask (the owner, 2026-11-21).
   Flood's spec delta says so.
3. **A step's facts come from its planner, and `hint.say` picks the step**,
   as every planner's do. The rival judging's verdict and a trap a rival
   springs are facts of `clears`, so no sentence is in the planner's code.
4. **The status bar keeps the engine's `Moves:` count**, with a limit said
   beside it as a target and a par are (`Moves: 3 (limit 23)`), and Same
   Game's score as a board layer the description names. Flood's
   `3 / 23 moves` and `FAILED!` go, for consistency with the other position
   games (§ "Flood's draft (1.1)").
5. **The hint is compared before each flip**, as the permutation games'
   were: the hand-written game and the born one on the same boards, for
   moves, rungs, words and marks, with a planted difference to show it can
   fail. Any difference is listed with the flip.
6. **`max: 99` goes from the sizes**, as it did for Flip, and each claim is
   checked sound again.
7. **A part is drafted before it is built.** Each game's first task drafts
   its `play:`, `id:`, `deal:`, `settings:` and `hint:` against the engine
   the flips before it left. A draft names each key by its concept, with the
   games that could use it.

## Risks / Trade-offs

- [`looks` and its measure are Flood's under an engine name] → the measure
  is a distance over the grid where a step costs one where the value
  changes, which any game of regions grown from a cell reads; the look-ahead
  takes any measure.
- [`clears` is Same Game's hint under an engine name] → its parts are the
  engine's already (`finish-search`, `rival-judging`), and a trap is any
  dead-end claim a rival's position holds, read from the description.
- [The born planners are slower on compiled moves] → decision 1;
  `compare-cost --quick` runs before each flip against the commit before it.
- [A desc that loads today is refused, or read as another board] → each
  game's fixture descs, and descs dealt by the hand-written code before its
  flip, are read and written back unchanged, with its params strings.
- [The two add more engine than they remove] → each flip records its lines,
  and the family is judged by `docs/descriptions.md` § "Judging a family
  moved onto its description".
