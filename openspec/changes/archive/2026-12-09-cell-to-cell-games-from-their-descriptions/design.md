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

## Pegs drafted (task 1.1, read 2026-12-09 against the schema)

Read for this: `description.schema.json` (`play.gestures`, `play.draw`,
`deal`, `hint.planner`, `id`), `description.ts`, `hold.ts`, and Pegs'
description, `state.ts`, `generator.ts` and `index.ts`. The compiler's
`compile-position-*.ts` was read for names only; the *met* items under
"The gap lists" that rest on it stay marked as read from the headers.

**`hold` cannot carry the jump (decision 1 stands).** The schema's `hold` is
a piece of several cells, its one binder the first cell and `toward` a
neighbor of it, and the move "has no other binder"; Pegs' jump binds `f`,
`o` and `t`, and its piece is one cell. A `carry` is a fifth gesture beside
`tap`, `line`, `block` and `hold`.

The keys the draft adds to `pegs.description.yaml`:

```yaml
settings:
  type:
    kind: choice
    gives: ruleset          # as Flip's; board shape is a ruleset of the size
    name: Board type
    choices: [{ name: Cross }, { name: Octagon }, { name: Random }]
    default: 0
id:
  - { values: grid, letters: HPO }   # new: letters for `values`, a cell each
play:
  gestures:
    jump:
      carry: { from: f, to: t }      # new; `o` is the one the legal move fixes
      does: jump a peg over the one beside it
  draw:
    - { discs: grid, hole: 0, off: 2 }   # new look
  boards: [5x7, 7x7, 5x9, 7x9, 9x9, 7x7octagon, 5x5random, 7x7random, 9x9random]
deal:
  start: ...                              # as now
  shapes: { cross: ..., octagon: ... }    # new: a shape by formula
  reverse: jump                           # new (decision 3)
  until: "the board touches all four edges"
hint:
  planner:
    finishes: jump                        # `finish-search` by name, as `clears`
    budget: ...
    facts: { victim, soon, samePeg, shape }   # new (decision 3)
  say: [ ...the steps as they stand, each `when` a fact... ]
```

Each line against what exists, which `npm run describe` will check as it
lands (nothing above is loaded yet: the new keys are not in the schema, so
the draft parses only in the parts the schema has):

