# A new game

How a game is written here from nothing to done, and which sections of the
other guides a game of its kind needs. It rests on
[`repo-layout`](../openspec/specs/repo-layout/spec.md) (where things live, a
new game's one route), [`ts-engine`](../openspec/specs/ts-engine/spec.md) and
the `engine-*` specs beside it (the `Game` contract, one spec a subject),
[`testing`](../openspec/specs/testing/spec.md) and
[`help-pages`](../openspec/specs/help-pages/spec.md). A game's own rules are
`openspec/specs/<game>/spec.md`. The other guides are listed in
[`README.md`](../README.md) § "Documentation".

## What every game does

**A game is written as its description, with no TypeScript of its own.** What
the description cannot say is added to the engine, never to the game. One
session writes a game whole: its rules, techniques, sentences and marks share
one set of names.

1. **Open the change**, `add-<game>`, and settle § "Before you start" in its
   `design.md`.
2. **Find the game's kind** in § "The route by kind of game". It names the
   sections of each guide the game needs, and the rest are skipped.
3. **Write the description, its plants and its cases** in
   `src/games/<gameId>/` (§ "A game born from its description"), from the
   exemplar of the kind.
4. **Compile and run the first verdict**: `npm run describe`, then
   `npm run game -- <gameId>` ([`testing.md`](./testing.md) § "A game's
   verdict in one command"). It names, in one run, every record the new game
   owes and every guard that refuses it.
5. **Check each technique sound** and measure the deal rate, a tier and a
   size at a time, before choosing the menu.
6. **Write the help page and the spec**: [`help-pages.md`](./help-pages.md),
   and § "What a game's spec holds". The spec is owed from the first verdict
   on.
7. **Draw the icon**: `npm run icons -- <gameId> --id <game ID> --steps <n>`
   stores a position and draws its four pictures from it (the options are in
   [`scripts/icons.ts`](../scripts/icons.ts)). Pick the smallest board that
   looks like the game, about half played, and a square of it four or five
   tiles wide that cuts through no label: it is shown 48 pixels wide. Look at
   it in both schemes. Then write the game's first save with
   `npm run save-fixtures`.
8. **Run the app and play it**, with pointer, keyboard and touch, and ask for
   a hint at every stage of a board. Have a subagent that did not write the
   game read the hint's words against the running board.
9. **Check § "Definition of done"**, commit, and bring the game to the owner:
   § "The acceptance gate".

## Sections

| Section | Read it when |
| --- | --- |
| The route by kind of game | you are starting a game, or a concern of one, and want only the sections its kind needs |
| A game born from its description | you are writing a game's files, or the description cannot say something |
| Before you start | always, for whether it is a game or a variation of one here; and where it comes from upstream or an unfinished port, or its board is not fixed until the first move |
| What a game's spec holds | you are writing or changing `openspec/specs/<game>/spec.md` |
| Comments, and what earns one | you are about to write a comment, or to cite a guide from one |
| What stands in for a second implementation | always, for a new game: nothing outside it says what a right board is |
| Definition of done | you think the game is finished |
| The acceptance gate | the suite is green and you are about to call game-facing work done |

## The route by kind of game

Before each concern, read the opening of its guide (its `## What every
game does` and its `## Sections` table), then the sections below for your
kind, and any other whose "Read it when" is true of your game. A `##`
section named here is read with its `###` parts. The rest of
[`mechanics.md`](./mechanics.md), [`input.md`](./input.md) and
[`rendering.md`](./rendering.md) is about the engine's code that plays a
description: read them where the game needs a new engine capability. What the
route has each kind read is
`node scripts/checks/guide-sections.mjs --route`: a passage that grows it is
one to weigh against a pointer.

**Which kind.** Ask what the player marks and how the board is solved:

| Kind | The player | Solved by | Exemplar |
| --- | --- | --- | --- |
| Cells with notes | types a value into a cell and pencils candidates | deduction | Kakurasu |
| Cells marked by state | sets each cell to one of a few states | deduction | Unruly |
| Edges and loops | marks the edges between cells, or joins things | deduction, with connectivity | Slant, Tracks |
| Moves and search | makes moves toward a goal, and no single move is forced | a search or a heuristic | Pegs |
| Hidden answer and feedback | guesses a hidden answer a row at a time, each row scored, and rules values out of an answer row | guessing against the scores, with deductions as marks | Guess |

**Every game.**

- [`descriptions.md`](./descriptions.md) § "Words this guide uses";
  `descriptions.md` § "The file"; `descriptions.md` § "Reading a failure".
  A field's meaning is in
  [`description.schema.json`](../src/describe/description.schema.json).
- [`hints.md`](./hints.md) § "The quality bar"; `hints.md` § "Writing the
  narration", without its parts; `hints.md` § "A sentence has parts";
  `hints.md` § "Bind the words to the marks"; `hints.md` § "The sentences
  live in the description". The other parts of the narration are read when a
  sentence meets the case its row names.
- [`hints-marks.md`](./hints-marks.md) § "Highlight, never perform";
  `hints-marks.md` § "Show the evidence as an area", without its parts.
- [`testing.md`](./testing.md) § "What a new game ships"; `testing.md` §
  "Pinning a hint's positions", without its parts; `testing.md` § "A game's
  verdict in one command".

**A game solved by deduction** (the first three kinds) adds:

- `descriptions.md` § "The formula syntax", without its parts;
  `descriptions.md` § "A kind of rule places its techniques": a technique
  that follows from one rule alone is placed on a kind, not stated; state
  only what is the game's own.
- `descriptions.md` § "Checking a technique sound"; `descriptions.md` §
  "The answer check".
- [`solver-and-generator.md`](./solver-and-generator.md) § "Guess-free
  generation", without its parts; `solver-and-generator.md` § "A tier means
  exactly its rung"; `solver-and-generator.md` § "A size that cannot carry a
  tier".
- `hints.md` § "Cognitive load: one step per hint".
- It skips [`hints-search.md`](./hints-search.md) whole.

**Cells with notes** adds:

- `descriptions.md` § "What a placement rules out".
- [`hints-candidates.md`](./hints-candidates.md): its opening.

**Cells marked by state** adds:

- `hints-marks.md` § "Hatch the line the sentence names"; `hints-marks.md` §
  "Give the facts a notation", where a deduction rests on something the
  board does not show.
- `solver-and-generator.md` § "Giving a deductive game an Unreasonable tier",
  only where the game is to deal boards its deductions do not finish.

**Edges and loops** adds:

- `hints-marks.md` § "A mark on something that is not a cell";
  `hints-marks.md` § "Evidence for a connectivity deduction"; `hints-marks.md`
  § "Give the facts a notation".

**Moves and search** adds:

- `descriptions.md` § "A planning game's position and moves"; `descriptions.md`
  § "What a dead end says"; `descriptions.md` § "Checking a dead-end claim
  sound".
- [`hints-search.md`](./hints-search.md): its opening, and the sections its
  table sends your game to.
- `solver-and-generator.md` § "One answer, even when it is hidden", where the
  answer is hidden.

**Hidden answer and feedback** adds:

- [`hints-search.md`](./hints-search.md): its opening; `hints-search.md` §
  "A hidden answer: marks for what is proved, a count for the guess".
- `descriptions.md` § "Checking a technique sound", for each rule-out the
  scores prove.
- `solver-and-generator.md` § "One answer, even when it is hidden".

## A game born from its description

A game's directory holds three files, and no other:

| File | Holds |
| --- | --- |
| `<game>.description.yaml` | The whole game: help, rules, clues, techniques and their words, and `catalog:`, `play:`, `settings:`, `id:`, `deal:` ([`descriptions.md`](./descriptions.md) § "The file"). |
| `<game>.plants.yaml` | A defect planted in each stated technique, which the soundness check must find unsound (`descriptions.md` § "Checking a technique sound"). |
| `<game>.cases.yaml` | The hint pins, written by `npm run hint-scan -- <the cases file>`, and the IDs, params and positions only the statements decide, each with the outcome expected ([`testing.md`](./testing.md) § "What a new game ships"). |

**It is registered by being there.** `npm run describe` writes the game's
registration and catalog entry from `catalog:`, and a dev server does it on
save. A registered game is visible to every player at once, and every
cross-game guard reads it. The family a
player browses it under is read off `freedom` and `produces`
([`family.ts`](../src/describe/catalog/family.ts)), so say in `produces` what
the player makes. A new family needs a second member
(`catalog-families.test.ts`).

**Its `name:` is the one most players know the puzzle by**, unless somebody holds
that as a US or EU trademark for games: look it up first. Where only enthusiasts
know that name, a plain word that says what the puzzle is about is clearer:
Bridges, and not Hashi. Of two clear names take the shorter, in letters: Fifteen,
and not 15 Puzzle. Any other name goes in
`aliases`, and one that is a trademark is marked ® in `similar`. Its address is
computed from the name (`CatalogLookups.addressOf`), and its id opens it too. The
id is what saves are kept by and never changes, so the guides and the code call a
game by its id: Loopy is Slitherlink.

**It is on the home screen's map by being there too**
([`map.ts`](../src/describe/catalog/map.ts)). Where it gives a capability its
second game, `npm run describe` names the capability: give it a player's word
in [`labels.ts`](../src/describe/catalog/labels.ts), or list it there as one
the map leaves out. A test holds this. Then look at the map in the app.
Its rules join it to other games too
([`traits.ts`](../src/describe/catalog/traits.ts)): press it on the map, and where
a game that plays alike is not among what lights up, look for the trait missing.

A board is one of two kinds: a **fill board** (`engine/fill/`), whose player
sets cells, edges or links toward one answer, and a **planning board**
(`engine/position/`), whose player moves pieces toward a finish. The games of
each are those with `catalog:` (`git grep -l '^catalog:' -- src/games`, and
`BORN_GAMES` for a guard). What a board may be beyond the exemplar's, each
capability on its own, is a fixture under `src/engine/testing/fixtures/`
([`testing.md`](./testing.md) § "A capability is tested on a fixture"), and a
game that uses it is found by grepping for its key.

**Measure the deal rate before choosing the menu**: what share of sampled
answers each tier finishes, a size at a time. A size few deals finish is left
off the menu, not tuned for.

**A gap the description cannot say** is closed in `engine/` or the compiler,
with a fixture that uses it, never by a file in the game's directory: the
source rule [`games-hold-yaml.ts`](../scripts/checks/source-rules/games-hold-yaml.ts)
refuses anything there but YAML.

## Before you start

**Ask first whether it is a game at all** (the owner, 2026-10-31). Compare its
rules with those of its nearest game here, as descriptions:

- it only adds a rule or a clue, so that game's techniques all stay sound: a
  **modifier** of that game;
- it shares that game's board and most of its techniques, which stay sound in
  the other: a **ruleset** in that game's description;
- it is a kind of that game to a player, and brings pieces, marks, a deal or a
  hint of its own: a whole game **listed as a ruleset** of it
  (`catalog: { ruleset: { of } }`), with its own id, saves and links and no
  card. A modifier that would crowd the board with another kind of mark is one
  too (Sheepfold beside Loopy);
- only how boards are dealt differs: a **setting**;
- neither keeps the other's techniques: a game of its own.

Notes the player makes, how a piece is drawn and what the hint reasons from do
not make a game. A puzzle asked for by name as a game is put to the owner with
this answer before it is built. Listing a game either way is an edit to its
`catalog:` block, which costs a player nothing; folding one description into
another costs its saves and links.
Where reading the rules does not settle it, the report of
[`descriptions.md`](./descriptions.md) § "What a candidate inherits" computes it.

**Then screen it, before writing a technique.** State its rules, its play and how
its answer is drawn in `research/technique-check/candidates/`, and run
`SCREEN=<game>` ([`research/technique-check/README.md`](../research/technique-check/README.md)).
Its last line says whether small boards have one answer and whether one
technique of its family finishes them all, which is a shallow game. It
cannot say that a game is fun, and a poor share may be the draw's fault and not
the rules'.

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
| A board not fully determined until play starts (upstream `midend_supersede_game_desc`) | The engine's `deal.supersededDesc`: [`mechanics.md`](./mechanics.md) § "A board decided at first click". |
| Editor-only move letters (upstream `#ifdef EDITOR`) | Do not map them, and say so in `design.md`. |
| "Print this puzzle" | No printing exists. Do not promise it. |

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
`Controls`; a refusal of a game's params is `Params` whatever it is about.
A difference from upstream goes under the subject it is a difference in.

`scripts/checks/spec-subjects.mjs`, in the gate, holds the titles, the order,
and the subjects a game owes, and its refusal names what is missing and how
to sort a spec. It reads the title and cannot tell that a requirement sits
under the wrong subject, so move one you find misfiled. A game whose change
is not archived yet has its spec only as that change's delta, and the check
holds the delta: the game is committed and pushed before the owner accepts
it, and archiving merges the spec as for any change.

**A spec does not hold a second copy of something stated elsewhere:**

- **what the game's description declares**, which the engine consumes and the
  help page is built from, such as its settings, its boards, its verbs and
  the hint's legend. State the promise the declaration cannot: what a missing
  field decodes to, why a size is refused, what a verb is for where its
  `does` string does not say;
- **a rule of the collection that the game merely follows**, which the engine
  capability states once. A requirement that would read the same with another
  game's name in it belongs there. Where the game departs, the departure is
  the requirement;
- **what the `Game` type or the registry says of every game**, and how a
  thing is built.

A promise a save or a link depends on that no test pins is the spec's: what a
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
cell-state game;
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

Writing a requirement from the game finds its bugs, and **a requirement never
states one as the rule**: it states what the help page and the rest of the
spec intend, its scenarios keep off the broken case, and the bug is filed. Run
every string and sentence a scenario quotes through the game. A scenario that
says what a hint's first step is names the board it was seen on, because an
earlier line firing first makes the general claim false.

## Comments, and what earns one

Write the comment the code cannot. Nothing in the gate notices when a comment
goes stale.

**Keep it local.** A comment describes the lines it sits above. It does not
describe what another file holds, how the midend will call you, or what a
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

## What stands in for a second implementation

A new game has no other implementation to compare with.
Its change says what stands in for one, normally "every generated board is
uniquely solvable at exactly its stated difficulty", which the `tiers` cases
of its `cases.yaml` hold ([`testing.md`](./testing.md) § "What a new game
ships").

- **Plan its ladder from its family's.** State its rules in its description
  first and run the inheritance report on it
  ([`descriptions.md`](./descriptions.md) § "What a candidate inherits"):
  which of the family's techniques stay sound under its rules, and which of
  its rules none of them reads.
- **Start from the description of a shipped game whose task matches**, and
  change only what a cell holds and what wins.
- **Take the live errors from the rules**
  ([`descriptions.md`](./descriptions.md) § "Where a rule breaks"): they flag
  only what no completion can mend.
- **Probe the edges of the parameter space before advertising a range.** Deal
  at the smallest and largest sizes the description accepts. Where a size
  provably cannot generate, have the description refuse it, and pin the
  refusal in a case ([`solver-and-generator.md`](./solver-and-generator.md)
  § "Unlucky, impossible, and load-bearing validation").

## Definition of done

A game, or a change to one, is done when all of these hold:

- [ ] `npm run game -- <gameId>` is green: the gate's fast checks and every
      cross-game guard's cases for the game
      ([`testing.md`](./testing.md) § "A game's verdict in one command"). It
      says what it leaves to the push and to the app.
- [ ] The interface risks were checked before starting (§ "Before you start").
- [ ] Every technique and dead-end claim has a soundness verdict and a plant.
- [ ] Its `cases.yaml` pins every rung its hint speaks, and holds its tiers.
- [ ] An explained hint that meets the quality bar ([`hints.md`](./hints.md)).
      A new game ships with its hint: one without is a draft.
- [ ] A help page in the standard shape, which `src/guards/help-coverage.test.ts`
      holds to the game ([`hints.md`](./hints.md) § "The help teaches the
      marks").
- [ ] A spec, and an icon.
- [ ] The app was run and the game played, and the owner has accepted its
      rendering, animation and input (§ "The acceptance gate").
- [ ] The openspec change was kept current and is archived on acceptance
      ([`work-management.md`](./work-management.md) § "Before archiving").

## The acceptance gate

A game-facing change ships on behavioral quality the owner has accepted:
rendering, animation and input, never a green suite alone. A suite that
asserts only state transitions can be green while the game does not render.
The rule of record is the `game-acceptance` capability. A shortfall is never
called "cosmetic" or "out of scope", and never deferred, without the owner's
approval.

1. **Land it behind a green suite**, make it reachable (`npm run dev`), and
   commit. Finished work is not held back for acceptance.
2. **The owner's acceptance closes the change.** Iterate on top if it is
   rejected. [`work-management.md`](./work-management.md) § "What the owner
   accepts" says which work needs it.
