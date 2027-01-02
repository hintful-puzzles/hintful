# Engine catalog

Every shared helper under [`src/engine/`](../src/engine/): when a game
reaches for it, what a game calls from it, a game to read, and the trap if
there is one. An entry is short: the module's header documents it.
An exemplar is in `src/games/` unless it says otherwise. The rules are
the `engine-helpers` spec and the engine specs an entry names.

## What every game does

A game is its description and calls none of these: they are what the engine's
boards and compiler are built from.

1. **Before writing a helper, scan the table below.**
2. **Import a shared thing from the module it lives in.** Do not re-export
   it or restate it beside the call.
3. **Keep a helper only one module uses beside that module.**
4. **When a second caller needs it, promote it** to the engine directory it
   belongs in, in the same change, with its entry and table row here
   (§ "Where a promoted helper lands").
5. **To see who uses a module, ask**:
   `npm run refs -- src/engine/<dir>/<module>.ts <Name>`.

## Sections

| Section |
| --- |
| Sharing a helper |
| – What decides whether something is shared |
| – Measure before proposing an extraction |
| – Where a promoted helper lands |
| – Entries whose order deals the boards |
| `contract/` — the `Game` contract and its vocabulary |
| – `rules.ts` — the board as its description's rules read it |
| – `retry-limit.ts` — a bound on generate-until-it-works |
| – `deal-census.ts` — why a draw was thrown away |
| – `difficulty.ts` — the cross-game difficulty contract |
| – `sections.ts` — contract sections and the draft label |
| – `hint-track.ts` — following a step that asks for several things |
| – `hint-words.ts` — a hint's words bound to its marks |
| – `wording-rules.ts` — what a hint's words may not say |
| – `hint-refusal.ts` — what a hint says when it will not give one |
| – `solve-failure.ts` — what Solve says when it will not solve |
| – `desc-error.ts` — why a game ID will not load |
| – `assert-never.ts` — refusing a move the dispatch has no arm for |
| – `need.ts` — a value that must be there |
| – `kinds.ts` — kinds by key |
| `board/` — a board's structure |
| – `dsf.ts` — union-find |
| – `square-edges.ts` — square-grid edges |
| – `grid/index.ts` — planar-grid geometry (upstream `grid.c`) |
| – `geometry.ts` — cell ↔ pixel |
| – `grid-text.ts` — a grid's plain-text board |
| – `findloop.ts` — loop/bridge finding |
| – `n-times-root-k.ts` — exact `round(n · √k)` |
| – `plane.ts` — points, segments and lines of points |
| – `bucket-queue.ts` — a queue by small whole priorities |
| – `clamp.ts` — a number held to a range |
| – `sorted-multiset.ts` — `tree234`, idiomatically |
| – `polyominoes.ts` — the shapes of a few squares |
| – `shuffle.ts` — Fisher–Yates |
| – `candidate-bits.ts` — one candidate encoding, range-checked |
| – `space/` — a board's squares and what lies between them |
| – `symmetry.ts` — the symmetries a pattern keeps, and their orbits |
| `input/` — pointer, keyboard and keypad |
| – `target-verb.ts` — aim at a target, apply a verb |
| – `loss-count.ts` — how many times the player has lost |
| – `hint-gesture.ts` — how the pointer makes a hint step |
| – `pointer.ts` — button codes and cursor helpers |
| – `ui-slot.ts` — one input's part of a `Ui` |
| – `octants.ts` — the way of eight a drag points |
| – `dot-cursor.ts` — a cursor on a tiling's dots |
| – `nearest-step.ts` — a cursor among targets that lie anywhere |
| – `key-map.ts` — what the keyboard sends |
| – `key-labels.ts` — on-screen keypad builders |
| `game-id/` — descs and params |
| – `segments.ts` — a desc written and read by segments |
| – `obfuscate.ts` — solution masking in descs |
| – `fixed-field.ts` — a params field that allows one value |
| – `wall-runs.ts` — a region layout as a run-length wall list |
| – `block-structure.ts` — a partition as upstream Keen's block structure |
| – `dot-runs.ts` — blanks and dots of two kinds |
| – `desc-alphabet.ts` — one character per small number |
| – `desc-reader.ts` — the cursor a desc parser drives |
| – `bitmap.ts` — a bitmap in a game ID |
| – `decimal.ts` — decimal digits in a game ID |
| – `params-codec.ts` — the declared params codec |
| – `settings/` — the settings a described game's params give |
| – `params.ts` — param-string decoding + config helpers |
| – `param-label.ts` — the one label of a params set |
| – `preset-grid.ts` — the preset menu, built from a game's boards |
| – `board-menu.ts` — the menu a description states |
| – `ruleset.ts` — the puzzles a game plays on one board |
| – `only.ts` — what one setting leaves of the others |
| – `config-narrowing.ts` — what a form offers of a narrowed field |
| – `modifier.ts` — the settings that change one rule |
| – `param-help.ts` — the generated Parameters section |
| `render/` — drawing, the tile cache and the hint's marks |
| – `live-errors.ts` — the live error marks |
| – `piece.ts` — a piece on its cell |
| – `pieces/` — the painters a description names |
| – `raised.ts` — a value drawn as a block that leans into its neighbors |
| – `region-walls.ts` — the heavy walls round dealt regions |
| – `ring.ts` — the round ring |
| – `pivot-ring.ts` — a turning block's pivot, ringed with its arrow |
| – `hint-mark.ts` — the ring and the outline |
| – `symbols.ts` — a symbol for each color that means nothing |
| – `hatch.ts` — the stripes on the line a step names |
| – `tile-cache.ts` — the tile cache and its miss test |
| – `overlay-sidecar.ts` — the overlay diff-key rule as a type |
| – `draw.ts` — shared drawing primitives |
| – `shifted.ts` — a drawing moved down the canvas |
| – `drawing-rules.ts` — what a drawing accepts |
| – `call-log.ts` — what two frames draw differently |
| – `win-wave.ts` — the win flash |
| – `easing.ts` — the curve a move animates along |
| – `motion.ts` — a motion that starts from what the screen shows |
| – `pencil-indicator.ts` — the pencil-mode indicator |
| `mechanics/` — the mechanics several games share |
| – `border-grid.ts` — the half-grid edge geometry |
| – `wires.ts` — the Net/Netslide wire model |
| `generate/` — random partitions, tilings and placements |
| – `divvy.ts` — random equal-omino partition |
| – `redivide.ts` — divide a few regions of a partition again |
| – `islands.ts` — islands grown with their joins |
| – `rectangles.ts` — random tiling by rectangles |
| – `trail.ts` — one path of straight steps through every square |
| – `symmetric.ts` — parts symmetric about their centers |
| – `pentomino-division.ts` — a grid divided into pentominoes |
| – `cut-division.ts` — a division cut to a jagged board, each shape once |
| – `gapped-loop.ts` — one loop that leaves a share of the squares out |
| – `unlike-areas.ts` — regions unlike their neighbors |
| – `divide.ts` — regions of unequal size |
| – `mend-division.ts` — mend a division until it has one answer |
| – `laydomino.ts` — random domino tiling |
| – `symmetric-blacks.ts` — symmetric black-square placement |
| – `paths.ts` — random paths through a grid |
| – `rim-walk.ts` — a path from one side of a board to another |
| – `loopgen.ts` — random loop generation |
| – `wire-network.ts` — rewiring and scrambling wire tiles |
| – `bands.ts` — convex bands round pegs, one on another |
| – `patch.ts` — which patch of a tiling a deal is given |
| – `word-list/` — English words to deal and to accept |
| – `region-fill.ts` — a fill for each region of a division |
| `solve/` — the deduction ladder and what compiled descriptions run on |
| – `square-tiling.ts` — a square grid as a tiling |
| – `latin.ts` — the Latin library *and* the Latin-square generator |
| – `cell-marks.ts` — the marks a compiled technique reads |
| – `ladder-runtime.ts` — what a compiled ladder runs on |
| – `ladder-walk.ts` — a hint's walk over a compiled ladder |
| – `spelled.ts` — a clue read off a board's letters |
| – `described-rules.ts` — `Game.rules` from the compiled description |
| – `deduction-fixpoint.ts` — the shared technique ladder |
| – `step-budget.ts` — the fixpoint non-termination guard |
| – `hint-finishes.ts` — whether deduction finishes a board |
| – `answer-search.ts` — a deductive game's Unreasonable tier |
| – `fact-graph.ts` — what a fact rests on |
| – `deduction-record.ts` — the recorded-firing shape |
| – `wing.ts` — the XY- and XYZ-wing |
| – `hint-frontier.ts` — which available firing a plan takes next |
| `hint/` — the planners, judges and sentences of a hint |
| – `hint-plan.ts` — the plan-accumulation loop |
| – `serving.ts`, `arranging.ts` — a plan's firings |
| – `move-judge.ts` — whether the player's last move followed from the board |
| – `apart-by-position.ts` — two things of one name, told apart |
| – `rival-judging.ts` — what a searched move's rivals let it say |
| – `best-by.ts` — the best of equal moves, and whether it is best alone |
| – `stated.ts` — a step's words as its description states them |
| – `callouts.ts` — the parts pointed out on a solved example |
| – `hint-reference.ts` — whether a reference names its mark |
| `fill/` — the board of a fill game, laid out from its description |
| – `line-drawing.ts` — drawn lines |
| – `note-taking-cell.ts` — the shared highlight-and-type mechanic |
| – `described-hint.ts` — what a hint reads off a firing |
| – `described-firing-hint.ts` — a described game's hint, a step a firing |
| – `tie-steps.ts` — where a hint places the ties its steps cite |
| – `glance.ts` — marks a board shows at a glance, and asking for a deeper one |
| – `carried.ts` — the lines a step draws because the rules carry them on |
| – `described-rules-out.ts` — `Game.rulesOut` from the description |
| – `candidate-hint.ts` — candidate-elimination plan plumbing |
| – `entry-mistakes.ts` — Check & Save for one value or a set of marks per cell |
| – `candidate-plan.ts` — the candidate-elimination plan and its walk |
| – `candidate-judge.ts` — a notes game's last move, judged by its plan |
| – `latin-hint.ts` — regions and the reasons of a single |
| – `latin-notes.ts` — a Latin ladder run on the player's notes |
| – `hint-text.ts` — the sentences several games share |
| – `pencil-prefs.ts` — shared pencil `GamePref` declarations |
| `position/` — the board of a planning game, from its description |
| – `position-runtime.ts` — what a planning game's compiled rules give |
| – `named-move.ts` — a move made and read by its binders' names |
| – `search-outcome.ts` — what a budgeted search for a line established |
| – `finish-search.ts` — the depth-first search that finds a line or proves none |
| – `slide-planner.ts` — sliding-permutation search |
| – `position-store.ts` — the positions a breadth-first search reached |
| – `permutation-planner.ts` — a staged plan over any permutation moves |
| `midend/` — what drives a game |
| – `ui-snapshot.ts` — a `Ui` kept to be put back |
| – `same-value.ts` — whether two values hold the same thing |
| – `completion-status.ts` — the status bar's completion words |
| – `status-line.ts` — the status bar's moves, target and parts |
| – `rules-out.ts` — the key and help words of `Game.rulesOut`'s preference |
| Libraries: `color/`, `random/` and `points/` |
| – `color/` — the palette |
| – `random/` — the seeded RNG |
| – `points/` — points at exact coordinates, and lines between them |
| Testing harness |

## Sharing a helper

Read this part before you write, extract or promote a helper, and check the
catalog before writing a union-find, a sorted collection, a loop finder or a
random partition.

**A module lives by its vocabulary, whatever the count of its users (owner,
2026-12-31).** One that speaks a family's (`fill/`'s moves and marks,
`position/`'s layers and moves) lives in that family. One that speaks only the
engine's (a board's geometry, a graph, a random division) lives below both,
with one user or many: that is where the next game finds it. A helper only one
module uses stays beside that module, and is promoted when a second needs it.

### What decides whether something is shared

Read it when two capabilities or both families hold the same code. A shared helper is right when
the thing shared is a fact. A module owning a
mechanic is right when the thing shared is a shape. Two copies stay apart
only when you can say what one would legitimately want to do differently.

- **The test is "would a change here have to happen in every copy at
  once?"**, not "is this the same text". The headers of `border-grid.ts`
  and `note-taking-cell.ts` apply it.
- **Split the fact from the answers beside it.** Which button codes are
  digits is one fact (`digitOf` in `pointer.ts`), and which characters are
  digits in a game ID is another (`decimal.ts`). The bound a game puts on a
  digit, and whether `0` clears or means ten, stay beside each call.
- **"It would touch a lot of files" measures how much an extraction is
  worth.** It is never an argument against one.

### Measure before proposing an extraction

When a duplication tool reports a clone, read what it counted. It counts
text, and three different things look the same to it:

- **The `Game` object literal and the import blocks.** Every game implements
  one interface and imports the same helpers, so two files with the same
  members in the same order are the contract. It is never the finding, and
  it is usually the largest "clone" between two games.
- **Real duplication of a shared mechanic**, which is what an engine module
  is extracted from.
- **Parallel but independent logic**, which stays where it is.

### Where a promoted helper lands

Put a promoted helper in the directory of what it is for: each section
below is one, and its entry goes in that section. Nothing sits at the top of
`src/engine/`. A module that moves is moved with `scripts/move-modules.mjs`,
which repoints whatever names it.

- **The directories are layered.** `src/engine/testing/engine-directories.ts`
  lists them bottom to top, and a module imports at run time only from its
  own directory or one below it (`scripts/checks/module-layering.ts`); a type-only
  import goes anywhere, except out of `contract/`, which imports from no other
  directory: a type the contract names is defined there. When the helper's purpose fits a directory its
  runtime imports would reach above, the imports decide, as they put
  `retry-limit.ts` in `contract/` because `board/grid/` reads it.
- **A directory inside a concern is one helper made of parts**, cataloged by
  the directory, as `board/grid/` and `generate/word-list/` are. Ask whether a
  reader looking for a part would know to look there without being told.
- **A new top-level directory is declared** in `engine-directories.ts`, with
  its place and its kind, or the layering guard fails.
- **`complexity/useLiteralKeys` is off in `biome.json` on purpose**: it
  inverts tsconfig's `noPropertyAccessFromIndexSignature`, under which
  bracket access marks a key as dynamic. When adding a lint rule, check that
  it does not invert a compiler flag.

### Entries whose order deals the boards

Where an entry says *its order deals the boards*, the helper's draw order,
comparator or emission order shows in generated descs. Changing it is
allowed, and moves which board a seed deals, so it is no pure refactor
([`testing.md`](./testing.md) § "When the boards a seed deals move").

## `contract/` — the `Game` contract and its vocabulary

Read this part when you implement a `Game` member, or name what one
returns or refuses. What every game imports from here:

- `game.ts`: the `Game` contract ([`mechanics.md`](./mechanics.md)).
- `types.ts`: the shared vocabulary (`Color`, `Point`, `Rect`, config
  descriptions, change notifications).
- `catalog-map.ts`: the home screen's map as the compiler lays it out
  (`src/describe/catalog/map.ts`), which the app draws as it is.
- `catalog.ts`: the shapes of a description's `catalog:` entry, a game's
  own or one that lists it as another's ruleset, and the families.
- `color-word.ts`: the word a hint says for a color, in each scheme.
- `played.ts`: what was played on a board as a save holds it, in layers
  ([`mechanics.md`](./mechanics.md) § "What a save holds of a board").
- `target-verbs.ts`: the shape of a game's targets and verbs, which
  `hint.play` names; `input/target-verb.ts` acts on it.

### `rules.ts` — the board as its description's rules read it

`RulesOf`, the shape of `Game.rules`: the board's values as the
description reads them, and where they break its rules
([`rendering.md`](./rendering.md) § "Live errors are the rules'").

### `retry-limit.ts` — a bound on generate-until-it-works

`retryLimit(label)` is the guard a "generate until it works" loop calls
once a pass, and `RetryLimitExceeded` what it throws when spent. Where it
goes, what it is passed and what the `retry-bound` rule holds are
[`solver-and-generator.md`](./solver-and-generator.md) § "Every retry loop
is bounded".

### `deal-census.ts` — why a draw was thrown away

