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
   to 42× (2026-11-01). Each goes into the engine as a concept another game
   could take: a component recolored from a cell, and a component removed
   with what is above it falling and emptied columns closing. Each draft
   measures the compiled move again before keeping a copy.
2. **A Flood board out of moves is lost, and takes no more fills**, by
   `lose`. The engine's lost position has no moves, as Inertia's and
   Thrums' have none, and Undo plays on. Today the board stays lost and
   takes fills, and the hint still gives them; making it consistent with
   the other games that can be lost needs no ask (the owner, 2026-11-21).
   Flood's spec delta says so.
3. **A step's facts come from its planner, and `hint.say` picks the step**,
   as every planner's do. The rival judging's verdict and a trap a rival
   springs are facts of `clears`, so no sentence is in the planner's code.
4. **The status bar says a board count by the description**: the layer and
   the words, so Flood's `3 / 23 moves` and Same Game's `Score: 12` are each
   stated, and the engine's `Moves:` is the default.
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
