# A new game

How a game is written here from nothing to done, and which sections of the
other guides a game of its kind needs. It rests on
[`repo-layout`](../openspec/specs/repo-layout/spec.md) (where things live, the
scaffold), [`ts-engine`](../openspec/specs/ts-engine/spec.md) and the
`engine-*` specs beside it (the `Game` contract, one spec a subject),
[`testing`](../openspec/specs/testing/spec.md) and
[`help-pages`](../openspec/specs/help-pages/spec.md). A game's own rules are
`openspec/specs/<game>/spec.md`. The other guides are listed in
[`README.md`](../README.md) § "Documentation".

## What every game does

One session writes a game whole. Its solver, hint and renderer share one
state and one set of marks, so the writing is not divided among agents.

1. **Open the change**, `add-<game>`, and settle § "Before you start" in its
   `design.md`.
2. **Find the game's kind** in § "The route by kind of game". It names the
   sections of each guide the game needs, and the rest are skipped. A game
   the engine carries whole is born from its description and is not
   scaffolded: § "A game born from its description".
   **Every new game is born so (owner, 2026-12-19)**: a kind the engine
   cannot carry gains an engine capability, never game code, and the
   skeletons below are being retired (`one-route-for-a-new-game`).
3. **Scaffold.** `scripts/new-game.sh <gameId> [kind]` copies the skeleton
   of the game's kind ([`src/skeleton/`](../src/skeleton/README.md)) to
   `src/games/<gameId>/`, renamed for the game, registers it (§
   "Registering a game"), checks that the copy compiles, lints and passes
   its tests, and prints what the copy leaves undone: the list to work
   through. No existing game is required reading: the skeleton is a small
   game that plays, on the shared way for every concern that has one, and
   § "File anatomy" maps its files.
4. **Run the first verdict at once**: `npm run game -- <gameId>`
   ([`testing.md`](./testing.md) § "A game's verdict in one command"). It
   names, in one run, every record the new game owes and every guard that
   refuses it, before a line is changed, so none arrives one commit at a
   time later.
5. **Replace the skeleton's puzzle with yours, a concern at a time**: the
   board and the moves, the rules, the generator, the picture, the hint's
   sentences, and the catalog entry's words. Keep the game's own tests
   green, and run the verdict after each concern. Where your puzzle fits the
   shared way, change the puzzle's part and leave the shape. Where it does
   not, the guide for the concern says what else a game may do.
6. **Write the help page and the spec**: [`help-pages.md`](./help-pages.md),
   and § "What a game's spec holds". The spec is owed from the first verdict
   on: the scaffold takes `skip_specs` off an open `add-<game>` change.
7. **Capture the icons**: two committed PNGs, taken from the running game in
   the dev-only `?screenshot` mode
   ([`puzzle-icons`](../openspec/specs/puzzle-icons/spec.md)).
8. **Run the app and play it**, with pointer, keyboard and touch, and ask for
   a hint at every stage of a board. Have a subagent that did not write the
   game read the hint's words against the running board.
9. **Check § "Definition of done"**, commit, and bring the game to the owner:
   § "The acceptance gate".

## Sections

| Section | Read it when |
| --- | --- |
| The route by kind of game | you are starting a game, or a concern of one, and want only the sections its kind needs |
| A game born from its description | the player sets cells toward one answer, each cell a value or a link to a clue beside it |
| Before you start | the game comes from upstream or from an unfinished port, or its board is not fixed until the first move |
| File anatomy | you are deciding which file a thing goes in |
| Registering a game | the game plays in its tests and is not yet in the app |
| What a game's spec holds | you are writing or changing `openspec/specs/<game>/spec.md` |
| Comments, and what earns one | you are about to write a comment, or to cite a guide from one |
| A game with no upstream to check against | the game is new to the collection and nothing says what a right board is |
| Definition of done | you think the game is finished |
| The acceptance gate | the suite is green and you are about to call game-facing work done |

## The route by kind of game

Before each concern, read the opening of its guide (its `## What every
game does` and its `## Sections` table), then the sections below for your
kind, and any other whose "Read it when" is true of your game. A `##`
section named here is read with its `###` parts. Everything else in the
guides is for a game that is not yours. What the route has each kind read
is `node scripts/checks/guide-sections.mjs --route`: a passage that grows it
is one to weigh against a pointer.