**Name the stage where a draw is thrown away** with `return
drawRejected("<game>: <why>")`, which says it to whoever listens (a census,
`testing/deal-census.ts`) and returns `null`. Add no counter or debug export of your own: the guards'
tries, `divide.ts`'s refusals and each mend's
end are counted already, and `npm run deal-walk` prints them for a named
cell ([`solver-and-generator.md`](./solver-and-generator.md) § "Bound a
generator by its tail, not its median"). Where no census is taken, as in
the app, a count costs one test of a `null`. Exemplar:
`engine/fill/grow.ts`.

### `difficulty.ts` — the cross-game difficulty contract

Reach for it in any tiered game. Declaring: [`mechanics.md`](./mechanics.md);
grading: [`solver-and-generator.md`](./solver-and-generator.md).

- **`difficultyItem`** is the Custom dialog's difficulty field; declare it
  and write no field of your own. `tierOf`, `withTier` and `tierNameOf`
  read it.
- **`DifficultyContract`** is a solve-at-cap verdict
  ([`solver-and-generator.md`](./solver-and-generator.md) § "The difficulty
  contract").
- **`permitsSearch`** asks whether the params request `Unreasonable`. Use
  it and do not compare tier names yourself.
- **`noSuchTier(what, tier)`** is the sentence `validateParams` returns for
  a size none of whose boards needs the tier
  ([`solver-and-generator.md`](./solver-and-generator.md) § "A size that
  cannot carry a tier"). A tier that is only rare or slow is dealt, with
  nothing written: the deal's deadline answers it
  ([`solver-and-generator.md`](./solver-and-generator.md) § "A Custom size is
  not refused for its wait").
- A game never calls `dealGaveUp`, nor `generate` and `dealBoard` in
  [`deal.ts`](../src/engine/midend/deal.ts): they are the midend's and the deal
  worker's.

### `sections.ts` — contract sections and the draft label

Read it when your game leaves out a contract section.
`sectionState(game, section)` reads whether `hint`, `mistakes.find` or
`transposeParams` is implemented, not applicable (with the reason from
`Game.notApplicable`) or absent, a hint being absent when it is `DRAFT_HINT`. `SQUARE_GRID` is the shared
`transposeParams` reason of a game whose grid has one side. `draftSections`
and `notApplicableMarkdown` build the home screen's "Draft" label and the
help's "Not in this game" section. **A guard that would excuse a game for
lacking a section reads `sectionState`** and keeps no ledger. See
[`mechanics.md`](./mechanics.md) § "Contract sections, and what makes a
draft".

### `hint-track.ts` — following a step that asks for several things

`trackTargets` is the `hint.keepTrack` verdict for a step that decides
several squares or edges, and the targets left. `changedCells` is the diff
for a board with one value per cell. What the verdict and the shrinking owe:
[`hints-marks.md`](./hints-marks.md) § "Group one firing into one step".

### `hint-words.ts` — a hint's words bound to its marks

Write every step's words through it.

- **The three mark roles** are ring (what the step decides), outline (what
  it reasons from) and stripes (the line or region whose contents it reasons
  from). The
  element kinds a mark is drawn on are `CELL`, `SQUARE` (a cell by its index),
  `NOTE` and a mechanic's own, such as `EDGE`.
- **`phrase` composes a `Narration`** from literal words and `mark.this`,
  `mark.the`, `mark.paren` and `mark.as` references. A literal that says
  "this", "these" or a role's adjective throws. A color's `ColorWord`
  (`contract/color-word.ts`) is a part too, so `text` is the light scheme's
  words and `textIn("dark")` the dark's. `listOf` lists words or narrations,
  as `joinWith` and `joinOr` list strings. A reference's words are `Words`,
  a string or a narration of words alone, so a color word may sit inside a
  reference ("the struck pinks", maroons on a dark board): build them with
  `wordsOf`, `joinWords` and `mapWord` (a plural or an article in each
  scheme).
- **A step's words are a `Sentence`**, made only by `sentence(said)`, by
  `so({ look, move })`, or by `unshaped(words, kind)` for a declared
  exception. `mark.move(words)` rings the step's own move (`MOVE`). See
  [`hints.md`](./hints.md) § "A sentence has parts".
- **`stepMarks(step)` is what the renderer paints from**, and
  `testing/hint-binding.ts` holds the rendered frame to the words.
  `legendMarkdown` is the help's list of marks. See
  [`hints.md`](./hints.md) § "Bind the words to the marks".

### `wording-rules.ts` — what a hint's words may not say

The one copy of the rules a sentence's words are held to: the length limit,
the role adjectives, place words outside a reference and the retired
phrases. `hint-words.ts` throws on them as it renders, and the describe
compiler checks every wording against them before any board speaks it. It
imports nothing, so `npm run describe` runs it under Node's type stripping.
See [`descriptions.md`](./descriptions.md) § "What the compiler checks of a
wording".

### `hint-refusal.ts` — what a hint says when it will not give one

Return one of its constants from a refusing `hint`: `HintResult`'s error is
`HintRefusal`, the union of their literal types, so one situation says one
thing in every game. `markedDeadEnd(phrase…)`
makes a dead end only one puzzle has, and `isDeadEnd` reads whether a
refusal is one. Which refusal a game says, and when the midend says one
first: [`hints.md`](./hints.md) § "Refusal wording comes from one module".

### `solve-failure.ts` — what Solve says when it will not solve

Return one of its constants from a failing `solve`: `SolveResult`'s error
is `SolveFailure`, the union of their literal types. **Pick by what the
solver established.**

- `NO_SOLUTION` and `MULTIPLE_SOLUTIONS` only from a verdict that proves
  them.
- `PUZZLE_NOT_REASONABLE` (from `hint-refusal.ts`) wherever a failed search
  could mean either.
- `NO_SOLUTION_FROM_HERE` for a game whose moves can lose; a hint refusing
  on the same fact says the same constant.
- Do not check for a finished board: the midend refuses Solve with
  `ALREADY_SOLVED` before asking. A game checks only where its status would
  not call a finished board solved.

### `desc-error.ts` — why a game ID will not load

`DescParse`, `descValue` and `loadDesc` are the one reading of a desc
([`mechanics.md`](./mechanics.md) § "Read a desc once"); `validateDesc` and
`loadVerdict` are verdicts of it. Exemplar: `src/engine/position/board.ts`.

- **A parse fails with a `DescError`**, a branded string only this module
  makes; its `DESC_*` constants and `desc…` builders are the kinds. A helper on the desc path returns
  `DescError | null` too. A
  scanner reports what it read and never words a refusal; its caller picks
  the kind.
- **`puzzleDescError(sentence)` is for the puzzle's own rules**, not the
  description's shape: one sentence about "this game ID".
  The `desc-sentences` rule fails a sentence two games pass: that is a kind the
  module lacks, so add it here.
- **`loadDesc` also asks the game about the board it built**: how many
  answers it has, and whether the game's own solver solves it. What a game
  owes each is [`solver-and-generator.md`](./solver-and-generator.md) §
  "One answer, even when it is hidden" and `solver-and-generator.md` § "No
  option switches the generator's checks off".

### `assert-never.ts` — refusing a move the dispatch has no arm for

`assertNever` ends a discriminated dispatch, and `rejectMove` refuses a
move type with no union to narrow ([`mechanics.md`](./mechanics.md) § "A
move you do not recognize is refused, never guessed").

### `need.ts` — a value that must be there

`need(value, what)` and `needAt(map, key, what)` are for a value the code
knows is there and its type cannot say: a key just put in a map, a clue kind
the compiler holds to be declared. A cast that takes off `undefined` hands it
on to fail in another file. First ask whether the type can say it, as a mode's
`claims` says its key is there (`fill/mode-keys.ts`), or whether the loop can
be written so that the question does not come up:
`for (let x = stack.pop(); x !== undefined; x = stack.pop())`.

Where it may be missing, ask in a way whose answer is a type. `entryOf(table,
name)` (`entry-of.ts`) reads a table by a word a description or a link gives,
which may be none of its keys. In `src/language/shapes.ts`, `isRecord(v)` and `isList(v)`
ask what a parsed value is, and `isList` also parts a `readonly` list from a map, which
`Array.isArray` does not. Each answers in the type; the test written out
(`name in TABLE`, `typeof v === "object"`) leaves the next line to cast.

### `kinds.ts` — kinds by key

Reach for it where a description's entry is told by the key it holds and a
table has a record for each. `read` hands the key and the entry on as a pair, so
a record called with another kind's entry does not compile and the lookup needs
no cast. `kindsByOneKey` is for entries that hold one key of the table each;
`kindsByFirstKey` for those that may hold another kind's too, which makes the
table's order part of what it says. Exemplar: `position/drawings/registry.ts`.

## `board/` — a board's structure

Read this part when you need connectivity or a board's geometry, or port a
`tree234` or a shuffle. A loop over every r-subset of n is a technique's
`T in subsets(S) where |T| = r`
([`descriptions.md`](./descriptions.md) § "What a technique compiles to").

### `dsf.ts` — union-find

Reach for `Dsf` for any partition or connectivity question. Exemplar:
`engine/fill/divide.ts`. Where a description must know whether two edges have
the same or the opposite value, it states the relation and the runtime keeps
it (`EdgeRelation` in `describe-runtime/marks.ts`).

- **An upstream loop that uses the canonical root as an index bound**, and
  not as an identity to compare, decides by which members it skips which
  boards a solver-gated generator emits: its order deals the boards. `Dsf`
  keeps `dsf.c`'s tie-break.

### `square-edges.ts` — square-grid edges

Reach for it before writing a direction, a `DX`, or "the edge between these
two squares". A direction is `RIGHT`, `UP`, `LEFT` or `DOWN`, and `1 << d` is
upstream's `R`/`U`/`L`/`D` bit, so a mask of a square's sides (Net's wires,
Pearl's lines, Tracks' rails) uses the module's mask algebra as it is.
`squareEdges(w, h)` numbers a board's edges once: **store a mark per edge
by that number, never on both squares**, which is how two copies come to
disagree. `edgeAt` and `pointAtEdge` are the press side of it, given the
tile and border, with a still middle a game can turn off. `pieceThrough`
walks the piece of line a square is on. Exemplars:
`src/engine/fill/trace/input.ts`, `src/engine/fill/numbered.ts`.

**A game whose stored bits are in another order keeps its own index**,
named by the bit each direction is saved in, and maps to the module's at
the pointer: `border-grid.ts`'s `SQUARE_DIRS`. Changing a stored order is a
save format change.

### `grid/index.ts` — planar-grid geometry (upstream `grid.c`)

Reach for it when the board is a tiling, not a square grid: `Grid`,
`GridFace`, `GridEdge` and `GridDot` with full incidence, every tiling under
`tilings/`, and the sizing, params, geometry, trim and desc helpers. **Import the
barrel, not the parts.** Exemplar: `fill/tessellation.ts`.

`gridNewDesc` is the only function that consumes randomness; `gridNew` is a
pure function of `(type, width, height, desc)`. A new tiling follows four
rules:

- **Integer arithmetic only.** Dots are deduplicated by exact coordinate
  equality, so a fraction splits a shared corner into two dots. Use
  `Math.trunc` where the reference divided integers.
- **Normalize negative zero once, where exact arithmetic becomes pixels.**
  A negative factor times a zero index is `-0`, so expect it wherever a
  basis vector is signed. It passes `===` and fails `Object.is`, and a
  structural comparison with it.
- **Emission order is in every Loopy game ID.** Face, edge and dot indices
  come from first encounter, and a Loopy desc lists a clue per face in face
  order, so a renumbering opens every shared link on another board. Verify
  with `grid-numbering.test.ts` and `grid-aperiodic-numbering.test.ts`, never
  by eye.
- **A random draw is an observable side effect.** The aperiodic tilings
  draw even when the candidate list has one entry; skipping that draw deals
  a different, plausible tiling and nothing fails. Which patch a seed deals
  is free to change, but not what a dealt patch's desc builds.

### `geometry.ts` — cell ↔ pixel

Start `interpretMove` here, to turn a pointer position into a cell: `coord`
and `fromCoord` map between cells and pixels, with the game's border passed
in. `fromCoord` floors, which is right for a pixel in the border.

**Read a press and its release with one function.** A floor or truncation
of a division by the tile size outside this module is a call to `fromCoord`
or an entry in the ledger of the `coord-conversion` rule, and the site says what
it does that the helper would not.

### `grid-text.ts` — a grid's plain-text board

Write `textFormat` with it: the game gives each place's text, and the walk
writes the rows, the lines between them and the newlines. `gridText` for
cells in rows, joined by edges or with clues on them
(`engine/fill/hubs/draw.ts`); `boxedGridText` for a rim round every cell
(`engine/fill/text-format.ts`). A clue row above or below is the game's own line.

**A game whose text is not a walk over its places keeps its own and says
why** at its `textFormat`, as Bricks and Dominosa do.

### `findloop.ts` — loop/bridge finding

Reach for it to highlight loop errors as the player plays: it finds a
graph's bridges, and an edge that is not a bridge is on a loop. A neighbor
reported twice is two edges, which are a loop of two. Exemplar:
`mechanics/wire-loops.ts`.

### `n-times-root-k.ts` — exact `round(n · √k)`

Use it where an aperiodic tiling's exact irrational arithmetic becomes
integer pixels. **Do not substitute `Math.round(n * Math.sqrt(k))`**: a
disagreement of one unit splits a shared corner into two dots.

### `plane.ts` — points, segments and lines of points

Use it for any question about where things lie in the plane: which side of a
line a point is on, whether two segments cross or touch, how far a point is
from a segment or a line of points, a point some way along a line by length,
and the points a pointer passed between two events. `points/points.ts` asks
the same of exact fractions, where rounding would decide a puzzle.

### `bucket-queue.ts` — a queue by small whole priorities

Use it for a best-first search, whose priorities are small whole numbers. The
newest of equals comes first. Exemplar: `bestFirst` in `slide-planner.ts`.

### `clamp.ts` — a number held to a range

Use it wherever a value is held between two bounds: a cursor kept inside the
grid, a stroke width scaled from the tile size. The value comes first.

### `sorted-multiset.ts` — `tree234`, idiomatically

Reach for `SortedMultiset` where upstream uses a `tree234` as a sorted set;
the methods' comments name the upstream calls they replace. Exemplar:
`engine/mechanics/wires.ts`.

- **Port the comparator exactly.** `removeAt(randomUpto(set.size))` indexes
  the sorted order, so the comparator's order deals the boards.
- **Count the roles first.** A `newtree234(NULL)`, or a comparator whose
  ordering the algorithm never reads back, is not a sorted collection: one
  that only deduplicates is a keyed set, and a null-comparator FIFO is a
  plain array, as upstream's two in `slide.c` are.
- **A `tree234` used as a worklist is a plain queue** when drain order
  cannot affect the result, as in a flood fill. Check before reproducing it.
- **Profile a key encoding before keeping it.** A string key built per
  candidate can dominate generation; a hash bucketed to an exact comparison
  keeps the semantics
  ([`journey-search.ts`](../src/engine/position/journey-search.ts)).

### `polyominoes.ts` — the shapes of a few squares

Reach for it wherever a board, a picture or a deal needs the shapes of four
squares (`tetrominoes.ts`) or five (`pentominoes.ts`): every way each lies, and
which one some cells are. A formula reads them as `tetromino(x)` and
`tetrominoes_in(S)`, `pentomino(S)` and `pentominoes(c, n)`. `shape-figures.ts`
draws them in a help page, where it writes `{{tetrominoes}}` or
`{{pentominoes}}`.

### `shuffle.ts` — Fisher–Yates

`shuffle` for a random order in a generator. Its order deals the boards
wherever the shuffled order feeds a desc.
Exemplar: `fill/deal/every-set.ts`.

### `candidate-bits.ts` — one candidate encoding, range-checked

Reach for it when you hold candidates as a bit mask. Value `n` is bit `n`
(`valueBit`).
It throws on a value out of range, where a bare shift counts mod 32 and
lands on another value's bit. **Take a game's size limit from
`MAX_CANDIDATE_VALUE`** and write no number beside it.

### `space/` — a board's squares and what lies between them

The `GridSpace` every compiled rule and technique reads: the cells, edges,
points and regions of one board, each by its index, with who borders whom.
`space.ts` builds it, and `space-kept.ts` is what a run keeps on it. How a
description names its elements is [`descriptions.md`](./descriptions.md).

### `symmetry.ts` — the symmetries a pattern keeps, and their orbits

Reach for `Symmetry` when a pattern is to look the same turned or
reflected: each is named by what it keeps, never by an upstream game's
number, since those differ (`SET_BLACKS_SYMM` maps the names to
`set_blacks`'). `orbitOf(s, w, h, c)` is the squares one goes to.
Exemplar: `engine/fill/deal/hide.ts` (a symmetric hide, `deal.symmetric`).

## `input/` — pointer, keyboard and keypad

Read this part when you write `interpretMove` or the keypad. How to write
input is [`input.md`](./input.md). `touch-help.ts` is the sentence opening
every help page's Controls, said from `input.ignoresSecondaryButton` and
`input.requestKeys`; the renderer places `{{touch}}` and the help build fills it
([`help-pages.md`](./help-pages.md) § "A page stands alone for a newcomer").

### `target-verb.ts` — aim at a target, apply a verb

Reach for it in any game whose buttons each do one thing to what they land
on, the click half of a drag game included. The game declares a geometry
and a verb per button, each returning the game's own `Move`.
`interpretTargetVerbs` owns the parking, the reveal-first select, Enter and
Space, and `controlsMarkdown` writes the help's Controls paragraph from the
same declaration. A game with no input beyond its verbs spreads
`playedByTargetVerbs(targetVerbs)` and writes no `interpretMove`. `squareGrid` is the common geometry; `letterKey`,
`digitKey` and `ERASE_KEYS` the common keys; `rulingOut` declares a right
button that marks a target as holding nothing. A drag game's own arms call
`pressTarget` and `buttonVerb`; a hint's click steps come from `verbClicks`
(`hints.md` § "Every step is a gesture"). `target-verb.test.ts` holds a
declaring game's keys to its buttons. Adopting it: [`input.md`](./input.md)
§ "Targets and verbs".

### `loss-count.ts` — how many times the player has lost

Reach for it in a game whose lost board is undone and played on. The count
is the `Ui`'s `deaths`, so Undo and Redo leave it alone, and `lossCodec` is
the `uiCodec` of a `Ui` that saves nothing else. A planning game has it from
its description (`play.losses`).

### `hint-gesture.ts` — how the pointer makes a hint step

A hinted game names a step's targets (`hint.play.targets`), which `hintGesture`
in `target-verb.ts` clicks through its verbs, or writes `hint.play.gesture`,
returning `PointerAction`s built with `click`, `drag` or `key`. The midend
plays a step by sending the
gesture through `interpretMove` and judging the result with
`hint.keepTrack`; it never applies the step's move. A `key` must be one the
game's keypad offers, the Marks key, or mark-all (`markAllPress`). See
[`hints.md`](./hints.md) § "Every step is a gesture".

### `pointer.ts` — button codes and cursor helpers

Every button, key and cursor fact. How a game uses them, and the guards
that hold it to them, are [`input.md`](./input.md) § "Button codes and a
key held with Shift", `input.md` § "The numeric keypad never arrives" and
`input.md` § "Keyboard cursors". Exemplar: `src/engine/position/input.ts`.

- **Buttons and keys**: the button constants, `stripModifiers(button)`,
  `isEraseKey`, `isCancelKey` and the `BACKSPACE`, `DELETE` and `ESCAPE`
  codes.
- **Digits**: `digitOf(button)` and `numpadDirection(button)`.
- **`shearedHexStep(step, y, h)`** is a square-grid step on a hexagonal
  board held as a sheared grid.
- **The cursor**: `GridCursor`, `newCursor`, `moveCursor`, `showCursor`,
  `hideCursor`, and for a traversal of the game's own `isCursorMove`,
  `cursorDelta` and `gridCursorMove`.

### `ui-slot.ts` — one input's part of a `Ui`

What one input keeps between presses is in its own slot of the `Ui`, which only
the slot it exports reads: a fill mode's by `fill/slot.ts`, a gesture's by
`position/slot.ts`. A field goes in the family's `Ui` type only where the
framework itself reads it. A drawing reads a slot with `peek`, since its board
may be played by another gesture.

### `octants.ts` — the way of eight a drag points

Reach for it where a gesture aims one of eight ways on a square grid:
`octantOf(dx, dy)` is the direction an offset points in and `OCTANTS` its
step. What counts as too near to aim is the caller's. Exemplars:
`position/aim-input.ts`, `fill/hubs/input.ts`.

### `dot-cursor.ts` — a cursor on a tiling's dots

Reach for it where the targets are a grid's edges, which no row or column
reaches: `walkEdge` steps to the next dot, `nextEdgeFor` aims without moving
([`input.md`](./input.md) § "Giving a geometric game a keyboard").

### `nearest-step.ts` — a cursor among targets that lie anywhere

Reach for it where each target shows at a point of its own, in no rows or
columns (Mikado's sticks, a board of bands' lines): `stepToNearest` takes the
points and moves a `GridCursor` whose `x` is a target's index.

### `key-map.ts` — what the keyboard sends

`puzzleKeyMap`: each named key the view maps to a button code, read by the
view and by `emittable-keys.test.ts`, which fails a game testing a code
neither this map nor the game's own keypad sends. A game reads none of it:
test the named button from `pointer.ts`.

### `key-labels.ts` — on-screen keypad builders

Build `input.requestKeys` from these and do not spell digit codes in a game;
The `digit-restatements` rule allows one statement of them in the tree, and it is here.

- `digitKeyCode(value)`, the code a value's key sends, and `clearKey`.
- `valueKeys(values)`, the keypad of the values a selected target takes, and
  `typedKeyValue`, the value a key types ([`input.md`](./input.md) § "A target
  that takes one of several values"). The fill engine offers it by itself.
- `letterKeyboard()`: the alphabet in QWERTY rows (`KeyLabel.row`), for a
  game that types words.
- **`pencilModeKey`** is the Marks key the midend appends
  ([`input.md`](./input.md) § "The on-screen keypad"); `takesNotes` is the
  one definition of the games it goes to, read from `Game.atHand`.

## `game-id/` — descs and params

Read this part when you write a desc, a params string or the Custom dialog.

### `segments.ts` — a desc written and read by segments

Reach for it where a family of games takes its desc's grammar from the
description's `id:`. A `SegmentKind` writes and reads one entry's part of the
desc, and `segmentCodec` runs a family's registered kinds in the order the
entries are listed. A new segment is a module of the family's `segments/` and
a line of the registry in its `desc.ts`. The two families register their own
kinds, since what a kind reads into differs: clues in `fill/`, layers in
`position/`. Exemplar: `position/segments/at.ts`.

### `obfuscate.ts` — solution masking in descs

Reach for it when a desc carries the answer: a reversible masking, with
`bin2hex` and `hex2bin`, so a shared game ID does not spell the answer out.
Exemplar: `engine/fill/segments/held.ts`.

### `fixed-field.ts` — a params field that allows one value

Reach for it to ask whether a `paramConfig` field offers a choice.
`isFixedField(item)` is true where its bounds allow one value: the Custom
dialog leaves it out and the preset menu's shape guard does not count it as
a size. Exemplar: Subsets' width, height and letters, each bounded to 4.

### `wall-runs.ts` — a region layout as a run-length wall list

Reach for it for a desc that ships a region partition as walls.
`encodeRegionWalls(regions, w, h)` and `readRegionWalls(r, regions, w, h)`
write and read the walls half of a `walls,clues` desc. The reader takes a
`DescReader`, so it composes with the clue half, and it refuses a run past
the last border. `gapLetters(n)` is the letter run of the clue half.
Exemplar: `fill/segments/walls.ts`, a described ID's `walls` segment.

### `block-structure.ts` — a partition as upstream Keen's block structure

Reach for it for a desc that ships a partition of cages in upstream Keen's
form, the borders as letter runs with repeat counts, or Solo's, the same
runs with no counts.
`encodeBlockStructure(w, h, joined, counts)` writes it from whether two
cells share a part, and `readBlockStructure(r, dsf, w, h)` joins a `Dsf`
from it, either form.
Exemplar: the `blocks` id segment (`engine/fill/segments/blocks.ts`).

### `dot-runs.ts` — blanks and dots of two kinds

Reach for it when your desc is sparse marks of two kinds.
`writeDotRuns(s, kindAt)` and `readDotRuns(r, s, place)`: one letter per
dot, its offset the blanks before it and its case the dot's kind. The
reader takes the `DescReader`, so it sits inside a game's one parse. Here
a letter is a run and a value, and a chunk is 25. A grammar that writes every chunk in lowercase, or ends at the
last dot with no closing letter, is a different one again (Galaxies').
Exemplar: the `dots` id segment (`engine/fill/segments/dots.ts`).

### `desc-alphabet.ts` — one character per small number

Reach for it when a desc character stands for a number over nine. It is a
value codec, one character per cell: `n2c(n)` writes digits, then
lowercase, then capitals, and `c2n(c)` inverts it, with `null` for anything
else. Exemplar: the `cells` id segment (`engine/fill/segments/cells.ts`).

- **The order is frozen into shipped game IDs.** No caller reorders it.
- **A sentinel stays with the game**, handled before delegating.
- **Derive the size cap from `DESC_ALPHABET_SIZE`.** `n2c` throws above it,
  and `desc-alphabet.test.ts` checks the largest number each game's largest
  board needs.
- **A desc with run letters uses `n2cUpper` and `c2nUpper`**, digits then
  capitals, because the lowercase letters are spent on blank runs. The
  bound stays with the game.
- **The four names are reserved.** The `fact-shadows` rule fails a game
  that declares one, so name a game's own codec for what it does.

### `desc-reader.ts` — the cursor a desc parser drives

Reach for it to read a desc token by token. `readDesc(desc, (r) => …)` runs
a parser and returns its `DescParse`. The `DescReader` reads forward, and
each read that cannot be made fails with the right `DescError` on its own,
so a parser writes no length check. Exemplar: `position/segments/values.ts`.

- **`int` has no unbounded form.** An unbounded number reaches a typed
  array and wraps. Pass the bound the board implies; where there is none,
  pass a generous one and say why.
- **It does not own a grammar.** Run letters, alphabets and separators are
  the game's. It fits a grammar that hands control back to the caller
  between tokens (repeat counts, sections, walls). A grammar of one
  character per token, or a fixed-width or obfuscated blob, gains nothing
  from it and still reads once through `DescParse`.

### `bitmap.ts` — a bitmap in a game ID

Reach for it when a desc holds a bit a cell, or a bit a pair of cells:
`encodeBitmap` writes upstream flip.c's lowercase hex, and `readBitmap`
reads it off a `DescReader`, refusing any other spelling of the same bits.

### `decimal.ts` — decimal digits in a game ID

Reach for it when a desc or params string holds a number: `isDigit(c)`,
`digitValue(c)` (`0`–`9` or `null`) and `parseLeadingInt(s, pos)`, the
maximal digit run at `pos` as `{ value, next }`: `0` with no
advance on a non-digit, which is how a caller tells "no number here" from
"zero".

- How a game reads and writes digits:
  [`mechanics.md`](./mechanics.md) § "Digits and numbers in a desc are one
  fact, and it is not yours".
- The `digit-restatements` rule keys on the shape: a digit code as an operand, a
  comparison against a one-digit string, and `fact-shadows`
  refuses a private copy of an export here. Its header names the one shape it cannot see.

### `params-codec.ts` — the declared params codec

`paramsCodec` derives `encodeParams` and `decodeParams` from one ordered
segment list, so the two cannot drift. A segment names a `paramConfig`
field by its `kw` and reuses that item's accessors. A choices field written
as its stored number goes through `num` with an `IntAccess` pair; one
written as a tag and a letter per choice is `choice`. Segments a player may have
typed in any order are its third argument, read so and written in theirs.
Exemplar: `src/engine/fill/game-id.ts`.

- **Prove a move to the codec by a differential**, old decoder against
  new, over the corpus truncated, with junk appended and with every legacy
  form the old decoder handles. A hand-written decoder accepts strings no
  encoder writes.
- **The grammars that escape it are named in the `engine-params` spec.** A
  game taking one still owes the inverse property, which
  `params-stability.test.ts` asserts.

### `settings/` — the settings a described game's params give

Reach for it when you add a kind to a description's `settings:`, or an
engine board that reads them; a game states a setting and calls nothing
here. `setting.ts` says what a kind is and what any born game's params
hold, and `settings.ts` is the registry.

- **A kind any board may have goes here, and one that only a single
  board's deal can use goes with that board** (`engine/fill/params/`), which
  adds its own to this registry. Nothing here imports a board, types
  included.
- **A board's own params field is optional.** That is what lets the kinds
  here and the board's own read the same params.

### `params.ts` — param-string decoding + config helpers

Reach for it when you declare `paramConfig` or validate params.

- **Call `paramsError` wherever you would have asked
  `game.validateParams`.** It is the one validity check: every item's
  `bounds` and choice list, then the game's optional `validateParams`.
- `dimensionParamConfig`, `numberItem` and `parseConfigInt`
  are the declarative helpers behind `Game.paramConfig`.
- **Set `maxShown` on a `bounds` whose max is a limit a player meets**, the
  colors a game has: the Custom dialog's label then says it, "Colors (up to
  10)" (`fieldLabel`). Leave it off a cap no sensible board reaches, which
  would only clutter the label.
- `parseDimensions` reads a leading `WxH` or a bare square size.
- `formatG`, `parseLeadingFloat` and `atof` are a float param's codec
  ([`mechanics.md`](./mechanics.md) § "Float params round-trip through
  %g").

### `param-label.ts` — the one label of a params set

Take every label of a params set from here, so the menu and the header
cannot name one board two ways. `describeParams(game, p)` composes it from
the items' `label` slots, and `presetMenu(game)` titles every unnamed
preset with it. A leaf's `title` is its line in the menu, without the
ruleset's name under that ruleset's heading; its `label` is the whole name.
`choiceName(config, kw, index)` is a choice's one name. Declaring:
[`mechanics.md`](./mechanics.md) § "Params are declared once, on
`paramConfig`".

### `preset-grid.ts` — the preset menu, built from a game's boards

`presetGrid(paramConfig, menu)` builds the menu a game's `Game.menu`
declares (`{ boards, tiers?, variants?, more?, title? }`): each board at
every tier of its difficulty item, then one board for each modifier or
kind, then the `more` section. `presetMenu` (`param-label.ts`) calls it;
a game never does. `MENU_SECTION_LINES` is the most lines a section holds. `preset-menu-shape.test.ts` holds the shape for every game.
Choosing the boards: [`mechanics.md`](./mechanics.md) § "The preset menu is
a grid". A born game's comes from `board-menu.ts`.

### `board-menu.ts` — the menu a description states

`StatedMenu` is a compiled module's menu, `presetBoards` the `Game.menu` it
is, and `startParams` a stated board's params; `boundsRefusal`
(`settings/bounds.ts`) is the bounds' part of `validateParams`. Both
families call them. **Each family orders its own params string, Custom
fields and refusals before the bounds**: a fill game writes its tier between
its settings and a planning game writes it last, and the check that a refusal
is a sentence follows a call by its name, so one shared function handed the
families' refusals as callbacks could not be read.

### `ruleset.ts` — the puzzles a game plays on one board

`rulesetItem(rulesets, field)` is the `paramConfig` item of a game with
more than one puzzle, each ruleset a `name` and its `rule`.
`rulesetField(game)` finds it, for the label, the menu's sections and the
help, and `rulesetsMarkdown` is what a page's `{{rulesets}}` becomes. A
ruleset's `only` is what it offers of the other fields (`only.ts`).
Exemplar: `fill/params/blocks.ts`; a born game states its rulesets in
`settings:`, a choice that `gives: size` (Seismic's), each choice naming
the clue kinds dealt on its boards alone (`deals`, the `emptying`
fixture's), and one whose boards draw their values as letters (`letters`,
`fill/glyphs.ts`): from A, or an alphabet in the values' order (the
`lettering` fixture's, Group's identity first as `e`).

### `only.ts` — what one setting leaves of the others

Read it when one setting restricts another. A ruleset's `only` and a
`modifierItem`'s `only` are one declaration with
three readers, none of which a game calls: `onlyError` (the refusal, for
`paramsError` and the midend), `configNarrowing` (the dialog's side) and
`onlySentences` (the help). **A declaration no form could show throws
wherever it is read**: a field that is not there or is the wrong kind, a
deciding field narrowed by another, two deciding fields that leave nothing
of a third.

### `config-narrowing.ts` — what a form offers of a narrowed field

Read it when a form or test reads a narrowed field.
`offeredOf(description, values, id)` is what the deciding fields leave of
one field, and `offeredValues(description, values)` the values a form shows
and submits. It reads the `ConfigDescription` alone, so the form on the
page and a test in the engine work out one answer. `only.test.ts` holds it
for every declaring game.

### `modifier.ts` — the settings that change one rule

`modifierItem(spec)` is the `paramConfig` item of a setting that adds,
removes or bounds a rule and combines with others: the value at which the
rule applies, the words a title says then, the rule, and with `only` what
it leaves of the other fields. It writes the field's help entry and label
words. `modifiersOf(game)` and `modifiersMarkdown` are what a page's
`{{modifiers}}` becomes. Exemplars: `engine/game-id/settings/flag.ts`, and
`choice.ts` beside it for one of several values.

### `param-help.ts` — the generated Parameters section

Write `{{parameters}}` in a help page and declare a `doc` on each item:
`parametersMarkdown(config)` renders the list from the items' `doc`s and
`bounds`, and the help build (`vite-plugins/parameters.ts`) puts it there.
`expandChoices(config, source)` replaces each `{{choice:<kw>:<index>}}`
with that choice's name and throws on one that names no choice.

## `render/` — drawing, the tile cache and the hint's marks

Read this part when you are writing `redraw`, or drawing what a hint
points at. How to write a renderer is [`rendering.md`](./rendering.md).

### `live-errors.ts` — the live error marks

Reach for it when the game marks a broken rule as the board is filled:
`liveErrors(rules, state, g?)` gives the pairs, the elements and the clues
to paint, from `Game.rules` ([`rendering.md`](./rendering.md) § "Live
errors are the rules'"). Exemplar: `src/engine/fill/render/layers/live-errors.ts`.

### `piece.ts` — a piece on its cell

Reach for it when a cell holds a piece, is shaded or is ruled out. Take a
piece's shape and name by index, and name neither a hue nor a shape
of your own ([`rendering.md`](./rendering.md) § "What a board looks like:
pieces on a quiet surface"). `drawPiece` draws what a cell holds, with
`grown` for one being placed or taken away, and `drawPiecePart` a cell's
part of a piece over several cells, a domino or a boat, joined on the
`JOIN_*` sides (`joinToward` names the side a neighbor is on). Exemplar:
`src/engine/render/pieces/edge-value.ts` (a domino). `TWO_SHAPES` goes with `TWO`
(`colors.ts`) and `PAIR_NAMES`, each piece's word by its shape, and
`expandPair` is what a help page's `{{pair:0}}` becomes. `SHADED_SHAPE`, `SHADED_NAME` and `UNSHADED_NAME` are
the same for a game whose cells are shaded or not. `drawRuledOutCross` is
the cross for a cell ruled out, and who takes it is in the same rendering
section.
Exemplar: `src/engine/fill/render/tile.ts`.

### `pieces/` — the painters a description names

A painter draws one piece in a cell and declares the colors it is drawn
in, so a board drawn from painters has no palette of its own. A fill
game's `play:` names one per value by `paint:` (`PAINTERS`), and
`fill/render/palette.ts` gives each its slots. A new piece is a painter here,
addressed to the piece, never to a game. On an answer on the edges
(`value.sort: edge`) `paint:` names an edge painter instead
(`EDGE_VALUE_PAINTERS`, `edge-value.ts`): a wall, a line, a domino or a
cross, which each of the edge's two squares draws its half of, in its own
clip, as Pearl draws a line. A painter that covers its squares says it is
`dark`, and what is drawn over it takes the light ink. Where a value is a wall, the board's rim is drawn as one, so
every region is closed.

A board of numbers names painters too, by `play.numbers.pictures`: its
values are then drawn as pieces, and a note as its piece in a quarter of
the square (`render/layers/notes.ts`). A note's tile is a third larger than
its slot, which a piece drawn in three quarters of its tile fills, as the
monsters are (`monster.ts`); a painter that fills its whole tile would
overrun its slot there. A painter takes its sizes from its tile alone, so
a caller may draw it at any size. A piece drawn into a corner of its square
says so (`Painter.reaches`, `diagonal.ts`), and the squares across a side from
that corner draw its spill (`fill/render/layers/joints.ts`): a tile is clipped
to its own box, so a joint is otherwise pinched. A piece that points (`Painter.points`,
the arrows of `arrow.ts`) is noted on the side of its square it points to,
where every piece of the board points, and a painter whose piece would not
read as a note small draws its own (`Painter.note`): an arrow in pencil,
or a pole's mark alone in its color, where a tile half drawn small would
read as a placed tile (`pole.ts`).
Each picture is named (`names`), and the
name is the value everywhere a word stands for it: the hint says it with
its article ("can only be a ghost", the vocabulary's `article`), and the
keypad labels its key with it, capitalized (`glyphs.ts`'s `say` and
`label`). A digit types the value it numbers whatever the alphabet, so 1,
2 and 3 type G, V and Z. A value only the deal places
(`play.given`, Undead's mirrors) is a piece on a board of numbers too,
whatever the preference: it sits above every value the player places, so
the keypad, the givens and the notes stop below it, and the domain may
differ from cell to cell where its clue narrows it.

A board of numbers whose values are sets of features
(`play.numbers.features`, Subsets' sets of letters) draws no glyph, piece
or note: each square is a grid of slots, a feature a slot, drawn by
`render/layers/features.ts` from the value, or on an open square from what
its notes agree on. It needs notes kept full (the mark's `full`), since an
unnoted square would read as agreeing on every letter. It is played on the
slots alone (`features.ts`, which declares the game's `targetVerbs`): a
press or Enter cycles a slot through present, absent and undecided, the
right button or Space the other way, by striking or giving back the half
of the notes that lack or hold the feature; the arrows walk the slots of
every square as one grid. Nothing is typed, so the board has no keypad, no
pencil mode, no Marks key (its `atHand` reads notes and no mode) and no note preferences, and a slot's move that both
strikes and gives back writes the square's notes whole (an edit's `notes`).
A square's letters sit in the part of their slots a hint's ring round the
square keeps clear (`featureTexts`), so the ring goes round all four, and
a press and the cursor go to the letter. Check &
Save draws red the slots a square decides against the answer (a mistake's
`slots`), outlining it only where none is, and not a square whose answer
is placed elsewhere, which that placement struck and is the mistake; Clear
gives a wrong square every value of its domain no square holds. A hint's
strike is shown as slot presses, each a half of the notes the step
strikes, which the candidate track takes as a part of its step, and a
placement as the strike of the square's other notes; where the presses go
one way, the step says them by their letters (`pressesSaid`). A strike no
letters' halves make is pressed on the band of every value, where it is
crossed out in the value's own ink while a square still holds it, so a
game needs a band before it ships.
At most four features: the tile's edge word holds four slots' mistakes.

A board whose every piece the player places points (`glyphs.ts`'s
`waysOf`) is played by each piece's way, as upstream Rome is, with nothing
to declare (`pointing.ts`). Its press is the select-or-drag gesture's
(`note-taking-cell.ts`): it commits nothing, and the drag (`ui.drag`, the
one a board of numbers keeps) chooses the value pointing along its
dominant axis, which the release places or notes, or which back on the
square clears; a release that commits nothing is the tap's. The renderer
previews it through the input's `previewed`, as a board of buttons'. Its
keys are each way's number pad digit, labeled by an arrow, and Enter or
Space arms the selection (`ui.armed`, the tile's `ARMED`, a `?`) for the
arrow key that says a way, so Enter switches no notes there.

A board whose values are carried (`play.carry`, `carry.ts`, upstream
map.c's drag) is the select-or-drag gesture's too: a press holds the
cell's value, or its notes where it has none, and the
release puts it on the cell under it through the same moves a key makes
(a typed value, a note toggled, an `Edit` writing an empty cell's notes),
or is the tap's where it changes nothing. What is held is no cell of the
board, so the extra says it (`FillExtra.held`) and either renderer draws it
as a sprite under the pointer behind a blitter (`render/carried.ts`).

### `raised.ts` — a value drawn as a block that leans into its neighbors

Reach for it where a value is drawn standing up out of its square, its top
up and right of the square by a share of the tile that grows with the
value (upstream towers.c's 3D). `topFace` is where the top goes,
`drawSides` its two sides, `clearOfRises` the part of a square no neighbor
reaches into, for notes, and `pressedRaised` the square whose top a press
lands on. A tile repaints with the raised values of the three squares in
`RECEIVED_FROM` painted over it, inside its clip. Exemplar:
`engine/fill/render/three-d.ts` (`play.numbers.raised`).

### `region-walls.ts` — the heavy walls round dealt regions

Reach for it where a board's regions are dealt and drawn as heavy walls
inside a tile-cached grid. `regionWalls(w, h, regions)` in `newDrawState`
keeps each square's walls; `drawWalledSquare` paints a square's box, its
halves of the walls and its corners round the surface the game lays, and
`walledBoxes` gives that surface, for a hint's band. `pairWalls(w, h,
walled)` numbers the same walls where they are stated pair by pair and change
with the board. Exemplar:
`engine/fill/render/layers/surface.ts`.

### `ring.ts` — the round ring

When a hint rings, the ring is the engine's: a game calls
`GameDrawing.drawRing(box, clear, thickness, { room, inside, centered, corner })`,
and every drawing strokes the shape
`ringShape` fits, the one nearest `box` at the roundest that clears the
text: a circle or a pill where it can, a rounded square where text sits in
the corners, and a throw where nothing at least `RING_MIN_ROUNDNESS` round
fits. `centered` keeps it on the box's
middle; `corner` is the side the roundness is measured on where nothing fits
on the box's own, a cell's for a ring round a block of cells (`HintMarks`'
pieces), whose corners grow with the block and can cut through a clue in
its corner square; `ringContentBox` is the box text keeps inside for a centered ring to
go round it. `clear` is `{ enclose, avoid }`, built from `textBox`, which takes what
a game passes `drawText`; `NOTHING_TO_CLEAR` where there is no text.
`inside` draws the move's shape within the ring in its ink, the only way to
that ink. `MARK_EDGE_PX` is the app's edge round a mark, which a ring keeps
off text too. When to use it: [`hints-marks.md`](./hints-marks.md) § "Shade
vs ring".

### `pivot-ring.ts` — a turning block's pivot, ringed with its arrow

A square block of tiles that turns about its middle has a dot at its pivot
(`pivotDot`), and the hint rings that pivot with an arrow inside the way the
block turns (`drawPivotRing`), the ring as large as the numbers round it
allow. Used by [`position/block-draw.ts`](../src/engine/position/block-draw.ts).

### `hint-mark.ts` — the ring and the outline

Draw a hint's two cell marks with it: a round ring around the cell the
deduction acts on, through `drawRing`, and an outline around the region it
reasons from, a band on the cell's border (why neither is a fill:
[`hints-marks.md`](./hints-marks.md) § "Shade vs ring"). The game
says what text each cell shows (`HintMarkStyle.text`, a `RingClear`;
`NOTHING_TO_CLEAR` for none), and lays its notes and corner clue out in the
cell's `ringTextBox`, so the centered ring on the cell goes round them.
Exemplar: `src/engine/fill/render.ts`.

- **`MarkBand` says where the game's border lives**: outside the content
  box for a `COL_GRID`-backed game, inside it for one that draws its own
  per-cell outline.
- **A target that spans a piece is one ring** when the game passes
  `joinTargets`; `joinEvidence` does the same for evidence. `MarkOutlines`
  hands the sides to a game whose tile cache keys on them (`hints-marks.md` §
  "Shade vs ring").
- **`HintMarks.paint` stamps the marks after the tile loop and never
  erases.** A game whose band has an `outer` part also calls
  `HintMarks.eraseBeforeTiles` before the loop and dirties the tiles it
  names (`hints-marks.md` § "Where the band goes, and who rubs it out").
- **It is for a mark on a cell.** A board whose cells are regions of
  squares draws its own band (`hints-candidates.md` § "A board of parts
  (Map)").

### `symbols.ts` — a symbol for each color that means nothing

Reach for it where pieces are matched by a color of `FREE` or `FREE_TWELVE`, so
that none is told by hue alone: `drawSymbol` draws the color's symbol on the piece,
and wherever the piece belongs (Ball Sort's balls, the ropes and sockets of Plugs).
A key of that color wears it too (`KeyLabel.symbol`, `symbolPath`).

### `hatch.ts` — the stripes on the line a step names

Reach for it when a hint sentence names a row or column. It is the third
board mark: translucent diagonal bands over the squares, and the clue slots,
of that row or column.
`GameDrawing.drawHatch` draws them from `hatchBands`, laid on the canvas
and not the rect, so tiles hatched one at a time join into one strip.
**Draw it after a square's background and before its content**, with
`hatchPeriod(tileSize)` for the pitch. `puzzle/hatch-contrast.test.ts`
holds the opacity in both schemes. When to use it:
[`hints-marks.md`](./hints-marks.md) § "Hatch the line the sentence names".

### `tile-cache.ts` — the tile cache and its miss test

Reach for it whenever a board is painted as tiles. `TileCache` holds what
each tile shows (a key of one to five words), the first frame, and the
overlay sidecars registered on it; `changed(i, key)` is the miss test and
the record in one call, so no frame tests the key and forgets an overlay.
The walk over the tiles stays the caller's. Exemplars:
`src/engine/fill/render.ts`, and `src/engine/fill/render/three-d.ts` for a clip
that paints its neighbors (a raised value's). The palette's shared roles, which a tiled board
paints with, are `color/roles.ts`.

### `overlay-sidecar.ts` — the overlay diff-key rule as a type

Reach for it when a tile shows a hint or a mistake
([`rendering.md`](./rendering.md) § "Overlay sidecars"). A step's struck marks go in the `struck` lane, in the game's
encoding (`valueBit(n)` for a candidate), never in the word beside the
roles: a candidate mask needs every bit a cell's values reach. Exemplar:
`src/engine/fill/render.ts`.

### `draw.ts` — shared drawing primitives

Look here before writing vertex arithmetic for a shape another game also
draws, or a text options object. `src/puzzle/bevels.test.ts` fails a bevel
in a game's frames that no call to these helpers drew.

- `drawStrike`: a hint's strike through a note, in `HINT_STRIKE`: an X, or
  one "\" with `slant` for a note that is a shape.
- `drawRecessedBorder`: the playfield bevel.
- `drawRaisedTile`: a raised tile, bevel and face in one call.
  `raisedBevelWidth(ts)` is the one thickness of its border, and
  `drawRaisedBevel` the two triangles alone. **`numbered-tile.ts` for one
  with its number on it**, and the hint's ring and outline on its face.
- **`blocks.ts` for a raised block of several squares**: `drawBlockSquare`,
  `drawWallSquare` for walls joined into one mass, and `drawGateSquare`.
  Each paints one square, whose sides and corners at its shape's edge
  `shapeEdges` gives. Their colors are `color/materials.ts`'s.
- `drawMistake`: Check & Save's outline on a square it found wrong.
- `drawRectOutline`, and `drawThickRectOutline` for any other frame of filled
  sides.
- `drawRectCorners`: the four corner brackets of a keyboard cursor.
- **`glyphFont(size)` for a digit or letter centered in a tile.** It takes
  only the size; a game drawing fixed-width or non-centered text writes its
  own options.
- `strokeScaledPolygon`: a cell's own outline drawn inward, the hint mark
  for a cell that is not a square, where `hint-mark.ts`'s bands cannot go.
- **`line-arrow.ts` for the arrow beside a line that slides it**: plain, the
  cursor's, or in the hint's ink.
- **`path-arrow.ts` for any arrow from one sprite to another**: a path's
  links, a hint's move, a mark between two things. Name the two sprites by
  their `Outline`s (a disc, a box, or a stroked line) and `connect` draws
  the arrow from the edge of one to the edge of the other, the engine's gap
  from each, or nothing where they overlap. The game never picks where an
  arrow starts or ends (owner, 2026-12-19). The art that draws a sprite
  declares its outline beside it (`pieceOutline`, `pathStartOutline`, a path
  art's `outline`), so a change of the art moves its arrows with it. A game
  painting tile by tile asks `connection` for the segment, to know which
  tiles to paint it in, and draws it with `drawConnection`; draw it after
  the grid line it crosses. The file also holds the ring on a path's first
  square (`drawPathStart`). An arrow is drawn with these and no shape of its
  own, so it reads alike in every game (owner, 2026-11-19).

Extracting a shape: [`rendering.md`](./rendering.md) § "A shape another
game also draws".

### `shifted.ts` — a drawing moved down the canvas

`shiftedDrawing(dr, dy)` draws everything `dy` pixels lower, so a renderer can
put its own band above a board another renderer draws unchanged.

### `drawing-rules.ts` — what a drawing accepts

The canvas drawing and the test recorder both call it, so a test fails on a
color the app would refuse, and records nothing the canvas would not paint.
A new `GameDrawing` calls it too.

### `call-log.ts` — what two frames draw differently

A `GameDrawing` that paints nothing and keeps each call, for the midend to
find a step's marks by (`Midend.movedMarks`, `Midend.markCalls`). A game has
no use for it, and a test reads `RecordingDrawing`. A test that wraps a game's
`redraw` sees the frames drawn on it too, and tells them by their drawing.

### `win-wave.ts` — the win flash

The whole win flash but for what a lit element looks like: the `Flash`
that `redraw` is handed, and the position a game gives each element.
`sweepStep(x, y)` is for a game with no route of its own, `sweepRanks` for
a board with no grid, `loopSteps` for a closed route, and `walkLoop` puts
unordered links in route order first. The rules and the table of routes:
`rendering.md` § "Animation and flash". Exemplar:
`src/engine/fill/render/tile-words.ts`.

### `easing.ts` — the curve a move animates along

`easeOut` is the curve the midend applies to every move animation's
`animTime`. What a game does with the eased time: `rendering.md` §
"Animation and flash".

### `motion.ts` — a motion that starts from what the screen shows

`MovingDrawState` is a draw state that keeps such a motion apart, in `motion`,
a new value each frame. The repaint comparison hands it to the fresh draw
state, which cannot know it. Keep no cache in it: the comparison would not
convict one.

### `pencil-indicator.ts` — the pencil-mode indicator

Reach for it when your game has a pencil mode. It is the "pencil mode is
on" glyph, the same in every game and in the same
place: the canvas's top-right corner. The position is the engine's; a game
picks its three palette indices (`PencilIndicatorStyle`) and finds the
room. Exemplar: the fill engine's
[`render/geometry.ts`](../src/engine/fill/render/geometry.ts).

- **Reserve `Math.max(yourMargin, pencilIndicatorReach(ts))`.** The reach
  is the glyph plus both insets, and the glyph is clamped between 20 and 48
  CSS pixels, so a margin of `ts / 2` does not hold it at a small tile.
  `pencilIndicatorBox(canvas, tileSize)` is the box.
- **Repaint it after the tile loop with `repaintPencilIndicator(dr, cache,
  on, box, style)`.** The box is in a margin, which is no tile's, so it
  cannot ride in a tile's cache key. The cache is a `pencilModeShown:
  boolean | null` on the draw state, `null` meaning never painted.
  `drawPencilGlyph` is for a renderer that repaints every frame.
- **The `ink` must contrast with the `background`**: it draws the outline
  and the graphite point. A game that keeps its answer colors out of the
  body draws an outlined pencil, `body` the background and `ink` the grid.
- `pencil-indicator-placement.test.ts` holds that nothing of the board
  reaches the box at any tile size, and that the glyph is at least 3.5% of
  the canvas's short side at phone and laptop sizes, for every preset.

Find the room in this order:

1. **A margin the game already has**: a border, a gutter, or a corner of a
   clue ring at the top right. Check the corner, not the edge.
2. **A wider margin**: widen the border until the box fits. A game whose
   origin is not one `border` term pads outside what it has by whatever the
   reach exceeds it by.
3. **A larger canvas, when there is no margin.** `pencilIndicatorCanvas`
   adds the reach on every side; its doc comment says what the game then
   does to its origin and `fromCoord`. The fill must come from
   `computeSize` and not from a board-sized expression, or the new margin
   is never painted. Adopting it: [`input.md`](./input.md) § "A notes mode
   added to a game".

## `mechanics/` — the mechanics several games share

Read this part when your game plays a mechanic another game already has.
The module owns the mechanic's shape, from input to look to hint, and the
game writes only what is its own.

### `border-grid.ts` — the half-grid edge geometry

Reach for it to aim at the edges between the squares of a grid: a press
takes the nearest interior edge, and the half-grid cursor steps between the
edges and the squares' middles (`borderGridGeometry`); a drag takes each
edge near its middle (`edgeSweepReach`). Both take the board's own border.
The fill engine's answer on the edges aims with them, its target the edge's
half-grid point (`fill/edge-target.ts`), and every born game on the edges
takes them from there.

### `wires.ts` — the Net/Netslide wire model

Reach for it for tiles that carry wires: the step across the torus, the
wire desc codec with its barriers, the spanning-tree grower, barrier placement
and the `computeActive` power flood. `wireDistance`, a tile's distance from
the source along the wires, is the position to hand the win flash. **Only
the bits `0x0F` are wires; each game owns the high bits**, and the header's
"0x10 trap" says how they collide. `wire-loops.ts` finds the loops the
tiles make as turned. Exemplar: `engine/fill/turning/turning.ts`.

## `generate/` — random partitions, tilings and placements

Read this part when you are writing a generator. Its bound on retrying and
the census of the draws it threw away are the contract's (`retry-limit.ts`,
`deal-census.ts`).

### `divvy.ts` — random equal-omino partition

`divvyRectangle` divides a rectangle into connected regions of equal size.
Its order deals the boards. Exemplar: `fill/divide.ts`, a division into
equal parts (`sample.walls`, `deal.divide`).

### `redivide.ts` — divide a few regions of a partition again

Reach for it in a generator that mends a division where it fails and does
not draw a whole new one
([`solver-and-generator.md`](./solver-and-generator.md) § "A draw that
fails often is mended, not retried"). `redivide` divides the cells of
some neighboring regions among them again at random, each keeping its
size, `regionsBeside` names the neighbors to widen it by, and `ringless`
grows each piece as a tree; `withoutRings` divides a division's ringed
parts again until none holds a ring (`division.trees`). Exemplar:
`fill/deal/mend-walls.ts` (a division sampled as walls, `sample.mend`).

### `islands.ts` — islands grown with their joins

`growIslands` places islands and the straight lines joining them together, as
upstream bridges.c grows them: no two islands side by side, one along every
edge of the grid, and loops only where asked for. Exemplar: a board of spans'
deal (`sample: { spans }`).

### `rectangles.ts` — random tiling by rectangles

`rectangleDivision` divides a grid into rectangles of two squares or more,
upstream rect.c's draw: a base grid tiled, its singletons merged, then
stretched to the board's size. Its order deals the boards. Exemplar:
`fill/divide.ts`, a division into rectangles (`sample.walls`'
`rectangles`, stretched by a decimal setting).

### `trail.ts` — one path of straight steps through every square

`growTrail` draws a path that visits every square of a grid once, each step a
straight line any distance in one of eight directions, as upstream signpost.c
grows one from both ends; `directionTo` names the way from one square to
another. Exemplar: a board of chains' deal (`sample: { trail }`).

### `symmetric.ts` — parts symmetric about their centers

`symmetricDivision` divides a grid into parts each the same turned half a
turn about its center, upstream galaxies.c's pass: squares added two at a
time, a square and its image, a center moving where a part grows lopsided,
the wiggliest of ten passes kept. It returns each square's center on the
half grid between the rim, so a clue at a center is dealt where its meaning
holds. Exemplar: `fill/divide.ts` (`sample.walls`' `symmetric`, the
`orbiting` fixture).

### `pentomino-division.ts` — a grid divided into pentominoes

`pentominoDivision` divides a grid into pentominoes, no two of one shape side by
side, or at all where a variation says so (`once`), laying the tightest square's piece first and backing out of a dead end.
Exemplar: `fill/divide.ts` (`sample.walls`' `pentominoes`, the `shaping` fixture).

### `cut-division.ts` — a division cut to a jagged board, each shape once

`cutToOnce` takes the pieces that repeat a shape off a division, at random, while
the rest stays joined, closes round no hole and reaches the grid's four sides.
Exemplar: `fill/divide.ts` (`sample.walls`' `cut`, the `shaping` fixture).

### `gapped-loop.ts` — one loop that leaves a share of the squares out

`growGappedLoop` anneals one loop through a grid's squares toward a share of them
left out, few side by side, by folding two-by-two blocks (`foldBlock`), which
keeps it one loop. A caller may fold it on, a second fold taking the first back.
Reach for `loopgen.ts` where the gaps may lie anywhere. Exemplar:
`fill/deal/gaps.ts` (`sample.loop`'s `gaps`, the `skirting` fixture).

### `unlike-areas.ts` — regions unlike their neighbors

`unlikeAreas` divides a grid into regions no two of which, side by side,
are of one size, and gives each square its region's size (upstream
filling.c's draw). It throws a failed draw away whole, so a large grid is
rare. Exemplar: `fill/deal/samplers.ts` (`sample.areas`).

### `divide.ts` — regions of unequal size

Reach for it in a generator whose regions differ in size: the game supplies
its rule and the module walks. `mergeToCount` joins neighboring regions,
wherever the rule allows, toward a number of regions and returns `null` where the rule cannot be met, `growFromSeeds`
grows a region round each cell it is given (`scatterSeeds` draws them), and
`growToSize` grows one region at a time to a size the game draws.
`regionNumbers` reads any division as a number for each cell. Which walk
suits which rule is
[`solver-and-generator.md`](./solver-and-generator.md) § "A division into
regions is the engine's". The order of `growFromSeeds` deals Map's boards,
and is upstream's draws.
Exemplars: `fill/grow.ts`, `fill/divide.ts` (Map's regions, `deal.divide`
with `seeds`, and Seismic's areas, with `sizes`).

### `mend-division.ts` — mend a division until it has one answer

Reach for it in a generator whose regions are the board's only clue, after
the division is dealt round the answer. `mendDivision` moves one cell at a
time into a region beside it, each region staying connected and no smaller
than the game's least size, until the game's deductions finish the board and
its easier tier does not. The game hands it a judge: what its deductions
leave open, the second answers its search meets (as the cells that break
each), and whether the tier below finishes the board too. It also names the
cells that never move, where the answer has what a region counts. The search
is usually `solvedPositions` from `answer-search.ts`. Exemplar:
`engine/fill/grow.ts`, with the judge `engine/fill/deal/partition.ts` hands
it.

### `laydomino.ts` — random domino tiling

`dominoLayout(w, h, rs)` is a random tiling by 2×1 dominoes. Its order
deals the boards. A described game deals it as `deal.divide`'s `dominoes`
(`fill/divide.ts`) and writes it with the `pairs` ID segment
(`fill/segments/pairs.ts`); exemplar fixture `tiling`.

### `symmetric-blacks.ts` — symmetric black-square placement

Reach for `placeSymmetricBlacks` when black squares are placed
symmetrically; the `SYMM_*` values and their Custom-dialog labels are beside
it. It works through callbacks over the caller's board, and **the
caller clears its board first**. Its order deals the boards, the
`SYMM_ROT4` odd-center `<=` included. Exemplar:
`engine/fill/deal/first-laid.ts` (a description's `sample.first`).

### `paths.ts` — random paths through a grid

`layPaths` fills a grid with paths worth finding, and `layLine` lays one path
through every square. A born game whose answer is such paths samples them with
`sample.paths` (`fill/deal/paths.ts`). Their order deals the boards.
`growTour` lays one path on any neighbors, a shaped board's too; a born game
whose answer numbers the squares along it samples it with `sample.tour`.

### `rim-walk.ts` — a path from one side of a board to another

A game whose answer is one path from rim to rim through every row and column
samples it with `sample.walk`, or calls `rimWalk`, which can bend it until no
line it crosses once stands where that gives too much away.

### `loopgen.ts` — random loop generation

A born game whose answer is one loop on a grid's or a tiling's edges samples
it with `sample.loop` (`fill/deal/loop-sample.ts`), which on a grid leans the growth
toward the cells a named clue holds at.

`generateLoop(g, board, rng, bias?)` draws a random loop over a `Grid`.
Its order deals the boards; its header records the draw order. A
`LoopgenBias` is told of each face colored and asked what a candidate would
score; its scores are all it changes, so one that reads the whole board each
time deals what an incremental one would, and is far simpler. Exemplar:
`fill/deal/loop-sample.ts`.

### `wire-network.ts` — rewiring and scrambling wire tiles

For a deal of a wired grid (`mechanics/wires.ts`): `rewireStalled` perturbs a
grown network where a solver stalled, and `scrambleTurns` turns its tiles at
random until they make no loop. Both draw in upstream Net's order. Exemplar:
`turning/deal.ts`.

### `bands.ts` — convex bands round pegs, one on another

`dealBands`: bands for a board of them (`fill/bands/deal.ts`), each the one of
many tries that shares most pegs with those laid, no two lines at so narrow an
angle, or so near a peg, that the picture would mislead.

### `patch.ts` — which patch of a tiling a deal is given

`drawPatch` draws a tiling's grid description and builds it, drawing an
aperiodic patch again where it is empty or far under its size. Exemplar: a born
game's deal on a tiling (`fill/deal/patches.ts`).

### `word-list/` — English words to deal and to accept

Reach for it when a board is made of words: `drawAnswer` deals a common
word of a length, `isGuess` says whether a word the player typed is one,
`isCommon` whether a word a board shows counts (no rare, rude or
abbreviated word, so a hint never names one); `answerWords` and `guessWords`
list the words of a length a game may deal and may accept, for a hint that
counts them. `commonSpan` and `narrowCommon` walk a length's
common words a letter at a time, so a search over paths of letters drops a
path once no word begins with it: `trails.ts`'s `trailsOf` finds every trail
of a grid's letters that spells a word of a listed length, and a born game
reads them as a clue by `deal.spelled` (`solve/spelled.ts`). `lay.ts`'s
`layWords` lays words as trails, which a born game deals by
`deal.sample.words`. The answers are
among the common words, and those among the guesses. The
lists are `data.ts`, generated by `scripts/word-list.ts` from pinned
releases and committed; the script's header says what each list holds and
why, and edit only it, or `scripts/word-list-exclude.txt`, then rerun it.
**An answer check is against the guesses**: a board whose solution is a
choice of words is unique only if no other choice of accepted words fits.

### `region-fill.ts` — a fill for each region of a division

Reach for it wherever regions are colored so that two sharing a side
differ; pieces that outnumber their colors take `spread-colors.ts` instead
(below). There is one walk,
`colorRegions(beside, fills, choice)`: the region with the fewest fills
left goes next, a fill that leads to a dead end is
taken back, and `choice` says which of the tied regions and in what order
its fills are tried.

- **A renderer coloring the regions the puzzle gives** calls
  `regionFills(regions, w, fills)` in `newDrawState`, with each cell's
  region as a number (`regionNumbers`, `divide.ts`). It draws nothing, so a
  board wears the same colors each time it is opened, and it spreads the
  fills by area. The colors are `REGION_FILLS` (`color/colors.ts`), one palette
  slot each; [`rendering.md`](./rendering.md) § "What a board looks like:
  pieces on a quiet surface" says what a game owes when it takes them.
  Exemplar: `engine/fill/render/layers/surface.ts`.

**Pieces that outnumber a set's colors** are not a division, and take
`spreadColors(boxes, colors)` (`spread-colors.ts`) instead: where a number
or letter tells repeated colors apart, as Path's pairs on `FREE`
(`color/colors.ts`). It takes each piece's box of given squares and keeps
pieces near each other on different colors. **Give it what the puzzle
gives, never the answer**: colors spread by where the answer's lines run
tell a player which pairs do not touch. Call it in `newDrawState`, so a
board wears the same colors each time it is opened. Exemplar:
`fill/line-chains.ts`.

**Colors that run in an order**, a line that changes as it goes, take
`FREE_RAMP` (`color/colors.ts`): `FREE`'s members in order of hue, one a
hue, by index into it. Exemplar: a line through numbers in order, in
`fill/line-chains.ts`.

## `solve/` — the deduction ladder and what compiled descriptions run on

Read this part when you write a solver, a tier or a board's verdict.

### `square-tiling.ts` — a square grid as a tiling

Reach for it when a description reads a square grid as a tiling
(`space: { tiling: square }`): squares are the dots, the sides between them
the edges, and a face where four squares meet, so two sides of a square
meet at a corner exactly where they bound a face. A wrapping board is a
torus. `sideEdge` maps a square's side to its edge, -1 where it joins no
square. **A dimension of 2 wraps to two edges between the same pair of
squares**, one each way round, so key on the edge, never on the pair.
Exemplar: `engine/fill/turning/turning.ts`.

### `latin.ts` — the Latin library *and* the Latin-square generator

A Latin game is its description, and the fill engine solves it (§ "`fill/`
— the board of a fill game, laid out from its description"); a description
places the library's techniques with `use: latin.…`. Its singles, sets, fish
and wing are `latin.compiled.ts`, compiled from `latin.description.yaml` by
`npm run describe` and never edited by hand; `LATIN_LIBRARY` pairs each with
the reason a hint narrates, and `describedLadder` takes it as the library
([`descriptions.md`](./descriptions.md)). Reach for `latinGenerate` and
`latinGenerateRect` for a random Latin square or rectangle
(`fill/deal/latin-numbers.ts`). Its bipartite `matching` is usable outside
the family: pass `rs` for a random matching in generation (`fill/sample.ts`,
`fill/deal/move-out.ts`) and leave it out for a deterministic existence
check.
`describe-runtime.ts` is what compiled code reads, and the modules under
`describe-runtime/` hold it: the marks' interface, the numbered grid
(`describedSpace`, `latinSpace`), kept by shape, and a game's `ClueList`s
and `ListClues`; `perBoard`
keeps a deal for the life of the object it is read from. What a read keeps
between calls goes on its owner: `GridSpace.kept` (`space-kept.ts`) or
`Marks.kept`, never in a variable of the module. `marks-made.ts` numbers the kinds of fact `Marks.made` counts,
which the compiler reads to check a binding again before it fires.

### `cell-marks.ts` — the marks a compiled technique reads

Reach for `CellMarks` when a game's techniques are stated in a description:
a value a cell and the values each may still hold, and the edges' and
cells' marks where the description keeps them. `WideCellMarks` holds a
domain whose values run past 31 (`fill/board.ts` picks it). A game's solver
extends `CellMarks` only to keep a Search no description states. Exemplar:
`engine/solve/ladder-walk.ts`; the guide is
[`descriptions.md`](./descriptions.md) § "The runtime a ladder runs on".

### `ladder-runtime.ts` — what a compiled ladder runs on

Reach for `describedLadder` when a game's techniques are stated in a
description: the pairing of each technique with its reason, and
`ladderTechniques` and `runLadder` to run it on the marks capped per scale.
`keptRung` makes a hint rung of the compiled firings that serve another.
Exemplar: `engine/fill/board.ts`; the guide is
[`descriptions.md`](./descriptions.md) § "The runtime a ladder runs on".

### `ladder-walk.ts` — a hint's walk over a compiled ladder

`ladderWalk` is a hint's walk over a ladder's firings for a game with no
notes, one firing a call, the next chosen through `hint-frontier.ts`.
`Taken` is a firing it took. Exemplar: `fill/tiling/walk.ts`; see
[`hints.md`](./hints.md) § "Recording the deduction".

### `spelled.ts` — a clue read off a board's letters

`spelledTrails` is what a born game's `deal.spelled` compiles to: the trails
of `generate/word-list/trails.ts` as a clue at the board's records.

### `described-rules.ts` — `Game.rules` from the compiled description

Reach for `describedRules(module, { grid, size, deals })` when a game draws
its live errors: the game says how its state reads as the description's
values, and what its board deals and the variations it has on, and the
module's `violations` and
`isAnswer` do the rest. Exemplar: `rulesOf` in `engine/fill/answer.ts`; the guide is
[`rendering.md`](./rendering.md) § "Live errors are the rules'".

### `deduction-fixpoint.ts` — the shared technique ladder

The loop every compiled ladder runs on, ordered and restarted from the top on
each firing. A game reaches it through `ladder-runtime.ts`'s `runLadder`
and `ladder-walk.ts`'s `ladderWalk`; it takes only a ladder that file built from a compiled
description (`CompiledTechniques`), so a hand-written one does not
typecheck. Exemplar: `src/engine/fill/solving.ts`.

- **`firings` is a tally the caller supplies**, counted by `id`, and it is
  how a rung's reachability is observed. Leave it out on the generator's
  path and the runner allocates nothing.
- **`singleFirings` is the recording path's driver**: the same pass,
  stopped after each firing, returning the technique that fired or `null`,
  with a sticky `impossible()` and a required budget. It returns every
  firing; which are steps is `hint/serving.ts`'s to say. See
  [`hints.md`](./hints.md) § "Recording the deduction".
- **With `continuing`, the hint stays where its work is**: a compiled
  technique's `available()` lists the firings it could make (the engine
  builds it), and the driver takes the firing that continues
  from the plan's latest steps (`hint-frontier.ts`, below). Without it a
  plan takes whichever firing the scan meets first, and wanders.

### `step-budget.ts` — the fixpoint non-termination guard

`StepBudget`, ticked once an iteration, turns a fixpoint that never settles
into a labeled failure, naming the techniques by firing count when ticked
through `runDeductionFixpoint`. Where it goes:
[`hints.md`](./hints.md) § "The step budget".

### `hint-finishes.ts` — whether deduction finishes a board

`nothingToDeduce` is `UntieredDeal.finishesByDeduction` for an untiered game that
moves, searches or guesses. `hintFinishes(game, state)` follows the hint a
whole plan at a time to a solved board; a deductive game asks it at the
tier beneath Unreasonable
([`solver-and-generator.md`](./solver-and-generator.md) § "Giving a
deductive game an Unreasonable tier").

### `answer-search.ts` — a deductive game's Unreasonable tier

Reach for it where some boards need trial and error (a deductive game with
the tiers Easy and Unreasonable), or where a generator wants a second answer
([`solver-and-generator.md`](./solver-and-generator.md) § "Giving a
deductive game an Unreasonable tier"). The deduction, what to assume where
it stops, the search's budget and what a deal draws and strips stay the
game's. Exemplar: `engine/fill/search.ts`, the search tier of every fill
game born from its description.

- `solvedPositions(search, limit)` searches over the game's own deduction for
  a board's answers, and `answerUpToTwo` makes an `Answer` of the first two:
  one, several, none, or out of reach. A generator that mends a board with a
  second answer takes the positions themselves.
- `answerCache()` and `solveFromAnswer(answer, move)` (Solve).
- `searchTiers(<game>.tiers)`: the tiers, Unreasonable last, their Custom
  field (`item`) and their `deal.tiers` contract (`contract`).
- **Write no retry loop for the tier.** `dealUnreasonable({ label, draw,
  strip?, deduced, answer })` owns the loop, its bound and the test that
  keeps a board, within `DEALING_BUDGET`. `difficulty-contract.test.ts`
  holds every game with a `searchTiers` contract to it.

### `fact-graph.ts` — what a fact rests on

`ladderWalk` keeps a `FactGraph` of the facts a hint's walk made, each with
its firing. A fact's parents are derived from the firing's `says.reads`
(the earlier facts about any element read), so no game writes a parent list;
`restsOn(id)` gives the facts it rests on, the board's own marks it reached
(roots), and whether every firing in the chain reported its reads. Read it
before building a trace, a note's placement or a verdict's explanation.

`placeNotes(graph, { isNote, expired? })` is the placement of the notes (the
facts a player cannot see as marks): each note a step rests on goes just
before the first step that does, in firing order, one journey with it; a
note nothing cites goes nowhere; an `expired` note (its sentence quotes the
board) goes at its own tick; a note is never placed after one resting on it.
A game says only what a note is.

### `deduction-record.ts` — the recorded-firing shape

Reach for it when your hint records its ladder's firings through
`CellMarks.recorder`. `reason` is `unknown`, so each game attaches its own.
`group` ties the records of one firing together, so one firing becomes one
hint step. A candidate game records nothing: it runs its techniques on the
notes ([`hints-candidates.md`](./hints-candidates.md) § "Deduce from the
notes when the mistake check vouches for them").

### `wing.ts` — the XY- and XYZ-wing

Reach for it when your hint can be a wing: it holds what a help page says
of one, and a game whose hint can be a wing writes `{{wing}}` on its help
page. The technique is stated in a description, over whatever "sees" is
there: the Latin library's `wing` over `peers`, worded by `wingPremise`
(`hint-text.ts`), and Map's `weigh` over `borders`.

### `hint-frontier.ts` — which available firing a plan takes next

Read it when a plan wanders, or is not on a grid. `HintFrontier` takes,
among the firings a candidate plan could make at
once, the one that continues from what the plan's latest steps wrote, with
the ladder order as the tiebreak. `runCandidatePlan` drives it for a grid
game, keyed by `gridKey(w, h)`. A game whose steps act on something other
than grid cells keys it on that and drives it from its own plan
(`fill/sequence/hint.ts`). See [`hints-candidates.md`](./hints-candidates.md) §
"Continue from the last step".

A deduction ladder's hint takes it through `singleFirings`' `continuing`,
which keeps the frontier, a fresh one a plan, over the firings a compiled
technique makes available
([`hints.md`](./hints.md) § "Recording the deduction").

## `hint/` — the planners, judges and sentences of a hint

Read this part when you are writing a hint. How to write one is
[`hints.md`](./hints.md); these entries are the inventory.

### `hint-plan.ts` — the plan-accumulation loop

Reach for it when a hint outside the description takes one forced firing at
a time; a described game's plan loop is the engine's.
`deduceHintPlan` is the loop "while unfinished, ask for the next forced
firing, apply it, record it". The rung order, the reason type and the
sentences stay the game's. It takes a `planCap`, which bounds what the
player is shown, and a `StepBudget`, which bounds non-termination.
Exemplar: `engine/fill/sequence/hint.ts`.

### `serving.ts`, `arranging.ts` — a plan's firings

Every builder that walks a ladder hands its walk to `servedPlan`, which keeps
the firings that build the answer and the notes they cannot be made without,
by replaying them, has `arranged` order them as a whole, and walks again along
that order. A builder says only how to
replay (`Replaying`) and what each firing is (`builds`, `note` or `unshown`).
Nothing a description states turns it off
([`hints.md`](./hints.md) § "Every step brings the player closer").

### `move-judge.ts` — whether the player's last move followed from the board

The pieces a builder's `judgeMove` is made of: the facts a move made, read
from the marks before and after it; whether walked marks hold each; which
techniques made it, direct or chained; and the one table of words a verdict
names them in (`verdictOf`). `describedFiringHint`
and the candidate plan (`candidate-judge.ts`) drive them
through `judgeByWalk` with an aimed walk. A game whose hint walks the ladder
from its own code passes its marks and its aimed walk to `judgeWalked`
(`docs/hints.md` § "Judging the last move").

### `apart-by-position.ts` — two things of one name, told apart

Reach for it when a sentence names two clues of one value.
`apartByPosition(things, at, name)` names each thing a sentence points at
when two would get the same words ("the upper 3", "the lower 3"). Build it
over every such thing the one sentence names. Exemplar:
`engine/hint/stated.ts`. See [`hints.md`](./hints.md) § "Name a square by its
value".

### `rival-judging.ts` — what a searched move's rivals let it say

Reach for it when a hint says something about the other moves.
`judgeRivals(rivals, allowance, judge)`: the game judges each rival of the
move its hint offers as finishing, lost or unsettled, within one allowance
counted in positions, and gets back the verdicts and the claim they allow,
each with the relation its sentence must use. **The relation that says "so"
over a searched move's rivals (`RivalsLost`) is made only here.** A game
whose rivals are ruled out by a deduction or a rule judges them through it
too. The judge, the search behind it and what to say when nothing is
settled stay the game's. Exemplar: `position/planners/finishes.ts`. See
[`hints-search.md`](./hints-search.md) § "Judge the rivals of a searched move".

### `best-by.ts` — the best of equal moves, and whether it is best alone

Reach for `bestBy` where a hint chooses among equally good moves by a
secondary measure, and where its sentence claims the chosen one is the most
or the fewest of something: `alone` says no other ties it, so the claim is
true. Exemplar: Ball Sort's room, in `position/planners/reaches.ts`.

### `stated.ts` — a step's words as its description states them

Read it when a technique states `look`, `follows` or `move` in its
description. `stated-clauses.ts` is the clause grammar, which the compiler
checks a description's clauses with, and `stated.ts` renders a clause over
what a firing says into `hint-words.ts` references. A step a description
declares under `steps` is spoken through `step-voice.ts`, which the compiled
module binds as `voice`. See [`descriptions.md`](./descriptions.md) § "A
firing's reason is built from its binding".

### `callouts.ts` — the parts pointed out on a solved example

Speaks a description's `help.callouts` as sentences whose references mark the
board. Both factories wire `Game.callouts` with it, each cell drawn on `CELL`.
A sort the renderer draws its own way gets a `drawn` entry, a
`drawnAs(kind, at)`, `at` being `squareAt` where the kind's element is the
square's place (Net's tiling is not as wide as its board), or a
`byIndex(kind)` where it is the index itself. A fill game with no `Game.rules`
passes a `describedRules` made for it alone (Guess). A planning game's go
through `positionCallouts`, from its board's rules and its state as a
position. See
[`help-pages.md`](./help-pages.md) § "A game's page".

### `hint-reference.ts` — whether a reference names its mark

Nothing to call from a game: the describe compiler asks `judge` of every
reference a description states, and the hint-quality walk asks
`referenceDefects` of every step it visits. See
[`hints.md`](./hints.md) § "Keep the narration terse".

## `fill/` — the board of a fill game, laid out from its description

`fill/` and `position/` are the two families of game, and neither imports
the other. **A fill game has an answer**: values the player puts on a board's
elements, found by a deduction ladder, and judged against that answer. **A
planning game has a position**: the player's moves change it until it is
finished, and a planner finds the moves. A kind of fill board with its own
input and picture is a mode, a record in its directory listed in `modes.ts`;
a way of planning is a record in `position/planners/`, listed in its
`registry.ts`. A way to deal a planning game's start is a `StartKind`
(`position/start.ts`) in a file of its own, listed in `starts.ts`: every
field of it is required, so a new one says of each whether it has any. A way to
draw its board is a `DrawingKind` in `position/drawings/`, listed in its
`registry.ts`: it is handed what it reads of the game as facts
(`DrawnGame`), and says how the board looks, is laid out and is spoken of. A
way to play it is a `GestureKind` in `position/gestures/`, listed in its
`registry.ts`: its input, how a hint plays a step by it, and what it shows on
the board. A module that is handed one of these asks the record, and
`module-layering.ts` refuses one that asks which kind it is.

The whole of a fill game is born from its description, which writes no TypeScript.
The board (`board.ts`) holds the description's own
values in the space's own order, one mark a cell and the dealt clues, so
the ladder reads it with no adapter. `edit.ts` is the one move, and
`answer.ts` the hooks that judge a board against its answer and its rules.
**A clue is read by its shape, through `clues.ts`** (`listOf`, `partitionIn`,
`recordsIn` and the rest), never by a cast of `board.dealt[kind]`: a reader
throws naming the kind where the board holds another shape or none, and
`partitionOrNull` is for a partition the board may be without. Code handed any
kind of clue asks `placesIn` or `clueCount`.
`play.ts` is what the description's `play:` declares (`FillPlay`), and the
engine's `FillUi`; `buttons.ts` is a board of buttons' input built from
them, and `numbers.ts` a board of numbers'. **What only a board with a value on
each button runs takes a `TwoValued`**, which `twoValued(play)` gives where an
input or a reading is built, or throws; what draws reads the setup's `edges`,
`null` off the edges. Code that only compares a value with one of the two, and
runs on boards without them, compares. On a board of numbers, `glyphs.ts` is how a board's values are
drawn, typed, said and written in its ID, by its ruleset. A control
`play:` turns on beside the one cell's entry is an extra (below) with an
input of its own (`typed-extra.ts`), which is offered a press, a key and a
value typed before the cells are. `null` from it is an answer, and `PASS`
leaves the input to the next.
An extra may give the board's lines another order (`FillExtra.lines`), which
the board is drawn and played in. The renderer and
the input see the board already in that order, so a layer or site needs
nothing for it; a new thing the board says of its cells (as live errors,
mistakes and hint marks do) is taken to the view in `view.ts`, or it lands
on the wrong squares once a line is moved. What an extra keeps on the board
says how a view holds it (`ExtraPart.viewed`).
`render.ts` draws the board from the painters `play:` names: a
cell layer is a module of `render/layers/`, which `render/tile.ts`'s
`drawTile` calls in its paint order, and what is drawn after the tiles is a
site, a module of `render/sites/` and a line of `render.ts`'s `SITES`.
Something `play:` puts on a board beside what its mode gives it, whatever the
mode, is an extra (`extra.ts`): one record holding all of it, its part of the
`Ui` in a slot of its own (`extraSlot`), its preferences, its colors, what it
draws and what it makes of a press. To add one, write the record in `extras/`,
or in a directory of its own where it takes several modules, and list it in
`extras.ts`. Its input on a board of numbers is a `TypedExtra`, on one of
buttons a `ButtonExtra`; what it keeps on the board is below. The list's order is the order a press is offered in, and the
shared modules run the list and name no extra; one that must (a hint's
gesture on the band) asks `drawnOf` for it. An extra that needs a part of the
board no field of the record reaches gives the record that field.
What a board draws beneath it, the tally or a row of counts (`counts/`,
`play.counts`), is one `Beneath` the canvas makes room for: a board has
one of them, and whatever draws there takes its top left from
`metrics.beneathAt`, so the drawing, the press and the canvas agree. A row
of counts is laid out once for the widest of its styles (`countsLayout`),
so switching the player's style (`play.countStyle`) never moves a record.
Boxes a board's drawn lines fill (`record-boxes.ts`, `play.boxes`) name a
spelled clue (`deal.spelled`), which says the lengths they hold and the
letters they show; a piece of line that is one of its records takes a box's
color through `render/layers/chains.ts`, as a numbered line takes its
number's.
The dictionary of such a clue (`word-panel.ts`, `play.dictionary`) lists
every word of the answer's lengths, and its formula says which records the
marks still allow. The word list comes from the compiled module, so only a
board that declares one carries it.
A list (`record-list.ts`, `play.list`) is struck by the compiled
`recordHolds`, its clue's meaning read two-valued of the board as placed. A
hint marks a record of a clue at the board at `recordPoint`, a point beneath
the grid off every slot: `render/hint.ts` keeps rings off the grid out of
its tiles, so the site drawing the records draws the marks round them.
Typing along a list's sites (`along.ts`, `play.along`) reads them off the
compiled `recordSites`, the cells each binding of `deal.records` reads, so
where a record may be written and where the deal read it from are one
statement. Its hint gesture plays each tap and key through the input on a
copy of the `Ui`, since a value typed moves the selection: a gesture worked
out by the note-taking cell's rules taps the next square again, which
deselects it. Where `play.along.panel` names a record and a site, the list
is also the game's reference aid (`record-panel.ts`): what it calls fitting
is `AlongInput.fits`, where `take` would write the record, and a pick is
`take`, so the panel, the list's press and the board cannot disagree.
The band of every value (`band/`, `play.band`, Subsets' sets) is laid by
the list's `listPixels` across the board's width, gaps included
(`metrics.spanTiles`), so a list and a band share one layout and one press
geometry (`BandLaid`, which is drawn and a press reads);
its values are the board's domain, not a clue. Its spotlight is one of the
board's washes (`render/layers/wash.ts`), so a wash over whole squares is
one lane whichever control asks for it. A square is
put in focus for the band by its badge, in the gap above it
(`band/badges.ts`), and a site drawn in a gap keys on what the gap shows
(`ds.gaps.shown`), since the gaps site clears a gap whole. The keyboard
enters the band down from the board (`bandKey`, `enterBand`), and a
hint's strike no letters' halves make is pressed there (`FeatureSites`).
`marks.ts` holds the hint's mark kinds beside the cells.
`deal.ts` deals a board from the answer `sample.ts` draws: it runs the
phases of a draw, each a module of `deal/` (a sampler a line of
`samplers.ts`'s registry, the partition, the clue steps in `clue-steps.ts`'s
order, the hide or `add.ts` where clues are added, the acceptance), with the search tier's runners and the
climb beside them. A kind the deal permutes rather than derives is dealt
and mended by its own module (`once-each.ts`, a value once in each part;
`every-set.ts`, a set of values to each part), as is an answer of groups in a
joined ground (`clumps.ts`) and one built and then redrawn a value at a time
(`redrawn.ts`), whose mends walk alike (`mend-walk.ts`); the first two reach a search tier
by `swapped.ts`. `desc.ts` is
its desc, from the description's `id:`: a segment kind is a module of
`segments/` in `desc.ts`'s registry, under each key that names it (the
run-letter stream under `digits` and `codes`). **A board whose clues do not
give its answer holds it in the desc**, masked, by the `held` segment
(exemplar fixture `seeking`): it is `FillBoard.held`, which `status`, mistake
checking and Solve read and no technique, hint or live error may, and its
deal hides nothing (`deal/held.ts`). **A clue kind the player uncovers says
`probed`** (exemplar fixture `sounding`): no desc writes it, a press on a slot
is a move that reveals it off the held answer (`probe.ts`, `probe/input.ts`),
so the board's clues are what the player has found out. A kind at a cell
states `opens` (exemplar fixture `digging`): the primary button opens a square
(`buttons.ts`), an opened one is fixed, a clue of `floods` opens its
neighbors, a square that cannot be opened is a death (`FillBoard.dead`,
counted on the `Ui`), and no edit sets the opened value but a probe, so Solve
and reveal probe; with `chords`, a press on an opened square whose clue its
marks number probes the rest round it. **A board that opens is drawn and
reported as one**: a covered square takes a given's ground and an opened one
the open ground, an opened square says its count in the count's own color and
a `floods` count says nothing, `trap` names the painter of the square a death
opened, the board blinks at a death, a dead one marks no mistake, and the
status bar says the safe squares left once fewer than ten are, then the death
and how many there have been (`status-line.ts`). **An answer may wait for the first
probe** (`held: bitmap`, exemplar `digging`): the desc before it holds a seed,
the probe deals the answer round its own cell, so that it floods, and carries it
in the move, and the board is named from then on by the answer and that cell
(`first-deal.ts`). The answer is mended until the ladder finishes its board
from that probe (`deal/mend-held.ts`), so such a board has one tier, and its
hint asks for what the ladder proves safe as openings, reading the opened squares
and no mark of the player's (`dig-hint.ts`, words in `probed.dug`). **A kind
at the board is probed by rows** (exemplar fixture `guessing`): it names the
field the player writes and the size that limits the rows, a move carries the
row, and its other fields are scored by the formulas its `means` states, so the
score is said once (`row-probe.ts`, `describe/fill/row-score.ts`). The board is
won by the row that is the held answer (`held: bytes`) and lost at the limit,
and a scored row is never a live error. Such a board's candidate notes are the
player's answer row: dealt full, never placed (`writesRows`), a square left
none as wrong as one that left its answer out, and emptying one puts them all
back. The row being written is the `Ui`'s, drawn above the grid
(`row-input.ts`, `render/rows.ts`, editing it by `working-row.ts`):
outside notes a value is written into it, in notes the square below notes it,
and a tap on either sets the mode. A row that breaks a rule of the description
is not sent, and the status line says the rule's words in `probed.refused`.
The submit carries the held squares, so undo gives back that row's holds.
Every row the board takes is drawn, its scores as the pegs `play.pegs` names,
and once the board is over the grid shows the answer. Values drawn as pictures
may be numbered on `L` (`pictures.labeled`, a painter that takes a `label`
color), and a tenth is typed by 0 (`numbers.zero`). Where notes are dealt full
beside pictures, each value's note is a block in a place of its own.
**A score may instead be a mark a place** (`probed.places`, exemplar fixture
`wording`): the engine states that meaning, in
`solve/describe-runtime/placed.ts`, so the kind writes no `means`. Its squares
are tiles told by shape, with no button past them, and a board with no notes
draws no grid; `play.numbers.keyboard` gives a typist's keyboard whose keys
show each letter's best mark.
**A row may have to spell a word** (exemplar fixture `wording`): a rule
`word(value(s) over s in cells)` holds where the values, a = 1, spell a word of
the guess list (`solve/describe-runtime/worded.ts`), and `deal.sample: { word:
answers }` deals the answer from the answers list. A rule's `refused` words may
name the row as `{row}`; a rule with `breaches` says its words by its first
label, which names the letter and the place (`{numeral x(s) + 1}`) that broke
it.
**Rows of words have a dictionary** (`row-words.ts`): `play.dictionary: { of }`
naming the rows' kind, with no `fits`, lists every answer of the row's length
and every other word still fitting, those that no longer fit ruled out, and a
pick writes the word into the row.
**Rows of words are hinted by the word that splits best** (`word-choose.ts`):
counted over the words still fitting, searched far enough ahead to find the
answer in the rows left, and said by `suggests`'s `only`, `opening`, `best`
and `split`, with no walk where the board keeps no notes.
**Its hint** (`row-hint.ts`) is the walk of the notes, which there places no
value and sets no note up, and then a row suggested in the words of
`probed.suggests` (`row-choose.ts`): of the rows that fit every score, the one
leaving the fewest, within a budget, read off the scores and never the
player's notes. `probed.tallies` says each scored field is a count over the
squares, which lets the listing leave a row part written; without it every
row is scored whole. The suggested values are ringed in the squares' notes,
and a scored row a step reads is striped where the step marks its record
(`marks: { stripes: "{k}" }`). **Where the marks
alone would tell the player what a probe should, `play.check` wins the board
by a button** (`check.ts`): a wrong check shows one probed clue as evidence,
and a probed clue is never a live error. Its `ready` and `wrong` are the
status line's words. Where the ladder stops, the hint probes the first slot whose answer the settled squares do not give, then searches the revealed clues, then asks for the check, in the words of `probed.says` (`probe/hint.ts`). **A held answer the probes must pin
down is dealt by `sample.pinned` and counted by `probe/answer.ts`**, every
probe made: a board of several answers is neither dealt nor loaded. `game-id.ts` is its params (a board sized by its blocks or by one number,
`params/blocks.ts` and `span.ts`, in place of its width and height),
each setting a module of `params/` that `fillParams` places in the params'
grammar. What a game's module holds for these is the compiler's
`describe/compile-fill.ts`, which writes its parts in their order, each
concept a module of `describe/fill/`; a segment kind the compiler reads is
a line of `fill/id-checks.ts`'s `SEGMENTS`, keyed as `desc.ts`'s, and a
params letter is claimed in `describe/settings/letters.ts`. A new concept is a new
module.
`hint.ts` is the hint, `describedFiringHint`'s hooks read off the board,
the walk begun at the lowest tier that finishes the board as dealt; a step
decides values (`PLACE` facts) and, where the game's mark is a link, marks
(`MARK` facts), which its words ring as `{ring mark}` and its gesture drags.
`game.ts` is `fillGame`, every hook of the contract from these, which a
game born from its description registers. **What differs between kinds of
board is a mode**: one record (`mode.ts`'s `FillMode`) in a directory of its
own, saying which boards it claims and building their input, picture and
whatever hint, reveal or `Ui` is its own, and listed in `modes.ts`. A new
kind of board is a new mode; `fillGame` names none, and `module-layering.ts`
refuses a shared module that runs a mode's or an extra's code. A mode that draws
on the shared grid hands its renderer over as `ModeBoard.grid`; one with a
picture of its own gives a `FillRender` and a draw state of what it draws from.
A deal and a stretch of a game ID only one mode has are `deal.ts` and
`segment.ts` in its directory. What a mode alone keeps in the `Ui`, a drag or a preference, is
under its key, typed by the mode (`slot.ts`): it goes in the mode's slot and
never on `FillUi`, and its preferences are the mode's `prefs`.

**A mode's board side is a second record**, `<mode>/state.ts`, listed in
`states.ts`: the field a board of it keeps (a `boardSlot`, never one on
`FillBoard`), how a save holds it (`played`), its own fields of an edit, its kinds of mark, and whatever else
reads the board (`state.ts` says each hook). It is apart from the mode's
record because that one imports the renderer, which imports the answer, which
asks the state: a state imports nothing that imports `states.ts`, and reads
the board's space from `space.ts`.

An extra that keeps something on the board has the part of that record any
owner has (`ExtraPart`: the field, how a save holds it, and its own move),
listed in `states.ts`'s `EXTRA_PARTS`. A new board, a save, a restart and a
move run what `partsOf` gives, the mode's and the extras' alike.

**A mark a hint reads is judged by Check & Save**, so a kind of mark is one
`MarkRecord`, its judge and its clear, both required. A mode takes the key of
its own, and names every other it reads, in `mode-keys.ts`, which is how the
compiler refuses a board with two modes or with a key its mode ignores.
Its record is typed by that key (`FillMode<Claimed<BornModule, "turning">>`), so
its `build` reads the key as there. **A mode whose hint speaks the description's
`steps` types them in its `words.ts`**, says when its planner speaks each beside
it, and joins `WordsOf` (`fill/game.ts`): `fillGame` then refuses a compiled
module that lacks one, where a cast at the hint would say nothing until a player
asks for it.

The candidate modules (`fill/candidates/candidate-hint.ts`, `latin-hint.ts`,
`latin-notes.ts`) are what the fill engine's own `candidates.ts` builds a
board of notes' hint on.

### `line-drawing.ts` — drawn lines

Reach for it when the player draws lines along the edges between squares by
dragging through them: it is the whole input, the drag, the click, the cross
sweep and the keys. `OPEN`, `LINE` and `CROSS` are what an edge holds. The
game declares `LineRules` (`mark`, `takes`, `loops`, and `fixed` for an edge
the board owns, as Path's walls) and its saved move;
`dragPreview` gives its render the drag as it would be released, and
`hintGesture` the clicks that make a step's edges. A board whose lines run
one way declares `directed`, and its `EdgeChange`s carry the square a line
runs from, which it stores in its own edge code. On a board of lines through numbers, `restarts` is
`lineAhead` (`line-ahead.ts`): the lines a stroke from a number or the
middle of a line draws again, and `line-chains.ts` is what such a board shows:
each piece's color, the whole numbers, the pieces broken and the win flash's
way. Draw such a line with `path-arrow.ts`. A born game takes it
by `play.trace` (`fill/trace/input.ts`), and the numbered lines by its
`numbered`; lines that run one way by `back`, the value of a line read
against its edge, both values painted `line` and drawn as arrows. Adopting it:
[`input.md`](./input.md) § "The line drag". A born board of lines on edges,
drawn or swept, says what a square's lines are in `play.lines`, which is what
it reads of its open edges (`linesHeld`) and refuses of a press (`lineFits`,
`holdsLine`): `takes`, a formula where the clues say; `exits`, the lines
leaving the board there; and `one` where the answer is one loop or path, a loop
finishing nothing where lines leave the board. walls the board gives are
`play.walls`, drawn as bars and never on the rim. Counted lines straight from
island to island are a board of spans (`play.spans`: `fill/spans/draw.ts` with its pieces in
`spans/pieces.ts`, `spans/input.ts`), aimed by a drag between two islands. Squares linked into one
numbered sequence are a board of chains (`play.follow`: `fill/follow/follow.ts`, its
numbers and letters; `follow/input.ts`, `follow/draw.ts`), linked by a drag
from one square to another. Lines laid across pegs, painted a band at a time,
are a board of bands (`play.bands`: `fill/bands/bands.ts`). Lines between numbered discs,
corner to corner too, are a board of hubs (`play.hubs`: `fill/hubs/draw.ts`,
`hubs/input.ts`; [`descriptions.md`](./descriptions.md) § "What every game
does"). A board of borders whose regions are pentominoes is a board of shapes
(`play.shapes`: `fill/shaping/lay.ts`, `shaping/input.ts`), the shapes its keys. So are those of a shaded board whose parts hold a tetromino each (`play.pieces`: `shaping/shade.ts`); what differs between the two is a `Laying` (`shaping/laying.ts`). Such a board draws a clue as
a disc (`play.stones`), offers its squares as a lattice's dots
(`play.lattice`), and, where its answer is one loop, runs the win flash round
it. It counts a number done once the drawn lines satisfy it. Where a rule carries a drawn line on, a hint step draws that too
(`play.carries`, `carried.ts`). A hint step that outlines an edge holding no
line draws it thin (`EdgeValuePainter.thin`), and on a board of numbered
lines the plan follows a number's line (`lineContinuity`, `numbered.ts`). A
text copy writes a wall `#`. Exemplars: `slant/`, `path/`,
`pearl/`, and `wordtrail/` for directed lines. A board whose letters spell a
clue (`deal.spelled`, `solve/spelled.ts`) draws its squares with no letter
dark.

### `note-taking-cell.ts` — the shared highlight-and-type mechanic

Reach for it in every game whose player types values
into cells. It works on the part of the `Ui` that is `NoteTakingUi`, whose
`notes` is `null` on a board that takes none. The
game keeps its coordinates, its symbols and its
own `Move`. Exemplar: `fill/numbers/numbers.ts`, for every born game.

- **Input**: `pressNoteTakingCell`, `tapNoteTakingCell` and
  `dragEnteredNoteTakingCell` resolve a press, a release and a drag;
  `releaseHighlightAfterEntry` and `noOpEntryResult` are what an entry does
  to the highlight, `toggleNoteTakingMode` the mode switch, and
  `noteEntryGesture` the taps and keys of a hint step's entries. When each
  is called is [`mechanics.md`](./mechanics.md) § "Pencil marks: the full
  note-taking UX", and `select-or-drag.test.ts` drives every member's press
  and release.
- **The picture**: `drawCellBackground`, `highlightFill`
  and `highlightWash` ([`rendering.md`](./rendering.md) § "The note-taking
  cell's picture").
- **The notes' layout**: `noteGrid`
  ([`hints-marks.md`](./hints-marks.md) § "Shade vs ring").

### `described-hint.ts` — what a hint reads off a firing

A game's own hint over its ladder's firings reads them here: `spokenOf`
what a firing says, `techniqueOf` its technique and `premiseOf` what its premise reads, and
`DEFAULT_PLAN` is the plan's length. The `says`
block is in [`descriptions.md`](./descriptions.md).

### `described-firing-hint.ts` — a described game's hint, a step a firing

`describedFiringHint` builds the hint of a
game whose step is a firing: one step decides every cell the firing does, and
`hint.keepTrack` shrinks it as the player makes some (`hint-track.ts`). The
game gives the walk, how a fact is its highlights' target and the move that
makes some. It returns the hint's part (`plan`, `judgeMove`, `keepTrack`,
`refreshStep`) as `hint`, which the game spreads, and `rulesOut` beside it.
Where the answer's elements are not squares, `elements` names each by a point
and gives the kind its ring is drawn on: the fill engine names an edge by its
half-grid point, rings it as `ASKED_EDGE` (`fill/marks.ts`, drawn by
`fill/render/sites/edge-rings.ts`) and clicks it there; the marks a step
reasons from stay squares. Exemplar: `engine/fill/hint.ts`.

### `tie-steps.ts` — where a hint places the ties its steps cite

A firing that ties two squares (`play.tie`) is a step of its own
(`described-firing-hint.ts` makes it), shown only where a later step cites the
tie. `tieWalk` keeps each as the walk goes and `placeTies` puts it before the
first step that cites it, or where the walk found it once its sentence has
expired.

### `glance.ts` — marks a board shows at a glance, and asking for a deeper one

`glanceWalk` turns a ladder whose player draws marks as notes into the walk a
hint takes: the description's `play.glance` techniques are read once on the
drawn marks before each firing (the walk's `settle`), and stand in the ladder
as asks that offer a deeper mark only where it lets a technique above them
fire, one before each `play.askBefore` technique and one at the end. The fill
hint builds it from the description; Tents is the first to declare one.

### `carried.ts` — the lines a step draws because the rules carry them on

Reach for it where a rule, not a deduction, takes a drawn line further, so
that a step a square would teach nothing. The description names the ladder's
techniques in `play.carries`, each with what it adds to the step's move;
`carrier` runs them for what a firing opens and nothing the board already
offered, and `described-firing-hint.ts` folds their lines into the step.

### `described-rules-out.ts` — `Game.rulesOut` from the description

`describedFiringHint` returns `rulesOut` where its spec has the module's
`RULES_OUT`: the named techniques' conclusions whose firing reads a square the
move placed, brought as one move. The game writes no `bring`
(`descriptions.md` § "What a placement rules out").

### `candidate-hint.ts` — candidate-elimination plan plumbing

Reach for it when your hint strikes pencil notes. These are the pure
helpers of a pencil-notes game's hint: `nakedSingles`,
`emitObviousCleanStep`, `Reach` (what a placed value
rules out), `isCandidateMove` and the shared moves, `valuesOf` (the values
a strike names), `evidenceOf` (what a step's words outline and stripe),
`populateThenClean`, and `keepCandidateHintTrack` and
`refreshCandidateHintStep`. A board scan reads
`grid.length`, so a board need not be square; `w` is only the row stride.
Exemplar: `engine/fill/candidates.ts`, for every born game that keeps
notes.

- **`FullNotes` must agree with the board's own fill-all move.**
  It is the full note set of a blank cell, per cell (`fullNotesOf`,
  `fill/notes.ts`, reads it off the square's domain). Where they
  disagree, the plan teaches strikes on notes the player never had.
- **`CandidateReading`** names the two readings of a blank cell with no
  notes; `DEFAULT_CANDIDATE_READING` is the convention. `impliedNotes` is
  the implicit one as a board. See [`hints-candidates.md`](./hints-candidates.md) § "Two readings
  of an unmarked cell".
- **A Latin game's `executeMove` routes the three note moves to
  `applyNoteMove`** and does not restate the bit arithmetic.

### `entry-mistakes.ts` — Check & Save for one value or a set of marks per cell

`entryMistake(board, i)` judges one cell of a board whose player places one
value per cell or pencils candidates there. A wrong entry is a `cell`
mistake; a blank cell whose non-empty marks leave out its answer is a `note`
mistake. The caller supplies the solved answer, the entry array, the note
array and what a cell's notes hold. **The note half is what makes a
candidate hint sound**: the hint reasons from the marks, so it must refuse on
a mark set without its cell's answer. Exemplar: `src/engine/fill/answer.ts`.

### `candidate-plan.ts` — the candidate-elimination plan and its walk

Reach for it when you write a notes game's `buildSteps`.
`runCandidatePlan` is a pencil-notes game's whole `buildSteps` walk: the
singles the notes show, then the game's rungs, populate and the obvious
clean, a placement's cull, and each next firing taken through a
`HintFrontier`. A rung returns firings as legs and the walk builds every
step. `techniqueRung` makes a technique of the game's ladder a rung run on
the notes, gated by its place in the ladder and the board's tier. The game
supplies its rungs, regions and words; the walk itself is
`candidate-walk.ts`'s, which no game imports. See
[`hints-candidates.md`](./hints-candidates.md) § "What every game does".

- **Its `reading` is the player's.** Under the implicit one there is no
  populate, and a firing first writes the notes of every note-less cell its
  premise reads.
- **`buildSteps` hands its plan the prefs' `judging`**, and the game wires
  `judgeMove` as `candidateJudge` over the same `buildSteps`.

### `candidate-judge.ts` — a notes game's last move, judged by its plan

`candidateJudge(before, after, ui, buildSteps)` is the `judgeMove` of a game
whose hint is `candidateHint`: the plan walked from `before` under the
player's preferences, aimed at the move's facts. See
[`hints.md`](./hints.md) § "Judging the last move".

### `latin-hint.ts` — regions and the reasons of a single

Reach for it when a game's hint narrates a single. `CellRegion` is a
region a value may not repeat in, `RowColRegion` one of a Latin square's two,
and `SingleWhy` the kind of single the walk read off the notes (naked,
hidden in a region, or a note-less cell whose regions hold every other
value), which `singleReasonOf` names for a row/column game. The sentences
are `hint-text.ts`'s.

### `latin-notes.ts` — a Latin ladder run on the player's notes

Reach for it when a Latin game's hint deduces from the notes.
`latinStrikeRungs` makes the library's set, fish and wing rungs of a plan
that runs the game's ladder on the notes, so the game writes legs
only for its own techniques; `byCell` cuts a firing a leg a cell, for a
game whose sentence names one cell's notes, and `byWrittenCell` a leg each
only for the cells with no notes written, the rest in one, for a walk
under the implicit reading. Exemplar: a born board's walk builds its rungs
so from its description (`src/engine/fill/candidates.ts`).

### `hint-text.ts` — the sentences several games share

Read it when another game already says your sentence. It is the engine's
half of the hint-text convention; a game's own sentences are
its description's. Nothing here decides which sentence fires. See
[`hints.md`](./hints.md) § "The sentences live in the description".

- `narrateLatinReason` and `latinPremise`, for the row/column games
  (normative: `engine-candidate-hints`, "A shared narrator for generic Latin
  placements and strike premises").
- `confinedPremise`, for one value confined across several lines.
- `populateText`, `cleanObviousText`, the `Premise` a strike's words are,
  the `Conclusions` the walk ends it with (`candidateConclusions`) and the
  `LatinVocab` a value is spoken in.
- The list joiner `joinWith`.

### `pencil-prefs.ts` — shared pencil `GamePref` declarations

Reach for it when a notes game declares preferences. It holds the
factories for the sticky-pencil, keep-highlight and hint-notes
(`candidateReadingPref`) preferences, each constrained to a `Ui` field, so
a game without the field fails to compile. The auto-pencil preference takes
its sentence from the game, because its label names the game's regions.

## `position/` — the board of a planning game, from its description

A planning game's state and moves on its compiled rules, with no copy of
either. `board.ts`'s `positionPlay` gives `executeMove` and `status`,
`journey.ts` says where a held piece of several cells can be taken,
`line-slide.ts` which compiled move a line's slide is, and which slide a
change of the board was,
`paths.ts` reads pieces that are paths, holds each move to take one whole
or none and finds the line that takes them all off, `desc.ts` reads and writes its game ID, by the kinds of `segments/`, `input.ts` makes a tap a target
verb, `hold.ts` is the input that holds a piece, by drag and by keyboard,
`carry-input.ts` the one that carries a piece from a cell to a cell, or a tube's top to a tube, or a string's beads from the one pressed (`target: col`, placed by `tubes-layout.ts`), by drag, two taps or the keys,
`aim-input.ts` the one that sends a token one way of eight, by key, by the octant of a press or by a drag from the token,
`slide-input.ts` the one that slides a line, by its arrows, a drag and the keys,
`block-input.ts` the one that moves a block or moves it back,
`drawings/` holds a record for each `draw:` (`render.ts` draws a pair,
`tiles.ts` numbered tiles, `block-draw.ts` numbered tiles whose blocks turn,
`network-draw.ts` wires with their barriers and
light, `pieces.ts` pieces of several cells, `path-draw.ts`
paths, and their leaving, each in an art of `path-art.ts`), `line-draw.ts`
draws a sliding line on its way and the arrows, whatever is on the squares,
`tubes-draw.ts` balls in tubes standing in rows, a run lifted out and a pour in flight,
`strings-draw.ts` tubes that hang, strings of beads whose runs are of any colors,
`points-draw.ts` points at coordinates joined by the lines of a relation, the
crossed ones found by its own pass (`points/`), moved by `points-input.ts`,
`cells-draw.ts` kinds of square by painter with a token on them,
`movers-draw.ts` several movers on squares with walls between some (`movers.ts` their geometry and what each slide of a line is for, `movers-search.ts` the fewest slides, `movers-deal.ts` their deal), planned by `planners/brings.ts`,
`crossing.ts` holds what a piece on its way across squares shows and the run a drag aims, for both of those,
`tours.ts` plans a token that slides until stopped: its tour, and its hint's leg to the nearest cell it can gather,
`pushes.ts` plans a token that walks and pushes pieces onto goals: a search over pushes from both ends, and its hint's push or run with what it settled of the piece's other pushes,
`sprinkle.ts` deals counts of squares shuffled over a board, a token and a value on the squares the rules allow,
`unplay.ts` deals a board for `pushes` by playing its pushes backward through rock,
`params.ts` makes its params of its size and settings,
`deal.ts` deals its relations and asks its start's kind for the start
(`shuffle-deal.ts`, `scramble-deal.ts` and `arrange-deal.ts` make one of the
finished board, `graph-deal.ts` a planar graph of points, their scattered
places its answer), `network.ts` reads and writes wires
and their barriers and grows the tree a shuffle starts from,
`network-finish.ts` finds such a tree from the pieces alone, `finished.ts` is
the one source of the finished board, which Solve and the planner read,
`carve.ts` deals pieces taken away and merged
while its planner still finishes the board, `path-deal.ts` deals paths laid
so that each can leave, `scatter.ts` deals pieces put
down at random and started furthest from the finish, on a board that needs
its ruleset, and `game.ts`'s `positionGame` builds the
game from the compiled module. `planners.ts` states the facts each planner
gives with a move, `toggles.ts` is the planner for presses that each flip a
set of cells, `homing.ts` the one for pieces brought home one at a time
through one hole, `journey-search.ts` the search for the fewest journeys of
held pieces, `planners/journeys.ts` what each of those journeys is for, `planners/follows.ts` the
planner that follows what a path waits on to one that can leave,
`planners/slides.ts` the one for lines slid to the finished board,
`planners/stages.ts` the one for blocks moved to it in stages, a piece at a time,
`slide-follow.ts` the piece each of its slides is told by, `like-travel.ts`
how far a board is from finished where pieces may be alike, and
`hint.ts` makes the hint and Solve of a planner's line.

- **Every move passes the compiled `legal`**, a saved one and each move of
  Solve's line included, so nothing reaches a position the rules do not.
  The one exception is a Solve that places the finished board (`place.ts`),
  which is checked another way.

### `position-runtime.ts` — what a planning game's compiled rules give

Reach for `PositionRules` when a game's moves and finish are stated in a
description: the module `npm run describe` writes builds one for a board,
and the game asks it which moves are legal, what one does, and whether a
position is finished, lost or a dead end. `boardRules(module)` is the
game's `rulesOf` where its rules read nothing the board deals but its size
(Pegs). `moveEffect` reads a move that
moves pieces the same way on every board as the `Effect`
`permutation-planner.ts` takes. Exemplar:
`position/planners/stages.ts`; the guide is [`descriptions.md`](./descriptions.md)
§ "A planning game's position and moves".

- **A position with a layer replaced is a spread of it** (`{ ...p, [layer]:
  values }`), which the compiler takes for the same type, and `mapLayers` is
  one with every layer replaced. Neither needs a cast. A start of a deal is
  written on `Layers`, and so is one it makes from nothing.

### `named-move.ts` — a move made and read by its binders' names

Reach for it in a gesture or a planner, which is told the names of its move
and binders and never the move's type. `binderOf(m, name)` reads a binder and
throws where the move has none, so a wrong name is an error where it is made.
`namedMove(move, binders)` makes a move, and holds the one cast to the
module's own. A size the board deals is read by its name with `board.ts`'s
`sizeOf`. Exemplar: `position/planners/finishes.ts`.

### `search-outcome.ts` — what a budgeted search for a line established

Reach for it in a game that can be lost and is solved by searching.
`SearchOutcome<Step>` is a line that finishes, a proof that none does, or
neither when the budget ran out. `searchRefusal` is the hint's refusal for
the two without a line, `searchVerdict` the verdict on a rival for
`judgeRivals`, and `solveBySearch(orig, curr, find, finish)` is Solve, from
the player's position if a line is found there and else from the board as
dealt. The search, its budgets (counted in positions) and the move Solve
makes stay the game's. A game that hands its outcome to `searchRefusal` is
in `SEARCH_REACH_GAMES` (`testing/hint-games.ts`). Exemplar:
`engine/position/planners/pushes.ts`.

### `finish-search.ts` — the depth-first search that finds a line or proves none

Reach for it when a hint must prove a position lost by searching every line
from it. `searchFinish(start, game, plan, allowance)` owns the memo of
positions proved lost, the budget in positions, the shared `Allowance` and
the restarts, and returns a `SearchOutcome`. The game's `FinishSearch` gives
an exact key, the finished test, a sound and cheap lost-at-a-glance cut, and
its moves in the order to try them with the position after each; the salt
it is handed breaks ties another way on each restart. `exhaustive(budget)`
is one try; a `Plan` with `tries` restarts cures the heavy tail of an
ordered search where ties are many.

- **One board changed in place is allowed**, and is what Pegs does: yield
  the same position after each move and change it back in a `finally`,
  which runs when the search stops drawing moves, early or not. Keep any
  count the finished test needs on the position rather than recounting it.
- **Restarts do not help a proof of loss**: every position a cut does not
  stop is expanded whatever the order, so a short try only repeats work
  (measured on Pegs in `own-the-finishability-search`, task 1.2). Where
  they help is [`hints-search.md`](./hints-search.md) § "Find with one
  search, prove with another".

Exemplars: `position/planners/finishes.ts` (in place, one try) and `position/planners/clears.ts`
(a new board a move, with restarts).

### `slide-planner.ts` — sliding-permutation search

Reach for it when the player slides tiles toward one arrangement. It
searches the board as the player sees it, one integer per cell, so two
boards that show the same picture are one position. A game supplies the
exact search's budget and `deepSearch`, and never when to spend them.
Exemplar:
`position/planners/slides.ts`. See
`hints-search.md` § "Sliding-permutation games".

### `position-store.ts` — the positions a breadth-first search reached

Reach for it when a hint searches breadth-first and stores what it has
seen. The game packs a position into a fixed number of words in a buffer it
reuses, and the store keeps them in one pool with an open-addressed index,
parent links and `lineTo`; a level's frontier is the index range the level
before appended. Measured, it is several times faster than a string key in
a `Map`. Exemplars: `position/planners/gathers.ts`,
and the exact search in `slide-planner.ts`.

### `permutation-planner.ts` — a staged plan over any permutation moves

Reach for it when every move permutes the cells the same way whatever the
board holds (and may turn the pieces it moves), and the hint should place
pieces in reading order, keeping the finished ones. The game supplies its
generator moves as `Effect`s (a described game's are its compiled moves', by
`moveEffect`; `effectOf` runs a move function on an identity board), the
board and the finished board; `planByStage` returns
segments whose `roles` name each move's part in a technique for the
narration, which `permutation-parts.ts` reads off a run's own moves (a tuck,
a cycle, a lining up, a twist, a swap). Move `2i` is generator `i` and
`2i + 1` undoes it. Pieces that share a value are interchangeable. A move that
depends on the board, such as Fifteen's gap, does not fit. A described game
plans by it through the planner `stages`
([`position/planners/stages.ts`](../src/engine/position/planners/stages.ts)), which is
the exemplar.

## `midend/` — what drives a game

Read this part when a change reaches undo, a deal, a save or the registry.
A game imports `registry.ts` alone from here: `registerGame` is the last
line of the `<id>.game.ts` the compiler writes, and `src/generated/games.ts`
loads every game's, written from the same list as the catalog. A game depends
on the `Game` interface, never on the midend.

- `midend.ts`: the history (undo, redo), the timer and the notifications. Its
  collaborators, each owning its own fields, are `midend-hints.ts` (the hint
  plan, and everything the player is being told about the board),
  `midend-input.ts` (the open press and gesture, and a hint step played as
  input), `midend-params.ts` (the params the next New game deals at),
  `midend-prefs.ts`, `hint-target.ts` (the moves to aim at), `midend-save.ts` (the run record and the save written and
  read) and `midend-animation.ts`.
- `save.ts`: the versioned save envelope; `move-upgrades.ts`: how a move an
  earlier build saved is read.

### `ui-snapshot.ts` — a `Ui` kept to be put back

Read it when your `Ui` holds more than plain data. A game calls neither
`copyUi` nor `restoreUi`; the midend does, for a
canceled press. What the copy can take is [`input.md`](./input.md) § "A
canceled press is the engine's".

### `same-value.ts` — whether two values hold the same thing

Read it when the midend throws comparing your state or `Ui`. A game calls
neither `sameValue` nor `sameShown`; the midend does, to keep
a move that changed nothing out of the history and to see whether an input
changed what the `Ui` shows ([`mechanics.md`](./mechanics.md) §
"interpretMove and UI_UPDATE"). Keep the state and the `Ui` to the kinds
`copyUi` takes; anything else throws by name.

### `completion-status.ts` — the status bar's completion words

Read it when you write `statusParts`. **A game never writes
`COMPLETED!`, `Auto-solved.` or `Auto-solver used.`**
The midend calls `completionStatus` and prefixes the words to whatever
the status bar says. An outcome that is not completion ("DEAD!",
"FAILED!") is the game's own phrase. `lint/no-game-completion-words.grit`
refuses a game string that says the words.

### `status-line.ts` — the status bar's moves, target and parts

Read it when a game has something of its own to say in the status bar. The
game returns it from `statusParts`, a part each, and an empty string for one
that has nothing to say now. The engine says the moves and the target before
them and puts the same gap between any two. A fill game writes none: what is
left on its board is counted by `fill/left.ts`.

### `rules-out.ts` — the key and help words of `Game.rulesOut`'s preference

Read it when a placement rules squares out at a glance. It holds the
`auto-cross` key the midend offers to a game declaring `rulesOut`, and
the help sentence `{{rules-out}}` writes from the game's words for it. The
behavior is the midend's (`docs/mechanics.md` § "Preferences").

## Libraries: `color/`, `random/` and `points/`

Read this part when you choose a color, draw random numbers, or put points on
a plane. Each is one helper made of parts, cataloged by its directory.

### `color/` — the palette

When you need a color, import `palette.ts`, the meanings. Beneath it
`colors.ts` holds the named colors, and beside it `materials.ts` those of beveled blocks, their walls and their goal; `color-token.ts` is how a color is declared and combined, and
`color-mkhighlight.ts` derives a bevel's highlight and lowlight. The rules:
[`rendering.md`](./rendering.md) § "The palette: three layers, meaning
first".

### `random/` — the seeded RNG

Draw every random number a generator uses from here. A seed gives the same
numbers on every run, which every seeded test and `dealt` board rests on;
`random.test.ts` holds that, a draw's range, and a copied or encoded state
continuing the stream. The stream is a port of upstream's `random.c`, but
nothing holds it to upstream's or to its own past: the app hands out boards,
never seeds, so changing which board a seed deals breaks no save and no
shared ID ([`doctrine.md`](./doctrine.md) § "Where the first games came
from"). A change to the stream moves every seeded deal, so the hint walks re-record
([`testing.md`](./testing.md) § "When the boards a seed deals move").

### `points/` — points at exact coordinates, and lines between them

`points.ts` holds a point as an exact fraction, the circle a board lays them
on, and the pass that finds which lines cross; `layout.ts` draws such a graph
with none crossing, from an answer a deal kept or from the lines alone
(`planar.ts`, a planarity test and a grid drawing; `geometry.ts`, the plane
geometry). `untangle.ts` plans moves that take crossings off such a board,
with `endgame.ts`'s journeys of several points near the end and `landing.ts`'s
account of where a drag can land. The board that puts points anywhere is the position board's
([`descriptions.md`](./descriptions.md)).

## Testing harness

Read it when a test needs a draw record, a dealt board or a hint pin.
[`src/engine/testing/`](../src/engine/testing/) is the in-process harness.
How to use it is [`testing.md`](./testing.md). The modules a game's own
test or a cross-game guard reaches for:

- **`fake-game.ts`.** The midend test suite's games
  ([`testing.md`](./testing.md) § "A double of a game").
- **`recording-drawing.ts`, `render-scenario.ts`, `svg-drawing.ts`.** The
  `RecordingDrawing` every render test drives, with `opsOfKind` and
  `paintsWith` to read its ops ([`testing.md`](./testing.md) § "Render
  scenarios" and `testing.md` § "Render-op vocabulary"). `dr.updates` holds
  the `drawUpdate` rects, off `ops`.
- **`painted-neighbors.ts`.** `paintedNeighbors(ops, size, background)`
  reads which palette indices sit side by side. Reach for it when the
  question is about two colors a player has to tell apart.
- **`drive-midend.ts`.** `driveMidend(game)` and `observeMidend(midend)`
  are what a midend told the app: the notifications, `last(type)`,
  `timerActive()` and `redraws()` ([`testing.md`](./testing.md) §
  "Observing a midend").
- **`absent-tiers.ts`.** `describeAbsentTiers` covers the cells a game
  refuses because no board of that size needs the tier.
  `describeDealtTiers` covers the cells that deal boards whose lowest
  solving cap is the tier asked for, with `seldom` for a cell that takes
  seconds a board.
- **`dealt.ts`.** `dealt` and `beginDealt` give a cross-game sweep its
  boards ([`testing.md`](./testing.md) § "Deal through `dealt`").
- **`deal-census.ts`.** `takingCensus` counts what a deal's draws came to,
  by listening where `contract/deal-census.ts` says them.
- **`enrollment.ts`, `hint-games.ts`.** How a cross-game guard derives its
  population ([`testing.md`](./testing.md) § "How a cross-game guard finds
  its population").
- **`engine-source.ts`, `test-source.ts`, `code-lines.ts`.** The engine's
  and the suite's comment-stripped code, and their shared stripper
  ([`testing.md`](./testing.md) § "A cross-game guard the hooks can
  narrow").
- **`hint-positions.ts`.** `describeHintPins` pins the position each hint
  rung is tested on, and a test file's further positions ([`testing.md`](./testing.md) § "Pinning a hint's positions").
  `hint-scan-report.ts` is the report a scan fails with.
- **`hint-binding.ts`.** The check that a rendered frame matches a step's
  words.
- **`slow.ts`.** `itSlow` defers a case to the slow tier
  ([`testing.md`](./testing.md) § "Running the slow tier").
- **`oklch.ts`, `polygon-yardstick.ts`.** Independent yardsticks, so a test
  cannot agree vacuously with the implementation it measures. Never import
  the implementation into them.
- **`presets.ts`, `preferred-draw-state.ts`, `win-flash.ts`.** A game's
  presets as a population, the draw state for a direct `redraw`, and a
  flash with no midend.

The rest serve one cross-game guard each (`ls src/engine/testing`).