| Key | Status | Note |
| --- | --- | --- |
| `settings.type`, `boards` | met | a `choice` that gives a ruleset is Flip's; the params string `7x7octagon` is what `encodeParams` writes now, `7x7` alone is Cross |
| the sides' bounds per type | new | Cross needs 5, 7 or 9 and not both 5; Octagon only 7×7 (`validateParams`): a per-choice bound on a size, which `bounds` has for `tiers` only |
| `id` `values` with `letters` | new | `values` writes digits or commas today; Pegs writes `P`, `H`, `O` a cell, and its 3 values are not free of the board's shape (2 never changes) |
| `gestures.jump.carry` | new | decision 1 |
| `draw.discs` | new | decision 2 |
| `deal.shapes` | new | Cross and Octagon are fixed shapes (the octagon's hole drawn by parity class) which `deal.random`, `backward` and `arrange` do not state |
| `deal.reverse` | new | decision 3 |
| `hint.planner.finishes` | met | `finish-search`; Same Game's `clears` is the model, the planner names the move and the layer |
| `hint.planner.facts` | new | decision 3 |
| `hint.say`, the steps, phrases | met | already in the description |
| Solve | new | one move placing the finished board from the last landing square |

Two things the read turned up that decision 3 had not said. The Octagon's hole
is drawn *after* the shape, from three parity classes, so a shape formula is
not enough: it is a shape and a choice among holes, which is `deal.shapes`
carrying a `holes` list that the deal picks from by class. And `validateParams`
bounds a side per board type, which a description has nowhere to say: the
bounds key gains a `per` choice, an engine concept every game with a shaped
ruleset would use.

## Ballsort drafted (task 1.1, read 2026-12-09)

Read: Ballsort's description, `state.ts` (params, desc codec), `generator.ts`,
and the same schema parts as Pegs. The board is `colors + spare` tubes of
`capacity` slots; the description's sizes `w`, `h` are those, so the settings
are the ones that *give* them.

```yaml
settings:
  colors:   { kind: number, gives: size, letter: "",  kw: colors,    min: 1, max: 10, default: 7 }
  capacity: { kind: number, gives: size, letter: h,   kw: tube-size, min: 1, default: 4 }
  spare:    { kind: number, gives: size, letter: e,   kw: spare,     min: 1, max: 3,  default: 2 }
id:
  - { tubes: ball, letters: abcdefghij, break: "," }   # new: a column bottom up
play:
  gestures:
    pour:
      carry: { from: f, to: t, target: col }           # new; a tube is one press
      does: pour a tube's top run into another
  draw:
    - { tubes: ball, symbols: true }                   # new look (decision 2)
deal:
  shuffle: ball                                        # new: see below
  keep: "a search sorts it"
hint:
  planner:
    reaches: pour                                      # new (decision 4)
    budget: { states: ... }
```

| Key | Status | Note |
| --- | --- | --- |
| `settings` that give `w` and `h` | new | a size a setting *computes* (`w = colors + spare`, `h = capacity`) rather than names: today a setting `gives: size` is the size, so the description needs `sizes` formulas of settings |
| the ID codec | new | a column written bottom up, tubes split by `,`; `values` is reading order, a cell each |
| the params `7h4e2` | met | `paramsCodec`'s `num` letters are what `letter` writes |
| per-spare bounds (48 balls, 30 balls) | new | the same per-choice bound as Pegs' sides |
| `carry` with `target: col` | new | decision 1 |
| the press that lifts at once and decides on release | new | `docs/input.md` § "A button with two meanings resolves on the release" says it; the gesture owns it |
| `draw.tubes` | new | decision 2; rows reflowed to the width is a layout the engine's board draw has none of |
| the pour's flight | new | the pour and Pegs' jump are one carry, so the animation is the gesture's, not a look's |
| `deal.shuffle` | new | each color's balls shuffled into the full tubes, spare tubes empty, retried while a deal is sorted already; kept where `reaches` sorts it, the planner of decision 4 being the deal's own gate |
| `hint.planner.reaches` | new | decision 4 |
| the steps' effects as facts | new | decision 4 |
| `deadEnds.stuck`, steps, phrases | met | already in the description |

The deal's gate is the planner, so decision 4's `reaches` is asked at deal
time and at hint time; 4.4 times it on 100 seeds, and 4.1 measures the
compiled pour against `solver.ts`'s before either lands.

## The compiler read (task 1.1, 2026-12-09)

Read: `compile-position-play.ts` (`checkGestures`, `positionSettings`,
`freeValues`, `segmentsOf`, `offeredBoards`), `compile-position-deal.ts`
(`positionDealBlock`, `backwardBlock`) and the planner checks of
`compile-position-hint.ts`. Each *met* item above, marked:

| Item | Now | What the read showed |
| --- | --- | --- |
| a `choice` giving a ruleset, `boards` by name | met | `positionSettings` takes one such field; Pegs has exactly one |
| `checkGestures` for the jump | new, as decision 1 | a tap gesture must give every free binder from one `tap`; `hold` is a cell and a neighbor (`checkHold`); the jump's `f`, `o`, `t` fit neither, so `carry` is a fifth branch with its own check |
| `finish-search` by name (Pegs) | **met in the engine, new in the compiler** | `clearsBinder` refuses unless the game's one move takes a *group* of a layer; Pegs' jump takes three cells, so `finishes` is a planner key of its own, checked against a move that binds `from` and `to` |
| a sizes setting (Pegs) | met | the three board sides are given by settings of `gives: size` |
| a sizes formula (Ballsort) | new, confirmed | `positionSettings` refuses any size no setting `gives`, and refuses a setting that gives a size the id writes; `w = colors + spare` has no place |
| `deal` one start | met, and Pegs' needs two | `positionDealBlock` refuses more than one start; Pegs' `shapes` and `reverse` are one start with a ruleset choice of them, so they land as *one* key (`deal.shapes` carrying its `reverse`), not two |
| `deal.shuffle` (Ballsort) | met | the shuffle and its retry exist; the gate "retry while the planner does not sort it" is new (decision 4) |
| `deal.backward` | met for layers only | `backwardBlock` builds a layer from the empty board, requires free `values` that start at 1; a jump played backward is new, as decision 3 |
| `id` `values` | new, confirmed | `freeValues` wants a `range(a, b)` domain and writes digits; letters and a ruleset-dependent shape are new |
| per-choice bounds | new, confirmed | no `bounds` per choice anywhere in the settings check |

**Decision 1 holds**: nothing in `hold` or `tap` can carry a three-binder
move. **Revised by the read**: Pegs' deal is one key, not two, and
`finishes` is new in the compiler, not met.

## The gesture built (task 1.2, 2026-12-09)

`play.gestures` has `carry: true, from, to, does` (schema, `CarryJson`);
`checkCarry` refuses a source that is its target and a `from` or `to` that is
no cell the move binds, and the compiled form is `{ lifts, from, to, does }`
(`lifts`, since the engine's `carries` already means a held piece).
`carry-input.ts` reads the legal moves of the named move: a press on a cell
some legal move has as `from` lifts it; a release on a cell that is `to` of
exactly one makes it; a release on the source leaves it picked up (a tap),
and a tap on the picked-up piece puts it back; a tap on another source picks
that one up; Enter or Space picks up at the cursor, and an arrow makes the
one move whose target lies that way. The hint's step is a drag from source to
target. Left for later tasks: the draw of the disc under the pointer
(2.2), and `target: col` (4.x), which Ballsort's tube needs and Pegs does not.

Proved on the `lifting` fixture, whose hop can turn a corner over either of
two pegs, so a source and a target can fit two legal moves, which makes none.

## Pegs' settings and ID built (task 2.1, 2026-12-09)

The `pegging` fixture holds a ruleset choice `type` (codes `cross`,
`octagon`, `random`) and `id: [{ values: grid, letters: HPO }]`. What the
read of 1.1 called new came out smaller: a choice's `bounds` already existed
per choice, so no `per` key was needed, and the one new bound is `odd` (both
sides odd; with `shorter`/`longer`/`sum` it states Cross: sides 5, 7 or 9,
not both 5). Built: `letters` on a `values` segment, `odd` on a choice's
bounds, and a menu board named by a choice whose code is a word
(`7x7octagon`). Checked against the hand-written Pegs on eleven params
strings (written full and brief, judged full and brief) and on the desc of
every menu board it deals. Not covered, and left to 2.5: the hand-written
desc reader refuses a board of fewer than two pegs or no hole; the compiled
one reads any letters. The wording of a refused board is the engine's
(`Cross: width and height must both be odd.`), not Pegs' own sentence.

## Pegs' discs built (task 2.2, 2026-12-09)

`play.draw` has `discs: <layer>, hole, off` (schema, `DiscsDraw`), compiled
by `drawOf` against the ID's free values from 0; `hole` that is also `off` is
refused. `engine/position/discs-draw.ts` is the look: cell faces inside the
grid's line (none for `off`), a disc, a ring for a hole, corner brackets for
the cursor, a lifted piece (`ui.lifted`, 1.2) a disc inside a held ring *in
place of* the brackets, a dragged piece on a blitter at the pointer with its
source drawn as a hole, the win sweep, and ring, outline and stripes on cells.
Its test draws the `pegging` fixture and the hand-written Pegs side by side
and requires the same ops, in both schemes, for a settled board, the cursor,
a keyboard lift, a drag, marks and the flash. Cell marks only: the jump marks
(arrows, stripes across three squares) are 2.4's.

## Pegs' deal built (task 2.3, 2026-12-09)

`deal.shapes` (schema, `engine/position/shapes-deal.ts`, `shapesBlock`): one
key for the three board types, as 1.1's read said, a board for each choice of
a ruleset that gives no size. A shape is `squares` and `holes`, a list of
*classes*: the Octagon's parity classes (a corner piece, two from the center,
one beside it) are three formulas, and the deal picks a class and then a hole
of it, so each class is as likely as another as upstream deals it (and a
hole within one is as likely as another); a class or a list of one costs no
draw. A grown board is `reverse: jump`, a `seed` and `spans`: upstream's
`pegs_generate` moved whole, its cost ordering and its two-square undoings
only in the first half of the moves. The compiler holds the reversed move to
be one a press carries with three binders; that the undone jump is a legal
forward jump is the test's (every grown board is finished by a search, and
every menu board by the hand-written `findFinish`), not a check at deal time.
Shapes are formulas of the geometry alone, which has no two-argument `max`:
`max(w, h)` is `(w + h + abs(w - h)) / 2`, so the Octagon's half of it is `/ 4`.