**Which kind.** Ask what the player marks and how the board is solved:

| Kind | The player | Solved by | Exemplar |
| --- | --- | --- | --- |
| Cells with notes | types a value into a cell and pencils candidates | deduction | Unequal |
| Cells marked by state | sets each cell to one of a few states | deduction | the `grid` skeleton, Unruly |
| Edges and loops | marks the edges between cells, or joins things | deduction, with connectivity | the `edges` skeleton, Tracks |
| Moves and search | makes moves toward a goal, and no single move is forced | a search or a heuristic | Pegs |
| Hidden answer and feedback | guesses a hidden answer a row at a time, each row scored, and rules values out of an answer row | guessing against the scores, with deductions as marks | Guess, which is a description alone |

**Every game.**

- [`mechanics.md`](./mechanics.md) § "The params codec and validation";
  `mechanics.md` § "Params are declared once, on `paramConfig`", without
  its parts;
  `mechanics.md` § "The preset menu is a grid"; `mechanics.md` § "The Custom
  dialog"; `mechanics.md` § "interpretMove and UI_UPDATE"; `mechanics.md` §
  "A move you do not recognize is refused, never guessed"; `mechanics.md` §
  "Status".
- [`input.md`](./input.md) § "Targets and verbs", without its parts;
  `input.md` § "Button codes and a key held with Shift"; `input.md` § "A
  touch hold arrives as the right button"; `input.md` § "Keyboard cursors",
  without its parts.
- [`rendering.md`](./rendering.md) § "The first frame and a fresh draw
  state"; `rendering.md` § "The tile cache and the diff key", without its
  parts; `rendering.md` § "Overlay sidecars"; `rendering.md` § "The win
  flash"; `rendering.md` § "Sizing"; `rendering.md` § "The palette: three
  layers, meaning first", without its parts; `rendering.md` § "What a board
  looks like: pieces on a quiet surface".
- [`solver-and-generator.md`](./solver-and-generator.md) § "Every retry loop
  is bounded". While the deal is written, the first instrument is the deal
  walk's census of named cells, which says why each draw was thrown away,
  and `deal-profile` says where a slow one's time goes:
  `solver-and-generator.md` § "Bound a generator by its tail, not its
  median".
- [`hints.md`](./hints.md) § "The quality bar"; `hints.md` § "Writing the
  narration", without its parts; `hints.md` § "A sentence has parts";
  `hints.md` § "Bind the words to the marks"; `hints.md` § "The sentences
  live in the description"; `hints.md` § "The hooks a hinted game
  implements", without its parts; `hints.md` § "Name the rung a step speaks";
  `hints.md` § "Every step is a gesture"; `hints.md` § "Refusal wording comes
  from one module", without its parts. The other parts of the narration are read when a
  sentence meets the case its row names.
- [`hints-marks.md`](./hints-marks.md) § "Highlight, never perform";
  `hints-marks.md` § "Shade vs ring", without its parts; `hints-marks.md` §
  "Show the evidence as an area", without its parts.
- [`testing.md`](./testing.md) § "What a new game ships"; `testing.md` §
  "Pinning a hint's positions", without its parts; `testing.md` § "A game's verdict in one
  command"; `testing.md` § "What a game owes the cross-game guards",
  without its parts, which are for the author of a guard.
- [`engine-catalog.md`](./engine-catalog.md): its table, before writing any
  helper of your own.

**A game solved by deduction** (the first three kinds) adds:

- `solver-and-generator.md` § "One engine, two projections";
  `solver-and-generator.md` § "The deduction fixpoint", without its parts;
  `solver-and-generator.md` § "Guess-free generation", without its parts;
  `solver-and-generator.md` § "The difficulty contract";
  `solver-and-generator.md` § "A tier means exactly its rung";
  `solver-and-generator.md` § "The solvable-game contract";
  `solver-and-generator.md` § "A division into regions is the engine's",
  only where the board is divided into regions.
- `mechanics.md` § "Difficulty is a declared contract"; `mechanics.md` §
  "Mistake checking is part of done".
- `hints.md` § "Cognitive load: one step per hint"; `hints-marks.md` § "Group
  one firing into one step", without its parts.
- `descriptions.md` § "A kind of rule places its techniques": a technique
  that follows from one rule alone is placed on a kind, not stated; state
  only what is the game's own.
- It skips [`hints-search.md`](./hints-search.md) whole.

**Cells with notes** adds:

- [`hints-candidates.md`](./hints-candidates.md): its opening, and the
  sections its table sends your game to. No other kind opens it.
- `hints.md` § "The candidate walk stamps its own rungs".
- `mechanics.md` § "Pencil marks: the full note-taking UX".
- `input.md` § "The on-screen keypad"; `input.md` § "The numeric keypad never
  arrives".
- `rendering.md` § "The note-taking cell's picture".
- `solver-and-generator.md` § "Marks are checked like entries", and
  `solver-and-generator.md` § "The Latin family" where the board is a Latin
  square.
- `descriptions.md` § "The formula syntax", its paragraphs on a value that
  repeats (a line holding one value more than once) and on a game that
  grades on more than one scale.

**Cells marked by state** adds:

- `input.md` § "A mark that drags is a sweep".
- `hints-marks.md` § "Hatch the line the sentence names"; `hints-marks.md` §
  "Give the facts a notation", where a deduction rests on something the
  board does not show.
- `solver-and-generator.md` § "Giving a deductive game an Unreasonable tier",
  only where the game is to deal boards its deductions do not finish.
- It skips the keypad and the drag models.

**Edges and loops** adds:

- `input.md` § "A target that is not a grid square".
- `rendering.md` § "A mark that crosses tiles".
- `solver-and-generator.md` § "Edge games flag set edges only".
- `hints-marks.md` § "A mark on something that is not a cell";
  `hints-marks.md` § "Evidence for a connectivity deduction"; `hints-marks.md`
  § "Give the facts a notation".
- `engine-catalog.md` § "`square-edges.ts` — square-grid edges",
  first, on a grid of squares; `engine-catalog.md` § "`dsf.ts` —
  union-find"; `engine-catalog.md` § "`findloop.ts` — loop/bridge finding";
  `engine-catalog.md` §
  "`border-grid.ts` — the half-grid edge geometry" where the player
  draws walls between regions.
- `mechanics.md` § "Bespoke geometry" and `input.md` § "Giving a geometric
  game a keyboard", only where the board is not a grid of squares.
- It skips the keypad.

**Moves and search** adds:

- [`hints-search.md`](./hints-search.md): its opening, and the sections its
  table sends your game to.
- `hints.md` § "A board that is lost, dead, or past a search's reach".
- `descriptions.md` § "A planning game's position and moves": every planning
  game describes its position, moves and finish.
- `input.md` § "Drag models" and `input.md` § "Giving a drag game a
  keyboard", where pieces are dragged.
- `rendering.md` § "Animation and flash"; `rendering.md` § "Drag previews and
  blitters", where pieces are dragged.
- `hints-marks.md` § "Marks on tiles vs marks on cells".
- `solver-and-generator.md` § "Solve and the generator's aux";
  `solver-and-generator.md` § "One answer, even when it is hidden", where the
  answer is hidden.
- It skips the deduction sections above, and difficulty tiers unless the
  game has them.

**Hidden answer and feedback** adds:

- [`hints-search.md`](./hints-search.md): its opening; `hints-search.md` §
  "A hidden answer: marks for what is proved, a count for the guess";
  `hints-search.md` § "A hidden answer: one tracer, and a test that the hint
  cannot peek".
- `engine-catalog.md` § "`fill/` — the board of a fill game, laid out from its
  description", for a board probed by rows (`probed.row`): Guess is one.
- `solver-and-generator.md` § "One answer, even when it is hidden".
- `hints-marks.md` § "Give the facts a notation"; `hints-marks.md` § "Hatch
  the line the sentence names".
- `mechanics.md` § "Mistake checking is part of done", which checks the
  answer row and never a guess; `mechanics.md` § "Pencil marks: the full
  note-taking UX", for the answer row's notes mode.