To make the deal testable without a planner, `positionDeal` is a function of
its own in `game.ts` (a module with a hint no longer has to exist to deal), and
`positionGame`'s `newDesc` is it.

Checked against the hand-written Pegs: a Cross is the same desc on the same
seed, a Random board too (the generator's draws are in its order), and an
Octagon has the same squares and a hole in one of three classes (the draw
differs, so no seed parity is promised). That parity is the hand-written
game's oracle, and it goes with the game at 2.5.

## Pegs' finish built (task 2.4a, 2026-12-09)

`hint.planner.finishes` (schema, `engine/position/jumps.ts`, `finishedJumps` in
`compile-position-hint.ts`): `from`, `over`, `to` name the move's binders and
`budget` is the proof's positions and the beams' widths; the layer, the piece,
the hole and the off value are read from the `discs` draw (`sort` is new on
it, and names a disc as a step's marks do, so a ring may name `peg` and
`hole`: a `discs` board marks cells whatever the sort, `onCells`). The
hand-written `PegsBoard`, beam and proof moved into the engine with the values
as parameters; the compiled move is checked against them on a plan's first
move, its jumps compared as a set (the compiled order is the binders', the
engine's is by square and direction). Two of the seven plants survive and stay
out: a finished board and a frozen one each answer the same without the early
return, which is a cost and not a behavior. Its test holds the first jump
of the line to the hand-written search's on every menu board. Left for 2.4b:
the facts a rival and a package give, and the jump marks.

## Pegs' hint facts built (task 2.4b, 2026-12-09)

`jumper` gained `factsOf` (`engine/position/jumps.ts`): the first jump set
against its rivals in the hand-written order, as facts of the `finishes`
planner (`planners.ts`). It reads the *compiled* rules for what the hand-written
hint did too (`frozen` the dead-end claim's witnesses, `alone` a definition
compiled as a view, the board after a jump `rules.play`), so no second copy of
those exists to agree with; only the beam and the proof play packed jumps. The
package is a run of one planned move a jump, `continues` after the first, the
relation `sequence` given by the planner and read by `relation: judged`. A
term of words is read from a fact of words in a `when`-style comparison
(`shape = row`), as a `when` already was. A jump a step marks is two cells of a
set in pairs (`discs.jumps` names the sort, `JOURNEY` is the kind): the engine's
draw puts the stripes across the jump's three squares and an arrow on an
outlined one, which `Pegs`' own renderer did. `no rival` is `plain`, as in the
hand-written game, so `verdict` has no `none`.

## Pegs flipped (task 2.5, 2026-12-09)

`src/games/pegs/` holds `pegs.description.yaml`, `pegs.plants.yaml` and
`pegs.cases.yaml`; the eight modules (1,858 lines non-test) and three test
files went. The description is the `pegging` fixture's with Pegs' catalog,
help and callouts, and the fixture stays for the engine's tests, which lose
their hand-written oracle: the drawing is held by snapshots written from
frames that were equal to the hand-written game's op for op, the first jump and
every step's rungs and marks by the cases' pins (`hint-scan` found eleven of
twelve rungs unaided; `alsoThese` is the old scan's position, kept by hand).

What the flip found and built:

- **The cursor of a board with squares it lacks.** The carry's cursor stood
  on, and walked across, squares the board has none of, so zoomed keys had
  nowhere to show (the play-smoke's "nowhere to show after ArrowRight"). A
  `LiftingMove` takes `off` (the discs' layer and value) from the draw, the
  cursor starts on the first square and an arrow onto a missing one is
  refused. A concept any board with holes in its shape would use.
- **A `bare` dead end** (no hole with more than one peg, or no peg), with its
  plant: the hand-written reader refused such boards, the compiled one did not.
- **Differences a player sees, all the engine's convention** (pre-approved
  for consistency): the menu groups boards by type and titles `Cross: 7x7`
  for `7x7 Cross`; copied text is the square values; the Octagon deals from a
  different draw; the wording of a refused size is the engine's; saves break.
- **Controls** are tested on the `lifting` fixture, since `input` cases need
  the cursor geometry a carry does not give; the browser look (play-smoke,
  hint arrows on 7x7 Random, rings on 5x7 Cross) is clean.
- Lines: 1,858 removed from `src/games/`; the engine and describe gained
  about 60 (`off` and the cursor), the rest was built in 2.1 to 2.4.

## Pegs' lines, use and cost (task 3.1, 2026-12-09)

Lines: 1,858 removed from `src/games/pegs/`; about 60 added to the engine and
describe (`off`, the cursor), the rest built in 2.1 to 2.4 as concepts other
games use (the carry gesture, discs, the backward deal by move, the position
planner's facts). The description, plants and cases are what the game is.

Used from the engine beyond the met list: `finish-search`, `rival-judging`,
`target-verb`'s two-part pick, `hint-gesture`, `positionCallouts`.

Cost, `npm run compare-cost -- --base 4cdc7e2b8~1 --quick pegs` (9 boards, one
round, no spread): walk 132.7 / 132.4 G instructions (-0.3%), 292 steps on
both sides; deal 0.068 / 0.127 G (+87%) over nine boards, about 14 M
instructions a deal, well under the 100 ms the owner relaxed it to. Steps by
rung differ (`package` 90 / 70, `packageStart` 0 / 20): the same 292 steps, with 20 of the
package's steps now counted as its start (read as a relabeling, not checked
step by step here; 2.4b compared the rungs on the menu boards). Read as large only for the deal's ratio, and the absolute figure is
small, so no full run.

Ballsort's gap list read again at this commit: every "met" holds (the pour,
`target-verb`, `finish-search`, `rival-judging`, Solve as a placed board). The
"new" items stand, and Pegs narrowed two: the carry gesture and its
`ignoresSecondaryButton` are built (only `target: col` remains), and the
carry animation is the gesture's concept, so 4.3 adds the pour's flight to it
and not a Ballsort one. The `off` cursor does not apply (no holes in a tube).
Unchanged and still new: `sizes` computed from settings, the bottom-up
column ID, `draw.tubes`, `deal.shuffle`, `hint.planner.reaches` over every
reachable position, and the steps' effects as facts.

## Ballsort drafted again, and the pour measured (task 4.1, 2026-12-09)

Read against the engine Pegs left: `ballsort.description.yaml`, `solver.ts`,
`generator.ts` and `state.ts`'s `legalPour`. The draft above (task 1.1) stands
key for key, with these settled by the read:

- **`carry` with `target: col`** is the one gesture change left: `from` is the
  top ball `f` and `to` the lowest empty slot `t`, found from the tube the
  pointer is on by the one legal pour (`legalPour` in `state.ts` already finds
  `t` from a tube number and `f` from the same, so the rule is "the legal
  move whose binders lie in the pressed column").
- **`reaches` is the one planner to write.** `solver.ts`'s `Reach` is the whole
  of it: a breadth-first sweep keyed by the tubes' sorted codes (two boards
  that differ in tube order are one), a backward sweep from the sorted
  positions for each distance, `line` choosing among equal pours by the room
  left (`liveRoom`), and a budget of 400,000 positions. Keyed on the layer
  `ball` and the column unit, that key is a fact of the board (tubes are the
  columns, and `units: []` today, so the planner needs the columns named as
  what its key sorts: `reaches: { move: pour, unordered: col }`).
- **The pour is already compiled** (`rulesOf(s).legal` and `.play`, as
  `legalPour` and `poured` use them), so the planner can run on the compiled
  rules with no second copy, where `Tubes` is a packed copy that
  `ballsort.test.ts` holds to agreement.

**Measured** (a scratch test, deleted; seeds `ballsort-measure`, one board
each, same positions both sides): `Reach.of` on the packed board against a
breadth-first sweep that asks the compiled `legal` of every ordered pair of
tubes and plays the compiled `play` on the legal ones, keyed as the packed one
is. 5 colors, 4 slots, 2 spare: 1,144 positions, 4 ms against 14 ms
(56,056 `legal` calls). 7 colors: 7,371 positions, 23 ms against 79 ms
(597,051 calls). Compiled is about 3.5 times the packed search on both, and
under the 100 ms the owner relaxed a deal to, at the default size. The menu's
9 and 10 color boards were not measured here: 4.5 times them with the real
planner, and where the compiled sweep passes the relaxed bound a packed
representation of the *layer* (the engine's own, as Pegs' beam is) is the fix,
never a game's.

Decision 4 holds on that number: the compiled pour is fast enough to be the
planner's move, so `reaches` needs no hand-written pour in the description.

## Ballsort's settings and ID built (task 4.2, 2026-12-09)

The `tubing` fixture holds Ball Sort's rules, three number settings that give
sizes (`colors` with the letter `""`, `capacity` `h`, `spare` `e`), and
`id: [{ tubes: ball, letters, break: "," }]`. What the draft called new came
out as two small things, not a computed `sizes`:

- **The grid is a sum of sizes.** `space.grid` already takes a formula for a
  side; a side that is a sum of sizes the settings give (`w: "colors +
  spare"`, `h: "capacity"`) makes the params write those sizes and no width
  or height. `positionParams` settles `w` and `h` from the sizes after a
  decode, a menu board and each Custom field's `set`; the compiled `play.size`
  is `{ sum: { w, h } }`. No `sizes` formula was needed. A setting's `letter`
  may be `""`, written first and bare, and `num` reads a bare number where a
  digit begins it.
- **`tubes` is an ID segment of its own**, as `values` with `letters` is
  not: a column bottom up, an empty slot left out, tubes split by `break`,
  and the colors balanced (each has as many balls as a tube holds, checked
  after the reader has found the end, so a desc too long is refused as that).
  Its `freeValues` bounds are 1 to the domain's most, so the draw's `colors`
  look and the value bounds read it as they read `values`.

Checked against the hand-written Ball Sort: six params strings, three left
out sizes, the sides, and a desc of each shape read and written back, and
five refused descs with the same words (`tubing.test.ts`). The menu's board
names are `4h4e2`, written whole, since a size a board names not is at its
`default` only where the setting has one.

Not built here, and carried: the **per-spare ball bounds** (at most 48 balls
with one empty tube, 30 with three). They are the deal's gate as much as the
params', so 4.4 takes them with the deal, as a bound a number setting states
against another's product; until the flip the hand-written `validateParams`
holds them.

## Ballsort's tubes drawn and carried (task 4.3, 2026-12-09)

`play.draw` has `tubes: ball` and the carry gesture `target: col`, on the
`tubing` fixture. What the draft called new came out as:

- **The draw is the hand-written one, moved.** `tubes-draw.ts` and the
  geometry it shares, `tubes-layout.ts`, are `render.ts`'s palette, symbols,
  glass, rows, flight and lifted run, with the grid's `w` tubes of `h` slots in
  place of `BallsortState`. Its test draws both games' frames (settled, the
  cursor, lifted, dragged, a pour at three moments, the win flash, rings,
  both schemes) and holds the ops equal. The look takes no setting: the
  symbols are the point of it (no hue alone), and a layer from 0 is all it
  asks (`empty` is 0, as `discs`' `hole` is a value it names, since a hole
  may be any).
- **A step's marks are on cells**, as `discs`' are, so the ring of the run and
  of the slots it lands in are two sorts of cells the description's formulas
  give, not the hand-written `RUN`/`TUBE` kinds; where a ring's cells are in
  one tube, a span of them is one ring. 4.5 writes those formulas.
- **`target: col` is a unit in `carry-input.ts`**, not a second input. A press
  names the tube under the pointer; the source cell is the top ball of the
  one legal move from it, and the move is the one from that cell whose `to`
  lies in the tube let go on. The cursor is a tube moved among the rows by
  the arrows, Enter picks up and puts down at it. The hand-written game's
  arrow that moves the cursor with a run lifted is kept, so an arrow names
  no direction of a pour.
- **A drag lifts at once, and hangs once it leaves its tube.** The
  hand-written game lifted on the press and hung the run after a quarter
  tile of travel. The engine's carry lifts on the press (`dragged: true`), and
  the draw shows the run lifted while the pointer is in the source's own tube
  and hanging from it after: a stateless rule, a little more travel before
  the run leaves, and no press point kept in the `Ui`.
- **The hint's drag** aims at the tubes' middles (`tubeCenter`), as the
  hand-written one did. The text is each slot a letter from `a`, a dot for an
  empty one, as Ball Sort writes it.

The per-spare ball bounds stay for 4.4 (the deal's gate).

## Ballsort's deal built (task 4.4, 2026-12-09)

`deal.tubes: ball` (schema, `engine/position/tubes-deal.ts`, `tubesBlock`) is
the shuffle of the draft, named for its board and not `shuffle`, which is a
shuffle by moves already. Each color from 1 has as many balls as a tube is
high, shuffled into the first tubes bottom up, the spare tubes empty, dealt
again while a tube holds one color: the hand-written generator's draws in its
order, so a first-try deal is the same desc on the same seed. The layer is the
position's only one, written by a `tubes` segment.

The per-spare bounds are a number-setting key, `crowded: { with, by, what,
most }`: a full ID's `colors * capacity` is at most `most[spare]` balls, words
of the engine's (`With spare at 1, a board can have at most 48 balls.`), where
the hand-written said "one empty tube". Any game whose count of pieces is
bounded by another setting's value would use it.

**The gate is not here.** The draft said `deal.tubes` is kept where `reaches`
sorts it. It is built without, since the planner is 4.5's; the test holds the
two-spare menu boards (4h4e2, 7h4e2) to the hand-written search on 100 seeds
each, and every one sorts, as the generator's own note says of two spares.
The one-spare board (5h4e1) deals a desc the reader reads and is *not* held to
sorting, which is 4.5's: it wires `reaches` as the deal's keep and times 100
seeds there, the deal's cost being the planner's.

## Ballsort's planner built (task 4.5, 2026-12-09)

`hint.planner.reaches` (schema, `engine/position/reaches.ts`, `reached
Tubes` in `compile-position-hint.ts`, the planner of `hint.ts`): the sweep of
decision 4 as written, on the *compiled* pour. `reaches: pour`, `from`, `to`
and `budget`; the layer comes from the `tubes` draw, and the key is the sorted
columns, so no `unordered` key is needed. 4.1's measure (3.5 times a packed
search) was of a sweep that asked `legal` of every ordered pair of tubes; the
planner takes the compiled `moves` and is 1.5 times: 7 colors 35 ms against 20,
10 colors 96 against 62 (six boards each), so no packed layer of the planner's
own, and the cost of a deal stays under the 100 ms a deal is held to.

The steps' effects are facts and formulas, split by what they read. The
amounts a step says (balls moved, the color beneath, the run beneath) are
formulas of the position before and the move's binders, from a `define`
(`moved(f, t)`); `empties`, `joins` and the ring are formulas. What needs the
line or the other moves is the planner's: `left`, `fills`, `frees` and
`starts` (the line's later moves), `roomiest` (the moves left after each), and
`verdict`/`rival`/`relation` (judging the one rival). The `verdict` has the
words `unsettled` and `only` and no `none`, as a board with no rival says its
pour with no claim.

Held to the hand-written hint on the boards its generator deals, playing the
hint and wandering off it (`reaches.test.ts`): the same pour, the same rung
and the same words at every step, on all nine rungs, and a refusal where the
hand-written refuses; the positions reached and the live ones are the same
counts. Differences from the hand-written game: none found. The tie between
equal pours is by the column taken from and then the one landed in, as there.

The deal's gate is `deal.tubes`' keep, where the hint's planner is `reaches`
(`positionDeal`): a board is dealt again unless a line sorts it, as the
hand-written generator does. The one-spare menu board is held to that.

The `reaching` fixture is `tubing`'s settings and ID with Ballsort's rules,
steps and hint, since `tubing`'s one-ball pour is a different game. Its
dead-end claim is Ballsort's, checked sound as `reaching`.

## Ballsort flipped (task 4.6, 2026-12-09)

Ballsort's directory holds its description, plants and cases; the
`reaching` fixture's rules, steps and hint are its own, with the catalog entry
and the help's callout. Nothing in the engine changed but `COL_SYMBOL`
exported, for the mark-collision ledger. What the flip found:

- **The board turned on its side.** The midend deals a board transposed where
  that fits the window better, and a tubes board's width is its tube count, so
  the first browser walk dealt 4 tubes' worth of desc into a 9-wide board
  ("too long for its board"). `play.noTranspose` is the answer, as for Same
  Game. A fixture never reaches the midend, so no test saw it: `play-smoke`
  did. A game whose sizes are not its grid's sides is exposed the same way.
- **`{{controls}}` is for a game with target verbs.** A carry's controls are
  written in the description.
- **The menu's words**: the board ID is unchanged (`params-stability`'s
  full IDs are the same), but the label is now made by the settings' words:
  `10 colors, 5 balls per tube`, `5 colors, empty tubes: 1`, where it was `10
  colors of 5, 2 empty tubes` and `5 colors, 1 empty tube`. A number's words
  have no plural, which is why `empty tubes: 1`. The default is the first
  board, 7 colors, as before.
- The engine's tests that held the fixtures to the hand-written game
  (`reaches`, `tubes-deal`, `tubes-draw`, `tubing`) now state the properties
  they held it to and snapshot what it drew; the hint's rungs are pinned in
  `ballsort.cases.yaml`, two of them (`either`, `plain`) by hand, since
  hint-guided play never reaches them.
- The dead-end claim `stuck` was checked sound again under Ball Sort's own id.
- **`Game.moveCodec` is gone.** Ball Sort's hand-written module was the one
  game that implemented it (its pour was a move the save wrote another way),
  and `contract-surface` refuses an optional member no game implements. A move
  is saved as the game made it; `ts-engine`'s requirement says so.

## The two judged (task 5.1, 2026-12-09)

By `docs/descriptions.md` § "Judging a family moved onto its description".

1. **Lines.** Pegs removed 1,858 and the engine and describe gained 1,728 net
   (1,878 added, 150 removed; tasks 1.2 to 2.5, tests and JSON excluded).
   Ball Sort removed 1,863 and they gained 1,495 net (1,566 added, 71
   removed; 3.1 to 4.6). The family removed 3,721 and added 3,223: 1.15 to 1,
   short of the two to one the rule asks. Added for the games to come: the
   `reaches` planner, `tubes`, the carry gesture and `shapes`/`finishes`
   serve any game of pieces in containers or hops (a Water Sort variant, a
   Peg Solitaire board, Hi-Q, a Tower of Hanoi), and none is in the
   catalog yet. Nothing in the 3,223 is named for a game.
2. **Concepts.** The carry gesture (a piece from a source to a target, a
   column the target for tubes); `discs`; `shapes` (a board's shape as the
   squares it lacks); the backward deal by move; `finishes` and `reaches`,
   the two searches of a line, with the facts of their steps; `tubes` (a
   column-ID, draw and deal) and sizes that sum; `noTranspose` was already a
   concept. Each could be taken by a game that is neither.
3. **Met.** Counted from the gap lists above: Pegs' listed 3 of its 11
   needs met by earlier flips (the finish search with rival judging, the
   refusal that outlines pegs, and the `moves`/`finish`/`deadEnds` core,
   which was not counted). Ball Sort's draft listed 4 of 11 met, and Pegs'
   flip narrowed it by two more (the carry gesture and its
   `ignoresSecondaryButton`) and by the carry's animation (3.1). The share
   met rose from 3 of 11 to 6 of 11 along the family.
4. **Cost** (`compare-cost --base 8964ab015~1 --quick --times 12`, Ball Sort,
   7 boards): walk 19.3 / 35.8 G instructions (+85%), the same 162 steps;
   deal 6.75 / 12.76 G (+89%). By board, median deal ms: 7h4e2 17 / 32,
   9h4e2 48 / 83 (over 100 ms in 2 of 12 deals, where none was), 10h5e2
   229 / 371 (over 100 ms in 11 of 12 before, and all after). **This is not
   settled**: 4.5 measured the planner at 1.5 times a packed search, and
   the sweep it runs is the cost. It is task 5.2. Pegs, in 3.1: walk -0.3%,
   deal about 14 M instructions.
5. **Steps.** Ball Sort 162 / 162. Pegs 292 / 292, with 20 of the package's
   steps counted as its start.
6. **A born game.** None was born: both were flips, and every capability in
   the family was one a flipped game needed. The first game written new with
   no hand-written one before it is `describe-the-whole-catalog`'s to record.

## The planner's cost settled (task 5.2, 2026-12-09)

Where the 5.1 figures went (10h5e2's last deal, 48k positions): the compiled
`moves` and `play` were about 60% of the sweep, and the rest was its own, a
position's key built a character at a time and sorted as strings (called for
every child, three times as often as there are positions) and a second map
made after the sweep. Fixed in the engine (`engine/position/reaches.ts`,
`hint.ts`, `game.ts`), nothing in a description:

- the key is each column read as a number, sorted, and written as three
  characters of it (a string key where a column is too tall to pack);
- the sweep's parents are linked lists in flat arrays, and the position map
  is the distance's lookup, so no second map;
- **a deal asks `sorts`**, a depth-first search that stops at the first
  finished position, where it asked for the whole sweep;
- **a walk keeps its sweep** per board: a position's distance does not depend
  on where the sweep began, so each later hint is asked of a position the
  first listed, and only a position outside it (an undo past the start)
  sweeps again.

`compare-cost --base 8964ab015~1 --quick --times 12` after: walk 19.3 / 4.9 G
instructions (-74.5%), the same 162 steps; deal 6.75 / 1.52 G (-77.5%); deal
ms median 9h4e2 49 / 0 (over 100 ms in 0 of 12), 10h5e2 237 / 0. The
compiled pour's own cost (`moves` tries every cell for a landing slot per
top) is left: it no longer shows.

## What was not read

Read at task 1.1 (above): the compiler's play, deal and hint checks. Still
unread: the engine side of `finish-search`'s keying (read at 2.4).