- `input.md` § "The on-screen keypad".
- `descriptions.md` § "Checking a technique sound", for each rule-out the
  scores prove.
- It skips the deduction sections above, difficulty tiers and the generator:
  the answer is the desc, dealt at random, so `solver-and-generator.md` §
  "Every retry loop is bounded" has no loop to bound.

## A game born from its description

A fill game, whose player sets each cell to one of a few values toward one
answer, with clues on cells or lines and optionally a link from a cell to a
clue beside it, is written as its description alone: no `index.ts`, no
skeleton. A board of numbers the player notes candidates on is born too, its
hint the candidate walk. Exemplar: Kakurasu, born new. The born games are
those whose description has `catalog:` (`git grep -l '^catalog:' -- src/games`,
and `BORN_GAMES` for a guard); what a board may be beyond Kakurasu's, each
capability on its own, is a fixture under `src/engine/testing/fixtures/`
([`testing.md`](./testing.md) § "A capability is tested on a fixture"),
and a born game that uses it is found by grepping for its key.
Its directory holds
`<game>.description.yaml`, `<game>.plants.yaml` and `<game>.cases.yaml`,
and no test code ([`testing.md`](./testing.md) § "What a new game ships").

1. **Write the description** whole: help, rules, clues, techniques and
   their words as every described game does, and the parts a born game
   declares (`catalog:`, `play:`, `settings:`, `id:`, `deal:`, each as
   [`description.schema.json`](../src/describe/description.schema.json)
   says it; [`descriptions.md`](./descriptions.md) § "The file" for the
   rules of writing one). `npm run describe`
   compiles it and registers the game; a dev server does it on save.
2. **Measure the deal rate** before choosing the menu: what share of
   sampled answers each tier finishes, a size at a time. A size few deals
   finish is left off the menu, not tuned for.
3. **Test it in `<game>.cases.yaml`**: its `hint` pins, written by
   `npm run hint-scan -- <the cases file>`, and the IDs, params and
   positions only its statements decide, each with the outcome expected.
   The mistake outline is `mistake-outline.test.ts`'s, and the cross-game
   guards read the born game as they read any other.
4. **The rest of § "What every game does"** from its step 6: help, spec,
   icons, the app, done.

A gap the description cannot say is closed in `engine/fill/` or the
compiler, never by a file in the game's directory: the `game-lines` gate
check refuses TypeScript there.

## Before you start

**Triage what the game's author already knew was wrong with it**, where the
game came from upstream or from an unfinished port. The authors' status notes
and their triage are in `audit-author-known-issues`'s `audit.md`, and every deleted `.c`'s `TODO` block is in git
history (`git log --diff-filter=D`, which finds the audit too). The two disagree in both directions, so
read both. Put each point in the change's `design.md` as fix now, ask the
owner, or record and decline. A documented problem the game silently
reproduces is the one outcome to avoid.

**Check these interface risks before starting, not mid-change.**

| Risk | Stance |
| --- | --- |
| A board not fully determined until play starts (upstream `midend_supersede_game_desc`) | Implement `deal.supersededDesc`: [`mechanics.md`](./mechanics.md) § "A board decided at first click". |
| "Did this move change anything?" by comparing states | The engine's: the midend keeps a move that left the board as it was out of the history. Write no comparison of your own: [`mechanics.md`](./mechanics.md) § "interpretMove and UI_UPDATE". |
| Editor-only move letters (upstream `#ifdef EDITOR`) | Do not map them, and say so in `design.md`. |
| "Print this puzzle" | No printing exists. Do not promise it. |
| A params string upstream's encoder writes (a game ported from upstream) | Record every form the C `encode_params` writes in [`upstream-params.test.ts`](../src/puzzle/upstream-params.test.ts), so each still decodes. |

## File anatomy

The file shape a new game has is the skeleton's
([`src/skeleton/grid/`](../src/skeleton/grid/)). A game with no deduction or
no dealt board has no `solver.ts` or `generator.ts`, and a large game splits
further. The games written before the skeleton hold to it less evenly: take
the population of any row with `ls src/games/*/<file>`.

| File | Holds |
| --- | --- |
| `catalog.ts` | The game's entry in the app's list: its name and family. A directory without one is refused. |
| `<game>.description.yaml` | The rules, the techniques and their sentences, and the help page ([`descriptions.md`](./descriptions.md)). |
| `<game>.plants.yaml` | A defect planted in each stated technique, which the soundness check must find unsound ([`descriptions.md`](./descriptions.md) § "Checking a technique sound"). |
| `index.ts` | The `Game` object and its glue. |
| `state.ts` | The types, params and desc, and `executeMove`, here so that `hint.ts` can run a move without importing `index.ts`. |
| `solver.ts` | The deduction ladder, declared once and run two ways: to a fixpoint (the generator's gate, `solve`, `mistakes.find`) and one firing at a time (the hint). |
| `generator.ts` | A board, and the retry until it needs exactly the tier asked for. |
| `render.ts` | The picture, its tile cache and the hint's marks. |
| `hint.ts` | The hint's plan: the solver's firings turned into steps. Always its own file, however short. |
| `<game>.test.ts` | The game's own behavior. |
| `<game>-generation.test.ts` | Every board dealt needs its tier, and every rung fires on dealt boards. |
| `<game>-hint.test.ts` | A pinned position and sentence for every rung. |

A game with a drag preview adds a small `moves.ts`, so that `render.ts` can
simulate the release move without an import cycle
([`rendering.md`](./rendering.md) § "A simulated-release preview lives in `moves.ts`").

## Registering a game

**A game is registered by its own directory, and no shared file is
edited.** Its `index.ts` ends with `registerGame(<id>Game)`, and its
`catalog.ts` exports its catalog entry, the `PuzzleData` the home screen,
the puzzle page and the help render. [`src/games/index.ts`](../src/games/index.ts)
loads every directory's `index.ts`, and the load fails unless each directory
registers a game under its own name and has a `catalog.ts`. A registered game
is visible to every player at once.

**The scaffold writes both**, so that every cross-game guard reads the
game from the first verdict: no guard reads a game until it is registered.
The entry describes the skeleton's puzzle until you replace its words. A few
records kept by hand refuse a registered game until each has it.
`scripts/new-game.sh` prints them, and the failing guard names each.

**The entry names the game's family**, one of `puzzleFamilies`, which a
player browses by. Choose the family whose other members a player of the new
game would most want to try next. If none fits, add a family, but only once
it has a second member: `catalog-families.test.ts` refuses a family of one.
Work that needs a family as its population writes `puzzlesInFamily("latin")`
and never types the list.

## What a game's spec holds

`openspec/specs/<game>/spec.md` is read before working on the game and checked
against when changing it. It holds what a session could not get right from the
code alone, because the code says what happens and not what was meant.

**Every requirement's title leads with its subject and a colon**
(`### Requirement: Hint: A step rings the edges it decides and outlines what it reads`), and
the subjects stand in this order in every game's spec
([`repo-layout`](../openspec/specs/repo-layout/spec.md), "A game's spec is
ordered by subject"). Working on one concern of a game, read its subject.

| Subject | What its requirements state |
| --- | --- |
| `Rules` | the puzzle: its rules, what a move does to the board, what counts as solved or lost, what is a mistake and what Check & Save reports |
| `Params` | what the parameters are, how they are encoded, which are refused and why, what a preset or a title of the game's own means |
| `Description` | the description format as the parser reads it, what it refuses, and anything else a save or a shared link depends on |
| `Generation` | what each difficulty tier means, and what the generator promises of a board it deals |
| `Solver` | what the game's solver answers of a position, the search that counts a board's answers, and the Solve command |
| `Controls` | what each button, drag, key and keypad key does, note-taking included |
| `Preferences` | each preference of the game's own, and what it changes |
| `Hint` | everything about the hint: each technique by what it concludes and from what, the order they are tried in, its wording rules, its marks, when it refuses |
| `Status bar` | the words of the status bar, and when each shows |
| `Look` | a decision about how the game is drawn that is the game's own |

**A requirement is filed under one subject.** Where it covers two: anything
about the hint is `Hint`; which cells are flagged is `Rules` and how the flag
is drawn is `Look`; what a move does is `Rules` and which input makes it is
`Controls`; a refusal by `validateParams` is `Params` whatever it is about.
A difference from upstream goes under the subject it is a difference in.

`scripts/checks/spec-subjects.mjs`, in the gate, holds the titles, the order,
and the subjects a game owes, and its refusal names what is missing and how
to sort a spec. It reads the title and cannot tell that a requirement sits
under the wrong subject, so move one you find misfiled. A game whose change
is not archived yet has its spec only as that change's delta, and the check
holds the delta: the game is committed and pushed before the owner accepts
it, and archiving merges the spec as for any change.

**A spec does not hold a second copy of something stated elsewhere:**

- **what the game declares to the engine**, which the engine consumes and the
  help page is built from, such as `paramConfig`, the presets, `prefs`,
  `targetVerbs` and the hint's legend. State the promise the declaration
  cannot: what a missing field decodes to, why a size is refused, what a
  verb is for where its `does` string does not say;
- **a rule of the collection that the game merely follows**, which the engine
  capability states once. A requirement that would read the same with another
  game's name in it belongs there. Where the game departs, the departure is
  the requirement;
- **what the `Game` type or the registry says of every game**, and how a
  thing is built.

What a hand-written function does (`interpretMove`, a codec written out, the
round a solver runs its deductions in) is not declared, and the spec states
it. So is a promise a save or a link depends on that no test pins: what a
params string that leaves a field out decodes to, and a preference's key and
the order of its choices.

**No subject a game owes is left hollow.** Where everything the game would
say under one is a declaration's or the collection's, the subject keeps one
requirement that names the declaration or the shared requirement and states
each departure, or that there is none, so a reader of that subject alone
knows where to look. That pointer is for that case only. Where the subject
already says something of the game's own, a sentence that says a shared rule
applies, with its citation, is the copy again
([`repo-layout`](../openspec/specs/repo-layout/spec.md), "A subject a game
owes says what the game does there or where it is said").

**Specs to copy.** [`clusters`](../openspec/specs/clusters/spec.md) for a
cell-state game on the declared codec and `targetVerbs`;
[`palisade`](../openspec/specs/palisade/spec.md) for a game that takes its
input from a shared layer and has a search tier, with its `Controls` and
`Hint` pointers; [`keen`](../openspec/specs/keen/spec.md) for a Latin game
with notes;
[`inertia`](../openspec/specs/inertia/spec.md) for a game of movement and
search, which declares little and so states most of itself.

**A requirement is one behavior**, with no date, no change id and no
account of how it was decided. The gate holds its form, and
`openspec/config.yaml`, which the tool shows whoever writes a delta, holds
the rest. A change to something the spec already covers modifies that
requirement, so the spec keeps reading as the game and not as its history.

Writing a requirement from the code finds the code's bugs, and **a
requirement never states one as the rule**: it states what the help page and
the rest of the spec intend, its scenarios keep off the broken case, and the
bug is filed. Run every string and sentence a scenario quotes through the
game. A scenario that says what a hint's first step is names the board it was
seen on, because an earlier line firing first makes the general claim false.

## Comments, and what earns one

Write the comment the code cannot. Nothing in the gate notices when a comment
goes stale.

**Keep it local.** A comment describes the lines it sits above. It does not
describe what `state.ts` holds, how the midend will call you, or what another
game decided: those sentences are true when written and wrong within weeks.

**Point, don't paraphrase.** When the reader needs the neighbor, name it and
stop: the name is one jump away and never out of date. Cite a guide
by file and heading name, never by a section number.

**An assertion about behavior is a claim.** If a test checks it, say which,
and it survives the next change; unbacked, the next change falsifies it.

**Keep, always:** provenance (which upstream behavior this derives from), a
constraint that still binds together with the reason it binds, and why
something is deliberately absent. A reader cannot reconstruct those from the
code.

**Delete on sight:** a restatement of the line below it, a narration of how
the code used to be, a bare change id or design tag standing in for an
explanation, and a count written in prose, whose query goes in its place
([`method.md`](./method.md) § "A count written in prose is a census nobody
re-runs").

## A game with no upstream to check against

A game new to the collection has no second implementation to compare with.
Its change says what stands in for one, normally "every generated board is
uniquely solvable at exactly its stated difficulty" as a property test
([`testing.md`](./testing.md) § "What a new game ships").

- **Plan its ladder from its family's.** State its rules in its description
  first and run the inheritance report on it
  ([`descriptions.md`](./descriptions.md) § "What a candidate inherits"):
  which of the family's techniques stay sound under its rules, and which of
  its rules none of them reads.
- **Reuse the frontend of a shipped game whose task matches.** Take its data
  model, input and render shape, and change only the cell content and the win
  rule. Separate on Palisade's wall model is the exemplar.
- **Take the live errors from the rules.** Declare `Game.rules` and draw
  what it reports ([`rendering.md`](./rendering.md) § "Live errors are the
  rules'"): it flags only what no completion can mend.
- **Probe the edges of the parameter space before advertising a range.** Deal
  at the smallest and largest sizes `validateParams` accepts. Where a size
  provably cannot generate, refuse it in `validateParams` and cover the
  boundary with a behavioral test
  ([`solver-and-generator.md`](./solver-and-generator.md) § "Unlucky, impossible, and load-bearing validation").

## Definition of done

A game, or a change to one, is done when all of these hold:

- [ ] `npm run game -- <gameId>` is green: the gate's fast checks, the
      game's own tests and every cross-game guard's cases for it
      ([`testing.md`](./testing.md) § "A game's verdict in one command"). It
      says what it leaves to the push and to the app.
- [ ] The interface risks were checked before starting (§ "Before you start").
- [ ] Idiomatic TypeScript, not a transliteration
      ([`mechanics.md`](./mechanics.md) § "Idiomatic state, not a C transliteration").
- [ ] The render cache, its diff key and the first frame follow
      [`rendering.md`](./rendering.md)'s opening.
- [ ] The config-summary header renders, preferences go through the `prefs`
      hook, and the Custom dialog is wired ([`mechanics.md`](./mechanics.md)).
- [ ] A uniquely solvable game ships `mistakes.find`, which Check & Save
      depends on ([`solver-and-generator.md`](./solver-and-generator.md)
      § "The solvable-game contract").
- [ ] A game with pencil marks ships the full note-taking UX
      ([`mechanics.md`](./mechanics.md) § "Pencil marks: the full note-taking UX").
- [ ] Input was read against the frontend's traps, and the collection-wide
      touch guard is green ([`input.md`](./input.md)).
- [ ] A game with difficulty tiers declares `deal.tiers` and passes the
      cross-game contract guards ([`mechanics.md`](./mechanics.md)
      § "Difficulty is a declared contract").
- [ ] Behavioral tests sit at the lowest tier that fits, new render code
      ships a tier-2.5 test, and heavy tests are seed-deterministic and never
      clock-gated ([`testing.md`](./testing.md)).
- [ ] An explained hint that meets the quality bar ([`hints.md`](./hints.md)).
      A new game ships with its hint; one registered with `hint: DRAFT_HINT`
      is a draft.
- [ ] A help page in the standard shape, which `src/guards/help-coverage.test.ts`
      holds to the game ([`hints.md`](./hints.md) § "The help teaches the
      marks"). A mode the page names is written as a choice token
      ([`mechanics.md`](./mechanics.md) § "Params are declared once, on `paramConfig`").
- [ ] The app was run and the game played, and the owner has accepted its
      rendering, animation and input (§ "The acceptance gate").
- [ ] The openspec change was kept current and is archived on acceptance
      ([`work-management.md`](./work-management.md) § "Before archiving").

## The acceptance gate

A game-facing change ships on behavioral quality the owner has accepted:
rendering, animation and input, never a green suite alone. A suite that
asserts only state transitions can be green while the game does not render.
The rule of record is in
[`ts-migration`](../openspec/specs/ts-migration/spec.md). A shortfall is
never called "cosmetic" or "out of scope", and never deferred, without the
owner's approval.

1. **Land it behind a green suite**, make it reachable (`npm run dev`), and
   commit. Finished work is not held back for acceptance.
2. **The owner's acceptance closes the change.** Iterate on top if it is
   rejected. [`work-management.md`](./work-management.md) § "What the owner
   accepts" says which work needs it.
