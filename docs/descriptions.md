# Descriptions Guide

How a game's deduction techniques are stated in a description and compiled
into the solver, its rules into its answer check, and a planning game's
moves, finish and dead-end claims into the rules it plays by. The normative
statements are in the specs:
[`latin-solver`](../openspec/specs/latin-solver/spec.md) ("The Latin ladder
is compiled from its description", "A compiled firing is recorded with a
reason built from its binding", "A game's answer check is compiled from its
rules"),
[`described-position`](../openspec/specs/described-position/spec.md) and
[`build-pipeline`](../openspec/specs/build-pipeline/spec.md) ("Only the
compiled descriptions are generated into the source tree", "Every command
generates the compiled descriptions it reads", "A compiler change shows in a
diff"). The parser and the compilers are
[`src/describe/`](../src/describe/). The runtime the compiled code calls is
[`engine/solve/describe-runtime.ts`](../src/engine/solve/describe-runtime.ts), and a
planning game's rules are the engine's
[`engine/solve/position-runtime.ts`](../src/engine/solve/position-runtime.ts), the
engine's because the engine and games import nothing above them. The
development tools that also read a description's rules, the soundness
checkers, are under [`research/`](../research/): the gate
compiles them, and CI runs their quick guards, each file named
`*.guard.test.ts` (`npm run test:research-guards`), so a change to
`src/describe/` that breaks a tool fails there. A long run prints a line of
progress as it goes through `research/progress.ts`, since vitest shows no
`console` output from a file until it ends.

## What every game does

Every game has a description, `src/games/<id>/<id>.description.yaml`, which
holds at least its help page ([`help-pages.md`](./help-pages.md)); the file
itself is § "The file".

**The description is the whole game**: `npm run describe` compiles it into
`src/generated/`, which is ignored by git and never edited, and registers the
game ([`new-game.md`](./new-game.md) § "A game born from its description").
Every command that reads a compiled module writes them first; a new Vitest
config or npm script that imports a game takes the same step
(`vite-plugins/describe.ts`). The engine builds the ladder on the board's
clues, deals by the description, and checks an answer by its rules.

A fill game, whose player fills in an answer:

1. **States its techniques.** It places the library's with `use` and states its own
   (§ "The formula syntax", § "A statement's order is behavior"); the Latin
   library is [`engine/solve/latin.description.yaml`](../src/engine/solve/latin.description.yaml).
   Its `names` block says what a player calls each, by the technique's id or a
   rung it is recorded under (a library's by its rung): Check & save names a
   move by it, and the compiler refuses a ladder technique with none
   ([`hints.md`](./hints.md) § "Judging the last move"). A board of notes
   names the candidate walk's own deducing rungs too (`single`, and `dup`
   and `regionsFull` where a placed value reaches other cells,
   `hiddenSingle` where a unit holds every value): the walk's game refuses
   to build without them, as a judged move could otherwise name
   nothing it takes.
2. **Checks every technique it states sound** with
   `npx vitest run -c research/technique-check/vitest.config.ts describe-check`,
   which records each verdict in `src/describe/soundness.json`. The gate
   fails on a compiled technique with no verdict for its statement as it
   reads now (§ "Checking a technique sound").
3. **Answers by its rules.** It states no completion check: the engine asks
   the compiled rules of a filled board (§ "The answer check").

A planning game, one whose player moves pieces toward a finish rather than
filling in an answer, states a position and its moves in place of an answer
and techniques (§ "A planning game's position and moves"), and:

1. **Checks every dead-end claim sound** with
   `npx vitest run -c research/technique-check/vitest.config.ts dead-end-check`
   (§ "Checking a dead-end claim sound").

## Sections

| Section | Read it when |
| --- | --- |
| Words this guide uses | a word here reads as jargon |
| The file | you write a description, or one fails to load |
| Reading a failure | a description has an error, or a compiled module throws or does something you did not write |
| The formula syntax | you write or read a technique |
| What a technique compiles to | you read a compiled module, or a statement is slow |
| The runtime a ladder runs on | you solve or hint a described game, or its board is not a Latin square |
| A statement's order is behavior | you restate a technique, or a hint changes after a description edit |
| A conclusion that is false is a contradiction | a technique must refuse a board, or a solver reports a false ambiguity |
| The answer check | you decide whether a board is solved |
| Where a rule breaks | a game's live error marks are wrong or missing, or you write a rule whose breach should show |
| A kind of rule places its techniques | a rule is "this group holds exactly k", and you would state its techniques by hand |
| What a placement rules out | a placed thing rules out squares the player would cross by hand |
| A firing's reason is built from its binding | a hint's words need a fact about a firing, or a Check must say what its tried value broke |
| What the compiler checks of a wording | you write a wording, or `npm run describe` reports one |
| Checking a technique sound | you state or edit a technique, or the gate reports one unchecked |
| A planning game's position and moves | you describe a planning game, or its moves or finish change |
| What a dead end says | a dead-end claim names cells a player can see |
| Checking a dead-end claim sound | you state or edit a dead-end claim, a move or a finish, or the gate reports a claim unchecked |
| What a candidate inherits | you plan a new game's ladder, or ask what another game's techniques would do under a game's rules |
| Judging a family moved onto its description | you move hand-written games onto their descriptions, or judge a change that did |
| What this builds on | you design a new part of the language or the engine, or write about the approach |

## Words this guide uses

- **Born**: a game whose description has `catalog:`, which every game's
  has. The compiler writes its `<id>.game.ts`, and its entry in the
  collection's catalog (`src/generated/catalog.ts`) and in the module that
  loads every game (`src/generated/games.ts`). Its directory holds YAML
  alone. *Born new* never had a hand-written game; *moved* had one.
- **Technique**: one deduction, `for` binders, a `premise` and what it
  `conclude`s, compiled to a function the ladder runs.
- **Ladder** and **tier**: the techniques by difficulty, easiest first;
  `tiers:` names the difficulties, and a tier's ladder is its techniques and
  those below.
- **Firing**: one binding of a technique's binders where its premise holds.
  Its conclusion is a step's move, and its binding the step's reason.
- **Rung**: what a step is recorded under: a technique's `rung:`, an arm's
  where `arms` split it, else its id. `names:` says what a player calls
  each.
- **Walk**: how the hint goes through a board: the fill walk runs the
  ladder on the marks the player can make; a board of notes runs the
  candidate walk (`engine/fill/candidates.ts`) on its candidates.
- **Partition** and **part**: a division of the cells, named in
  `space.regions`, dealt by the board or cut by a formula
  (`blocks(a, b)`); a part is one piece, `cage(c)` the one holding `c`.
  A clue `at:` a partition sits one a part.
- **Unit**: a set of cells a rule reads as one line or group: a row, a
  column, or each part of a partition `units` lists.
- **Slot**: a place beyond either end of a row or column, `space.slots`,
  where a clue that sees along the line sits (Towers').
- **Kind**: a clue kind, one entry of `clues:`; a *kind of rule* is
  `kinds.ts`'s, one placement standing for its techniques (§ "A kind of
  rule places its techniques").
- **Dealt**: given by the board, not by the rules: a dealt clue, partition
  or relation.

## The file

A description is YAML, read by one loader
([`describe/load.ts`](../src/describe/load.ts)) under YAML 1.2's core schema
and validated against
[`description.schema.json`](../src/describe/description.schema.json).
`npm run describe`, the help build, the tests and the research tools all
read through it; the app never does.

**The schema is the one statement of what each field means**, in its
`description` strings: read a field there, and change what a field means
there. `npm run describe` generates the TypeScript the compiler reads the
file as from it (into `src/generated/`, by
[`schema-types.ts`](../src/describe/schema-types.ts)), each description its
JSDoc, so an editor shows the same words over a YAML key and over the code
that reads it, and the typecheck refuses code that reads a field the
schema lacks. `description.ts` names what it needs of the generated types,
adding only what `load.ts` adds to a file. This section holds what a field's
description cannot: the rules for writing one, and why.

- **Quote every formula, or write it as a block scalar** (`>-` folds a long
  one onto several lines, joined by spaces). Unquoted, `forall c in cells:
  known(c)` is a map and a leading `{` a flow mapping, and the load fails at
  the field or at YAML's own parse rather than reading as something else.
- **A comment is a `#` line above what it explains.** There is no `note`
  field: the soundness fingerprint reads the statement, never its comment.
- **A game's description states its help first and its rules after**, so a
  reader meets the prose rules beside the formal ones. A rules section is
  whole or absent; the schema says what each part requires.
- **Only a library, a description with techniques and a planning game's
  description compile.** A game whose hint deduces nothing still writes
  `techniques: []` to compile (Wordguess), and needs no `tiers` for it. `npm run describe` names a description with `steps` that does not
  compile, at `--quiet` too, and without `--quiet` every other one it skips.
- **A clue revealed during play is a dealt clue**: a guess's score, an
  opened square's number, a fired laser. The game builds `Dealt` from its
  state on each hint and solve, and nothing declares where a clue came from,
  since nothing would read it: the checker covers every set of clues a board
  could show. Mines rebuilds it after each opening and keeps the marks,
  since an opening only adds a clue.
- **What the game guarantees of a clue kind is a rule.** The checker deals
  any clues, so a guarantee left unstated is a board a technique was never
  sound on: Boats' fleet names each length once, and without the rule its
  `total` was unsound on two entries of one length; Tracks deals exactly
  two ends, and without its `ends` rule `closeLoop` was unsound on a board
  dealt none, where a lone loop is an answer.
- **A table the language cannot state is dealt as clues**, and its `means`
  states what holds of it. Wordtrail's word list reaches its techniques as
  a board clue, `trail`, one for each path of the letters that spells a
  word; without `means` saying a trail is a path, `onlyLength` was unsound
  on trails no path could be.
- **A clue that says nothing of the answer itself means `true`**, and the
  answer check reads nothing of it: Signpost's arrows, which its domain and
  its `to` read.
- **A technique reading a part's clue reads only a part that has one**
  (`r in cage where clue(sum, r) != none`, the `grading` fixture's). A clue
  at a part is the answer's, so a blank board shows none, and a conclusion
  that is false is a contradiction: else the search finds no answer.
- **State a rule over a row's run by the row and a place along it**, not by
  its cell, so a break is drawn as one bar (§ "Where a rule breaks").
- **A layout upstream's IDs need is a property of a kind** of `id:`'s
  segments (`apart`, `before`, `after`, `lastRun`, `counts: false`, `sides`,
  `glyphs`), never a kind of its own; a kind is added only for a shape
  another game could write. A value is written as the board draws it
  (`glyphs`, Salad's letters under one ruleset and numerals under the
  other), so a ruleset that draws letters writes them too.
- **A hand-written game's saves may break when it is moved onto a
  description**: the owner approved that for the whole initiative
  (2026-11-22), so a later change states the break and does not ask.
- **The compiler reads a description with every variation applied.** One
  ladder runs on every board the game deals, and a name a board's variations
  leave out is empty there, so a technique over it binds nothing (Solo's
  killer techniques on a board with no cages). A clue kind a ruleset
  `deals` is so too: empty on another ruleset's board, whose ID neither
  writes nor reads it.
- **A variation's word is read off what it does, never written.** One that
  only `add`s is a modifier, since an added rule only removes answers and
  every sound technique stays sound. One that `replace`s a block is a
  ruleset, checked on its boards and the plain game's. A change to the deal
  alone is a setting and has no variation. `src/guards/variations.test.ts`
  refuses a game whose field declares the other word, and plays each
  variation off and on: a capability a variation adds is built on boards
  with it on, so a board with it off is where it breaks.
- **What the engine's fill board reads** (`play:`, `deal:`, `settings:`,
  `id:`, `catalog:`) is each its schema description, and the module named
  there; the compiler is [`compile-fill.ts`](../src/describe/compile-fill.ts),
  a module a concept in [`fill/`](../src/describe/fill/), and each capability
  has a fixture under `src/engine/testing/fixtures/`
  ([`testing.md`](./testing.md) § "A capability is tested on a fixture").
  A born game's compiled `<id>.game.ts` is `fillGame` of its module, or
  `positionGame` of a planning game's
  (§ "A planning game's position and moves").
- **A mode states the keys of `play:` it takes**, in `MODE_TAKES`
  ([`mode-keys.ts`](../src/engine/fill/mode-keys.ts)), and the compiler
  refuses any other by name: a key a mode ignores would otherwise do nothing
  without a word. A planning game's are `POSITION_PLAY_KEYS`. When a mode comes
  to read a key, name it in the mode's list and state it on a fixture of the
  mode: `mode-keys.test.ts` plays a board with each key and without, and fails
  on one that changes nothing a player sees. A key that only some boards of a
  mode take (an answer on the cells, a square grid) is a `check` in `fill/`.
- **A setting that restricts another says so in the description** (a choice's
  or a variation's `tiers` and `only`), and the dialog, the refusal and the
  help follow (`engine/game-id/only.ts`). A field that restricts others may
  itself be restricted by the ruleset alone, which that file refuses at run
  time, not the compiler. Upstream's one letter for several settings is a
  `code` setting, not a setting that keeps the combined value.

## Reading a failure

`npm run describe`, and the dev server, report a description's errors at
`file:line:col`, with the path of the node
(`build-pipeline`, "A description's errors name their file, line and column,
all of them in one run"). The column is inside the formula where it does not
parse; a compile error names where its formula or technique starts. An error
in a technique placed as a kind of rule is at the placement. A description
with an error has no module, so an import of it fails until it is fixed.

In a compiled module, the comment above a block names the line it came from
and the formula as written, and after a technique's formulas, the definitions
they read, which are written out where they are used. A stack frame in
`src/generated/` is that far from the YAML.

`npm run describe -- --expanded <name>` prints a description as the compiler
receives it: kinds expanded, `given: [value]` stated, break clauses in
`define`, phrases in place.

`value(x)` compared to a number the domain does not have is refused: a square or
edge not marked holds `none`, never 0, so say `not known(x)`.

In the compiler, an error is blamed on the node it was reading
(`describe/errors.ts`), which works because the loader registers each node by
identity: a rewrite that copies a parsed formula loses its line and text.

## The formula syntax

What each form and library function means is
[`openspec/specs/description-formulas`](../openspec/specs/description-formulas/spec.md);
this section is what a writer keeps at hand. The parser is
[`describe/expr.ts`](../src/describe/expr.ts). Lowest precedence first:

| Form | Meaning |
| --- | --- |
| `forall B: P`, `exists B: P` | over every binding of the binders `B` |
| `with place(c, d): P` | `P` read on the marks with `c` (or each member of a set `c`) holding `d`, nothing propagated |
| `P iff Q`, `P implies Q` | `implies` is right-associative |
| `P or Q`, `P and Q`, `not P` | short-circuiting, so a premise can guard what it reads |
| `a = b`, `!=`, `<`, `<=`, `>`, `>=` | `=` compares numbers, elements, truths and sets |
| `x in S`, `x not in S`, `S subset T` | membership |
| `a + b`, `a - b` | on sets, union and difference |
| `a * b`, `a / b`, `a mod b`, `-a` | `/` truncates; the checker reads it only by a number the board fixes |
| `f(a, ...)` | a library function, a definition, or an answer or mark function |
| `\|S\|`, `{a, b}`, `{x in S where P}` | size, a set, a comprehension |

**Binders** follow `forall`, `exists`, an aggregate and a technique's `for`:
`x in S` (each member) or `x = t` (a name for a term), each optionally
followed by `where P`, which skips a binding. A binder's set may read the
binders before it. A quantifier or aggregate, but not a technique's `for`,
may also bind `fill f of S [from cand]`: each assignment of a value to every
cell of `S`, from its candidates where `from cand` is said, read `f(x)`. A
filling satisfies only what its `where` says, the Latin rule included:
Towers' line says `distinct(f(x) over x in L)`.

**Aggregates**: `count(B)`, `sum(B of t)`, `prod(B of t)`, `min(B of t)`,
`max(B of t)`, `the(B)`, `distinct(t over B)`, `set(t over B)`,
`common(t, u over B)`. Without `of`, a term is the last binder. `common` is
how many values the two terms share over the bindings, each as often as both
hold it (a row's colors in another, wherever they stand); its values are
numbers under 32, and one outside that is shared with nothing.

**A built-in function is one entry** of the table
[`describe/builtins.ts`](../src/describe/builtins.ts) assembles: its arity,
its generated code and its `Traits`, what the compiler's passes may take it to
do, every one required. A pass reads a trait, and keeps no list of names for
it. The entry's z3 reading goes in the checker's `describe-check.ts`, or the
typecheck fails.

**Names and functions** are those, and the ones
[`compile-geometry.ts`](../src/describe/compile-geometry.ts) knows, over the space in
[`describe-runtime/space.ts`](../src/engine/solve/describe-runtime/space.ts), whose `GridSpace`
says what each set holds and in which order. The compiler refuses a name or
function it does not have, naming it. What a description author acts on:

- **A partition is named in `regions`**, and named as a function gives the
  part holding a cell (`cage(c)`). The one partition listed among the
  `units` is the space's boxes, dealt or not (Solo's `box`); not dealt, it
  is `blocks(a, b)`, blocks `a` wide and `b` tall, the one partition stated
  by a formula. A partition and
  a clue kind may not share a name, since both are fields of `Dealt`.
- **`cell(x, y)` must be on the grid**: the compiled code does not check.
- **A hexagonal board stored sheared needs no geometry of its own**: its
  six neighbors are `adj8` less the diagonal that runs with the shear, and
  the squares outside the hexagon are a clue whose meaning places a value
  of their own (Bricks' `around` and `hole`).
- **A board's shape is its outline** (`space.grid.outline`): the squares of
  the store off the board hold the clue kind `off`, whose meaning gives them
  a value no other square takes. A rule, a deducing rule or a place
  technique that says "a value is nowhere else" has to leave those squares
  out, since they all share that value (the `winding` fixture's `once`; the
  soundness check finds it). Where the shape is a setting's, the choices say
  it (`outline:`), and `id:` names the off kind as a stream's `capitals`. A
  size the board's clues decide, as a path's last number is, is read off
  them (`sizes`' `of`), and a definition or the tour's `step` reads it as any
  size. **Clues moved onto the rim** (`deal.move`) keep the off kind beneath
  them, so the domain and the sizes read the board as before; say in `onto`
  that a square is on the ring, since the ID writes none elsewhere off the
  board. The kind they become is one whose meaning holds of the off squares
  alone, or the deal derives it on every square it happens to hold of.
- **An outline the deal cuts is `shape: dealt`**, on a board of borders alone
  (Pentominoes' Jagged): `off` is then a clue whose meaning is a wall on every
  side of its square, and the domain gives an edge at one the wall's value, so
  those walls stand from the start. A square off the board is a group of one to
  `through`: a rule over the regions, `closed`, and a technique over groups that
  no undecided edge has let it into (`region.grow`'s `among`) leave it out.
- **A board turns on its side where this board's outline is a `square`**,
  so one game whose shape is a setting's turns its rectangles and not its
  hexagons. A setting written as a letter and a code takes no letter of its
  own, and a menu board may end in the code (`6x8mC`).
- **A flag of the deal's can set what it keeps and mirrors.** `hide`'s
  formulas read a flag by its id, on as 1, so "both ends stay where the ends
  are shown" is one `keep`. A flag with a `symmetry` holds it while on, and a
  kept clue keeps its mirror squares (`deal.symmetric` names the flag).
  `deal.unreached` names the sizes no deal finds at a tier; left without
  words of its own, the refusal names the size and the ruleset.
- **`stretch(L, c, S)` is the run of the cells `S` along the line `L` that
  holds `c`**, in the line's order, none where `S` does not hold `c`. A
  line's segments are read by binding a cell of each, since no sort is a set
  of sets: ABCD counts a stretch's most letters as its cells at an even
  place (`index(c, stretch(L, c, O)) mod 2 = 0`).
- **`straight(j, k)` is the points from `j` through its neighbor `k` and on to
  the rim**, in the order walked, so `nth` reads a place along a line of
  points (the `leaning` fixture's lines of 2s).
- **`ray(c, n)` is the cells from `c`'s neighbor `n` on, to the edge**, so
  a number's four arms are `ray(k, a)` over `a in adj4(k)`, and a position
  along one is a number bound by `range` (Range's `seen` and `far`).
- **`step(c, d)` is the cell beside `c` in direction `d`**, numbered as the
  slots are, 1 up, 2 down, 3 left, 4 right, and none off the grid or for
  any other `d`. A value that names a direction is numbered the same, so a
  goal or a square of no direction is a value past 4 (Rome's 5).
- **A value may name a cell**: the answer's `to` is the cell `c`'s value `d`
  names, none where it names none (Rome's `step(c, d)`, Signpost's
  `compass(c, clue(arrow, c), d - 1)`), and `to(c)` reads it on the marks.
  **`chain(c)` is `c` and the cells its value names**, each from the one
  before, ending at a cell whose value names no cell or one already
  reached: Rome's arrows followed from a square, Signpost's links. It is a
  set in reading order, not the walk's, since that is the order the checker
  gives it, so a sentence that names the walk computes it in the game's
  reason. Read on the marks under no supposition,
  `|chain(c)|` and `x in chain(c)` are lookups in the chains the marks keep
  while their values stand (`chainsOf`), every cell's at once; read
  otherwise, the walk is made. A chain counts as a loop for keeping a
  definition (§ "What a technique compiles to"). **`last(c)` is the cell
  `c`'s chain ends at**, whose value names none; none where the chain runs
  into a loop. On the marks it is a lookup too. **`onward(c, i)` is the cell
  `i` links on from `c`**, `c` itself for 0, none where a link before it
  names none: Signpost's square some numbers on from a given one. Read on a
  board still being filled, it and `x in chain(c)` walk no further than they
  need, so each is decided once the links reach that far.
- **`compass(c, a, k)` is the cell `k` squares from `c` along compass
  direction `a`**, numbered from 1 up and on clockwise to 8, up and left;
  none off the grid, or for `k` below 1. A position along an arrow is a
  number bound by `range`, as along a `ray`.
- **A set of numbers is a mask of 32 bits**, so it holds none past 31 and
  none below 0: a domain, or a `range` read as a set. A binder over
  `range(a, b)` counts instead, so it binds a position along a line of any
  length. **A domain whose values pass 31 says `wide: true`** (Ascent's
  numbers, up to the board's square count): a cell's candidates are then
  read by `d in cand(c)`, `|cand(c)|`, `first(cand(c))` and a binder, and
  the compiler refuses any other read, any set of numbers but constants
  under 32, and a supposition. A binder over a set stated member by member
  loops its members, so `m in {n - 1, n + 1}` is how a wide description
  names two numbers; `{n}` made as a mask wrapped past 31 unseen before the
  compiler refused it. Off a wide domain a binder loops the members too,
  unless every one is a constant under 32: a count over a long board passes
  31. **A set of worked-out numbers read any other way is still a mask, and
  nothing refuses it**.
- **`connected(S)` says whether the cells `S` are one group**, each reaching
  every other through members side by side, and `cuts(S)` is the members
  without which the rest are not, in `S`'s order. Bind `cuts` once by `=`:
  it is one search of the whole set (Singles' `split`). **`cut_edges(E)` is
  the members of a set of edges whose two cells `E` joins only through
  them**: what `end2(e) not in through(end1(e), E - {e})` asks of one
  member, answered for all in one search. A binder over the members of `E`
  that asks it of each is a walk a member; Tracks' `parity` doubled its
  deals so. **`cut_cells(E, S)` is the cells without which two others of the
  cells `S` that `E` joins are apart**: with a cell or an edge left out of `E`,
  the other half of a pair that parts `S` (Bypass's `onlyTwoSquares`).
- **A group that runs straight is two stretches**: Boats' boat through `c`
  is `stretch` along its row plus along its column, one of them `{c}`, so
  its boats need no grouping of their own. A boat is counted by its first
  square, the one with no segment above or to its left.
- **The points where squares meet are a sort** where the space says
  `points: true` (Slant's): `points` is every one, border included, in
  reading order, `cells(k)` the squares round a point, and `points(c)` a
  square's four corners. A clue may sit at one (`at: point`). `slash(c, k)`
  is the value of square `c`'s diagonal through its corner `k`, 1 from above
  left to below right and 2 the other way; `linked(k)` is `k` and the points
  the drawn diagonals join it to, in reading order, and `linked(k, c)` the
  same with square `c`'s diagonal left out, which only a rule reads. The runtime keeps the
  groups as the hand-written solver did, joined a placement at a time from
  the marks' log, so `x in linked(k)` costs a lookup, and a `sum`, `count`,
  `forall` or `exists` over `linked(k)` whose term reads the marks only
  round its own point reads a sum kept over the group (§ "What a technique
  compiles to").
- **The centers of squares, edges and points are a sort** where the space
  says `centers: true` (Galaxies' dots): `centers` is every half-grid point
  in reading order, `cells(p)` the one, two or four squares round it, and
  `opp(c, p)` square `c` turned half a turn about `p`, or none off the grid.
  A clue may sit at one (`at: center`). On a fill board it is drawn as a
  disc there, white at its kind's least value and black at any other, and
  an ID writes it as dot runs over the centers (`id: dots`, with
  `closed: false` upstream Galaxies' form, nothing after the last dot).
- **A clue may sit at a point** (`at: point`, Slant's numbers), the rim's
  points included, on a space that says `points: true`. It is drawn as a
  disc there, `play.signs` adding nothing it needs, and written by a run-letter
  stream's `digits` over the points. A step marks one with `marks: { outline:
  { point: … } }`, which colors its disc: a point with no number draws
  nothing, so mark none.
- **A board's two values may go to either button** (`play.buttonOrder`,
  Slant's `\` and `/`): a preference under which each button does the other's
  click. **A line may be drawn quieter** where a formula holds of its square
  (`play.highlights` with `paint: faded`, Slant's lines joined to the edge,
  which can be part of no loop).
- **The player may tie two squares side by side** (`play.tie`, Slant's mark
  that they slant alike): one note a side, on a board of buttons with its
  answer on the squares, in a notes mode of its own. It names a mark on the
  edges and the one value the tie says it holds, and the mark's `of` is what
  Check & Save judges it by. A side the player tied starts the ladder with
  that value alone. No board keeps both ties and candidate notes.
- **A tie the ladder makes is a hint step of its own** (`tie-steps.ts`): a
  technique strikes its side down to the tie's value in one firing, saying
  `{ring mark}`, and does nothing else. The plan shows it only where a later
  step cites it, placed before that step, or where the walk found it once a
  square its sentence speaks of has been filled. A sentence cites ties by
  marking their sides, `outline: { edge: … }`, mostly a way through the tied
  ones, `path(a, b, E)`, and names the squares it speaks of and draws nowhere
  in `marks.reads`, which is how the plan knows when it has expired.
- **The player may mark squares beside an answer on the edges**
  (`play.squares`, the `flagging` fixture): a mark on the cells saying whether
  a line runs through the square, or none does. It is kept in the saved board,
  narrows the mark the ladder starts from, is judged by Check & Save against
  the answer a square at a time, and a board is solved only with every mark
  holding, where the answer's lines settle none of them for the player. A
  technique states it by striking from the mark, and the hint asks the player
  to set it, unless a line already runs to the square and says so. No line
  goes to a square marked to hold none (`play.lines`), and no such mark on a
  square a line runs to. A square is a target beside the edges, a click acts
  on its release, and the square pressed says what a drag does: from one
  holding a line, the left button draws the edges it crosses; any other drag
  marks squares along a row or column (`fill/squares/input.ts`).
- **The marks beside an answer on the edges may stand beside drawn lines**
  (`play.squares` with `play.trace`, the `skirting` fixture): a left drag then
  draws from any square, so a click anywhere in one is the square's and goes
  round its marks, with no mode to switch, and a right drag repeats a right
  click on a square, crossing no edge (`fill/squares/trace.ts`). Where a
  square the lines leave out is part of the answer, `paint: shade` draws it
  shaded, and Solve shades it; a board is still solved by its lines alone, so
  the marks need agree with nothing else.
- **A clue may be a number and an arrow** (`arrowed`): one value, four times the
  number plus the direction from 0, which the engine alone packs
  (`fill/arrow-clue.ts`) and a formula reads with `/ 4` and `mod 4 + 1`.
- **Clues in the squares a loop leaves out are dealt, never hidden**
  (`sample.loop`'s `gaps`): a square there with no clue says something too, so
  taking a clue off changes what the others count. The deal folds the loop until
  the ladder draws it once told every gap, since no clue tells apart two loops
  round the same ones, and then chooses which gaps hold a clue
  (`fill/deal/gaps.ts`).
- **A square may be dealt its sides beside an answer on the edges**
  (`play.lifted`, the `laying` fixture): a clue at cells the answer's domain
  reads, so each side of its square has one value from the start, fixed, and
  a blank one draws nothing. The square is drawn lifted. The ID writes such a
  clue as one character a square by a stream's `alphabet`. **A line's number
  may mark an end of its line** (`numbers`' `ends`): a sign before the number
  puts a clue at that end square, valued the direction off the board, which
  `play.lines.exits` counts. A sampled deal derives a clue only from those it
  deals before it, so such a clue stands first among the kinds.
- **A board of lines is drawn from what it declares.** `paint: rail` draws a
  square's two sides as one piece of track, where `line` draws each side on
  its own; either serves `play.lines`. A declared `ends` gives the board a
  margin all round, letters the exits (rows' first) and puts each line's
  number across from its axis's exits, so no key says any of that. Lines that
  are one piece (`lines.one`) win along themselves, from the first exit. A
  side a step cites that the board fixes at no line is drawn as a bar.
- **A hint reads only marks Check & Save judges**, and the checker assumes of
  a mark just what that check passes. So a `means` weaker than what a
  technique takes of the mark makes the technique unsound, not the mark
  lenient: where no one mark's truth says enough (which tent a tree has, on a
  board that pairs them more ways than one), the `means` is `paired(a, b)`,
  judged over the marks together against the rules' `matched`.
- **A mark on the cells may name a clue** (`notation: "one of clues(kind)"`,
  Galaxies' arrow): read `arrow(c)`, the clue or none, and made by
  `mark(c, q)`, which is false where `c` names another clue. Its `means`
  says what the square `at` naming clue `v` says of one answer; the checker
  holds every named square to it, and Check & Save marks a mark it says
  wrong of the answer, so it reads only what an answer holds. A mark is
  a fact that counts as placing, so a definition that reads it is kept
  only while nothing is placed. `play.links` lets the player draw it: a
  link to the clue's square beside it, or, where the clue sits at a center
  on an answer on the edges, an arrow in the square aimed at it, drawn in
  none where the clue is the square's own middle. An arrow is dragged from
  its clue to the square, moved by a drag from its square, and taken away
  by one off the board; a drag from a square with none holds the square
  and picks the clue within a square of the pointer, ringing each it may
  pick (`play.rings` makes the rings a preference). A press on a clue or a
  square away from a line is a click on its release, and one on a line is
  the edges' sweep; Enter or Space on a clue or a square's middle begins
  the same from the keyboard (`fill/aim-drag.ts`). A drag under way draws
  the arrows it would place in the drag's blue. An arrow stands only where
  its clue's region could reach by the clues alone, and never in a
  finished region. `play.mirrored` draws, moves and takes away each arrow
  with the one in the square opposite about its clue, a square's old
  partner losing its arrow with it, and the reach goes in mirror pairs
  (Galaxies'). The hint plays an arrow as the drag from its clue, one for
  each pair of squares.
- **`path(a, b, E)` is the edges of a shortest way from `a` to `b` across
  the edges `E`**, none where there is none: what a sentence outlines of a
  chain it read with `through`.
- **`through(c, E)` is `c` and the cells reached from it across the edges
  `E`**, each between two squares side by side: Slant's squares marked
  alike with one. Bind `E` once by `=`, since it is a set over every edge.
  The compiled code keeps each group as one shared list, so `x in
  through(c, E)` and `A = B` over two groups compare the lists, wherever
  in the technique they are read, a filling's test of each pair of its
  sides included (Net's `loopFits`), and keeps
  the groups of the last few sets between runs while each is unchanged, so
  a technique binding one set per number (Filling's `room(d)`) still finds
  its groups kept. State `E` inline as `{e in edges where P}` where only
  `c`'s own group is read, and especially under `with`: it compiles to a
  walk from `c` that tests `P` at each edge it meets, where a bound set
  would test every edge of the board at every supposition (Path's
  `piece(c)` and `nearest(c)`).
- **`reaches(c, S, t)` is how many cells of `S` stay reachable from `c`
  with `t` taken out**, `c` not counted: all of `c`'s group in `S` where `t`
  is outside it, none where `t` is `c` or `c` is not in `S`. A region that
  must hold `d` cells grows through `t` where `reaches(c, R, t) < d`
  (Filling's `mustGrow`). Bind `S` once by `=`: one search of `c`'s group
  answers every `t`.
- **`matched(A, B)` says the cells of `A` and of `B` pair off one to one,
  each pair side by side** (Tents' tents and trees), a rule only.
- **An answer on the edges** (`value.sort: edge`, Separate's walls) places
  its values on the edges between squares: `value(e)`, `known(e)` and
  `place(e, d)` read an edge, and `CellMarks` holds a mark an edge
  (`held: "edge"`). A hint step names an edge's two squares. A division
  game states its regions as `through(c, O)`, `O` the edges known open,
  since the answer is the walls. Its deal samples a division and writes
  its walls (`sample.walls`, the `fencing` fixture), with the value the
  play paints `wall`, never a dealt partition: one in `deal.divide` is on
  the board, and its desc would give the answer away. A division the
  ladder seldom finishes as drawn is mended where it stops
  (`sample.mend`, the `mending` fixture), not drawn again; one into parts
  of no ring (`trees`), whose squares the ladder joins only through a last
  way to grow, is drawn as such. A kind every part holds once of each value
  (`deal.onceEach`, the `parting` fixture) is dealt on the division, never
  derived, and its clues swapped inside a part until the ladder finishes,
  its search tier by more swaps while one answer stays. A kind whose parts
  each hold a set of values no other part holds (`deal.everySet`, the
  `matching` fixture) is dealt the same way, its sets exchanged between
  parts. A grid measured in one number (`n+2` by `n+1`) states it as a
  setting of kind `span`, which the ID and Custom give in place of the
  width and height. A fewest and a most the player names as one (`3-6`,
  the `sounding` fixture's stones) are a setting of kind `range`. Params
  upstream wrote with the sides after letters (`w8h8`) state `sizeLetters`. A
  board of one row writes its width by a number setting `w` in the settings'
  order, with `anyOrder` where upstream read its fields in any.
  A game of one tier offers no difficulty and writes none. A kind dealt one
  in a group (`deal.oneIn`, the `framing` fixture) is moved inside its
  group at the search tier while the search meets another answer, and a
  kind dealt on its squares (`deal.beside`, Framed's shape) moves with it.
  A clue a ruleset deals alone is a size's choice's `deals`, which is what
  switches a kind off a board; a variation cannot. A clue that a hide
  weakens rather than takes off is hidden `to` a value the deal never
  derives (Framed's size to `?`, 0), so it still counts as the region's one
  clue. A value an edge holds alone among the edges at its two squares
  (`play.alone`, the `matching` fixture's domino) needs no technique to rule
  its neighbors out: placing it empties them, nothing else is placed there,
  and each open one reads as `blank` (`fill/edge-alone.ts`). A painter that
  `covers` both its squares (the domino) is a piece: a hint's ring goes round
  the two, and the win flash lights it whole. A technique that
  strikes them then finds them known, and says nothing of them; a hint's step
  asks for no cross beside the domino it lays, which would clear it
  (`cleared` and `unseen`, `hint/described-firing-hint.ts`). A clue kind
  `play.picks` names is a set of numbers the player looks for, two picked at
  once by a digit or a right press on a square's middle and drawn in their
  colors (`fill/number-picks.ts`, the `matching` fixture's). `play.sets` lists every
  set `deal.everySet` deals in the reference panel, a pick there lighting the
  pairs of squares that hold it (`fill/set-panel.ts`). `play.shapes` colors a
  finished region by which pentomino it is, and makes the twelve the board's keys
  (the `shaping` mode, `fill/shaping/`, and the fixture of that name): picked to
  pencil a letter on squares, five of which close into a piece, or dragged onto
  the board and laid. It is over a board of borders, which draws them with none
  picked, and the answer is still the walls. `play.pieces` does the same for a
  shaded board whose dealt parts hold a tetromino each (the `quartering`
  fixture): a shape is laid within one part, by shading its squares, and the
  board keeps nothing more of it. A division's `play.closed` says when a group the walls close off is one region (`|G| <= k`), which
  the live errors and the finished shade read (`docs/rendering.md`
  § "Live errors are the rules'"), and so do the finish test and Check &
  save: a ladder that has placed every wall has finished, its open edges
  inside regions none. `play.status` states a size on the status line (`Region size: {k}`), a range as its field writes it, or the number of cells holding a value (`{#1}`).
  **What is left is counted by the engine** ([`left.ts`](../src/describe/fill/left.ts)):
  the clues not yet met, or, where the player places a known set of pieces, the
  pieces the description names and counts (`play.toPlace`). A count goes down for
  a wrong piece too, and never says it is wrong. A board that may be left open
  and would count nothing does not compile until it says why (`play.uncounted`).
  A numbered square is the given's surface with no disc, which marks an
  island lines run in to, unless every square holds a number: then there
  is nothing to tell the clues from, and none is lifted. A clue whose
  values are letters (`letters`, 0 `A`, or an alphabet, 0 its first) is drawn,
  printed, said by a hint and written by the ID as the letter; it is the board's only
  number, since a hint says every number term as a letter. A value a
  kind says is a sign (`said`, Framed's `?`) is drawn and printed as the
  sign, and a kind said in words is drawn only as a frame round its
  square's number (`play.frames`, Framed's shapes), since a hint names a
  square as the board draws it. A kind `play.colored` gives each clue one
  of four fills, nearest clues apart, worn by its square and by the
  finished region holding it (the `framing` fixture, Rectangles'). A kind
  `play.claims` reads a group walled round one of its clues, every edge
  inside it open, as the clue's claim, which is what a rectangle the player
  drags leaves (`fill/claims/claims.ts`): its walls say whose its squares are, so
  until its rules hold they are no walls to the rules, the hint and Check &
  Save, and it wears its clue's colors. The open value inside is what tells
  a claim from a box walled off by chance, so nothing is saved beside the
  edges. On such a board a drag draws a rectangle in place of sweeping
  edges, clears inside one with the right button, and moves a claim's
  sides from inside it, and a press is a click on its release
  (`fill/claims/drag.ts`, Rect's input moved whole), drawn as it would
  leave the board while it is under way; the hint plays a rectangle it
  decides as that drag, and asks for no step that only opens a region the
  walls close, whose inside the board already draws as its fill (the
  plan's `unseen`). Exemplars: Palisade, Separate, Rectangles.
- **A board of paths is dealt by editing the paths**, not by hiding clues
  (`sample.paths`, the `chaining` fixture): the deal cuts, joins and numbers
  what it laid until the board is of its tier, and writes the number kind
  and the walls itself, which nothing derives. So the rules and the answer's
  domain must say all that holds a board to them. A wall is a dealt clue
  the domain reads, drawn by `play.walls` and written by the `wallRuns`
  segment.
- **A track from rim to rim is walked, and its givens added** (the `laying`
  fixture): `sample.walk` lays it and writes the kind that says where it
  leaves the board, and a hidden kind `added` starts from the clues its
  `keep` keeps and gives one at a time while the ladder gets further. Stripping
  from every clue is no substitute where a given draws lines into its
  neighbors: a blank square may show only one of them, so almost no single
  given can be taken off a board that shows them all.
- **A diagonal neighbor is across an edge too where the space says
  `edges: king`** (Spokes' links between hubs): `edges` holds the
  diagonals, `edge(a, b)` names one between squares corner to corner,
  `through` crosses them, and `crossedBy(e)` is the other diagonal of the
  four squares a diagonal crosses, none for an orthogonal edge. The module
  exports `edgeGeometry`, which the game passes to `describedSpace`.
- **A board of hubs is drawn and aimed by its own modules** (`play.hubs`,
  the `hubbing` fixture): a king's space, lines a square `takes` by number, a
  press that aims from a hub's middle. No line is drawn across a line: the
  press is refused and the crossed edge reads as none, stored nowhere. A
  square without a number, and one the ID marks (the `cells` segment's
  `marks`), is a hole the answer's domain keeps lines out of. Its deal
  thins a full answer (`sample: { thinned }`), taking lines off while the
  board keeps that one answer at the tier, so the description's rules must
  say all that holds a board to them. Exemplar: Spokes.
- **A line the deal decides is a run of edges** (Bridges' spans): the
  answer's value on each edge between squares is a count, and a shape rule
  makes a bridge run straight on through a square with no island, so the
  description needs no space of its own. A definition that reads no marks
  names a line's far end and its edges (`far(c, y)`, `run(c, y)`), kept for
  the board. **A read of a line holds edge by edge**: the checker allows
  any consistent marks, which need not agree along a run, so a line's count
  is read from both of its end edges (`has` the most either says is drawn,
  `allows` the least either leaves), and a group shut off is one that no
  bridge known drawn leaves (`closed(G)`). Read off one edge,
  `exactSpace` came out unsound in every world.
- **A board of such lines is drawn and aimed by its own modules**
  (`play.spans`, the `spanning` fixture: `fill/spans/input.ts`,
  `spans/draw.ts`): islands the player drags between, the edge's value the
  count drawn and its `limit` the most the player allows. Its deal grows the
  islands and their joins together (`sample: { spans }`), so the answer is
  the board's construction and no search looks for one. Its hint is its own
  too (`spans/hint.ts`): a firing learns a line's fewest or most lines, so a
  step draws or limits, and is made a drag at a time.
- **A board of pieces the player turns says `play.turns`** (the `turning`
  fixture, `fill/turning/turning.ts`, segment `turned`): the squares are a tiling
  that may wrap, the answer is a wire or none a side, and the turning and
  locks are state beside it. The rules read what is recorded (locks, notes,
  walls), while the board counts as solved by the way its squares are turned.
  A wall is a domain formula fixing its side at none. `loops`, where the
  board has a loop rule, names it as read on the squares as turned too, and the
  preference for it (`fill/turning/draw.ts`). Its deal is
  `sample.turned` (`fill/deal/turned.ts`), which names the number setting of
  its walls and the `quick` techniques a search tier rewires by. A size the
  board's geometry reads and no rule names, the wrap here, is not among the
  clues a deal derives, so the sample hands it over with its own. Its hint
  is its own too (`turning/hint.ts`, `turning/reasons.ts`): a firing names a
  way a square turns or a side, and why each other way is out is found by the
  idea `play.turns.reasons` gives the technique, which the reasons module
  mirrors and checks the firing against. Only `fit` must be named: a board
  words the steps of the ideas it names (`turning/step-ids.ts`; the `piping`
  fixture names no loop and no seal).
- **A board of lamps says `play.lamps`** (the `lighting` fixture,
  `fill/lamps/`, segment `shown`): the cells are switches of two values and each
  clue of its kind is a lamp, lit by any one of its wires. The player sets
  switches, and joins two lamps that want one switch opposite ways into a note,
  or two of the same two switches into one column of both.
  It is solved and graded by a line of the engine's own
  ([`plan.ts`](../src/engine/fill/lamps/plan.ts)), whose tiers it must state, so
  it states `techniques: []`: one stated would be run by nothing but its
  soundness check. The hint's words are in `play.lamps.says`.
- **A board of lines laid across pegs says `tiling: lines` and `play.bands`**
  (the `banding` fixture, `fill/bands/bands.ts`, segment `bands`): the space is
  the lines' graph (`solve/describe-runtime/laid.ts`), which each deal makes
  anew, and what the picture fixes of two lines is a relation, `above`, `left`
  and `right`. The answer is which two lines at a peg are joined, never which
  color a line has: colors would give a board as many answers as they have
  orders. So a firing must end in a join, the paint having no way to say "not
  joined", and the 2s follow from the paint. A technique asks of one line which
  others it could join and not of a peg how all its lines pair off: that
  finishes nearly as many boards (2026-12-24, 160 to 169 of 200 at 4x4 with 5
  bands and 181 to 189 at 5x5 with 8), and a peg of 8 lines has 105 pairings.
  The checker's boards are pictures in `LAID`.
- **A board whose links make one sequence says `play.follow`** (Signpost,
  the `stringing` fixture): each square's value is how far along its arrow
  the next square lies, 1 for none, exported as `to`. The board derives each
  square's number, or its letter in a chain no given number is in, and links
  two consecutive numbers itself after every move, so the hint's walk does
  the same and no step asks for such a link. It is drawn and dragged by its
  own modules (`fill/follow/input.ts`, `follow/draw.ts`). A hint step
  rings both ends of its link, which a wording names `{ring arrow: …}` and
  `{ring square: …}`. Its deal grows one path through the board
  (`sample: { trail }`), and the ID's `each` segment writes every square's
  arrow with its number where it has one.
- **A board numbered along one path says `play.sequence`** (the `winding`
  fixture), naming the clue kind of the numbers given, each dealt fixed on its
  square. The fill board holds values past a mask's on a `wide: true` domain,
  so a path may number every square of any size. It is drawn by
  `engine/fill/sequence/draw.ts`, which reads the neighbors off the deal's
  `tour.step`, the arrows off `deal.move.to` and the shape off the outline,
  hexagons where that is sheared or hexagonal. Its input
  (`fill/sequence/input.ts`) places the number after the one selected, types
  numbers, drags a rim arrow's onto its line, and draws lines through empty
  squares, which the board keeps apart from the answer (`fill/sequence/sequence.ts`,
  an edit's `join` and `part`); the engine gives it its preferences and
  keypad. Its hint places one number a step, or a whole run along its
  only route, from the numbers, walls and arrows on the board
  (`fill/sequence/hint.ts`). `play.sequence.readings` names the striking
  techniques it reads the board by (`touch`, `reach`, `route`) and `places`
  the placing techniques it asks of a reading; a technique of its own is the
  higher of the two's tiers, so there is no tier to state. The reasoning no
  formula states (runs, routes, what a number must be near) is the engine's
  (`sequence/runs.ts`, `sequence/premises.ts`, `sequence/arrows.ts`), and the
  words are the description's `steps`, the ids `sequence/step-ids.ts` gives,
  which the compiler requires: the arrows' only where `deal.move` moves numbers
  out to them (the `pacing` fixture has none).
  **Links between squares are a clue at an edge** (`play.sequence.links`,
  `edges: king`), on a hexagonal board too: the space's sheared diagonals are
  no neighbors, and the answer's rule deals no link there. `fill/sequence/links.ts`
  says what a hint reads of them. A link fills in no number, as the player could
  not take it away again.
- **A modifier may deal clues of its own** (`variations.<name>.add.clues`): a
  board without it is dealt, writes and reads none, and `deal.hide` hides them
  under it (`when`). Their ID segment must write nothing for none, which
  `wallRuns` alone does.
- **A board may be any tiling** (`space: { tiling: true }`, or
  `{ by: <setting> }` where a setting's choices name the grid, Loopy's): the
  cells are its dots, the answer sits on its edges, and `faces` and
  `angles` are sorts, so a clue sits on a face. An angle is two edges side
  by side round a dot: `edges(a)`, `apex(a)`, and `angles(c)` or
  `angles(f)` the angles round a dot or inside a face, in order. The game
  passes its grid to `tilingSpace`; the rectangle's names (rows, `edge(a,
  b)`, directions) are refused. A square grid, wrapping or not, is one
  through `squareTiling` (Net's: a square's two sides meet at a corner
  where they bound one face). **A description that is only ever dealt the
  square grid says `tiling: square`** (Pearl's), and its techniques are
  checked on square tilings alone: a statement true only of squares, as
  that an edge has one edge of its square across from it, would be judged
  unsound on a triangle the game never deals. An edge mark may sit on the angles
  (`marks.<name>.sort: angle`, Loopy's corners: how many of the two are
  lines), read and struck as Slant's edge mark is.
- **A board may be a tiling the params choose** (`space.tiling: { by: … }`,
  the `tessellating` fixture): a size choice whose every choice names a grid
  `tiling`, so `w` and `h` count the tiling's repeating units and no formula
  reads them. The board holds its `Grid`, which `spaceOf` reads it on, and
  the ID writes the grid's own description before the clues
  (`engine/fill/tessellation.ts`). A clue may sit at a face. Its deal draws
  a patch and deals on it, and draws an aperiodic patch again where its
  boards run out (`engine/fill/deal/patches.ts`), a board counting against the
  patch only once the tier finishes it with every clue. Its clues are hidden at
  the asked tier alone, not the lowest tier first, which finds nothing on some
  small tilings (`engine/fill/deal/hide.ts`); `sample.loop` grows its
  loop round the grid's faces. Such a board is drawn and printed by
  `engine/fill/tiling/draw.ts`, `play.ruledOut` naming the preference that
  shows its ruled-out edges, and played by `engine/fill/tiling/input.ts`:
  `play.autoFollow` and `play.autoRuleOut` declare the two aids a press may
  take, whose edges are the move's `aided` values (`tiling/aid.ts`), so a
  hint step judges the player on the edge they pressed. `play.noted` names
  the marks the player may write in notes mode (`tiling/notes.ts`): the one
  on the angles and the relation over the edges. A note narrows what the
  ladder reads of its mark, so a walk from the player's board starts from it.
- **A mark may sit on a tiling's faces** (`marks.<name>.sort: face`, the
  `penning` fixture), read and struck as one on the angles is; a description
  has one mark beside the answer, whichever it sits on. `play.faces` lets the
  player make it, by a press near a face's middle and not in notes mode, and
  the ladder's own hint places it, with no `play.reasoning`. It counts for
  nothing once the board is finished, where a mark on a square
  (`play.squares`) must hold.
- **Which side of a loop a face is on is a parity**: `way_out(f)` is a fixed
  way from the face to the outside, and an odd number of its edges are lines
  exactly from inside, since every dot has an even number of them. State it
  so in a clue's meaning and a mark's `of`, and never read it in a technique:
  a player cannot see which way was taken. A technique carries a side across
  an edge instead.
  `play.reasoning` then makes the hint the planner of notes
  (`tiling/walk.ts`, `tiling/hint.ts`): it names the technique that reasons in
  each role (`tiling/reasons.ts` lists the roles, the terms each must say and
  the `steps` that word it). The planner reads a role's terms and the facts
  the firing made, never a technique's binding names, and computes what a
  count leans on from the board, so a technique may be written any way.
- **A board's cells may be the parts of a partition of squares**
  (`space.parts`, Map's regions): the rules read the parts, which have no
  geometry, and the squares are where the deal divides, the ID writes and
  the player presses. A relation `sides` is the parts sharing a side,
  read off the partition (`Squares.sides`, `engine/fill/parts/parts.ts`), so no
  deal or ID writes it. Such a board is drawn by a renderer of its own over
  the squares (`engine/fill/parts/draw.ts`), which splits a jagged
  border's squares along their diagonals as upstream map.c does, seeded by
  the board's ID: its values are pictures whose piece is their surface
  (`play.numbers.pictures`, the four colors `pink`, `yellow`, `teal` and
  `violet`), and a note is its painter's `note` dotted in a fixed
  formation, which has room for four values. It is aimed at on the squares
  (`engine/fill/parts/aim.ts`): a press addresses the part of the triangle
  it lands in, the cursor walks the squares and selects the part on the
  side it last moved toward, and the selection is a band inside the part's
  border. A hint's marks name a part as a cell, and are drawn on it: the
  ring round its label point, the outline a dashed band set in from its
  border, a struck note crossed on its dots. A key placing a picture that is a color alone (`Painter.swatch`)
  is painted in the color, on any board. Map's drag of a region's color to
  another is `play.carry`, which any board of numbers may take. A board of
  numbers may take `play.click` by button instead (upstream Magnets'): a
  press outside notes goes round its button's values at the square, and in
  notes selects it, so the hint's gesture places a value by the fewest
  presses, on any square of a part played whole (`play.whole`) that writes
  it (Magnets' − is a + on its tile's other end), and makes a note with
  notes switched on first (`engine/fill/cycles.ts`); a press on the way to
  the step's value keeps the hint. Its `strike` is a press past a button's
  last value that strikes the value from the part's notes, drawn in bold
  blue as one glyph across a part noting just the rest (Magnets' `?`). A
  partition played whole is drawn as walls on the cell surface, with no
  fill: a part's fill would read as a value placed across it. A board of
  parts offers upstream map.c's display preferences by their keys, with
  nothing to declare (`engine/fill/prefs.ts`): the parts' numbers at their
  label points, and the notes' dots small or large.
- **Two edges may be known alike or opposite** (a mark with `sort: edge`
  and `notation: alike or opposite`, Loopy's pairs): `pair(e, f)` is `{1}`
  alike, `{2}` opposite and `{1, 2}` unrelated, `related(e)` the edges
  related to `e`, and `relate(e, f, d)` concludes one. The marks keep the
  relation closed (`EdgeRelation`), so a chain of pairs reads as one, and a
  hint that cites one names its links (`Relations.path`, called from `engine/fill/tiling/walk.ts`,
  whose chain's keys the firing reports in `Reads.relations`).
- **A rectangle on the grid is a sort** (Rect's): `rects(c, n)` is the
  rectangles holding cell `c` of `n` cells, or of any size where `n` is 0,
  narrowest first; `cells(r)`, `width(r)` and `height(r)` read one, and
  `inner(r)` and `rim(r)` are the edges inside it and round it. Drawing a
  rectangle is `place` on both. `x in cells(r)` is a comparison of
  coordinates, never a walk.
- **The place a pentomino can lie is a sort** (Pentominoes'):
  `pentominoes(c, n)` is the places over cell `c` of the one numbered `n`, read by
  `cells(p)`, `inner(p)` and `rim(p)`, and `pentomino(S)` says which one the cells
  `S` are. Name a square the loop bound for `c`, never `nth(S, 0)` of a set the marks
  decide: the checker asks that of every square at once, and outgrew its heap.
  `sample.walls`' `pentominoes: apart` deals no two alike side by side, and its
  `once` names the variation that deals no two alike at all.
- **So is the place a tetromino can lie** (Fourfold's): `tetrominoes_in(S)` is the
  places within the squares `S`, `cells(p)` one's squares, and `tetromino(x)` the
  number of the shape a place, or a set of squares, is (`ILOST`), -1 for none. Read
  the ways left off the marked squares, `S` those not clear, and no place has to be
  remembered as ruled out.
- **A mark on the edges that means something of the answer** names it in
  `of` (Slant's `vee`, `of: "meeting(at)"`, where two squares side by side
  meet in a v). It is a set of values per edge, each at first; a technique
  reads it as a function (`vee(e)`), a rule never does, and `strike(e, d)`
  on an edge rules a meaning out. The checker holds each edge's mark to what
  its `of` reads of the answer. A strike on an edge records no step of its
  own: a hint reads it from the firing's facts. **A mark on the cells may
  mean something of an answer on the edges** the same way (Tracks' `track`,
  `of: "2 - drawn(at) / 2"`, 1 track and 2 empty): the runtime keeps its
  candidates per cell (`CellMarks`' `markOn`), and the hint names the cell.
- **`beam(s)` is Black Box's laser fired in from slot `s`**: the slot it
  comes out at, `s` itself where it is reflected, `|slots|` where it is
  absorbed, and none where a cell no value is placed in decides it. A 1 is
  what turns it. `beam(s, c, v)` supposes `c` holds `v`, and `ahead(s)` is
  the first cell that decides it. The engine's `traceBeam` is the physics
  for the game, the compiled code and the checker alike.
- **`sight(s, M)` is the cells seen from slot `s`** through the mirrors a
  cell clue kind `M` deals (Undead's), each mirror turning the line, 1 as
  `\` and 2 as `/`. `sight_direct`
  holds those before the first mirror, `sight_bent` those passed after one,
  `sight_twice` those passed twice after one, and `sight_exit(s, M)` is the
  slot the line leaves by. The engine's `traceSight` is the physics, built
  once a board.
- **A library name is looked up before a description's definitions**, so a
  name added to the library is spelled apart from every one a description
  defines (`on_grid`, since Solo defines `inside`). A definition spelled as
  a library name fails as a sort error, not a clash: Boats' `ends(G, L)`
  compiled as "expected a edge, got set of cell".
- **`strike(c, d)` and `place(c, d)` belong to a technique's conclusion
  only.**
- **A `with` is a Check, a look at one supposed value**
  ([`solver-and-generator.md`](./solver-and-generator.md) § "Check, Tactic,
  Search"): its body's every read of the marks sees `c` holding `d`, and it
  concludes nothing itself, so the rules' own definitions are read under the
  supposition (Sticks' `stick` and `reach`). A technique states what the
  supposed value would break, and concludes the other value. A `with` reads
  no beam, and no rule may hold one.
- **A supposition of many squares is a `with` over a set**: Spokes'
  `spareBreaks` supposes a hub's other spokes all lines with `with place(H,
  1)`, so its breaks are the rules' own definitions (`lines`, `free`,
  `spare`) read under it, with no copy of each that takes `H`. Nothing
  propagates, so what follows at once from the supposition is stated in it.
  Bridges passes its supposition as a definition's parameters (`needAt(c,
  H, j)`), because it supposes at least `j` bridges on a line, which leaves
  the line room for more, and no one value says that.
- **A size the grid is not measured in** (Salad's `nums`) is read from what
  the board deals.
- **`bits(n)` is the positions of `n`'s one bits, as a set**, so a value
  that is a set of things fits the mask where the number of such sets does:
  Subsets' set is one more than its letters add up to, A as 1 up to D as 8,
  and `bits(d - 1)` its letters, compared with `subset`. The checker reads
  each bit of an unknown number by cases, as the number being one of the
  values up to the board's word with that bit set: read by `div` and `mod`,
  z3 found no answer to a Subsets board in 17 minutes.

**A value that repeats.** A description may declare one value of its domain
that appears more than once in a unit (`answer.value.repeat`, Salad's empty
square), and `times(d)` reads its count, 1 for every other value and in a
game that declares none. The library's techniques read it behind a test
that holds where it is 1 (`times(d) = 1 or ...`), so a Latin square's ladder
reads as it would without it. State a library technique's multiplicity the
same way, or every Latin game pays for a count only Salad needs. A born
board's marks read the count from the compiled `repeatOf`, and its Latin
sample (`deal.sample.latin`) is folded to the domain, each value past its
top read as the top: a board wider than its distinct values is drawn as
upstream Salad draws one.

A technique is `for` (its binders), an optional `premise`, and `conclude`.
A technique may say `"on": "place"`: the engine runs it as each value is
placed, with its first binder bound to the placed cell, and not as a rung
(the library's `placed`, over `units_of(c)`; Seismic's `cull`, which reads
its keep-apart rule). It may place as well as strike: Light Up's `shine`
places no bulb in every square a bulb lights, so a lit square and a crossed
one read alike, and a board whose every square is placed is one the answer
check can judge. Its false conclusion is not a contradiction, so a rung
holds the rule it relies on (Light Up's `square`, a bulb lit by another).
`"on": "strike"` is the same as a fact strikes a value from a cell, bound
to that cell, and it only strikes: Magnets' `tile` strikes from a tile's
other end the opposite of each value its first end has lost, so a strike's
consequence is part of the firing that made it, and a hint never shows it
as a step of its own. A placement narrows its cell without running it,
since what a placed value rules out is the placing techniques' to follow.
A mark a player makes that is only a state of the candidates needs no
construct: Magnets' `?`, a tile that is a magnet either way round, is
neutral struck from both ends. A game's may say `until: <tier>`, a tier above its own: the ladder
runs it only at a cap below that tier, for a weaker reading a higher
technique strikes all of, which a grade at a higher cap should not rest on
(Keen's `cageEasy`, as upstream omits it above Easy). `from: <tier>` is the
converse: the ladder runs it only at a cap that high, and a firing grades at
its own tier (Solo's readings of the partial cages its region rule works
out).

**A game's `tiers` are the names its menu shows**, and the only place it
writes them: its difficulty field takes the compiled module's `tiers`
(through `searchTiers` where its top tier is the search's),
so a search tier is listed, Unreasonable last, though no technique runs
at it. Name them from the collection's scale by position
([`mechanics.md`](./mechanics.md) § "Difficulty is a declared contract").

**A game that grades on more than one scale names the others**
(`scales: { killer: [...] }`), and a technique's tier is a tier of one of
them; the game caps and grades each ladder entry on its `scale`. A grade is
the same whatever path a solve takes only where a scale's techniques run in
tier order. Solo's killer scale does not (its region rule comes before the
cages' readings, as upstream's did), so there how much one firing does
decides the grade, and a technique is one rung, as everywhere. No player
asks a tier on another scale, so a fill board is capped at the top of each
(`engine/fill/board.ts`'s `capsOf`, which every ladder run on a fill board
takes), and its deal holds a board to need that top as it holds it to need
the asked tier: where the board's ladder has an entry on the scale, the
scale's tier under its top does not finish it (upstream's solo.c holds
every Killer board at `DIFF_KINTERSECT`). A search tier's board is held on
the tiers alone. The `grading` fixture is a Latin square in sum cages
whose readings grade on a scale of their own.

## What a technique compiles to

A function over [`describe-runtime.ts`](../src/engine/solve/describe-runtime.ts)'s
marks and grid that enumerates its bindings and hands the first binding
whose conclusion changes the marks to `fire`
([`compile.ts`](../src/describe/compile.ts)'s header says how terms are
represented). A formula that mixes sorts or names what the grid does not
have is refused at compile time. The function is exported under the
technique's id, beside the module's own tables, so an id such as `bounds`,
`deal` or `tiers` is refused: rename the technique (Towers' `clueBounds`).

**A firing reads a clue only where it names it.** The module's `techniques`
says what a firing read of the clues (`reads`): the kinds it reads at each
binding, by `clue(K, b)` in its binders, premise or conclusion, or in a
definition it passes `b` to (`clueReadsAt` in
[`compile-terms.ts`](../src/describe/compile-terms.ts)); and each binding
that is a clue by its index. The hide keeps what a finishing run read
([`clues-read.ts`](../src/engine/fill/deal/clues-read.ts)), and a kind dealt
once each a part swaps the rest without solving again, so a binding named
whose clue no step read keeps clues for nothing. A clue read at an element
no binding names (a neighbor a quantifier binds) is no binding's, and what
`says` reads is no firing's. A kind the marks hold from the start (the
board's `play.dealt`, a kind the domain reads) is read at every binding of
its element, since reading the marks there reads it.

**Quantify over a kind's clues, not over every place that might hold one.**
`p in clues(dot)` walks the dealt dots; `p in centers where clue(dot, p) !=
none` walks every center to find them, and inside a rule asked once a square
that is squares × centers (Galaxies' deal counts a third fewer instructions
for the change). The same holds of a domain: the answer check asks each
element's once a call, but it is still asked of every element.

**A hint and a solve run the same function two ways.** A hint passes
`fire`, is told each firing before any fact is made, and stops at the first,
so its reasons read the marks the firing read. A solve passes `null` and
makes each fact as it concludes it, through every binding. That reaches the
same fixpoint, because a fact concluded on marks a firing has narrowed still
holds. So a hand-written sweep that placed in turn, each placement read by
the next, is two firings on a hint's walk: Magnets' upstream placed a tile
that an earlier tile's pole had just forced in the same sweep, and its
compiled `onlyEnd` leaves that tile to the next firing.

**So a binding fires only on the marks it read.** On the solve path a
binding can read marks an earlier binding of the same run has since changed:
a name bound before a loop, or a set read before a placement in it. Read
beside a fresh read, it would conclude from two moments, and the conclusion
can be false of both. The compiled code prevents this, never the statement.
Before a binding's premise, it reads again what its binders read of the
marks: that its element is still in its set, that a `=` still names what
its term reads, that a `where` still holds (`rereads` in
[`compile-technique.ts`](../src/describe/compile-technique.ts)). A read is made again only where
a loop opened since lets another binding's facts come between, and only
where it reads the marks. A binding whose read fails is passed over with
every binding that read fails for. The run goes on with the next element
of the failing binder, or returns where a `=` bound before every loop
failed. The binding's element stays to visit (`CellMarks.visit`, below). A
technique run on placing, which no fixpoint runs again, runs again on its
cell.

The reads are made again only where a fact has been made since. The marks
count the facts that change each kind of mark (`Marks.made`, its kinds
`MADE`), and the count is taken where the binding first reads that kind.
What a line reads is taken from the members of the marks `b` it names
(`READS` in `compile-technique.ts`). Any other mention of `b`, as when a function of
the runtime is given the marks, reads every kind. A new member of the marks
is added there, or it is read as every kind, which is safe and costs only
reads made again.

Whether a binder's term reads the marks at all is `readsMarks`, from the
built-ins whose `Traits.reads` says so and the description's own
definitions. A function of the language that hands the marks to the runtime
and says `nothing` has its read taken for one of the board and never made
again: Blackbox's `ray` fired on a stale `ahead(s)` until `beam` and `ahead`
were counted (2026-11-10).

**Every binding is checked afresh in the suite.** The compiler emits, after
each binding's reads made again, every read of its binders made afresh with
no count or narrowing (`freshReads`), behind `staleChecking` and
`import.meta.env.DEV`, so a build drops it. The module reads
`import.meta.env.DEV` once, into a constant: Vitest makes each read of it
a lookup, and read in every binding it doubled the suite's solves.
[`stale-reads.test.ts`](../src/guards/stale-reads.test.ts) turns it on and
solves every described game's shared boards. A defect in the reads made
again fails there in every game whose boards make that read fail. A game
whose boards never do cannot fail, since the defect changes nothing it does.

A set named by `=` before the loops, whose groups are kept on the marks, and
which the binding reads only as `through(t, S)` with `t` a term of its
binders, is read again only at those groups (`groupRereads`). A changed group
passes over the bindings of `t`'s value, and a placement elsewhere passes
over none. Filling's `O = alike` changed with nearly every placement, and
read whole it ended each run at its first.

What a binder's place still decides is cost. Any other set read whole at
the top is read whole again at each binding after a fact of its kinds. That
covers a set whose groups are not kept (Slant's `alike`, of the edge marks)
and one passed whole to a definition (Net's `L`). Where it changed, the run
ends. So a name compared across
a loop is bound inside it: Mosaic's `compared` binds the first number's need
after the loop over its partners.

**A solve visits again only the elements a fact reached.** The fixpoint
runs every technique again from the top after each firing, and most find
nothing. Where every mark a binding reads is reached from its first binder's
element through a tiling's geometry, the compiler emits that footprint
([`footprint.ts`](../src/describe/footprint.ts)), and on the solve path the
technique visits only the elements a fact reached since a binding there
found nothing (`CellMarks.visit`): a binding that found nothing finds
nothing again on the same marks, so every firing and every tier stands.
Connectivity is followed where a technique binds a set of edges first, as
`L = {e in edges where …}`, and reads it only by whether squares near its
element share a group of `L` (`x in through(c, L)`): the footprint names
those squares, and the kept groups list the squares a join or a split moved,
so a binding is visited again only where a group it compares changed. Net's
`loopLock` and `loopNote` so skip. Any other read of connectivity (a reach
built step by step, the set read whole), a loop, a set over the whole board
or a supposition makes the technique whole, and it visits every element as
before; so does every technique off a tiling, until the grid's geometry is
followed too. Net's seal and strand techniques stay whole: their reach
spans the board, and their cost is the runs that fire, which a skip would
not cut (2026-11-09). `ladder-skip.test.ts` deals each game that skips both
ways and compares the boards; it failed at one deal when the footprint
dropped the neighbors' group read. A new way to read the marks is added to
the analysis, or it must make the technique whole: a read it lets through
unnamed skips a binding that now fires.

**A search's positions fork the marks**: `CellMarks.fork` copies the marks,
the edge groups they keep (sharing what neither changes) and what each
technique last visited, so a child position starts where its parent's
ladder stopped, not from empty marks. It took the fit techniques' share of
Net's search to under half (2026-11-09).

**What a description costs is measured on the same boards.**
[`deal-profile`](../scripts/checks/deal-profile.test.ts) profiles every
described game's deals and walks at HEAD and says where the work is, which
bounds what the description could cost; it never says what a construct costs
above the code it replaced, since the old code did much of the same work.
`npm run compare-cost` says that: it walks and deals the same boards in the
working tree and in a checkout of any commit and counts the instructions each
took (`docs/method.md` § "Compare a cost in instructions, not in time").
[`deal-compare`](../scripts/checks/deal-compare.test.ts) deals some games'
presets with the same seeds in both and fails where a board's verdicts
differ. A change to the compiler or the runtime is counted against the commit
before, on the games whose profile names the construct; each command's header
says how to run it.

**Speed is improved as work passes, not in a campaign of its own.** Where a
session finds a described game slow, or meets a statement the compiler makes
costly, it makes the engine or the compiler cheaper for that shape, never the
game's description, and times the change as above. Timing the catalog
against the hand-written ladders it replaced is not done again: it told less
than a profile and the commit before (2026-11-08,
`make-descriptions-zero-cost`).

**The compiler states how each technique grows with the board**, above its
function in the compiled module: the loops round its dearest read over the
board (`n`) or a line (`n^0.5`), and the walks it makes of either
(`techniqueGrowth` in `compile-growth.ts`). A read a kept structure answers is a
lookup. `npm run describe` lists every technique from `n^2.5`, and the
compiler refuses one past `n^3`; the module's comparison in the gate holds
the rest, so a statement that grows steeper shows in its diff. A steep
technique is where a description costs more than a hand-written ladder:
Boats' and Galaxies' were the ones listed when the report came in, and both
games were measured slower.

**What a statement costs** turns on the shapes the compiler recognizes. An
author writing for speed uses these:

- **Bind a set of rows by its indices** (`y(c)`), a set of numbers, rather
  than as rows, a set of elements (the library's `fish`).
- **Read a position from the loop that bound the name**: `index(x, L)` over
  the loop's own `L` is its counter, and a binder `y in before(x, L)` loops
  up to `x`, where `before` read as a set copies.
- **State a filling's conditions so they prune as each cell is assigned**:
  `distinct(...)`, a pin `f(x) = t`, a pairwise `forall x in S, y in
  before(x, S)` over the filling's own set, and a `sum` or `prod` bound,
  each directly or through a definition or `=` name (Towers' `arrangement`,
  Keen's `makes`). The rest of the `where` is read only once a filling is
  whole. A `sum` bound prunes from both sides, so state a count over a
  filling as a sum of its values: Star Battle's `fits` asks for `n` stars as
  `sum(x in S of f(x)) = 2 * |S| - n`, a star being 1 and an empty square 2,
  where a `count` of the stars would be read only once the filling was whole.
- **Ask a per-cell question as an `exists fill` whose only read of the loops
  around it is its pin** `f(x) = t`: it is then enumerated once, not once per
  cell and value.
- **A filling of a line whose only test is its runs is not enumerated**:
  `exists fill f of cells(L) [from cand]` whose `where`, definitions
  expanded, is `run_lengths(L, {x in cells(L) where f(x) = v}) = R` and pins
  compiles to `runFits`, a dynamic program over where each run starts, linear
  in the line times its runs. The pinned form answers every square at once.
  Enumerating was exponential: a line of 30 with seven runs of 1 has 346,104
  fillings. Pattern's `line` is the shape.
- **Pin a `subsets` binder's size first in its `where`** (`|T| = size`): the
  loop then counts only the subsets of that size, in the order it would
  have met them, and a bound (`<=`, `<`, `>=`, `>`) skips the others before
  building them. A set of `n` still allows 2^`n` subsets of every size
  together, so bound `n` too: Mines' `count` reads at most ten numbers
  (`describe-revealed-clues`' `design.md` § "Mines").
- **Make a union over a subset from its members alone**: a `set(t over x in
  T, …)` of numbers, `T` a `subsets` binder, whose rest reads only `x`, names
  bound before `T`, and the marks through `value` and `known`, is kept for
  each member ahead of the loop over the subsets, and made again only once a
  value has been placed since; each subset's is then an OR of its members'.
  Dominosa's `partners` so read cost its `set` a quarter of what it had
  (2026-11-07, `describe-dominoes-rectangles-and-galaxies`).
- **Pin a clue in a binder over the cells**: `x in cells where clue(k, x) = t`
  loops over the cells whose `k` clue is `t` alone, from an index the board's
  clues are read into once (Dominosa's `showing`).
- **Pin a kept definition the same way**: `x in cells where f(x) = t`, `f` a
  definition of one cell kept for the marks, loops over the cells an index
  of every cell's `f` names for `t`, made once a placement (Signpost's
  `held(k)`, whether some square holds number `k`, is a lookup).
- **Pin a value the same way**: `x in cells where value(x) = t` loops over
  the cells an index of the placed values names for `t`, made once a
  placement (`cellsValued`). Crossing's `written(k)` reads only the squares
  holding a number's first digit; scanning the board for each number, it was
  a third of an Unreasonable deal (2026-11-09).
- **Bind the cells whose chain holds one**: `x in cells where t in
  chain(x)`, read on the marks, loops over `t`'s tree in the chains the
  marks keep, not the board. State a value every cell of a chain shares for
  the chain's `last` square, so it is made once a chain: Signpost's `top(e)`
  and `num(c) = top(last(c)) - |chain(c)|`, which took a 12×12 deal from
  8.8 s to 1.1 s, where `num(c)` read every square for each square.
- **Count a range from the end the answer lies at**: a `min` or a `max` over
  `k in range(a, b)` whose term is `k`, or `k` plus or minus what does not
  read it, stops at the first number that passes from that end: a position
  along a long line, or Signpost's nearest number held after a square's
  (`roomAfter`), read a number at a time as the hand-written solver did.
- **Pass over cheaply what a costly read would reject**: a walk over a set is
  read for each binding that reaches it, so a necessary condition read first
  saves the walk. Dominosa's `parity` passes over a spot on a ring of four
  before walking its group, which cut the rung by seven eighths.
- **Bind the thing a firing is about, not each place it shows**: Dominosa's
  `onlySpot` and `mustOverlap` bind each domino and read its spots once,
  rather than reading every spot's domino's spots, a third of the cost.
- **Bind a set a loop reads whole once, outside the loop**, by the statement
  itself: a comprehension or quantifier is never moved out of a loop
  (`set`'s `open`, `hiddenSingle`'s `placed`).
- **Name a filtered set that a binder loops over inside other loops.**
  Written inline it is filtered again for every binding outside it; as a
  definition it is kept (the next rule). Mines' `inside(o)` took two fifths
  off the hint walk of its largest board, with the same firings in the same
  order (2026-12-15). Not every naming repays: a set read for few of its
  arguments costs more kept, so measure each.
- **A definition of one element or number whose loops nest two deep is
  kept**, its value a set, a number, a truth or an element (Boats' `done(m)`, the
  closed boats of `m` squares counted over the board, kept, took its deals
  to 0.74 of the time on the same boards, 2026-11-07): one
  that reads the marks only through `value` and `known`, and no name of the
  technique, compiles once as a function of the module, and its value for
  each element is kept until a value is placed, shared by every rung. Rect's
  `fits(q)`, read for every other clue inside loops over the clues, is made
  once a clue between placements. A shallower one is kept where it is read
  inside a loop that does not bind its argument, so each pass would make it
  again for the same argument: Mosaic's `need(c)`, read for each clue near
  `c`, so kept took Mosaic's, Path's, Slant's and Clusters' deals to 0.93
  of the time (2026-11-08). Elsewhere it is inlined, so the keeping is paid
  only where the reads repay it. One that
  reads no marks at all is kept for the board, on the clues it deals, so a
  ladder's every run shares it, wherever it has one loop or walks a line or
  the board: Rect's `allowed(q)`, every rectangle a clue could take, is made
  once a deal, and Light Up's `lights(c)` once a square, which took its
  deals to 0.16 of the time on the same boards, Clusters' to 0.68 and
  Dominosa's to 0.86 (2026-11-07). Bridges' `far(c, y)`, the island a ray
  from an island reaches, is an element kept so; inlined, it was a ray
  scanned at every read, and Bridges' deals took 23 times HEAD's
  (2026-11-08). One of several arguments, each an
  element or a number, is kept only for the board (Star Battle's `band(k,
  dir, a)`, 0.95 of its solves): kept for the marks, a pair's values made
  again after each placement made Rect's and Path's deals slower. None is
  kept whose statement compiles to one expression with no loop or walk,
  since the lookup costs more (Rect's `meets(r, s)`, a comparison of
  corners). Each keeps its values in a store of its
  own, which looks at the marks it was last read on first: a lookup by the
  definition's name cost Rect's deals a third of their time. Keeping a value
  past a placement that misses what it read was built and timed, both by
  recording each value's reads and by refiltering a set that can only
  narrow. The recording made Rect's and Star Battle's deals slower, and the
  narrowing gained 5%: a value made again after a placement is a twentieth
  of `fits`' reads (2026-11-07, `keep-definitions-across-placements`).
- **A sum over a group is kept with the group**, as the hand-written solver
  kept a group's exits at its root: added together as two groups join, and
  moved by a point's change as a placement touches it. The compiler does it
  for an aggregate over `linked(k)` whose term reads the marks only through
  `value` and `known` of the squares round its point, and no name of the
  technique (`linkedAggregate` in `compile-expr.ts`); any other term walks the
  group at each read, which made Slant's `deadEnd` quadratic in the board.
  Slant's 30×30 solves took half the time, on the same boards, once it was
  kept (2026-11-07, `make-descriptions-zero-cost`). A structure the runtime
  keeps over the marks catches up from their log, and anything that sets the
  marks wholesale says so with `restore`, which starts the log again. A sum
  whose term reads candidates is walked: a strike is not logged.
- **The groups a set of edges joins are kept on the marks** where the set
  is bound as `{e in edges where P}`, directly or through a definition, and
  `P` reads the marks only through `value` and `known` of the edge, or of
  its two squares, and at most one number bound before it (Filling's
  `room(d)`). A placement rechecks only the edges it could change: an edge
  that joins the set joins two groups, and one that leaves it splits only
  its own group (`keptEdgeGroups`). Filling's deals took 0.86 of the time
  on the same boards, Palisade's 0.94 (2026-11-07). Any other set of edges
  is joined afresh where it is bound. `kept-structures.test.ts` checks every
  kept structure against a fresh one through each game that keeps one.
- **Narrow a costly set by a board-kept one**: Rect's `fits(q)` filters
  `allowed(q)` by the marks, and `near(c)` names the clues whose `allowed`
  reaches a square, so `reachers(c)` reads a handful of clues, not all.
  `near` itself first asks whether the clue's number is enough to reach the
  square, by the steps between them, before it reads any rectangle.
- **A set's size first**: a binder `F = fits(q) where |F| > 1` passes over
  a clue already drawn before anything is read of it, which cut Rect's
  `overlap` by three quarters on 12×14 boards.
- **A truth about a kept group is made once a group**: `forall R =
  through(x, O): P` (or `exists`), `O`'s groups kept and `P` reading `R` but
  no marks and no other bound name, is kept by the group's list beside
  where `O` is bound, and every square of the group reads it
  (`groupQuantifier`). Galaxies' `finished(x, O)`, read for every square
  and for each dot near it, so kept took its deals to 0.71 of the time and
  its solves to 0.41 on the same boards (2026-11-07). The growth the
  compiler states counts the loops inside it once a group; it does not see
  that a loop under a test runs for few bindings, so Galaxies'
  `soleOwner` still reads `n^3`.
- **An edge between a square and a neighbor its loop bound is a table
  read**: `edge(x, y)` with `y` bound over `adj4(x)` reads
  `sp.adj4Edges` at the loop's counter, which took Palisade's deals to 0.83
  of the time and Path's to 0.90 on the same boards (2026-11-07). Any other
  `edge(x, y)` asks `edgeOf`.
- **One rectangle against another is their sides**: `exists x in
  cells(r): x in cells(s)` and its `forall` and `not in` forms compile to a
  comparison of the two rectangles' corners, no list made.
- **Let a cheap technique close what a costly definition would watch for**:
  Rect's `boxed` fires on a fit whose rim is all lines, which a `fits(q)`
  that dropped every rectangle crossing another's closed one would have had
  to find per clue, quadratically (2026-11-07,
  `describe-rectangles-and-galaxies`).
- **An answer check hoists as a rung does**: a set a rule binds is made once
  where it is bound, so `through(c, O)` over a bound `O` is a lookup in its
  groups (Rect's shape rule, a walk per edge otherwise). Spokes' `joined`
  binds its lines as `L` ahead of the pairs of hubs it reads: with the set
  stated inside `through`, the check walked once a pair, three quarters of
  an Easy deal (2026-11-08). A definition kept for the board is read there
  as a rung reads it, since it reads no marks; one kept for the marks is
  inlined. Inlined, Crossing's `head(L, c)` walked the board for every
  square of every line, two thirds of an Unreasonable deal (2026-11-09).
- **What is kept for the board is still made once a board, and a deal
  draws hundreds.** A definition about a line states its set over the
  line, not the board: Crossing's `run(L, c)` as `stretch(L, c, open)`,
  with `open` every open square, filtered the whole board for each run
  of each draw, and a 15x15 Symmetric deal, some 330 draws, spent a
  quarter of its time there; filtered from `cells(L)` it reads the line alone
  (2026-12-11).
- **A count, sum or truth read again in one binding's premise and
  conclusion is made once**: `bulbs(c)` stated three times in Light Up's
  `square` counts once. The compiler shares one only where the code that
  made it has surely run since the last fact, so a read after a `place`, or
  inside a loop, makes it again (`Shared` in `compile-sorts.ts`). Light Up's deals
  took 0.96 of the time, Magnets' solves 0.89 (2026-11-07). A technique's
  binders share theirs the same way, since no fact is made among them:
  Bridges' `cap(c, y)` reads `has(c, y)` three times in one `where`.
- **A definition that reads the candidates, of one or two elements, whose
  loops nest two deep through the definitions it reads, is kept by the rung
  that reads it** until a firing changes the marks, as the rung keeps the
  candidates themselves (`rungKept` in `compile-expr.ts`). It compiles once as a
  function of the module, which the rung passes its candidates to. Bridges'
  `need(c)`, `room(c, y)` and the reads under them are asked for an island
  and each of its lines by every line near it; kept, Bridges' module fell
  from 437 KB to 57 KB and its deals from 4 to 3 times HEAD's. A single
  loop over a few cells is not kept: a lookup costs more, and kept,
  Mosaic's `need(c)` over its 3×3 block took its deals to 1.26 of the time
  (2026-11-08).
- **A board-kept definition of one argument is a table read**: the table is
  fetched once at the top of the technique's function, and the definition
  is called only for an element it has not yet made. That holds inside a
  filling's pairwise test too, where nothing else is moved. Net's `arms(c)`,
  read for every pair in every filling, was a tenth of its deals when it was
  asked through the store at each read (2026-11-09).
- **Set arithmetic stamps its members**: `A + B`, `A - B` and a comprehension
  that may meet a member twice mark the members in one shared array, not a
  `Set` (`union`, `minus`, `addOnce`), once the set is past sixteen members:
  a shorter one is scanned, and stamping Palisade's short ones took its
  deals to 1.13 of the time (2026-11-09). A set bound outside every loop, asked
  `x in S` inside one, is read from a table of its members. One made by `+`
  or `-` of sets already bound is made once where they are. With a set of
  `through(c, O)` over a bound `O`, kept a group of `O` beside where `O` is
  bound, these took Net's `sealLock` from 1.6 s to 1.0 s of ten 9x11
  wrapping deals (2026-11-09).
- **A run of costly names before a cheap binder asks first whether the
  binder has any member**: `G = through(c, L), K = open(c, P, U), e in
  edges(c) where not known(e)`, where the `where` reads none of the names,
  passes over a square with no open side before making `G` or `K`. It took
  Net's `sealNote` and `strandNote` from 0.77 s to 0.06 s of ten deals
  (2026-11-09).
- **A set stated member by member is looped over as its members**, no
  array made, a member equal to one before it passed over: `max(e in
  {edge(c, y), end(c, y)} of …)`, and the `{c}` of a conditional `sum(z in
  {c} where P of t)`.
- **Any other definition is computed at each read**, so bind a set read
  inside a loop once outside it, where it holds for every pass. Boats' `onlyFit` and `onlyRuns` read `top`, the longest
  boat still to close, at every run, and were the two costliest rungs of a
  10×10 Hard deal; bound first as `M = top`, they fell below the trials
  (2026-11-06, `describe-fleets`). A count of closed boats only grows, so
  `top` bound early is never smaller than a fresh read.

## The runtime a ladder runs on

[`engine/solve/cell-marks.ts`](../src/engine/solve/cell-marks.ts) owns the marks
(`CellMarks`: a value and a candidate mask a cell), and
[`engine/solve/ladder-runtime.ts`](../src/engine/solve/ladder-runtime.ts) makes a firing's facts,
runs the module's `placing` techniques as each value is placed (recording
their strikes as the placement's cull) and its `striking` techniques as a
fact strikes a value (`CellMarks.striking`, set beside `placing`), and runs
the ladder: one technique
an entry, in the module's order, capped per scale. A game uses `CellMarks`
as it is, as every fill game does ([`engine/fill/board.ts`](../src/engine/fill/board.ts));
the search above the ladder is the fill engine's, not the marks'.

- **The space is the module's.** `units` lists the description's units in
  its order, and `describedSpace` builds the grid from them: rows and
  columns are lines whether or not they are units, and the one partition
  among the units gives the space its boxes. Seismic keeps its areas a
  dealt partition outside the units, which the checker can build.
- **A fill board is never cells alone.** `space.cells` and a `dealt`
  relation are a planning game's, and the fill compiler refuses both: a
  board whose cells are not squares is a partition's parts, whose
  neighbors are read off it (`relations: { borders: sides }`).
- **A domain may be a cell's.** Where the answer's domain reads `c`
  (Seismic's `range(1, |cells(area(c))|)`), the module exports `domainOf`,
  `CellMarks.seed` starts each cell from it, and `domain` alone is refused
  in a technique. A wide domain's module exports `domainHolds`, whether a
  cell may hold a value, and `domainMost`, and its marks are
  `WideCellMarks`, which seed each cell by asking it of every value and keep
  its candidates in words. Its `domainOf` throws.
  An edge's domain may read `c` too, and its clues: Galaxies keeps the wall
  off an edge between two squares under one dot (`end1(c) in cells(at(q))`).
  An element whose domain holds one value is dealt fixed, as a given is,
  takes no move, and needs no technique; an edge fixed at `play.blank` is
  drawn as none, since the clue that fixes it says it.
- **A square that holds no line or piece is a value of its own, given by a
  clue** (Sticks' blocks): the clue's meaning places the value, and the
  domain, read off the clue, keeps it out of every other square. A technique
  that concludes the other of two values guards its square with the clue,
  since the checker's marks may leave a block open. Where no rule tells it
  from an empty square, it holds the empty square's value (Bricks' holes,
  Light Up's walls). A technique reads an open square as one with no value
  and no clue (Tents' `blank(c)`, its trees): the checker's marks need not
  have placed the clue's value. Likewise a mark the player makes beside a
  value is read with the value (a link names a tree from a square that
  holds a tent, in Tents' `has(q)`), since the checker's marks may name a
  partner from a square left open.
- **A variation's techniques**, rungs and those run on placing alike, run
  only where the board has it on (`describedLadder`'s `variations`), and the
  ladder places each rung before the first technique of a higher tier on its
  scale (ABCD's diagonal strikes, `placedDiagonal`).
- **A hint walks the same firings.** A candidate game records them into the
  candidate walk (`record`); one without notes walks them with `ladderWalk`
  ([`hints.md`](./hints.md) § "Recording the deduction", which says how it
  continues and what `roles` say). State the techniques in tier order: a
  harder one stated first sets the walk's cap at its tier while an easier
  firing waits, and the hint teaches the harder reasoning (Slant's `pair`
  above `loop` did). A game whose ladder strikes candidates its player
  cannot mark, and whose steps only place, does not walk the strikes as
  steps: it reads the board afresh through the striking techniques, weakest
  reading first, and takes a placing technique's firing on it, keeping its
  own plan (`reading` in [`sequence/hint.ts`](../src/engine/fill/sequence/hint.ts)).
- **Seeding runs the techniques run on placing**, so what they decide
  about the player's own marks is never a step. Where the player should see
  it (Boats' water at a segment's corners), the game seeds before it sets
  `placing` and states a rung that decides the same (`near`).
- **A recorded run takes one firing a pass**, the order a hint says them
  in. A caller that asks only which firings a solve made, as Mosaic's Easy
  deal asks which numbers it read, sets `wholePasses` and takes every firing
  of a pass, as the solve path does: one a pass reads the board again for
  each.

## A statement's order is behavior

Binders are enumerated in the order written, each set in its own order. The
first binding that changes the marks is the firing, and it is the firing a
hint narrates. So two statements of one technique that differ only in order
deal the same boards and grades (the closure does not depend on order) but
can show a player a different step.

The library and Unequal are stated in the order the hand-written engine
scanned, and were compared with it record for record on every Latin game
before it was removed. Restate a
technique only with that comparison, or as a change the owner accepts.

A rung runs its techniques in turn, each over all of its bindings, so two
readings the scan interleaves (each clue's first reading, then its second,
then the next clue's) are one technique bound by the clue, or two
techniques in an order that keeps the boards a tier needs: **a generator that
keeps only the clues a reading fired on deals other boards when the order
moves** (Mosaic's, Light Up's; Light Up's numbers read after its dark squares
fired on too few to deal a 3x3 turned half round at Normal). One technique
interleaving them is bound by the clue, its conclusion
the first reading where that changes the marks and the second otherwise. A
let binder says which, for the reason: Towers' `bounds` and its `near`.

**A statement never asks again what its own run may have changed.** A
solve makes each fact as it concludes it, and a binding that read a mark a
fact has changed since does not fire (§ "What a technique compiles to"). So
a set read before a placement, `open(k)` or a group `through(c, O)`, is read
as it stands, with no `not known(x)` repeated for a fact the run made. Only
the compiled check guards this, and the other nets miss it. The soundness
check judges one binding on one position, never a run. The generator drops
the boards a stale read misgrades, so its own deals pass. Path's
`pairBreaks` read its three edges as open after it had drawn one, and
called 21 of 260 boards the old solver dealt impossible.

## A conclusion that is false is a contradiction

`strike` and `place` are true, so a conclusion that is false under a binding
proves the marks inconsistent, and the rung returns `-1`. Nothing else
checks consistency: a strike that empties a cell is made, and only a
technique that reads the cell sees it. The library's `single`,
`hiddenSingle`, `set` and `fish` state the engine's checks. A filled grid is
then judged by the answer check, so a technique that misses a contradiction
costs only the search's time, never a wrong answer. That time can decide
which boards load: a search that finds a dead branch only once its grid is
full can need sixteen times the positions. State each way a position dies as
a technique of its own, with a conclusion and no fact (Clusters' `broken`,
Rect's `uncovered`, a square no clue's fit reaches), as `fit`'s `|F| > 0` is
for a clue: Rect's took the positions HEAD's Patches boards need from up to
32,000 to under 2,000 (2026-11-07).

## The answer check

`npm run describe` compiles the rules too: the module's `isAnswer(g, sp,
cl)` says whether a whole grid is an answer to the board `cl` deals. Every
cell holds a value of its domain, and the shape, the rules and each dealt
clue's meaning hold of it. The compiler's `answerCheck` says how each part
compiles; what a game acts on:

- **`shape:` and `rules:` are one list to the check**: a `shape` entry is a
  rule named by its place. Name a rule in `rules:` where its name is worth
  reading in a refusal.
- **The grid is the game's own**, a value a cell and 0 where none is: the
  check reads only `value` and `known`, never the marks, so `cand` in a rule
  is refused. A game that keeps a value outside its grid gives the check the
  grid its description reads (Salad's empty square, `answerOf`).
- **A rule a variation adds holds only where the board has it on**: the
  check then takes `variations`, as `describedLadder` does (Unruly's unique
  rows). A clue kind or partition a variation adds is dealt empty where it
  is off, and needs nothing.
- **A grid measured in other sizes** (Solo's `c * r`) reads that term as the
  grid's width, so the check needs no size the space already gives.
- **Two forms about the graph a set of edges makes are read whole**, so
  each can be said where a player's board should break it: `forall L = E,
  a in A, b in B: b in through(a, L)` as every member of A and B in one
  group, where pair by pair it is quadratic in the squares, and the "no line
  closes a loop" form of § "Where a rule breaks" as no line on a cycle, where
  line by line it is a walk from each (Net's `network` and `noLoop`).
- **The live error marks come from the same statements**, read on a board
  still being filled (§ "Where a rule breaks"). They never decide that a
  board is solved.

## Where a rule breaks

`npm run describe` compiles the same statements a second time, as the
module's `violations(g, sp, cl)`: each statement a board still being filled
(0 where an element is undecided) already breaks, false on every completion
of it, and where. [`compile-violations.ts`](../src/describe/compile-violations.ts)
says how each form is read; what a description's author acts on:

- **Sound by construction, exact where decided.** A term the check does not
  bound is evaluated as the answer check would, and a read of an undecided
  element leaves it undecided. So no statement is ever reported broken on a
  board an answer completes, and on a whole board the violations are empty
  exactly where `isAnswer` holds. The check says more than "decided and
  wrong" only where it bounds the form: Kleene's logic over the
  connectives and quantifiers, the interval a count or a sum can still
  reach, an undecided `value(x)` in a sum or product as its domain's least
  and greatest (Keen's open square adds at least 1), `value(x) = k`
  against `x`'s domain, a term one undecided element stops as read over
  each value that element's domain holds (a Mathrax digit no digit across
  its clue pairs with), `|stretch(L, c, S)|` between the stretch over S's
  sure members and over its possible ones (Bricks' three in a row with the
  row still open), a `stretch` over a set filtered from its own line as
  tested from its cell outward, reading no square past the two that end it
  (a Boats boat walled in by water), a quantifier over `stretch(L, c, S)` as
  ranging over the run S's possible members make, surely over its sure
  ones' (Sticks' line walled in by another number), `matched` by Hall's condition
  on each group, `latin`/`distinct` as each pair that repeats, `min` and
  `max` as the least and greatest a completion may keep (Range's view stops
  at the first square that may be shaded at the soonest), `connected(S)` as
  broken where S's sure members fall into two of the groups its possible ones
  make, and `forall L = E, a in A, b in B: b in through(a, L)` read as one
  statement the same way, over the groups E's possible edges make. A set
  read from the answer, `through(c, {e in edges where P})`, a union with
  one on a side, or a set over binders one of whose sets is one or whose
  filters read the answer, is read as its sure and possible members
  wherever it is ranged over, tested for a member or sized: `through`
  walks surely across the edges P is true of and at most across those it
  is not false of (the numbers at the ends of Path's piece of line, known
  once its sure lines reach them). A `through` whose set reads nothing the
  statement binds is walked once a group, not once a square, and a set
  over such a walk once a walk: walked once a square, Path's shape visits
  each square once for every square of its piece, which grows with the
  square of a piece's length. `forall e in edges where
  W: end2(e) not in through(end1(e), {x in edges where W' and x != e})`,
  W' being W said of x, is read as one, "no line closes a loop": each sure
  edge on a cycle of sure edges, found in one walk. Over the points, `forall
  c in cells, k in J, q in before(k, J): q not in linked(k, c)`, J being
  `{p in points(c) where slash(c, p) = value(c)}`, is the same: each drawn
  diagonal on a cycle of drawn diagonals (Slant's). A form that reads only
  decided elements needs nothing: a rule is reported once its elements are
  decided, and bounding it earlier is that form's work in the compiler,
  never a game's.
- **A form is read by its structure, never its spelling.** A definition is
  read as its body wherever a form is looked for, one with no parameters
  (a named set) as well as a call, so a set named and the same set written
  in place are one check. The loop forms are matched up to the names they
  bind, the order of a filter's conjuncts, the sides of `=` and `!=`, a
  where written as `implies`, and a set less one edge written `S - {e}`.
  `src/describe/spellings.test.ts` compiles each named read written in
  place, and each loop form written other ways, and asks for the same
  check.
- **A player's mark is read where its `of` names one definition** at its
  element (Tracks' `2 - drawn(at) / 2`): the check then takes the marks,
  each a mask of the values it allows, after the board's other inputs, and
  bounds that definition by the values whose term the mark allows, so a
  square marked track counts as track. The module's `marksHold` says
  whether marks hold of a whole board, which the guard asks of the answer.
  A mark no such term reads, or a mark that rules a value out of one
  element of a disjunction, is the game's reading's (`rules.grid`) to
  turn into decided elements where certain (a square marked no track has
  no rail).
- **A mark on the answer's own elements whose `of` is `value(at)`** is the
  values each may still hold (Bridges' line, from the bridges drawn to its
  limit): the check takes them last, as `cands`, ANDs them into each
  element's domain wherever it reads one, and `marksHold` holds them to the
  answer. A candidate mark with no `of` (Solo's notes) is not read: a game
  whose marks rule values out for certain declares the `of`. An element's value plus, minus or
  times a term is bounded by its domain too, so Bridges' `value(e) - 1`,
  the bridges an edge carries, sums to a clue that turns red with lines
  still open.
- **A statement that reads nothing of the board is left out**: it is the
  same of every board the deal makes, so it says whether the board was
  dealt right, which the deal and the answer check settle, and never where
  a player's board breaks (Path's numbers, counted over every square for
  every number).
- **Where is the statement's leading `forall`s and `and`s.** Each binding
  whose body is false is one violation, at the elements of the answer's sort
  it binds (two tents touching); where it binds none, at what its deciding
  term names (the tents of a row with too many, an unpaired group) or else at
  what it read. A clue's violation is the clue. So a rule written as
  `forall L in lines: count(...) = k` marks each line it breaks, and the same
  rule written as one `count` over the board marks nothing finer than the
  board: write the quantifier where the place is worth showing. Groups that
  can no longer meet are each as much to blame, so a connectivity rule names
  what is certain instead: `connected` the squares surely out of the set
  that touch two of the groups (Range's shading that cuts the clear squares
  apart), and the through form each group with no undecided edge left, by
  its edges (Spokes' hubs with every line drawn and the rest out of reach).
  The largest group is never taken to be the right one.
  Each statement is read alone, so an `exists` over squares still open
  stays undecided even where another rule has already placed what it looks
  for. Where a value is placed once, say it of the square that holds it:
  Ascent's "the next number is beside this one" as `forall c, p where
  value(p) = value(c) + 1: p in nbr(c)` breaks as a pair once both are
  placed, and its arrow's "my number is on my line" once its number is
  placed off it. Where a fact follows only from another rule, conjoin it
  to the statement it bounds: Towers' clue says too that the towers seen
  before the tallest number one fewer, which the Latin rule makes the same
  clue, so a clue already seeing its count breaks with the tallest still
  to come. The size of a union of stretches is not bounded, a sum of their
  sizes is: Sticks' length is `|horiz(at)| + |vert(at)|`, one of the two
  being empty, where `|stick(at)|` would mark nothing until the line closed.
  A dot's shape said of each line at it names the lines where it breaks,
  where said of the dot it names what its count read, crosses included:
  Loopy's and Pearl's `meets`, implied. A rule that no line closes a loop,
  where the rules make it so only through a count or a shape, is said of
  each line in the cycle form above, so a loop's lines are where it breaks:
  Path's `noLoop`, implied, where a loop through numbers in order breaks no
  other statement, and Slant's, where the shape names the points a loop
  shuts in. Where each square names the next by its value, the same is
  `forall c in cells where to(c) != none: c not in chain(to(c))`, so a
  loop's squares are where it breaks and not those leading into it, which
  `exists g in chain(c): value(g) = 5` names alike. Where the domain keeps
  every arrow on the board, the cycle form is the whole of "every square
  leads to a goal", so it is the shape itself and the reach is not said
  (Rome's). A shape said of
  a square that the answer's edges decide names the edges it read, around
  the square and past it; said again of each line, implied, it names the
  lines: WordTrail's `onWord`, each line on a trail that still fits, so
  every line of a piece no word can be is red, and nothing beside it. A rule false of
  every whole board deals no board: the fill deal refuses once the rules
  have refused a hundred answers with none held, naming the rule that broke
  most (`engine/fill/deal/rules-held.ts`), and a hand-written generator that
  asks the rules runs its retry bound out. So a defect planted to see the
  guard fail is planted where it is false only on a board still being
  filled. An implied statement is in no technique's soundness
  fingerprint and a definition is in every one, so a set only the
  statement reads is written in place. A network is said as the through form over every pair of
  squares and the cycle form, never as "one fewer line than squares, every
  square reached from the first": the count names every line, and the reach
  every square the first one's group does not hold (Net). Where a rule
  names two pieces alike and the rules make one of them certain, a
  statement said of the other's elements names it: Tracks' `reachesEnd`,
  implied, every rail reaching an end, where `path` names the finished
  track and a stray rail apart from it alike. A statement's `forall O = S`,
  S a set read from the answer, is read as S written in place of O, so
  `|through(c, O)| = k` is bounded as the walk's sure and possible squares
  are: a region too big names its sure squares, one too small its possible
  ones, and on a board whose answer is its edges the edges round them
  (Palisade's region outlined). A count's own filters name nothing: where
  a count breaks is what the count names or read.
  A number counted along a chain is said between two given numbers, counted
  from each end with `onward`: Signpost's square some numbers on from one
  given must be the square as many short of the next, so two runs that
  meet at one number break as a pair while the links between are open,
  where `|chain(at)|` stays undecided until the walk is whole.
- **A statement the rules imply goes under `implied:`**, by name, where it
  says nothing a whole board needs: only the violation check reads it. In
  the answer check Signpost's three took its check on a 6×8 board from 0.1
  to 1 ms, and in the soundness checker, which conjoins every rule into each
  query, they ran it out of memory (2026-11-21). That an implied statement
  holds of every answer is the violation guard's to catch, as any rule's
  soundness is.
- **The rule's name is the violation's** (`shape.<i>` for a shape entry),
  as the answer check reports it.
- **A breach whose place is a binding of values, not squares, is labeled**
  under `breaches:`, by the statement's name: each label a square formula
  and a text read in the binding that breaks it, its `{term}`s numbers
  written as the board writes those values (Group's `({a}{b}){c}` over
  `mul(value(mul(a, b)), c)`). The violation then carries them, and is
  drawn as them alone (`docs/rendering.md` § "Live errors are the
  rules'"). A label that reads a square still open drops the violation's
  labels, which is then drawn at what it read; a statement read as a cycle
  names no binding, and its labels are refused.
- **A statement whose breach would paint what another rightly leaves alone is
  drawn nowhere**, by an empty list under `breaches:`. Tracks' `path` names a
  stray piece and the track from A or B alike; its implied `reachesEnd`, said
  of each rail, paints the stray piece alone. State the rule in the form the
  soundness check proves against and give the drawing this way, rather than
  swapping them: `reachesEnd` as the rule kept the check from finding any
  board of side 3 (2026-12-13).

The guard is `src/guards/rule-violations.test.ts`: every game that declares
`rules` (`docs/rendering.md` § "Live errors are the rules'") undecides its
answers at random and must report nothing, and must report an answer with
one value changed exactly where `isAnswer` refuses it. It also walks each board's hints, and every board on the
way must report nothing and read, where `rules.grid` decides an element, as
the answer does: so a game's reading of its own state (Light Up's lit square
as holding no bulb) is checked as well as the compiler's. Only on the boards
a hint walk passes, though: a board only a player draws (a WordTrail word
drawn part-way, where the hint draws words whole) the game's cases read.

## A kind of rule places its techniques

**A technique that follows from one kind of rule alone is placed, not
stated**: `- kind: count.met`, `as: <id>`, `tier`, `with: {...}` in
`techniques` (Norinori's `fullRegion`, Starbattle's `fullLine`). The loader
expands it into the technique it stands for before anything else reads the
file, so the compiler, the checker and the hint see a stated technique. A
variation's added techniques may be placed the same way (ABCD's
`placedDiagonal`). **Each kind's parameters, defaults, sentence and what it
reads of the game are its comment in [`kinds.ts`](../src/describe/kinds.ts)**;
a game that places one is found by `git grep -l "kind: <kind>" src/games`.

- **A kind brings its own plant** (the defect is the same under any game's
  nouns), so a game's `plants.yaml` states none for it. A plant it does state
  replaces the kind's, for a rule whose boundary the coarse plant misses
  (ABCD's and Magnets' placed square, planted as reaching the diagonal too).
- **A counting game defines `open(S)`**, the squares of a set not yet
  decided, **and `need`**, what a group still wants: over the set where every
  group wants the same (Norinori), or over the group where its number is its
  own (`need(L)`: Tracks). The room kinds read `fits` and `most` the same
  way.
- **What a game calls things is said once**, in `kindWords:`, with `terms`
  added to every placement's; a placement's `with` gives only what differs.
  A `kindWords` name a kind does not take is ignored for it, so a term
  reading one kind's binding goes in that placement's `with.terms`. A game
  whose squares are cells says so in `words: { cell: cell }`, and one whose
  values are not numbers in `words: { value: height }`, which a hint says as
  `{valueNoun}` and the candidate walk's own sentences use.
- **A game's `says:` beside a placement is laid over the kind's own**, and a
  kind with no words of its own takes it whole. A kind that carries its own
  sentence is placed without it by `says: false`, for a game whose hint
  narrates the firing itself. A placement that states `says` owes only the
  parameters its statement and plant read: the kind's words that read one left
  out are dropped, so **the game's `says` is then every part of every arm**.
  A wording the game's
  parameters leave `when: "false"` is dropped as the kind expands, so it may
  name marks the game lacks. The expanded placement is checked against the
  schema again.
- **A kind counts a group's open squares and never gathers them**: a set
  bound in `for` is made for every group on every pass, and only the
  conclusion that decides them walks them.
- **A walk that speaks a kind's step itself** renders the compiled `STATED`
  step with `statedParts`; a `{fit: …}` there is never tried, for only
  `statedSentence` sees the whole sentence, so keep such words short.
- **A rule a kind would word wrongly is stated**, with why at the technique
  (Norinori's `crowded`).

A kind is checked sound per game, as a stated technique is.

## What a placement rules out

**A game offers the `auto-cross` preference by stating `rulesOut`**, never by
writing a second copy of its rule:

```yaml
rulesOut:
  name: Cross out the squares a star rules out   # the preference's words
  placing: 1                                      # the value a placement gives
  techniques: [around, fullLine, fullRegion]
```

Each named technique must `say` (its `marks.reads` is what the move's
evidence is). `describedFiringHint({ rulesOut: RULES_OUT, ... })` returns
`rulesOut`, which the game sets as `Game.rulesOut` (`engine/hint/described-rules-out.ts`).
The engine runs those techniques on the board after a move and brings the
conclusions of every firing whose premise (`premiseOf`: what it reads,
outlines and decides) holds a square the move set to `placing`, on the
squares the move left alone. So:

- **What an older placement rules out and the player left open is not
  brought**: its firings read no square this move placed.
- **A technique that finds the marks inconsistent brings nothing**, so a star
  placed beside another crosses no square.
- **Name only techniques whose conclusions the player would cross at a
  glance**, and that conclude marks alone: a technique that also places (Tents'
  `lineCount`, Light Up's `square`) cannot be named whole, since its other
  conclusions are not the placement's to make. Where its `says.arms` split
  off the case that only rules out, name that arm as `<id>.<arm>` (Tents'
  `lineCount.countMet`, a line whose number is met). A game whose rule-out
  is inside such a technique with no such arm writes `Game.rulesOut` itself
  and says why.
- **A fill game's hint clicks the squares it rules out before those it
  places**, so a placement's brought marks never meet a click that would
  undo them (`engine/fill/game.ts`).

## A firing's reason is built from its binding

**A technique that `says` needs no reason callback.** Its `says` block names
the `terms` its step's sentence reads and the `marks` (`outline`, `stripes`,
`strike`, `strand`) it shows, each a formula over the binding; the compiler reads them
at the firing, on the marks before its facts are made and under the
technique's own `with`, and only where a hint asks (a solve passes no `fire`).
The rung `describedLadder` builds for it then records `{ binding, says }` for each fact, and
`describedFiringHint` (`engine/hint/described-firing-hint.ts`, a step a firing)
builds the steps from it: the firing's facts are the ringed targets, evidence
is the outline less them and less the `strand`, drawn apart. **What the walk
reads is the outline, the strand, the facts and a `reads` set where a
technique says one**, an edge's, point's or center's mark as the squares
beside it (`premiseOf`): a line it only hatches is not read, a line it fills whole
is, so the second says `reads: "cells(L)"` (Unruly's fills) and the first
nothing (Singles' pair). A step's kind is the technique's id, and the module's
`SaysById` types each technique's terms for its sentence. What a technique says
is read once a firing and only on a hint's path, so it is no part of the
technique's reported growth. Exemplars:
`unruly/unruly.description.yaml`, `singles/singles.description.yaml`.

**A technique that reads differently by what holds says `arms`**: an ordered
map from a name to a `when` condition over the binding, each arm adding its
own `terms` and `marks` to the shared ones, the first true arm winning (an
arm that holds none throws). The kind is `<id>.<arm>` and `SAYS_KINDS` in the
compiled module lists them, which a game hands to `hint.rungs`; the
terms are a union keyed by `arm`, so a sentence narrows on `spoken.arm`.
Arms are conditions on the binding and not parts of the conclusion: Singles'
corner reads as four, apex, across or a pair by which of its numbers match.
A mark that depends on the facts (Singles' hatch, the one line holding every
cell it covers) is a set expression over the cells' own state, as `sameLine`'s.

**A role that marks elements of several sorts states a set of each, by the
sort's name**: `outline: { face: "{f}", cell: "{apex(a)}" }`, Loopy's clue and
the dot beside it. The compiler refuses a set that is not of the sort it is
named for, and the module types the role as an object of sets by sort. A
stated clause names the sort it is over (`{outline face: this {n}}`), never the
bare role (or a term, to draw that term's elements alone; a sort of the same
name wins), and a wording's `when` reads each set by the role and the sort
(`|outlineFace| = 0`). A game whose steps mark several kinds states
every role this way, so its hint reads each kind by its sort and never by which
technique fired (a tiling's `outlineOf`, `engine/fill/tiling/walk.ts`). **A role
of a sort off the squares (an edge, a corner, a center, a slot) is keyed even
alone** (`outline: { center: "{at(q)}" }`), and the compiler refuses it bare: a
fill game draws a bare role on squares, and a dot's outline drawn so would land
on the square its index names, not on the dot.

**On a board probed at its slots a technique's forced step says its rivals are lost**, with
nothing for the description to write: the hint there also searches, so "so it
must be empty" is a claim that every other value was refuted. On a board opened
a square at a time nothing is searched, and a firing that both marks and opens
is a step each, so one technique's `move` says both: `{has 1: {ring 1: these}
hold one}{has 2: {ring 2: these} are clear}`. A `look` that would differ where
the player has marked already, so that the step is the safe squares alone,
says both forms: `{has 1: marked and allowed | allowed}`.

**A technique whose squares are each their own argument says `shown: each`**:
`describedFiringHint` then makes a step for every square the firing decides,
the evidence of each being the outline less that square alone (Light Up's two
discount sets, which rule out a square for a reason that is its own). The
compiled module's `SAYS_EACH` lists them. **`shown: legs`** is `each` where the
squares are one insight (a number that rules out several squares by one rule,
Sticks'): the later squares' steps continue the first (`continuesPrevious`), and
`spoken.later` says so, for a sentence that drops what the first has taught
(`SAYS_LEGS`). The engine takes a step's own square out of its outline, so a
sentence whose evidence holds that square adds `spoken.targets` back. **Where each square has evidence of
its own** (Bricks' `three`: the run its shading would make), the technique says
`fact`, a `terms` and `marks` read at each `place` or `strike` of the
conclusion, in the conclusion's scope, so a `forall` binder is live and a `with`
may be written (`outline: "with place(c, 1): run(c)"`). The module types it as
`<Id>SaysFact`, held in `says.facts` in step with the firing's facts, and a
sentence reads `spoken.facts` (each square of its step, with its own terms) and
`spoken.outline`, which holds the firing's marks and those of the step's
squares. The walk reads the facts' marks too. A step for one square (`each`,
`legs`) is spoken with that square's fact terms beside the firing's, so the
technique's own clauses may read them where its wording is the firing's
(Clusters' `{if own: …}`); a wording's `when` still reads only the firing's.
A count a later leg would quote is stale by then, its first leg's move having
changed the board, so a sentence that quotes one is `legs`, never `each`
(Clusters' count steps). Only a cell game's `place` and
`strike` read one; a fact made elsewhere throws. **`shown: whole`** is the
other way, on a board of notes: the squares a firing places, which the walk
would show a step each, are one step whose move places them all, worded as
its first fact with every square ringed (Crossing's number written along its
run; [`hints-candidates.md`](./hints-candidates.md) § "Placements lead when
the deductions are placements").

**A technique may state its step's words**: `look`, `follows` and `move` on
its `says`, on an arm, or on its `fact`. Each of those may also list
`wordings`, the same deduction said for what the board shows: tried in order,
the first whose `when` holds is said, a part it leaves out is the clauses
beside the list, and only the last may leave out `when`. A firing's `when`
reads the binding, the terms, and the marks by role (`|stripes| > 0`); a
fact's is read where the fact is made, in the conclusion's scope. An arm is a
different deduction, with its own rung; a wording is not, so a sentence that
differs by what the board shows is a wording, never an arm. A wording with a
`look` and no `move` (where the engine has no closing for it) is said as the
look alone, `evident`: the ringed squares and the board say the move
(Filling's region that fits exactly into them). A clause is
whole, with slots, and its grammar is
[`engine/hint/stated-clauses.ts`](../src/engine/hint/stated-clauses.ts)'s header; the
compiler refuses a slot that names no number term, lexicon word, role the
technique marks, or term of elements (and `{tally}` in a game's own
wording: only the library's fish is given that count, so a game counts with
a term and says `{numeral term}`, as Solo's `setRows`), and writes the
clauses into the module
as `STATED`, by kind and wording, which
[`engine/hint/stated.ts`](../src/engine/hint/stated.ts) renders over what a firing says.
`describedFiringHint` speaks every kind its `stated` holds, and a game's `say`
keeps only overrides (none in Singles). Where a sentence branches on which
end of a relation a square is, restate the conclusion with that square as a
`forall` binder, so a fact's wording can name it (Unequal's `sign`: `forall c
in {big, small}`). **A game whose placing techniques
decide what the board already shows** (a bulb lights its lines, and a player
crosses none) passes `consequences: false`, so a step asks only for its
firing's squares. `describedFiringHint` also owns `hint.refreshStep` (a step the
player has partly made, shown for what is left).

**A step no technique's firing is states itself as `steps`**: a note the plan
places, a move the planner chooses, or a line whose reasons the plan reads
where no formula states them (Loopy's pairs and the corners a count leans on),
or a firing's sentence that cites why a square is ruled out as the board shows
it, which no formula of the firing holds (Magnets': the game reads the reason
and supplies it as flags and the squares and digits it names, so the wording a
reason takes is a `when` or an `if` over them).
Each kind declares its `ring` (the sort of what it decides), its `terms` (a
`number`, said by the game's value words, or a `flag`), the sorts it `marks` in
each role, and its clauses and `wordings` as a technique's. **The planner
supplies the terms and the marks by sort** and names the kind, so which step is
taken stays its code; the compiler checks every slot against the declaration
and writes `STEPS` (the clauses, and each wording's `when` as code over the
terms, `|outlineAngle|`-style sizes and `|ring|`, the count of what the step
decides; a wording of a `move` alone is said as the move, `bare`: Flood's fill
that joins no square) and `StepsById<E>` (what the planner
supplies), and **`voice`, the one call a game speaks a step through**
(`engine/hint/step-voice.ts`): the game declares once what its marks are drawn on
(`kind`, and `kinds` for the sorts drawn on another), how a value prints and,
where a step decides something other than its cell, the `nouns` of its ring
sorts; then `speak.sentence(id, { ring, terms, marks })` says a step,
`speak.premise(id, …)` the look a strike's conclusion joins, and
`speak.part(id, "move", …)` a fragment another sentence joins. `later`,
`struck` and `closing` (the move's words where the step states none) go in the
same object. **A step that crosses out notes is given them as `strikes`**, the
notes as the player presses them, and its `{struck}` values are theirs (the
voice's `noteValue` reads a note's `n` where it is not the value); stating no
`move`, it closes on them in a firing's strike words, "the 3 must go", saying
where they are unless a reference already names their squares alone, and
"too" on a later leg. **A step whose struck notes are not cells' notes declares
them as a mark**, `marks: { strike: [letter] }`, and names them with a
reference, `{strike letter: the struck letters}`, drawn on the sort's kind as
any other mark is. Terms and marks are required where the step declares any, so a
term left out is a type error; a game whose words vary by the board (Salad's
mode) makes a voice for them. **A term of kind `unit`** is a row, column, block
or diagonal, said as its name (`{axis}`, `{axis}s`); `StepsById` types it as
`Unit`, and `lineUnit` turns a Latin reason's `"row" | "col"` into one. **A
term of kind `values`** is several numbers, said by the value words as a list
("1, 2 and 4") and counted by a count form (`{vs: isn't | aren't}`): the
notes a step pencils (Seismic's `note`); `{either vs}` says them as
alternatives ("yellow or teal", Map's premise dots). **A
term declared as a list of words** (Netslide's `shape: [loose end, straight,
corner, T-piece, cross]`) is one of them, typed as their union and said as it
is; write one where the planner picks a word the board shows (a shape, a
heading) rather than a number. A wording's `when` compares it with one of
its words (`why = corner`, Sokoban's trap). **A term of kind `clause`** (`{ clause:
[steps] }`) is the `move` of one of the steps it names, said in place with
its references: the planner gives `{ step, said }`, and the voice speaks it.
Write one where a sentence joins reasons of several kinds, each a step of
its own (Slant's pair that can't both `{first}`, or both `{second}`), rather
than a wording for every combination; a clause step may hold clause terms
in turn. The lint reads it at the length of the steps it names, and a `when`
cannot read it. **A term of kind `clauses`** (`{ clauses: [steps] }`) is
several of them, said as a list ("a, b and c"), where how many a sentence
joins is the board's (Ascent's premises a number must be near, and the
rivals a pointers step rules out); the planner gives an array, and the lint
reads it at one member and at three. **A step's `aim`** is what its move works
toward, said first ("Working on tile 3: slide it into place", Fifteen's);
unless an `effect` or a judged `relation` says more, the move serves it, and
a look after it is not capitalized. **A step's `answers`** is how its move
meets a danger the look names ("One way to avoid it", Same Game's), said
between them. **A step's `again` and `later`** say a later leg of it, which
the planner marks `later: true`: its `later` move, then the `again` basis
("…and this cell must be A too, for the same striped row", ABCD's packed
run). **A ring of sort `move`** is the move itself, drawn as the
engine's `MOVE`, so its words may be a clause (Pegs' "go back for it"); the
planner gives it as `["move"]`. **A step that decides elements of several kinds** declares
its `ring` as a list of sorts (Numgame's `[high, sign, low]`); the planner
gives the ring by sort, each reference names one (`{ring sign: {op}}`), the
voice's `kinds` draws each, and a wording reads one sort's size as
`|ringOnward|` (Sixteen's second landing). A stripes reference takes its
first form whatever it covers (it marks one region), so a count of striped
squares is a wording's `|stripesCell|` (Flip). **How a searching step's move stands to its
look** is what the search proved, so the planner passes it as `relation`
(`judgeRivals`' claim, or `oneOf`); the description states the words. Write
one where a clause would choose a unit's name by flags, and a second (Magnets'
`across`) where a sentence names the other way too. **A description's
`phrases`** name clause source a clause says as `{name}`: the loader
(`describe/load.ts`) puts each in place before anything reads the clause, so a
phrase holds what a clause may, reads the terms of the step that says it, and is
checked there. Write one for words two clauses repeat (Magnets' poles, and the
reason a line's other squares are ruled out). A kind may share a technique's name where the technique
states no words. **`{if flag: yes | no}`** says the form a flag term holds, in a
clause or inside a reference's words; in a clause its forms hold whatever a
clause does, references included, and inside a reference's words words and
number terms only. Use
it for a choice inside one deduction's sentence (a verdict's "must be a line" or
"can't be a line"), and a `wording` where the whole sentence differs.
**`{fit: longest | shorter | shortest}`** says the first form with which the whole
sentence stays within `NARRATION_LIMIT`, else the last (Boats names the line's last
water where there is room); a `wording` cannot do that, for its `when` reads terms
and no length. Its forms may hold references, and a `fit` in a step a `clause`
term names turns with the sentence that says it (Net's trap, shorter where the
way the tile lies is long). Drop first what a mark also
shows, and keep the reason in every form. **`{or flags: a | b | c}`** lists the forms whose bit the number term
`flags` has set, as alternatives, for a reason that is a set of kinds (Path's
weighed step: what its ruled-out ways break); it may stand in a `fit`'s forms, and
holds literal words. **A term whose elements are drawn on a kind of their own**
(`termKinds` and `termAt` of `describedEdgeHint`: Path's tried edges, among
squares) is a reference `{outline tried: …}` like any term of elements; `termAt`
and `elements.at` are given the state, so a game whose pieces are squares, sides
and clues in one kind (Tracks') can number them by the board's width, and a
supplied term then holds those numbers. On a fill board a term that is a slot,
or a clue (bound `q in clues(kind)`), is marked where it is drawn: off the grid
for a slot or a line's clue one a value, in the margin (the `counting` fixture's
`full`), at the end `play.ends` lays its value at (the `ending` fixture's),
at its cell for any other. **A term or mark only the game's own
code can supply** (Tracks' sides a square shuts, which no binding holds)
is declared by its kind: `{ supplied: flag }`, `number`, `element` or
`elements` in `terms`, `{ supplied: elements }` in `marks`. The
compiled module writes a placeholder for it and types what each technique is supplied
(`SuppliedById`), and the game's hook returns exactly that, so a term left
out, or a technique, does not compile: `describedEdgeHint`'s `supplied`, one
function a technique (`SuppliedHooks`), or a reason callback that spreads it
over what the technique says. The hook is told the firing's stated terms
besides the leg, so **the description states the set and the game only
names its members**: a read stays the description's. A wording's `when` cannot
read one, for the wording is chosen before the game supplies it; choose by
`{if term: …}` in the clause. Where the game re-reads a term the description
can state (Tracks adds the rim's sides to the sides a square is shut by), the
description states it under its own name (`sides`) and the game supplies the
one the sentence names (`shut`). **`{ supplied: several }`** is the engine's:
whether the firing decides more than one element, over its legs (Palisade's,
Path's and Pearl's `multi`), which `STATED` lists by kind.
**Words the board spells are stated as a term, `{ spells: "T" }`**, `T` a
set of records of a spelled clue (`deal.spelled`; Wordtrail's trails). They
are said as a list (`{term}`), as alternatives (`{either term}`) or by how
many (`{term: one | several}`), and counted by `{numeral term}`; the step's
`reference` is them, so the dictionary marks a word its sentence only
counts.
**`{n: one | several}`** takes the first form where the number term `n` is 1
("1 move" | "{n} moves"). **A move no rule forces** (a search game's slide)
states its `move` and an `effect`, said after it ("that makes room for the
outlined block"); a planning game's description (Slide's) declares `steps` the
same way, and its blocks are a sort `block` the planner marks whole. A leg
of a run the planner passes as a `sequence` relation keeps its `effect`,
said after the move ("Last, push this barrel right: that puts it on a
target", Sokoban's).

**A step that is a journey** (Boats: one firing, a fill a leg, each judged by
the squares it makes) gives `describedFiringHint` a `journey`; the squares its
placing techniques decide on their own are read off the marks across the firing
and shown and made with it, and `tiers` and `plan` start a walk at the board's
own tier and cap its length. **A game whose answer is on the edges** (Bridges: the facts strike values from
an edge, and a step's move is the bridges, crosses and limits a line ended up
with) gives `describedEdgeHint` (`engine/hint/described-edge-hint.ts`) the walk,
`writes` (the elements a player's attention follows: Bridges' islands) and a
`step` that makes the move and the highlights from the marks as the firing found
them and left them. Its `says` marks are cells (the islands outlined and the
island read, `reads`), and what is an edge or a line (a group's bridges) is a
term, which the game reads off its geometry. **What a step shows is said
too**: the squares it reasons from are its `outline` (the walk reads them),
the sides a set-of-edges term (Tracks' `sides`, `set(edge(c, y) over y in
adj4(c) where shut(c, y))`), and the game only places them. A side on the
board's rim is no edge, so that is the game's geometry. **The squares a premise reads
are `reads`, never a hook**, however far they lie from the binding (Pearl's
square past the next, `set(other(x, j) over x in edges(j) where ...)`, and the
piece of line a way would close, `through(...)`). Write a predicate only
`reads` needs inline: a `define` added is part of every technique's
statement, so each loses its soundness verdict, and `says` is not. **A
change to what a firing reads is compared by
[`research/hint-walk-dump/`](../research/hint-walk-dump/dump.test.ts)**, run
here and in a worktree of `HEAD`, each step's marks listed with its words: the hint-walk fingerprint's few boards miss
a rare rung, and a wrong `reads` set on Pearl's `earlyThrough` passed every
test while the dump moved 1,349 lines. The game's own `hint.keepTrack`
stays: a bridge is drawn a drag at a time, which no fact is. **An edge game
states its words as a cell game does** (Path): its `STATED` goes to
`describedEdgeHint` with `ringKind` (what a `{ring}` reference is drawn on, the
edges, or by leg where legs decide different kinds: Rect's rectangle or line),
`ring` (what a leg decides), `width`, `value` and `shows`. A `{ring}` with no
words says "this {noun}", and the game's noun names its squares, so a
`{ring}` drawn on another sort, bare or with words that say `{noun}` (a
kind's "the ringed {noun}"), is refused: give it words (`{ring: this edge |
these edges}`), or the sort's noun (`ringNoun` on `describedEdgeHint`, a
voice's `nouns`), which a ring's `{noun}` then says.
`{a term}` says a value with its article ("an A") and `{numeral term}` a plain
count where `{term}` is a value the board draws another way (a letter). A
clue's number is a count, not a value: Keen's `{numeral sum}`, as a bare
`{sum}` of 16 reads "g" (a value past `z`'s throws). On a board of numbers
the compiler refuses a term said bare that reads a clue, a size or a
`count`, `sum` or `prod`, written in the term or in the `let` it names
(`checkStated`). **A record of a clue at the board is marked by its kind's
set** (`marks: { stripes: "{k}" }`) or by a term naming it, and either is
drawn where the board draws the record, a list's beneath the grid or a row of
guesses above it. **A clue is named as the board draws it** by a term of its
square: `{shown term}` says the term's elements as the hint's `shows` prints
each ("the 6", "the tall 4", "the ? clue") and marks none, and `{each}` does
the same inside a reference's words. Write it where the sentence names a clue
that a number term cannot, one drawn with a shape or a `?` (Rect's `{shown
Q}`, the clue inside the rectangle the step rings). **Two squares a sentence
names that show the same are told apart by where they sit** ("upper 3"), and
`{shown term: outlined}` puts that word before one no other shares its name
("outlined 3"), inside a reference's words
(`{outline a: the {shown a: outlined}}`): write a clue that is one reference
among several so, never by its value term. On a board dug a square at a time
a square is read as the plan has it by then. On a fill board `shows`
is the engine's: a square's clues of the kinds written as numbers, each a
clue kind's `said` word or sign for its value where it states one, else its
numeral (`squareName`, the `framing` fixture). On a fill board `{unit}`
names the board's unit holding the cells: row, column, the blocks' name, or
diagonal.
`{derived outline: words}` is a reference whose words claim what the board
does not show, which `Narration.depth` counts; `{derived each outline: …}`
claims it of each element apart, a fact apiece (Rect's clues a rectangle
would leave no room). A kind that states `again` and
no game `later` hook says a later leg's move as its `later` clause where it
has one, else its `move`.
**A term a leg supplies** is given by the game's `supplied` hook for its
technique, on the leg's own `marked`. A `later` clause
may read a supplied count (`rest`, the spokes a later leg still decides).

**A technique whose words need what held says `witness: true`**: the
compiler then reads, on the same marks as the terms and only on a hint's
path, what held in its `for` clauses' `where`s and its `premise`, and the
firing's `says.witness` carries it (`Witness`, `engine/solve/describe-runtime/marks.ts`).
It is a tree over the formula: the side of an `or` that held (`arm`, the left
tried first), the first member an `exists` held for (`member`: the binders'
values), the cell and value a `with` supposed and what held under it
(`supposing`), each definition read (`def`, by name) and the parts of an `and` (`all`). A `not`, a `forall` and an aggregate
have none: a `forall` has no one member. Nothing in the conclusion is
witnessed yet. It is a second read of the formula, so a part is compiled twice
and a technique that says it costs about half again its module's size
(Path's `lineBreaks`, 2026-11-13); only the hint path runs it, and the solve
path's code is the same as without it (`compile.test.ts`, "a witness is
written for a hint only").

**A technique whose firing must say what it rests on says `reads: true`**: in
the same hint-only block, the `for` clauses' `where`s and `premise`, and what
each binder is drawn from or defined as (`n = |{...}|`, `a in open(k)`), are
compiled a further time, in place (nothing hoisted out of its loop, or the read
would run before `_rc` is declared), with every read of a mark (`known`, `value`, `cand`,
`in cand`, an edge's mark) recording its element, and the firing's
`says.reads` (`Reads`, `engine/solve/describe-runtime/marks.ts`) lists the answer elements
(`cells`) and edge-mark elements (`edges`) read on the path the formula took,
each once, first read first. A read under a `with` of the supposed element is
not a read of the board and is not recorded. Cost (Path's `lineBreaks`,
2026-11-13): no measurable time on a firing (9–12 ms for 44 firings either
way), about 980 lines of compiled module, so opt in only where the engine
consumes it. **A set built over the whole board reads all of it**: Slant's
`alike` (`{e in edges where vee(e) = {3}}`), bound by `pair`, `share` and
`same`, reads every edge, so every firing after it rests on every earlier edge
strike. A technique whose firing should rest on a few marks reads those
(`through(c, alike)` in place of a bound `A`), or the graph over-cites.
Exemplar: `fact-graph.test.ts`.

**What a fact rests on is the engine's, derived from the reads**: the
`reads` a firing says are what `ladderWalk`'s `FactGraph` (`walk.graph`)
builds a fact's parents from, so a game writes no parent list
([`engine-catalog.md`](./engine-catalog.md) § "`fact-graph.ts` — what a fact
rests on"). Relation facts have no readable element yet.

**A rule states how it is seen broken, with its words, in `breaks:`**, so a
Check says what its tried value broke without the game finding it again. A
break is named with its parameters, `stuck(t)`: its `when` is a definition
the techniques call (the loader puts it in `define`), its `look` the words
naming what broke, and its `terms` formulas over the parameters those words
read. A technique whose clause says `{broke}` speaks the break that held:
the loader puts there the words of each break its formula reads, in the
order they are declared, each said where it is the one that held (`{if
brokeStuck: …}`), and adds their terms to the technique's; the compiler
reads them where the witness holds the break (its node carries them,
`brokeAt` finds the innermost), under the suppositions in force there, so a
square's ways are counted with the tried lines drawn. Path's `lineBreaks` and
`pairBreaks` say a loop closed, two numbers joined or a square left short
this way (`closes`, `joins`, `stuck`), and Spokes' a hub left short or a
group sealed off, under lines supposed on a set (`short(c)`), and Boats'
three trials two boats touching, a line or the fleet miscounted, a boat too
long or too many of a length, under boats and water supposed by nested
`with`s. The three suppose three ways, so no trial kind is shared yet: the
next game whose Checks suppose as one of them does writes it, and both
state their trials on it. A break under a `not`, a `forall` or an aggregate is not witnessed,
the compiler refuses a technique whose `{broke}` it never holds, and a
firing whose witness holds no break throws on the hint's path rather than
say the last break's words with none of its terms. A definition is
witnessed as the solve reads it, its parameters bound to the arguments'
values where it is called: an argument that reads the marks (Boats' corner
water, `not known(d)`) is read outside the `with` the body supposes, not
again inside it. A break's terms are the technique's, so a wording's `when`
reads them where the break's words would say the wrong thing beside the
technique's own: Spokes' `spareBreaks` says "one outlined 3 … the other 3"
where the hub left short has the filled hub's number (`brokeShort and bn =
fn`). **A break's set the words draw in a role is in that role's mark**
(`{outline corner: …}` puts the corner in `marks.outline`), so the step
draws what broke and the walk's premise (`premiseOf`) holds it; the game
names no mark for it. Exemplar:
`path.description.yaml`.

`compiledRung(run, clues, reason)` pairs a compiled technique with the
function that turns its binding and one fact into the reason the record
carries, read off the marks before any of the firing's facts is made. A set
in the binding is the reason's own copy, so a reason may keep it: a hint's
plan holds reasons while the technique binds again into the buffer it was
built in (Tents' `treesDone` read as no squares at all before it was). A
reason is not the bare binding where its words quote the board: a sign's
reason quotes the other end's least candidate as it stood when the step
fired. A reason names the unit it reads where that is not a row or a
column (Solo's blocks and diagonals), so the engine's Latin sentences
(`engine/hint/hint-text.ts`) speak it in every game.

## What the compiler checks of a wording

`npm run describe` checks every description beyond what compiles it
([`describe/lint.ts`](../src/describe/lint.ts)), reports every finding in one
run, and fails on an error, so the typecheck and every `pre` script fail on
one too. Read a wording's findings here before a hint walk: each walk takes
tens of seconds and hears only the forms its boards reach.

- **Every form of a wording is held to the render's rules**, read from the
  render's own lists (`engine/contract/wording-rules.ts`) and reference judge
  (`hint/hint-reference.ts`): each `if`, count, `has`, `or` and `fit`
  form, so a fault in a form no board has spoken is found. A reference the
  game's hint legend may teach ("the marked corner") is left to the walk,
  which knows the legend. The steps a board words outside its techniques
  (`probed`'s `says`, `suggests` and `dug`, `play.lamps.says`) are held to the
  same, and to saying where to look before what to do: evidence marked only in
  the `effect`, with no `look`, is refused.
- **A wording past the limit at its shortest reading** (one-digit numbers,
  one-member lists, the shortest noun a game says, a spelled word at the
  word list's shortest length) is long on every board, and is refused: say it
  another way, or give a part a shorter `{fit: …}` form. A wording only some
  boards make long is the hint walk's to hear (docs/hints.md § "Keep the
  narration terse").
- **A binder over the whole board kept near another** (`e in cells where …
  e in adj4(d)`) is warned of with the local binder that replaces it, `e in
  set(q over d in D, q in adj4(d))`. The compiler does not rewrite it: the
  elements come in another order, and a firing's order is behavior (§ "A
  statement's order is behavior").
- **A notes game's step the walk of notes could never take** is refused: a
  technique that concludes and states no `says` (but `peer.placed`,
  `one.cell` and `one.place`, which the walk words itself), and one run `on`
  placing or striking that no `play.whole` writes. The ladder would solve
  with it and the hint would stop dead there.
- **A technique or dead-end claim edited since it was last checked** is
  named, with the `CHECK_GAMES=<game>` run that checks it. A `define` is part
  of every technique's fingerprint, so adding one names them all.

## Checking a technique sound

[`research/technique-check/describe-check.ts`](../research/technique-check/describe-check.ts)
reads a description's own formulas on small boards (`CHECKED_ORDERS` in
`src/describe/soundness.ts`) as z3 constraints, with every clue the board
could be dealt present or not, so one check covers every layout. A technique
is sound when no binding's premise holds while its conclusion fails under
the rules.

A size the grid is not measured in is checked a value a world where it has a
`max`, and as one unknown on the board where it has none. State no `max` on a
size that only bounds values (the `matching` fixture's `n`, whose range the
setting gives): nine worlds of it ran for over an hour and asked on no board.

**A technique is checked from the least order up to the first where each of
its planted defects comes out unsound**, and no further: the check is worth
its cost on the least board shown to catch a defect, and a larger one costs
many times more. Of 110 plants across the games checked to 2026-11-07, 87
came out unsound at order 3 in seconds; the rest had no board of order 3
to run on (Unruly's, Star Battle's) or were not tried there (a set of two),
so no plant tried at order 3 needed order 4, while Filling's `mustGrow`
took 8 hours there. A plant still sound at the last order fails
the check. What a small board cannot cover:

- **A dealt partition is checked only up to the region size `REGION_CELLS`
  gives each order**, or one more in a world no board of those regions has
  an answer in (Tectonic's, `regionCells`), so a technique that reads a
  larger region is not checked on it.
- **A board of parts has the square of the order in cells**, its count of
  parts an open size up to that, and a relation read off its sides is every
  relation on them, each pair in it or not, a cell with itself too: no
  symmetry is assumed, and a technique sound on every relation is sound on
  a map's.
- **A grid of fixed size is checked at its own order alone** (`sizings`):
  Subsets' 4×4 is checked whole, its sixteen sets at once, and not at 3×3,
  a board it never deals, where nine squares hold no set of sixteen once
  and a set's only square reads unsound. Its encoding is timed on that
  board first, since z3's first query there, whether any board has an
  answer, has no deadline.
- **A tiling is checked on the boards `TILINGS` names at each order**, which
  between them hold dots and faces of each size a technique tells apart (a
  plant on a dot of four edges is caught only where there is one), and on
  their square ones alone where the tiling is `square`. A mark on
  its angles is read as an edge's mark is, and a relation over the edges as
  two unknowns a pair, alike and opposite, true of the answer and closed as
  the runtime's classes are.
- **Boxes a board deals are built as one tiling**, the blocks of two sides
  of 2 or more, an order no such blocks tile skipped: a net, since every
  jigsaw would cost twentyfold. A ruleset that deals what every other board
  cuts by a formula (Solo's Jigsaw) is named in the results as unchecked,
  its stand-in being those boards already.
- **A world or a kind a small board cannot hold is checked on nothing**,
  whatever the verdict, and the results say so (`--` lines). Such a reading
  (Mathrax's quotient, Star Battle at two and three stars) rests on the
  answer check and the comparison with the code it replaced.
- **A filling of a set the marks decide is enumerated over every cell that
  may be in it**, so its cost doubles with each: Star Battle's `fill` of a
  region's open squares takes minutes. A `forall` or `exists` over a fill
  of more than `LISTED_FILLS` assignments is a z3 quantifier instead, one
  integer a member held to its candidates: Undead's sightline fills nine
  squares four ways, 262,144 assignments a binding, which listed ran the
  heap out. Each value of a technique's first
  binder is one query, built as it runs. **A technique whose recorded
  verdict is current is not checked again**, and each verdict is recorded
  as it is proved, so a run cut short keeps what it finished;
  `CHECK_AGAIN=1` checks every one regardless. `CHECK_TECHNIQUES` narrows a
  run to some techniques, by id, checks them whatever is recorded, and keeps
  the others' verdicts, so one game's techniques can be checked side by
  side. **A query that outgrows z3's
  2 GB heap aborts and leaves the run hung**, not failed: watch its output
  for `OOM`. `CHECK_SPLIT` fixes more of the first binders a query (Mines'
  `region` and `regions` at 3, `count` at 5; Bridges at 3), more and
  smaller queries. A plant is asked as one query, and once a board of an
  order has caught it, not on that order's other boards.
  A run's heap only grows, a reset solver and a forced collection between
  queries notwithstanding, so a check of thousands of queries still
  outgrows it: `CHECK_SHARD=i/n` takes every nth query from the ith, n
  processes side by side (Mines' `count` at 4), each recorded under a key
  of its own as it passes and the n folded into the verdict; a shard
  already recorded is not run again. A run with `CHECK_LOG=<file>` logs its
  progress to that file every 50 queries, naming the query it starts, so a stuck one
  can be found. `CHECK_MODEL=1` prints the board an unsound verdict was
  found on (answer, known marks, clues, sizes): run it through the compiled
  technique before believing either side. **A count of squares is bit-blasted**: a sum of terms each
  0 or 1 sends z3's default search splitting square by square (Mines'
  mine total read alone ran past an hour on a 4×4 board), so a query the
  default does not settle in `CHECK_QUICK_MS` (a minute) goes to a SAT
  solver by `pb2bv`, which settled that one in seconds, and back to the
  default, unlimited, where it cannot encode the query. Native z3 on a
  query dumped with `solver.toString()` is the quick way to try a tactic.
- **A count the rules imply only through a sum is a rule of its own.**
  Boats' fleet covers `total` squares because each length's boats are
  counted by their first squares; z3 ran past 25 minutes on `total` at
  order 4 deriving it, and 210 s with the count stated as a rule. A rule
  every answer meets already changes no answer.
- **A set of numbers holds only the board's values**, `0` to `top`; a
  member past it would be dropped unseen, and the technique judged on a
  reading that is not its own. A member made of numerals, counts, `index`
  and arithmetic is bounded by its form, and the check refuses a set whose
  member can pass `top` (a pair of a square's four edges coded `4 *
  index(i, U) + index(j, U)` reaches 11, on a 3×3 board whose `top` is 3).
  State such a set over cells: Path's `weighed` holds each pair's edges in
  two sets of cells. A member that reads an answer or a clue is not bounded.
  `top` is the order, or past it where the domain ends past it, at a number,
  at sizes the board fixes (Bridges' `range(1, maxb + 1)`) or at a region's
  size (Seismic's, up to the region cells the board deals). **A binder
  over `range(a, b)` counts** its numbers, as the runtime's does, so a
  position along the round of Undead's slots is bound past `top`; an end
  that reads the answer or a clue is held to `top`. A number's `in
  range(a, b)` compiles to two comparisons, never the range's mask, which
  holds 0 to 31 alone, while a clue's value (Keen's products) runs past it.
- **A size larger than the board's cells is one unknown**, from its least
  to the cell count (Mines' `mines`, `openSizes`), not a world a value.
- **A set the marks decide keeps its order**: `stretch` holds each cell of
  its line under the guard that every cell between it and `c` is in `S`, and
  `index(x, S)` counts the members before `x` under theirs.
- **A clue per value** is dealt at every element for every value some
  cell's domain holds, each present or not.
- **A list clue is a length and members**, each member read only below the
  length, and `run_lengths(L, S)` is each way `S` may meet `L`'s cells
  under its guard: 2^|`L`| ways, few on a line of a small board.
- **`connected(S)` is read as reach**: the first member reaches a member
  beside one it reaches, as many steps as the board has cells, and every
  member must be reached; `cuts(S)` holds each member under the guard that
  the rest are not connected, and `cut_edges(E)` each member under the
  guard that its second cell is not reached from its first across the
  others. Neither needs an unknown of its own.
  `reaches(c, S, t)` is the same reach from `c` over the members other
  than `t`, counted. `matched(A, B)` is a witness pairing, an unknown
  for each pair side by side, each member of `A` and of `B` in exactly
  one, and `paired` reads it. `chain(c)` is
  read the same way, a cell reached where a member holds the value naming
  it by the answer's `to`, `last(c)` as the member reached whose value
  names none, and `onward(c, i)` as the cell each count of links reaches.
- **A domain stated as the values of a range that pass a test** (`{d in
  range(1, 5) where ...}`, Rome's) is checked up to the range's end, as
  `range(1, 5)` is, past the order.
- **A `with` is read as its supposition**: each read of the marks in it
  sees the supposed cell holding the value, under the guard that it is that
  cell. Ignoring it would make every `with` premise false and every
  technique vacuously sound, so Sticks' `overConnected` plant supposes the
  wrong value, which comes out unsound only where the supposition is read.
- **`beam` is read by walking `traceBeam` itself**, asked again with each
  cell it stops at settled each way, so the check reads the game's physics,
  under the guard of what each cell on the path holds.
- **`sight` is read a step at a time** (`sightlineGuards`), each way the line
  can stand on a cell, heading a direction, bent or not, kept once under the
  guard of the mirrors that bring it there, by the engine's `sightEntry`,
  `sightAhead` and `sightTurn`. Walking every mirror layout whole, as
  `beam` is, made 298,240 ways at order 4 and ran z3 out of memory.
  `sightline.guard.test.ts` holds the two readings equal on every layout of two
  small boards.
- **`linked(k)` and `through(c, E)` are read as reach**, as `connected` is:
  over the points, each step along a diagonal its square holds, and over
  the cells, each step across an edge in `E`. A mark on the edges is a
  candidate a value an edge, each held to its `of` read of the answer, so
  `strike(e, d)` is the fact that the answer's `of` is not `d`. A technique
  that binds a set over the whole board first (Slant's `same`, over its
  alike pairs) is one query at order 4 for that binding; `CHECK_SPLIT=2`
  fixes the next binder too.

A description with variations is checked in each world it deals, on the
plain board and each ruleset's, and a technique must be sound in every one
that has it: a modifier's own technique (Unruly's `unique`) is checked where
the modifier is on.
Library techniques are checked on a plain Latin square, the weakest rule set
any Latin game adds to, and on one with a repeated value.

**Each technique has a planted defect beside it, in the
`<name>.plants.yaml` next to its description, that must come out
unsound** (`src/describe/plants.ts`), and each library technique that reads a
multiplicity a second, under `once`, the technique reading it as one, which
must come out unsound where a value repeats. A plant is keyed by the id the
description states, and `plants.test.ts` holds the file to the description in
the gate: a technique or claim with no plant fails there, in milliseconds,
rather than going unplanted in a check run by hand. A plant that only
makes a technique strike less, or drops a condition consistent marks already
give, is not a defect, and the checker rightly calls it sound.

The verdict is recorded under a fingerprint of the statement, the rules it
was checked against and the orders (`src/describe/soundness.ts`), so editing
either makes it unchecked until the check runs again. The fingerprint reads
the description, not the code that gives a statement its meaning: a change
to a library term's runtime (`traceBeam`), the compiler or the checker
leaves recorded verdicts standing, so such a change runs the check again on
the games that read it, with `CHECK_AGAIN=1`.

**A technique gets `CHECK_BUDGET_MS` (ten minutes), its plants included, and
no more.** A whole proof can run for hours on one technique (Dominosa's
`parity` passed 70 minutes unfinished), and a proof unfinished says nothing a
bounded search does not. So the proof over every board runs to `WHOLE` of
the budget; if it has not finished, the same question is asked of boards z3
samples (`sampleAnswers`), each answer and its clues fixed and every
position of the marks on it, a batch at a time with fresh boards drawn,
until `SAMPLED` of the budget. A technique on which no defect turned up is
recorded as holding: `heldVerdict`, its fingerprint marked `held`, which the
gate takes as checked. **The clues and the regions are dealt as constants on a sampled
board**, so a set they decide is built of its members alone: Dominosa's
subsets of the squares showing a number were 2^30 unknowns at order 4, and
the query ran the JavaScript heap out while being built. A query that holds
most of the heap stops as one past its deadline does. A plant gets a tenth
of the budget for its whole proof, then sampled boards to the deadline, and
**a plant not caught within the budget fails the run**: a check that cannot
catch the planted defect in the time cannot vouch for the technique either.
The budget is wall clock, so on a machine busy with a test suite a plant is
missed that is caught in seconds alone: run the check by itself.
A modifier's own techniques are part of every fingerprint of its game, so settle
their formulas before the check.
A held verdict is evidence, not proof; a technique whose held verdict a
wrong hint later contradicts is the first place to look. A line asked on
sampled boards says `held`, not `sound`, and a technique's record line says
on how many of its boards it was proved whole. **The check is a
net, not a proof program**: the hand-written solvers and upstream's C played
correctly with no such check, so a session does not widen what a held
verdict samples, or spend past the budget, for rigor's sake (the owner,
2026-11-07). A defect a player meets is the reason to look further.

**What is proved is the checker's reading of a formula, and what runs is the
compiler's.**
[`readings.guard.test.ts`](../research/technique-check/readings.guard.test.ts)
holds them to each other on dealt boards, the checker given each board as
constants. So a built-in or a form given to one is given to both. A change to
what a board is dealt or a mark holds changes its translation too
(`concrete-board.ts`): check that before believing either reading wrong. Its
run names the techniques it never saw fire, which nothing there compares.

## A planning game's position and moves

A planning game's description has `position` in place of `answer`: its
layers, each a value a cell, read in a formula as a function of a cell
(`value(c)`, Twiddle's `turn(c)`). `moves` states each move by its binders
(`for`, plain numbers and elements, which are the compiled move's fields),
an optional guard (`when`) and what it sets; `finish`, `lose` and
`deadEnds` are formulas over the position.
[`compile-position.ts`](../src/describe/compile-position.ts) compiles them,
and the module's `rules(sp, cl, variations)` is the engine's
`PositionRules`. Exemplars: [`sixteen`](../src/games/sixteen/sixteen.description.yaml)
(a permutation), [`fifteen`](../src/games/fifteen/fifteen.description.yaml)
(a guarded move), [`twiddle`](../src/games/twiddle/twiddle.description.yaml)
(a layer a variation adds), [`pegs`](../src/games/pegs/pegs.description.yaml)
(a jump, a least fixed point), [`flip`](../src/games/flip/flip.description.yaml)
(a dealt relation), [`inertia`](../src/games/inertia/inertia.description.yaml)
(a run until stopped, a token, a lose state),
[`sokoban`](../src/games/sokoban/sokoban.description.yaml) (a walk as a
reach, `on`, a carried layer), [`slide`](../src/games/slide/slide.description.yaml)
(a block shifted whole), [`thrums`](../src/games/thrums/thrums.description.yaml)
(paths that leave, and marks between them), [`cube`](../src/games/cube/cube.description.yaml)
(a board of cells alone, faces, dealt tables),
[`samegame`](../src/games/samegame/samegame.description.yaml) (a component,
a view, a score the checker holds at 0), [`flood`](../src/games/flood/flood.description.yaml) (a press
that names a value, a layer and a number no longer held),
[`netslide`](../src/games/netslide/netslide.description.yaml) (barriers as a
dealt table), [`numgame`](../src/games/numgame/numgame.description.yaml) and
[`untangle`](../src/games/untangle/untangle.description.yaml) (open domains,
moves never listed).

- **An assignment's last binder is the cell it sets**, and each of its
  terms reads the position before the move: a move's assignments are
  simultaneous, so a slide reads the line as it was.
- **A binder that reads the position is a guard too.** Fifteen binds its gap
  as `g in cells where value(g) = 0`; a move is legal where every binder
  holds of its binding and the guard holds.
- **`freedom.kind: permute` is a claim the dead-end checker checks**: every
  move legal on every position, and moving the pieces the same way on each.
  Only such a move has an `Effect` (`moveEffect`) for a planner.
- **A variation adds layers, assignments, finish formulas and claims, or
  replaces layers.** What it adds runs only where it is on, and a layer it
  adds is all zeros on a board without it, so a game keeps the layer in its
  state whatever its board. A finish formula it adds is part of the finished
  board only where it is of a layer it adds too. A `flag` setting that
  `gives: variation` turns it on, and a menu board names it by that flag's
  letter. A ruleset is a size in its place: a variation that replaces has no
  setting here.
- **A layer says whose pieces it turns** (`turns`), and nothing else does: the
  ID and the shuffle read it there. The ID gives only its letters
  (`turned`). Exemplar: the
  [`whirling`](../src/engine/testing/fixtures/whirling/whirling.description.yaml)
  fixture.
- **Pieces that may be alike are `arranged` by how many of each there are**
  (`arranged: "1 + alike * (w - 1)"`). A `list` of them is held to the
  finished board's, so the number of copies is stated once, in `finish`.
- **A planning game's settings are read in any order**, so no two may begin
  with the same letter, which the compiler checks.
- **A gesture gives every free binder the position does not**
  (`play.gestures`). The position gives one its own `where` fixes to a
  single cell, by a layer's `arranged: "1"` or `once`, so the compiler
  decides it from the description and never from a board. The rest of what
  the engine's position board reads (`play:`, `id:`) is its schema
  description, put together by
  [`compile-position-play.ts`](../src/describe/compile-position-play.ts) of what
  each module of [`position/`](../src/describe/position/) compiles; a kind of
  ID segment is a line of the table in its `ids.ts`.
- **A piece of several cells is the cells that hold its number, and it is
  taken whole** on a journey, a move that names where its first cell was and
  where it lands, and no route
  ([`journey.ts`](../src/engine/position/journey.ts)). Where it can be taken
  comes from the compiled move alone, so a rule that restricts the move
  restricts the journey, and is stated once. A move that splits a piece, or
  changes another, throws. Such a move's gesture is a `hold`, whose pieces
  are the one layer the move assigns, so no key names them. A piece's
  journeys in a row count as one move, because the par counts them so.
- **A move that carries a piece from a cell to a cell is a `carry`**
  (`play.gestures`; [`carry-input.ts`](../src/engine/position/carry-input.ts),
  the `lifting` fixture). It names two binders, `from` and `to`, and the
  engine finds the legal move with that source and target: a drag, a tap then
  a tap, and the cursor's pick up and put down all end in it. A binder it does
  not name (the peg jumped over) is the one the legal move fixes, and where two
  legal moves fit a source and target the gesture makes none, since choosing
  between them would be game logic bent to fit the contract. A `hold` is the
  other gesture of a piece: it takes the piece a square at a time, along any
  route, where a carry has one hop and no route. **A carry whose `to` is any
  of `cells`, read apart from every binder before it, lands anywhere**, so no
  arrow from the piece names one target: the compiler then has the arrows
  walk the cursor while the piece is lifted, and Enter put it down there
  (`walks`; the `hooking` fixture).
- **A board of hooked ropes is the ID's `ropes` segment** (the `hooking`
  fixture): a layer of pegs a move carries as any piece, and a layer `over:
  tangle`, the ropes' bends and crossings, as long as it needs, which
  no formula reads and no move assigns. A rope's winding is a list no value
  a cell can hold, and the engine's rope model, not a formula, decides what a
  carried end does to it. So the compiled `rules()` play the description's
  move and then lay the rope and take off what comes off
  ([`hooked-ropes/layers.ts`](../src/engine/position/hooked-ropes/layers.ts)'s
  `laidRopes`), and play, the hint, the deal and Solve all lay a rope one
  way. For the same reason it holds every finish to no two ropes crossing,
  which no formula can say. **What is asked of the player is two layers no
  carry assigns** ([`task.ts`](../src/engine/position/hooked-ropes/task.ts)): whose
  sockets the holes are, all 0 where the ropes are to be taken out, and which
  holes hold an end that cannot be moved. A take-out clears the second, or the
  hole would keep the next end put in it.
- **A token sent one way of eight is an `aim`**
  (`play.gestures`; [`aim-input.ts`](../src/engine/position/aim-input.ts),
  the `gliding` fixture). It names the binder that is the token's cell, which
  the position gives (`b in cells where L(b) = v`), and `toward`, its neighbor
  (`in adj8`); the move has no other binder. An arrow key or a number-pad
  digit (the top row's too, since a laptop has no pad) names the neighbor that
  way, a press on another cell the neighbor in the octant it falls in, and a
  press on the token, dragged out and let go, the one the arrow drawn on the
  token (`ui.aim`) points to. Letting go on the token, or aimed at a wall,
  calls the swipe off. No key names `does`: the controls are the help page's.
  **`toward` in `adj4` is a token of four ways**, sent by a press the way its
  offset is longer. **`among` is for several tokens** (the `stopping` fixture):
  the layer whose values from 1 are each a token on one cell, `aim` being
  `b in cells where L(b) != 0`. A press on a token picks it and drags it, Enter
  and Space pick the next, and the one picked is what a key or a press beside
  sends, so it is known by its value (`ui.mover`) and stays picked as it moves.
  A hint's gesture is that drag, from the token to the neighbor.
  **On a board of `space.tiles` the aim crosses a side of the token's tile**
  ([`side-aim-input.ts`](../src/engine/position/side-aim-input.ts), the
  `tumbling` fixture): `toward` is `in {0, 1, 2, 3}`, the side left, right,
  up or down, numbered as `deal.rolls`' `lands` reads it. A key's way crosses
  the side that lies that way (a triangle's diagonal the side it leans
  toward; a square has none), and a press anywhere, the token's tile
  included, crosses the side whose sector it falls in, the sectors parted by
  the rays to the tile's corners, as upstream cube.c reads a click. There is
  no drag: a polygon's sides are not the eight octants an arrow points
  along. A hint's gesture is a click on the token's center reflected across
  the side, the center of the tile beyond. The `keys` gesture is refused on
  a tiling, whose ways are an aim's.
- **Beside a tap, the keys and a drag may each make a move of their own**
  (`keys` and `drag` in `play.gestures`; the `walking` fixture, Sokoban's
  three). The press is the tap's, and no key moves a cursor. `keys` is an
  aim by its keys alone ([`aim-input.ts`](../src/engine/position/aim-input.ts)),
  and its `otherwise` names the move a key makes where the step is not
  legal and the two binders the key gives it, the token's cell and the
  neighbor: a step into a crate pushes it. `drag` is a run of one move
  ([`run-input.ts`](../src/engine/position/run-input.ts)): `drag` and
  `behind` are two cells of it side by side, and dragging the first away
  from the second, or the second toward the first where the tap makes no
  move there, makes the move again from each square reached, one a square
  dragged, while each is legal; the run is one move of the player's, a
  `line`. **A run is read off the positions as a push**: the token's travel
  looks for a push before a route, since a run may end where a walk round
  the piece could have gone too.
- **A line's slide names the line and a distance with a way**, since the
  compiled move takes its distance round the line and so has no way
  ([`line-slide.ts`](../src/engine/position/line-slide.ts)). Its gesture
  states the move's three binders, and the arrows and every control come from
  it and the legal moves. A move that does not turn its line whole throws.
  A change of the board is drawn as a slide only where that slide accounts for
  all of it (`slideBetween`), since a Solve also ends with a last slide.
  Only `freedom: permute` has such a gesture, so a line has its arrows for a
  whole game. **`squares: true` is stated and never read off the distances
  the move allows**: on a line of three squares, a game that slides one
  square allows every distance.
- **A block's move names the block by its first cell, and states the move that
  undoes it** (`block` and `back` in `play.gestures`), one for each button.
  Both are over exactly the cells where a block of that `side` fits, so the
  pointer, the cursor and the fixed keys all take their blocks from the size
  alone ([`block-input.ts`](../src/engine/position/block-input.ts)). A rule
  that stops some of them goes in the move's `when`. **Which way a move turns
  its block is read off the move's effect**, so each must turn it a quarter,
  and the state records the block the last move moved, as it records a slide:
  the drawing turns the block only where that move accounts for all of the
  change ([`block-draw.ts`](../src/engine/position/block-draw.ts)). Its tiles
  are marked by their cells, which stand still while the tiles turn, and its
  ring is the block's, at its pivot. Exemplar: `whirling`.
- **A Solve may place the finished board as one move**, where the moves only
  permute the pieces and a line of them may be long, slow to plan or not
  found ([`place.ts`](../src/engine/position/place.ts)). No moves are shown
  to reach it, so two checks stand in for `legal`, on Solve's own board and
  on a saved one: the rules call it finished, and it holds the position's
  own pieces. A planner that always gives a line keeps its line.
- **A piece that is a path keeps its cells in order by `way`**, and `head`
  marks its last cell, since a path may point at another's cell
  ([`paths.ts`](../src/engine/position/paths.ts)). A move takes one path off
  the board whole or changes none, and any other throws, so leaving is the
  outcome of a move and never of its animation. Where the tapped cell is
  bound to a head, a press anywhere on the path gives it, so no key says so.
- **A board whose paths cannot all leave does not load**, and the moves
  alone say so (`leavingLine`), so no rule is written twice. Solve plays the
  same line from where the player is, whatever the planner. **`deal.lay`
  reads the way out from `play.waits.blocks`**, the definition the moves'
  guards use, since it asks of every place a path could go
  ([`path-deal.ts`](../src/engine/position/path-deal.ts)). It throws where
  the moves cannot empty what it laid. Both are right only where a path that
  has left never blocks another, and the second only where the way out reads
  nothing of the position but the way its head points. The compiler can tell
  neither.
- **A game whose player marks pieces states `waits`**: what its controls
  call a piece (`noun`), and `blocks`, the definition of what blocks one, of
  the cell it is keyed at and a cell. A piece is a path, keyed by its head,
  or on a board with no paths, a place while the layer `present` is not 0 on
  it. The engine gives the marks their input
  ([`wait-input.ts`](../src/engine/position/wait-input.ts)). Since a press
  may begin a drag, a click acts on its release, and a drag that comes back
  to its own path does nothing, as a pull can lose the board. **A press on a
  path takes out every path joined to it by marks**, as one line, so a mark
  is a plan the player acts on and not only a note; where one cannot leave at
  its turn, or the marks close a circle, the line ends with the gesture's
  `otherwise` move there, which such a game must have. A held left press
  draws the path's way out.
- **A mark between pieces is a pair of piece numbers**
  ([`waits.ts`](../src/engine/position/waits.ts)), kept beside the position
  and toggled by a move of its own. It claims what `blocks` says, so no key
  says it again, and Check compares the marks with it. **`blocks` is a
  definition and never a dealt relation**: what blocks a piece follows from
  the position, and a second copy in the desc could disagree with the
  board. Such a game has a mistake check, so it
  proves a board has no solution by Solve and not by `mistakes.noSolution`.
- **`follows` plans the marks a path's leaving takes**, and then the leaving
  ([`planners/follows.ts`](../src/engine/position/planners/follows.ts)). It goes on from
  the player's own marks, since a path that can leave is always there, and a
  plan that only sent one would never show what a mark is for. Each mark it
  makes is a link of its one chain, so a plan made again part of the way goes
  on along it. A step outlines the mark itself as the sort `wait`. Since a
  press takes out the pressed path's whole chain, the plan first marks what
  each path of that chain still waits for, and its last step is the press's
  line (fact `joined`); each step is planned afresh from the marks before it,
  so asked again part way the plan is the rest of the same one.
- **Pieces that slide until a wall or another piece stops them are `movers`**
  (the `stopping` fixture; the game is Backstop). `play.draw`'s `movers`, `walls`
  and `goal` ([`movers-draw.ts`](../src/engine/position/movers-draw.ts)) name
  three layers: the movers' values, which an ID writes as `spots` (the cell of
  each value in turn), the walls, 1 on a square's right and 2 below it, and the
  one cell the marked mover, value 1, is bound for. `deal.movers`
  ([`movers-deal.ts`](../src/engine/position/movers-deal.ts)) lays the walls and
  picks a goal as many slides off as a setting says, one that can be worked back
  from. `hint.planner.brings`
  ([`brings.ts`](../src/engine/position/planners/brings.ts)) finds the fewest
  slides on squares of its own and plays each as the compiled move, so a rule
  that stopped a piece otherwise would throw. Its facts are read back from the
  goal: on a shortest line every slide ends on the goal, stops a later one, frees
  a later one's way, or goes on to a slide that does. A sentence says no count of
  the slides to go, which the hint's own step counter shows.
- **How paths look is a key of their `draw`** (`stitched`), and each look is
  an art in [`path-art.ts`](../src/engine/position/path-art.ts): a game that
  needs another adds an art there. `lost` names the layer that marks the path
  that lost the board.
- **A layer whose value is a color is drawn as `colors`**
  ([`colors-draw.ts`](../src/engine/position/colors-draw.ts)), each value
  a free color, so the ID must write it as free values from 0 and a board
  with more values than colors does not load. A number term that `{term}`
  says is then said by its color's name, so it must be a value; a count
  form (`{term: one | several}`) is not. `from` names the cell the win flash spreads from, a formula of the
  grid alone, as the network's `source` is. Exemplar: `tinting`.
  `bounds: joined` with `empty: 0`
  ([`joined-draw.ts`](../src/engine/position/joined-draw.ts)) draws tiles
  with a gap between them instead, a tile bridged to a neighbor of its value
  so a group is one block, the value `empty` the bare field and named by no
  color, so value 1 is the first free color and a hint says it so. It draws
  what a tap that `selects` selected (white, the color at its middle), and
  every tile of a lost board with an ink middle; a lost board's blink is the
  engine's, on the field. Exemplar: `scoring`.
- **A layer of pieces on cells is drawn as `discs`**
  ([`discs-draw.ts`](../src/engine/position/discs-draw.ts)): a disc where the
  value is neither `hole` nor `off`, a small ring where it is `hole`, and no
  cell where it is `off`, so a board's shape is the squares that hold `off`.
  It draws what a `carry` gesture has lifted (a ring round the disc, in place
  of the cursor's brackets; a dragged piece rides the pointer, its source
  drawn as a hole), the cursor and a step's marks on cells (ring, outline,
  stripes). It reproduces the hand-written Pegs op for op, and its test holds
  it to that. Exemplar: `pegging`. **`numbered` discs show their values, and a
  `hole` is then no place to land** but a square emptied for good, drawn as
  bare board: a ring there would promise a move that is never legal. Each value
  has its color, since a player looks for equal ones. A hole is not
  `off`, which is never painted, so a square may not become it. Exemplar:
  `doubling`.
- **A board of pieces that jump is dealt as `deal.shapes`**
  ([`shapes-deal.ts`](../src/engine/position/shapes-deal.ts)): for each choice
  of a ruleset, either its `squares` (a formula of the cells that hold a piece,
  off the rest) with `holes`, a formula a class of the cells a hole may be at
  (a class is picked, then a cell of it), or a board grown, `reverse` a carried
  move played backward from the `seed`, which `spans` the four edges where it
  says so. The layer is the position's only one. A shape is geometry alone: it
  reads `w`, `h`, `x(c)` and `y(c)`, and no position. Exemplar: `pegging`.
- **Balls shuffled into tubes are `deal.tubes`**
  ([`tubes-deal.ts`](../src/engine/position/tubes-deal.ts)): the position's
  only layer, written by a `tubes` segment, has each color from 1 as many balls
  as a tube is high, shuffled into the first tubes bottom up, the other tubes
  empty, and dealt again while a tube holds one color. A game whose board must
  also be one a search sorts gets that from its planner. A number setting
  bounds the balls a board has by `crowded` (`with` another setting's value,
  `by` a third: Ball Sort's colors times the tube's height, at most 48 with
  one empty tube). Where the hint's planner is `reaches` or `mends`, a deal is kept only
  where that planner finds a line that sorts it. Exemplar: the `tubing`
  fixture, and `reaching` for the keep.
- **Every position a move reaches is searched by `hint.planner.reaches`**
  ([`reaches.ts`](../src/engine/position/planners/reaches.ts)): for a game drawn as
  `tubes`, the move taking from the column of `from` and landing in the
  column of `to` is played, as the compiled move, on every position it can
  reach from the board, columns in any order counted as one, to at most
  `budget` positions, and a sweep back from the finished ones measures each.
  One table serves the line (Solve), the hint's first move (of the fewest
  moves, the roomiest on a tie, then the first by column), the proof of loss
  and a rival's judging; past the budget the hint says the position is out of
  reach. Its facts are `left`, `fills`, `frees`, `starts`, `roomiest`,
  `verdict` (`oneOther` where the one other move leads to a position nothing
  sorts), `rival` (the cells that move changes) and `relation`. A step's
  amounts (the balls a pour moves, the color beneath) are formulas of the
  position and the move's binders, in a `define`. The compiled move is the
  only copy: measured 2026-12-09 it is 1.5 times a packed copy's cost, 96 ms
  for 10 colors, 2 empty tubes and 4 slots, so no packed layer is kept.
  Exemplar: `reaching`.
- **A shortest line is searched by what is astray, by `hint.planner.mends`**
  ([`mends.ts`](../src/engine/position/planners/mends.ts)): for a game drawn
  as `tubes` whose positions are too many to list, where a definition of a
  cell, `astray`, holds of the cells still wrong and no move puts right more
  than one. That count is then the least moves left, and the planner throws
  on a move that lowers it by more. State it so that a good move does lower
  it by one: a bead under another color, not a bead away from home. Its facts
  are what no formula can say, what the next move does with the column this one
  leaves and the judging of its rivals; what the move itself does (finishes a
  string, clears one) is a formula in `say`. Exemplar: the `hanging` fixture;
  the game is Beadwork.
- **Numbers that merge with their equals until one is left are planned by
  `hint.planner.merges`** ([`merges.ts`](../src/engine/position/planners/merges.ts))
  and dealt by `deal.split` ([`split-deal.ts`](../src/engine/position/split-deal.ts)),
  which keeps a board only where that planner finds one way to finish it.
  Nothing grows into a smallest number, so each must merge with another as
  small: trying the merges of one of them at a time misses no finish, which
  holds only while a merge makes a larger number, and a square that adds or
  halves would break it. The dead-end claims are what the hint can say a wrong
  merge springs, so state one for each way a player sees a board is lost, each
  naming its cells, and of a board cut in two the smaller side (Pair Down). The
  tiers part boards by how many merges must be looked ahead for and how far,
  which grow with the board, so choose them a size at a time (`boardTiers`),
  and refuse one a size has no board of (`play.bounds.tiers`), shown by grading
  every board each way it can be turned. The layer is `integers`: the deal's
  `most` bounds what an ID holds, and `checked` is the dead-end checker's
  window. The compiled move is the only
  copy: measured 2026-12-27, a 5x5 board of one way takes 5.8 ms to find,
  against 7.4 ms by a hand-written copy. Exemplar: the `doubling` fixture; the
  game is Pair Down.
- **A token that slides until the rules stop it is planned by
  `hint.planner.tours`** ([`tours.ts`](../src/engine/position/planners/tours.ts)): the
  move is a gesture's `aim`, and the one layer of the `cells` draw has cells of
  the value `collects` that the token gathers by crossing them (`finish` is
  that none is left). The planner plays the compiled move from each square
  the token can come to rest on, to at most `budget` plays, and reads off
  where it ends, which cells it gathers and in what order, so the compiled
  move is the only copy of how it goes. The graph it makes has two kinds of
  place: a token at rest may go any way, and one crossing a cell it gathers
  cannot turn there, so such a cell is one place for each way it is crossed.
  A tour is grown from the cell cheapest to go out to and come back from and
  from the dearest, by splicing a detour in, and shortened; the shorter is
  Solve. Where neither finds one, a breadth-first search over the place and
  the cells gathered finds the shortest, within `budget` states, and proves
  there is none where it ends inside them: so a hint that leads a player
  along never refuses at the next square, the rest of the tour it found
  being a tour. The hint is a leg: the fewest slides to one that gathers a
  cell, of the nearest that leaves a tour of the rest, else the tour's own
  first leg. It plays no slide that loses the token. Its facts are `way`
  and `grab` (compass points), `grabs`, `stranded`, `sweeps`, `left`,
  `goal`, `verdict` (`none` or `only` where the other slides are all lost
  or there are none) and `relation`; a step's `ring` is `{n}`, the square
  its slide goes through, and its outline the `goal`. `strands` names the
  dead-end claim whose witnesses a grab leaves out of reach. Measured
  2026-12-10 against the hand-written Inertia on its generated boards and on
  3,600 random ones of 5 by 5 to 10 by 8: the same slide and rung at all
  36,096 steps of the hint (before the search was added, which changes only a
  board the grown tours miss), the same refusals, Solve's tours as short on 27
  of 35 boards, shorter on 2 and longer on 6 (1,433 slides against 1,429), and
  the hint with Solve in 0.47 s against the hand-written hint's 0.70 s over 25
  boards of 8 by 10, and 1.3 s against 3.4 s over 10 of 12 by 15. The
  search's budget is in states; a board it spends it on is out of reach, and
  one it exhausts is proved lost. Exemplar: `gliding`; the game is Inertia.
- **A token that walks and pushes pieces onto goals is planned by
  `hint.planner.pushes`** ([`pushes.ts`](../src/engine/position/planners/pushes.ts)):
  the move is a `drag` of the piece with the token `behind` it, its third
  binder the square beyond, and the description names the layers of the
  pieces, their goals and the ground, with the ground's values a piece
  cannot enter, fills, or sinks into. Unlike `tours` and `reaches`, the
  planner does not play the compiled move: its search over pushes from both
  ends keeps its own bit arrays, its own pushes and its own dead-end tests,
  because the compiled `push` moves of a position cost 15 to 25 times as
  much and the search generates up to 100,000 of them a request. So there
  are two copies of the push, and `agrees` holds them to one board on every
  hint (which pushes there are, and what each leaves), as `pushes.test.ts`
  does on boards with pits and deep pits. The hint offers one push, or a run
  of one piece's pushes onto a goal, and its facts are what it settled of the
  piece's other pushes and of the order the pieces go home in; the
  description's `say` chooses the words by them, so the hand-written branch
  order is a list of steps. A push is one mark across two squares, the sort
  the `mover`'s `pushes` names: its ring, its stripes, and outlined, an
  arrow. Measured 2026-12-10 against the hand-written Sokoban along hint
  walks of 172 dealt boards of 6 by 6 to 12 by 16: the same push, rung and
  words at all 2,328 steps, every rung met, in 28.9 s against 27.6 s.
  Exemplar: `pushing`; the game is Sokoban.
- **A board for `pushes` is dealt as `deal.unplay`**
  ([`unplay.ts`](../src/engine/position/unplay.ts)): the planner's pushes
  played backward from a ring of wall round untouched rock, as upstream's
  Sokoban generator does, pulls inventing pieces on goals out of rock and
  routes carving it, the rock no round touched left wall. It reads the
  planner's layers and writes no others, so a layer beside them must be
  `carried` (a crate's letter), and is 0. A level is kept where the
  planner's search finishes it within `budget` positions, a fifth of the
  hint's, so that no board is dealt whose hint refuses from the start; after
  a number of tries that grows with the area the last is kept. The `pull` is
  not a stated move: no reverse of `push` is compiled, and the pull's rock
  is no value of any layer. Measured 2026-12-10 against the hand-written
  deal: the same level from the same seed, 6.6 ms at 10 by 12 both, 181 ms
  against 189 ms at 16 by 20. Exemplar: `pushing`; the game is Sokoban.
- **Values folded two at a time into one are planned by `hint.planner.folds`**
  ([`folds.ts`](../src/engine/position/planners/folds.ts)): it names a `pick`, whose
  buttons are every move, each folding the values of the `cards` layer on
  the pick's two places into one and emptying the other, and `finish` is
  `exists c in cells: L(c) = t`, whose `t` is the goal. The search is by
  subset, smallest first, as the hand-written Numgame's was: exhaustive, so a
  board it finds no line from is proved lost, and the engine says it has no
  solution from here. What two values make is the compiled moves played on
  two places of an empty board, both ways round, so the arithmetic is the
  description's alone; each fold of a line is played on the board, so it
  may land its value on either place. The hint is the line's first fold
  whose two values are on the board, the one on the biggest value; its facts
  are `left`, `ways`, `verdict`, `sign` (the button's), `makes` and
  `relation`, and a step's ring of the sort `button` is written `move`, the
  move's own button. Measured 2026-12-10 against the hand-written Numgame on
  25 boards of each menu board and the default: the same move and words at
  all 225 steps of the hint's walk and the same Solve line (`folds.test.ts`
  holds 24 boards so), the hint 6.6 to 18 ms a step against 3.9 to 9.3, and
  Solve 6 to 13 ms against 2 to 4, the compiled move being the cost.
  Exemplar: `combining`; the game is Numgame.
- **A solid that gathers paint off its tiling is planned by
  `hint.planner.gathers`** ([`gathers.ts`](../src/engine/position/planners/gathers.ts)):
  on a board of `space.tiles` drawn as a `tiling` with its `solid`, the
  game's one move is an `aim` rolling the solid across a side, and the face
  that comes down swaps paint with the tile, unless every face is painted.
  The search is the hand-written Cube's, moved: breadth-first to a target a
  few painted tiles below the count, within a window that is the solid's
  own (in the planner, since any game rolling that solid searches as far),
  so every roll it offers lowers one number and a hint asked again cannot
  circle; `budget` caps the positions a request stores. It rolls on packed
  words read off the solid's geometry, so the description names no table
  for it. The hint is the whole plan in legs, each ending by picking a tile
  up; its facts are `left`, `lands` (`up`, `down` or `none`), `goal` (the
  leg's tile, outlined), `comesRound`, `forced`, `again` (`another`,
  `later` or `none`) and `continues`. Solve is the plan where it reaches the
  finish, and nothing is proved lost. Measured 2026-12-11 against the
  hand-written Cube on six boards of each menu board: the same plan, rung,
  words and marks at all 1,098 positions of the hint's walk, at 0.1 to 4.9
  ms a request against 0.1 to 5.2. Exemplar: `tumbling`; the game is Cube.
- **Numbers dealt as cards onto a list board are `deal.cards`**
  ([`cards-deal.ts`](../src/engine/position/cards-deal.ts)): each deck in
  order gives its `count`, a number setting only the deal reads, drawn
  without replacement from its `values`, each `copies` times, and one deck
  names no count and gives the places the others leave. The compiler holds
  the decks to fill every length the list may have, the values to the
  layer's domain, and every other layer to be `blank`. A layer of
  `integers` (a product of the cards has no bound) is held exactly, and the
  ID's `values` of it read any number from the least card to the most: the
  decks are the one statement of what a board starts with. With `deal.aim`, a
  size the ID writes is dealt from what `folds` makes of the cards: a value
  in `within` made in exactly the tier's count (`fewest`, one a tier),
  picked at random from them sorted, the cards dealt again where none is.
  Exemplar: `combining`; the game is Numgame.
- **A planning game's tiers are what its deal aims at** (`tiers:`, as a fill
  game states its ladder): the compiler refuses tiers where `deal.aim`
  counts by none. A full ID writes the tier as `d` and its first letter,
  and a board of the menu names it so (`l1de`); the default may be a board
  of the menu at another tier (`l1dn`). The game's difficulty contract is
  the aim: a board is solved at a tier where the planner makes its size
  within the tier's count, and impossible where it makes it not at all.
  A tier's refusal names a list board by its setting's words, or by nothing
  where its length is fixed, never as a `6x1` strip.
- **A board of counted squares is dealt as `deal.sprinkle`**
  ([`sprinkle.ts`](../src/engine/position/sprinkle.ts)): `counts` says how
  many squares of the layer hold each value (formulas of the sizes, the rest
  0) and the squares are shuffled over the board; the token's layer
  (`once`, 1 once) is set on one square a view (`on`) holds of; then `fill`
  gives `count` of the squares still 0 that a view holds of the value `value`.
  The two layers are the whole position. The views read the board as it is
  without the filled value, so a rule of where it may go is a `define`
  beside the rules, as for Inertia's gems (`round`: the token comes back to
  where it started after a slide that crosses the square). `keep` deals again
  unless every square is within `near` steps (to any of the eight neighbors)
  of a square the fill could use, `near` one more for every `patience` boards
  refused. `fill` and `keep` come together or not at all. With `spread:
  classes`, on a board of `space.tiles`, each count is shared evenly among
  the classes of tile the solid's faces rest on, each class's share shuffled
  over its own tiles (Cube's one painted square a face); it states `room`,
  what a board with a class short of its share, or no cell left over for
  the token, is too small to place (the params refuse it as "The grid is
  too small to place all the painted squares."), and the sentence the
  Custom form says of it. The engine writes the refusal's sentence, so the
  `params-refusal` rule (`scripts/checks/source-rules/params-refusal.ts`) still reads
  one. A layer over the faces starts at 0. Named `sprinkle` and not
  `sample`, which a fill game's deal already says of an answer. Measured
  2026-12-10 on the `gliding` fixture against the hand-written deal: 1.1 ms against 0.6 ms at 10 by 8, 21 ms
  against 2 ms at 20 by 15, the cost of reading the rules for the squares
  where the hand-written deal had its own search. Exemplar: `gliding`; the
  game is Inertia.
- **A board of pieces that jump has its line found by `hint.planner.finishes`**
  ([`planners/finishes.ts`](../src/engine/position/planners/finishes.ts)): the move that takes the
  piece on `from`, over the one beside it on `over`, into the hole on `to`,
  searched by a beam of the most compact positions, then a proof of loss, the
  layer's values read from the `discs` draw it is drawn as. The planner plays a
  jump of its own, packed, and throws where the compiled move disagrees on a
  plan's first move. It sets the first move against its rivals, the other
  jumps, as `clears` does, in the hand-written Pegs' order: a rival that
  leaves a piece frozen by the dead-end claim `frozen` (`cut`: `now`, or
  `soon` where every reply does), then a run of three jumps that clears a line
  of three or six that clear a block of two by three (`shape`, one planned
  move a jump, `continues` after the first), then the rival judging
  (`verdict`, `goods`, `kept`, `lost`), then the pieces the definition `alone` holds
  of (`stranded`: `joins`, `leaves`). Its other facts are `left`, `samePiece`,
  `victim`, `rival` and `relation`. The rival's `frozen` claim and the
  `alone` view are the compiled ones, not packed copies, since they are asked
  of a few boards a hint. A jump is two cells in a mark: `discs`' `jumps` names
  the sort, whose cells are the piece's and the hole's in pairs, drawn as
  stripes across the three squares, with an arrow along each where a step
  stripes several, or, outlined, as an arrow. Exemplar:
  `pegging`.
- **A layer of balls in columns is drawn as `tubes`**
  ([`tubes-draw.ts`](../src/engine/position/tubes-draw.ts), the geometry in
  [`tubes-layout.ts`](../src/engine/position/tubes-layout.ts)): each column a
  tube standing in a row of tubes, reflowed into the rows that keep the board
  no wider than tall, each ball a disc of its color with a symbol of its own,
  so that no two colors are told apart by hue alone. The run a `carry` has
  picked up (the balls of its color from the source down) rises out of its
  tube, a dragged one hangs from the pointer once it leaves the tube, and the
  move's balls fly between the tubes. Its gesture is `carry` with `target:
  col`: a press is on the tube under the pointer, the source its top ball, the
  target the tube it is let go on, and the cursor is a tube. A step's marks
  are on cells, and its ring may name the run and the slots it lands in as
  two sorts. It reproduced the hand-written Ball Sort op for op, and its
  snapshots keep that. Exemplar: `tubing`; the game is Ball Sort.
- **Tubes that hang are strings of beads** (`hangs` beside `tubes`,
  [`strings-draw.ts`](../src/engine/position/strings-draw.ts)): `hangs` names
  the definition, of a color and a cell, that says which color a string is
  tied to, the one its rules read too. That key alone turns the rest over: the
  beads fill a string from its first row, the ID writes it from there, and a
  `carry` takes the bead pressed with all below it, so the move's `from` is any
  bead and not the top of a run. A string goes from the board with the last
  bead of its color, taken up into its square, and the engine draws nothing
  there: the move must refuse to land on it (`gone`). Exemplar: `hanging`.
- **Points put anywhere are drawn as `points`, moved by a `point` gesture**
  ([`points-draw.ts`](../src/engine/position/points-draw.ts),
  [`points-input.ts`](../src/engine/position/points-input.ts)): a list board
  whose points' coordinates are three layers of every integer, joined by the
  lines of a dealt relation. The ID writes the lines (`joins`) and lays the
  start round a circle from the size (`circle`), so no coordinate is in it.
  `deal.graph` deals the relation as a planar graph, whose scattered places
  are the deal's `aux`: each point's `x`, `y` and `d` in turn.
  Solve places every point, as a `line` of moves, on a drawing with no lines
  crossing: the deal's, or one made from the lines alone
  ([`points/layout.ts`](../src/engine/points/layout.ts),
  [`points/planar.ts`](../src/engine/points/planar.ts)), turned the
  way round nearest the board. A graph with no such drawing has no solution.
  The lines that cross are the engine's own pass, not a view of the rules: the
  compiled one costs about ten times as much a frame. A description's finish
  that means "no lines cross" must agree with that pass, which the fixture's
  test holds. The board has no text format. Its hint is the planner
  `untangles`: a `say` entry gives a step's `spot` and `cleared` marks by the
  planner's facts of those names, since neither is a set of cells, a `clause`
  term as `{ step, terms, marks }`, and a journey's place in its run by
  `relation: planned`. Exemplar:
  [`untangle`](../src/games/untangle/untangle.description.yaml), and the
  `webbing` fixture its engine tests run on.
- **Straight pieces in a pile are drawn as `sticks`, tapped by the topmost**
  ([`sticks-draw.ts`](../src/engine/position/sticks-draw.ts),
  [`sticks-input.ts`](../src/engine/position/sticks-input.ts)): a list board
  whose places' two ends are four layers on a square of 1000 a side, which
  an id `sticks` segment writes, and whose place is its height in the pile.
  The segment refuses a pile whose order cannot be seen: an end on another
  stick, or one of no length. A tap takes the topmost stick within reach,
  the arrows step to the nearest stick that way, and a mark sits where no
  other stick crosses. `deal.pile` lays them at random, `length` tiles long
  so that a bigger pile spreads wider rather than deeper, each crossing clear
  of both sticks' ends and no narrower than a set angle
  ([`pile-deal.ts`](../src/engine/position/pile-deal.ts)); a `blank` layer
  with `start: 1` says every stick is there. With `play.waits`, the pieces
  are the places, `play.left` counts those present, and Solve takes off any
  stick that can come off. Exemplar:
  [`mikado`](../src/games/mikado/mikado.description.yaml), and the `piling`
  fixture its engine tests run on.
- **Ropes are sticks through more than two points, and their order is read at
  dots** ([`sticks.ts`](../src/engine/position/sticks.ts)): the segment's
  layers are each point's x and y in turn, and a piece through three or more
  is a smooth curve through them, its ends its dots. With `dots`, no crossing
  shows an order; a dot lies on a rope only at a point the rope bends at, which
  keeps the test exact, and the segment refuses a pile where two ropes meet
  whose order no chain of dots shows. **What covers a rope is read off the
  geometry by the id, never written**: the segment fills the dealt relations
  `meets` and `dots` names, and the rules read `c in meets(a)`, since a curve's
  crossing cannot be stated in a formula. That is no second copy of `blocks`,
  which stays a definition. `deal.pile` on such a board lays ropes tied by
  their dots ([`rope-deal.ts`](../src/engine/position/rope-deal.ts)). A step
  outlines the sort `dot` given as ropes the ringed one meets, and the board
  draws, for each, the chain of dots that shows the higher of the two above
  the lower. Exemplar:
  [`skein`](../src/games/skein/skein.description.yaml), and the `roping`
  fixture.
- **A list board's numbers are drawn as `cards`**
  ([`cards-draw.ts`](../src/engine/position/cards-draw.ts), the geometry in
  [`cards-layout.ts`](../src/engine/position/cards-layout.ts)): each place a
  card in rows of `row`, an empty one its outline, under the `target` size in
  a box. A line beneath a card is its `carried` layers (`beneath`), written as
  numbers or a value's glyph, since how a number was made is no rule's
  business; such a layer starts `blank`. A move is drawn as one card sliding
  onto another only where the two positions show one place emptied and one
  changed, so an undo is at once. A press and the cursor find a card by this
  layout and hand the gesture the strip's cell, so no gesture reads the rows.
  It reproduces the hand-written Numgame's places and target op for op, and
  its test holds it to that. Exemplar: `summing`.
- **A tiled board's layer of bits is drawn as a `tiling`, with the `solid`
  that rolls over it** ([`tiling-draw.ts`](../src/engine/position/tiling-draw.ts)):
  each tile its polygon, painted or plain, laid out by `tilingLayout`, which
  the press and the hint's click read too; the solid seated on its `once`
  tile, sheared and culled, its `faces` layer painting its faces. A roll is
  read off the two positions (the way whose roll lands on the new tile), so
  the description says nothing of how it turns. A line of moves keeps the
  positions it passed (`PositionState.via`), which the solid plays roll by
  roll, quickened past five seconds. It has no text format, as the
  hand-written Cube has none. It reproduces the hand-written Cube's board
  op for op, rolls, undos and lines included. Exemplar: `tumbling`.
- **Moves of the same two cells, chosen by a row of buttons, are a `pick`**
  (`play.gestures`; [`pick-input.ts`](../src/engine/position/pick-input.ts),
  the `combining` fixture). Its key names the gesture and is no move, since
  one gesture makes several; each of its `buttons` is a move, by name, with
  the sign it shows and the keys that choose it, and every move of the game
  must be one. `pick` names the two binders, each a free cell, so a player
  picks the two cards in either order and the engine finds the button's
  legal move that binds them, as Numgame's `lands` lets one order be legal.
  Only a board of `cards` lays the buttons, in a row under the places; the
  cursor's last row is theirs. A card no move of the chosen button joins
  with the picked one is dimmed, read off the legal moves, so the
  description says nothing of which numbers combine. A hint's taps start
  from the pick as it stands, and its mark on a button is the sort `button`,
  keyed by the move. It reproduces the hand-written Numgame's board with its
  operators op for op, and its controls word for word.
- **A layer of kinds of square is drawn as `cells`, with the `mover` that
  stands on them**
  ([`cells-draw.ts`](../src/engine/position/cells-draw.ts)): `painters` names
  the painter of each value of the layer from 0 (`floor`, `wall`, `gem`,
  `mine`, `stop`, `pit`, `deepPit`, `target`, `barrel`), on the grid's thin
  line, and a wall's block runs over the line it shares with another wall.
  Several `cells` are layers painted in the order written, the first at the
  bottom, so a barrel stands in a target's ring; `floor` paints nothing, so a
  layer's 0 shows the layers under it. `letters` names a layer of 0 to 26
  whose value is written on the barrel as A to Z. The `mover` is a layer of 0 and 1 that
  is `once: "1"`, drawn as a ball on its square, and, where the position is
  lost (`lose`), as a splat that hides the mine under it. It takes the arrow
  of `ui.aim`, which the gesture sets while a swipe is held, and where none
  is held, the way a step's `ring` names: the ringed square beside the token
  is the way it is sent, drawn in the ring's ink. A step's other marks
  are an outline on cells. A move that takes the token from one square to
  another travels it, read off the two positions: it glides along the
  straight line between them, or, where the mover names a move as
  `travel: step`, along the fewest of that move from the one square to the
  other, found in the earlier position, so a walk goes round a wall square
  by square. A token that lands where a square of another layer changed,
  and the one beyond changed too, pushed it: its route ends behind that
  square, and what that square's changed layers painted slides ahead of the
  token over its last step, letter and all. Where no route reaches, the
  board changes at once; with no `travel`, it goes along the line. It takes 0.1 s
  times the root of the squares it crosses, and a square that changed shows
  what it was until the token has reached it (one off its path, until it
  arrives), so a gem goes as the ball passes. An undo runs the same
  travel backward, and Solve (`settled`) and a move that leaves the token
  where it was change at once. A painter is a name the engine owns, so a game with a kind of
  square none of them draws adds a painter, never a drawing of its own.
  The layer is written by the id as free values or by a `table`, whose
  rows' values are the ones painted. Exemplars: `gliding`; `walking` for
  `travel`, layers and a push.
- **A layer the desc does not write is `blank` in `id:`**, and starts at 0
  (a layer only a losing move sets, a count `over: board`).
- **A layer whose cells hold values free of one another is `values` in
  `id:`** (Flood's colors), bounded by its domain, `range(a, b)`, which the
  compiler emits as `valueBounds` over the sizes. So the domain may not read
  a size the ID writes, which is read after it. A value the domain holds
  and no board starts with (Same Game's empty square, 0) is kept out by the
  segment's `least`, which bounds the random deal too. With `letters` the
  desc writes one letter a cell instead, the letter at the value's place
  (Pegs' `HPO`: a hole, a peg, no square), so a board's shape is the cells
  that hold the last value, and its domain is `range(0, n)` of the `n + 1`
  letters. Exemplar: the
  [`pegging`](../src/engine/testing/fixtures/pegging/pegging.description.yaml)
  fixture.
- **A layer held once may be written in a `values` stream** (`mark: { layer,
  letter, of }`, Inertia's ball), where the desc says where it is by the
  letter of the cell it stands on: that cell, whose value is the one at place
  `of`, is written `letter`, the other case of the value's own, and a desc
  with none or two is refused. The layer is written by no other segment. A
  start the layer cannot stand on at value `of` has no desc, so a test that
  wants the ball elsewhere moves it in the state, as a game would. Exemplar:
  the [`gliding`](../src/engine/testing/fixtures/gliding/gliding.description.yaml)
  fixture.
- **Layers written together are a `table`** (Sokoban): `table: [layers]`,
  `rows: { letter: [a value of each layer] }` and, for names a layer counts
  up, `series: { letters, layer, row }` (the first letter's tuple, each next
  one's with `layer` one higher: a labeled barrel's A to Z). A letter a
  square, a run as the letter and its count from 2; a layer that is held
  `once` is held on one square, and a desc with none or two is refused. A
  tuple no letter stands for has no desc, so a letter is stated for every
  board the game deals, and no two stand for one tuple. A hand-made level's
  letters that no rules read are a layer of their own (Sokoban's `label`).
  Exemplar: the
  [`tabling`](../src/engine/testing/fixtures/tabling/tabling.description.yaml)
  fixture, and `sokoban.description.yaml`'s `id`, which reads every desc the
  hand-written game does as the same board.
- **Balls in tubes are `tubes`** (Ball Sort): each column of the layer is a
  tube, written from its bottom up, a letter a ball (the letter at the
  value's place from 1, an empty slot, 0, left out) and the tubes split by
  `break`. Its domain is `range(0, n)` of a size, and the reader refuses a
  letter past `n` and a board whose colors have not each as many balls as a
  tube holds. Exemplar: the
  [`tubing`](../src/engine/testing/fixtures/tubing/tubing.description.yaml)
  fixture.
- **A grid whose sides are sums of sizes** (`grid: { w: "colors + spare",
  h: "capacity" }`) has no width or height of its own: each term is a size a
  number setting gives, the params write those and the Custom dialog offers
  those, and the sides follow. One setting's `letter` may be `""`, written
  first and bare (`7h4e2`), and a menu's board is named so. Exemplar: the
  `tubing` fixture.
- **A size the deal finds is written by the ID** (`number`, Numgame's goal):
  it is the board's, read where the setting's sizes are, and no setting
  gives it. Exemplar: the
  [`tinting`](../src/engine/testing/fixtures/tinting/tinting.description.yaml)
  fixture.
- **A board's move target is its planner's to give** (`Planner.aims`,
  [`planner.ts`](../src/engine/position/planners/planner.ts)), and a
  description says nothing of it. The status bar says `min` where the planner
  proves its line a shortest one, and `par` otherwise, and no board is lost on
  it. The par is Solve's line where the hint follows that (`Planner.finds`),
  and else the hint played to the end, as in every fill game
  ([`hint-target.ts`](../src/engine/midend/hint-target.ts)). A move that weighs 0 (`weighs`)
  needs `counted`, what the others are called: count what the planner plans,
  as Sokoban counts pushes. `src/guards/move-target-games.test.ts` holds each
  game's line to its target.
- **One press makes one move, or the one it makes `otherwise`**: the second
  is tried only where the first is not legal.
- **A press may give the value its square shows** (`of: L`), where the move
  names a value and not a cell (Flood's fill of a color). Every square of
  that value makes the same move, so the hint presses the one beside what
  the move changes, where the player is looking.
- **A press may select before it moves** (`selects: V`), where the player
  should see what a move takes first (Same Game's group). `V` is a
  definition of two cells, read as a view from the pressed cell; it selects
  where a legal move's binder is among its cells, and a second press on them
  makes that move. The right button selects too, and lets go of what is
  selected; so does a press where no move is, and any change of the board.
  The status bar says `Selected: 5 (9)`, the count and what the move would
  add to `play.score`. The hint presses twice, or once where its cells are
  selected already. Exemplar: the
  [`scoring`](../src/engine/testing/fixtures/scoring/scoring.description.yaml)
  fixture.
- **A tap's cursor wraps round the edges by `play.wrap`**, as a fill game's
  does (Singles, Same Game).
- **A game that can be lost names its `losses`.** The player's own losing
  moves are counted in the `Ui`
  ([`loss-count.ts`](../src/engine/input/loss-count.ts)), so Undo and Redo
  leave the count alone. The move that loses the board blinks it
  (`lossBlink`), in every way a board is drawn.
- **A limit the ID writes is said by `play.limit`** beside the moves made,
  as `Moves: 3 (limit 23)`; the board is lost at it by a `lose` that reads
  it.
- **A score is a count `over: board` that the moves add to, said by
  `play.score`** after the moves, as `Moves: 7   Score: 12`. The ID leaves
  it `blank`. No rule reads it, so it is `carried`, which the dead-end
  checker holds at 0 (an open window would cut off every move that scores).
  Exemplar: the
  [`scoring`](../src/engine/testing/fixtures/scoring/scoring.description.yaml)
  fixture.
- **A board whose moves read a direction states `play.noTranspose`**, the
  reason it turned on its side would be another puzzle (squares that fall),
  and is then never turned.
- **A choice that gives a size is a ruleset unless it states its own Custom
  field** (`kw`, `name`, `doc`): then it is that field, and a board's name
  says its choice's `words` where it is not the default (Same Game's
  scoring, `alt. scoring`). A ruleset is another puzzle on the same board;
  a setting that only changes the score or the look is not one. Letters
  an earlier build's IDs hold for a setting since dropped are `unusedLetters`,
  after the size.
- **A count of the pieces on a board says how many squares it must `spare`**,
  and reads a share of them typed in the Custom dialog where it says
  `percent: area` (the `digging` fixture's stakes). A size that a `held:
  bitmap` segment counts is left out of a brief ID, since the desc gives it.
- **A game of paths that is done when they are gone states `left`**, what
  the status bar calls them. It counts them in place of the moves, where
  the number of moves is the same however the board is played.
- **A step on a board drawn as `pieces` or `paths` marks the sort named for
  their layer** (`block`), each mark a set of cells: a whole piece, or the floor
  it goes to (`markedOn` in `describe/position/draw.ts`).
- **The finished board is read off `finish`, never stated again.** What
  reads it (`toggles`, `homing`, `slides`, `stages`, a scramble or a shuffle) needs one formula `forall c in cells: L(c) = t` for
  each layer a move assigns, its `t` reading no layer; the compiler refuses
  a `finish` of another shape there, and nowhere else. `slides` and Solve
  on a tree the deal grows (`deal.network`) need no such formula: their board
  is the deal's `aux`, or one found from the pieces
  ([`finished.ts`](../src/engine/position/finished.ts)).
- **A planner gives facts, and `hint.say` picks the step**, so no game's
  sentence is in a planner's code. A fact is declared in
  [`planners.ts`](../src/engine/position/planners.ts), which the compiler
  takes its name and sort from. Each entry gives its step's whole ring,
  marks and terms ([`compile-position-hint.ts`](../src/describe/compile-position-hint.ts)).
  A number or a flag takes a formula. A term that is one of several words
  takes a formula for each word, and says the first word whose formula holds;
  the last one's is `"true"`. A fact may itself be one of several words, which
  formulas cannot read: a term of the same words takes it by name, and where
  the fact is `part`, an entry's `part:` says which part it is said of, so
  a technique of many parts needs no flag a part.
- **What a planner settled of a move's rivals is a step's `verdict`**, never a
  `look`: the loader makes it a step and a `say` entry for each verdict
  ([`rival-verdicts.ts`](../src/describe/rival-verdicts.ts)), and the help page
  says what a dead end is by itself.
- **A planner is one record in
  [`planners/`](../src/engine/position/planners/registry.ts)**, under its key,
  registered there. What the hint does differently for one planner is a hook
  on the record (`Planner`), never a test of its name in the hint. What the
  compiler checks and tells of it is its entry in `PLANNERS`
  (`compile-position-hint.ts`), by the same rule.
- **A planner one game uses keeps a key of its own** (`hint.planner.pushes`), and
  does not move to a generic `use:` with parameters of its own: `hint.planner`
  is that one place already, and the schema documents and checks each
  planner's parameters where it is named.
- **What holds a planner to its move depends on whether it plays it.**
  `toggles` solves a system and never plays the move, so the compiler
  refuses a move of any other shape (`toggledBy` in
  `compile-position-hint.ts`). `homing` takes each move from the compiled
  rules and plays it, and throws where it is not the exchange it planned, so
  the compiler checks its layer and binders alone. `follows` takes its leaving
  from them too, and throws where none is legal. `slides` searches on its
  own copy of the board, and each slide it plans is played by the compiled
  move, which throws where that does not turn its line whole. `stages` takes
  each move's effect from the compiled rules, and throws where the gesture's
  `back` on the same block does not undo it. `looks` plays every move it
  tries with the compiled rules, so nothing is held but the measure's layer.
  `clears` searches on its own board and plays its own removal, since the
  compiled fixed point for a group costs twenty times as much on a large
  board; the first move of each plan is played by the compiled move too,
  which throws where the boards differ, and `clears.test.ts` holds the two
  alike on every group of dealt boards. `folds` plays every move it
  tries with the compiled rules, and throws where one leaves both of its
  places holding a value, or neither. `gathers` rolls on its own packed
  words, and throws where the compiled roll allows other rolls from the
  board, or leaves another one. A planner added does one
  or the other, and has a test that finishes boards by playing its plan with
  the compiled moves.
- **`slides` follows one piece of each line it slides**, read off the plan
  ([`planners/slides.ts`](../src/engine/position/planners/slides.ts)). Its fact
  `continues` is also what counts the steps of a journey, so no key says it.
  Each slide goes the way that keeps that piece on the grid, so its ringed
  squares are where it is seen to go. Where the gesture has no `squares`, only
  the arrows slide a line, a click a square, so it goes the shorter way. A player's slide that falls short keeps
  the step with its distance cut, and one that overshoots drops the plan. The
  search and its budgets are `hints-search.md` § "Sliding-permutation games".
- **`stages` tells a move by the piece its stage puts in place**, and a run
  by each move's part in its technique, read off the run's own moves
  ([`planners/stages.ts`](../src/engine/position/planners/stages.ts),
  [`permutation-parts.ts`](../src/engine/solve/permutation-parts.ts)), so a
  run the player broke off is read afresh from what is left of it. A
  remainder of a run may put the finished pieces back and leave its stage's
  cell wrong: its `at` is still the piece it carries, which `lands` then
  never says is in place. On a board of blocks every mark stands on a cell,
  so a step's mark sorts are names for its sets, as a callout's are: the
  pieces a run lifts and those it puts back may be told apart in its words.
- **Pieces that may be alike have no one place.** On a tree the deal grows,
  `slides` matches like pieces to their places afresh on each board, stops at
  any board `finish` holds of, and says a piece is going where the whole plan
  leaves it. That may be a place that only helps, so a step that says the piece
  belongs there asks `belongs` first. The compiler refuses `tangles` there.
- **On a board of tiles, a ring of several sorts may hold squares**: the
  tiles' own sort rings the tile on the cell, which moves with it, and any
  other sort rings the square, which stays. The arrow to click is filled only
  with a ringed tile, so it goes when the words that name the tile do.
- **`looks` tries each move a fixed depth ahead** and makes the best by one
  measure of a region grown from a cell
  ([`looks.ts`](../src/engine/position/planners/looks.ts)): it is upstream's Flood
  planner, and makes its choices in its order. It proves nothing of a rival,
  so it gives no fact. Exemplar: the
  [`pouring`](../src/engine/testing/fixtures/pouring/pouring.description.yaml)
  fixture.
- **`clears` searches a board of groups that fall for a line that clears
  it** ([`clears.ts`](../src/engine/position/planners/clears.ts)), and sets the first
  move against the others from the same position, as every searched hint
  does (`hints-search.md` § "Judge the rivals of a searched move"). It tries
  first the move leaving the fewest cells of the definition `fewest`, a
  view, and is lost at a glance where a dead-end claim holds. Its facts name
  what it settled: `springs` the claim a rival springs, by the description's
  own id, with `rival` and `victim`; `verdict` what is said of the rivals,
  with `goods` and `kept`, or `lost` and `losing`; `joins`; and `left`. A `say` entry's `when` may
  compare a fact of words to one: `springs = last`. `relation: judged` says
  the relation the judging gave, "so" only where every rival was judged
  lost. Exemplar: the
  [`falling`](../src/engine/testing/fixtures/falling/falling.description.yaml)
  fixture.
- **`journeys` asks the rules of one piece at a time**, once a shape and
  place, so no rule is written twice, and a rule added to the move is the
  search's too ([`journey-search.ts`](../src/engine/position/journey-search.ts)).
  That is right only where other pieces do nothing but stand in the way, and
  the main piece alone finishes the board. The compiler cannot tell, so a
  game that plans by it compares the search with its moves on whole
  positions ([`journey-rules.ts`](../src/engine/testing/journey-rules.ts)).
- **A deal of pieces (`carve`, `scatter`) takes the planner's own search
  and budget**, so the hint can search every board dealt from its opening.
- **A ruleset the moves read is a size** a choice gives, and a guard on the
  move (Slide's `mode`). Where it needs a layout of its own, `deal.starts`
  gives each ruleset its start. `scatter` deals only boards that take fewer
  journeys under the ruleset it names, so a rule that makes a board no
  harder is never what is dealt. Its par is found backward from the finish,
  which is right only where every journey can be taken back, so the deal
  searches the board again and throws where the two differ.
- **The start is the finished board scrambled by a move**
  (`deal.scramble`), **or by a number of random moves that a setting gives**
  (`deal.shuffle`), and both can always be finished; **or a layer in a random
  order** (`deal.arrange`), which a dead-end claim says whether to mend. A
  shuffle needs `freedom.kind: permute`, and takes the moves to play from
  their effects, so it names no line or block. Where its setting may be 0,
  the `arrange` beside it is the start there, or as many moves as `unset`
  says from the sizes, or one more at random: where each move is an odd
  permutation, a fixed number would deal half of the boards. An arrangement deals a board nothing finishes wherever the claim misses one, so
  give it only a claim the checker finds misses none (its results' "claimed
  by none" is 0). The compiler refuses a deal that leaves anything the board
  holds unmade. A relation's source is read before there is a board, so it
  reads the grid's geometry alone.
- **Or each cell of a layer of free values at random** (`deal.random`),
  dealt again while finished. A board so small that every deal of it is finished
  would be dealt again for ever, so `play.bounds` refuses it (Flood's least
  area, 2): a planning game states the sides' bounds as a fill game does,
  but for a tier's, since its tiers are what its deal aims at. Its `play.bounds.dealt` are held
  only where a board is dealt, never on a game ID, which loads as
  upstream's generator wrote it (Sokoban's side of 5 and its 1,200 squares).
- **Or a board of groups that fall built backward** (`deal.backward`), each
  cell of a layer of colors from 1: upstream's `gen_grid`
  ([`backward-deal.ts`](../src/engine/position/backward-deal.ts)) drops blobs
  of two into the empty board, each where taking it out with the squares
  above falling and emptied columns closing gives back the board before. It
  reads no formula of a move, so the move must be that falling removal, and
  every board it deals is cleared by the line it was built by. The `falling`
  fixture holds it to the hint's search, and Same Game is its game.
- **A menu's lists by name may have one called `(unnamed)`**, whose boards
  its settings name; and a number's `unsaid` may be a value, which a board's name then
  leaves out in place of the default, or
  `never`, where a menu's boards differ by it and each should say it
  (Numgame's large numbers).
- **Wires are the description's `network`**
  ([`network.ts`](../src/engine/position/network.ts)): the layer of arms,
  the dealt table of what is across each side, and the size that says
  whether the edges meet. The ID's `network` segment writes the two, so it
  needs the board's sizes to be read. With `deal.network` the shuffle starts
  from a tree the deal grows, so `finish` may be of any shape, and the tree
  is the deal's `aux`. The rules must call it finished, or the deal throws.
  Its `lit` names the view the drawing lights and the status bar counts, so
  no second flood says what has power. The drawing asks it of the board with
  a moving line's squares at 0, so the view has to read 0 as no arms. Drawn
  (`draw: network`), its lines slide by their arrows alone. Like pieces have
  no names, so a mark names a cell and rides with that cell's piece, and a
  planned slide there is one square.
- **A shuffle is dealt again while it is finished**, from another tree where
  the deal grows one. After so many, its moves may take each other back:
  on a board with few moves, the ones that may not can all lead back to the
  finish.
- **A menu's boards may be in lists by name**, for a game with no tiers
  whose lists say how hard a board is. The name is a menu title alone: no
  ID or setting holds it.
- **A choice that bounds one rule is a modifier**: it states its `rule` and
  `words` in place of a `doc` (the `hooking` fixture's fixed ends). Where the ID
  holds what it dealt, only the deal reads it.
- **A callout may be `on` a ruleset**, by its choice's name, as on a variation.
- **A setting gives a size or a ruleset**, or is the limit of a deal of
  pieces, the share of ropes with a fixed end, a shuffle's number of moves, a network's share of barriers (a
  `decimal`), the moves a random deal's limit adds or a deck's count of cards, since nothing else of a planning
  game reads one; a setting only the deal reads is written in a full ID
  alone, unless it is `brief`. A shuffle's number is also the status bar's target. A menu's board names a ruleset by its code, as a fill
  game's does (`5x6r`), and by a code that is a word where it has one
  (`7x7octagon`), which ends the name. A ruleset's choice bounds the sides it
  takes (`bounds`), and `odd` holds both sides odd; the bounds hold a full ID
  alone, a brief one not naming the ruleset.
- **`positionGame` is the whole game, and needs `hint:` and a dealt start.**
  `positionParts` is all of it but the deal, the hint and a planner's Solve, which
  is how a fixture without them is tested.
- **The domain, `arranged` and `once` say which positions a board can
  hold.** The checker reads them all, and no compiled rule does. `once: v`
  is a token, one cell holding `v` (Inertia's ball). `on: P` says where a
  layer's value may be other than 0 (Sokoban's barrel stands on floor). A
  hand-written desc parser keeps its own errors, and a compiled `id:` holds
  a board to its `once`.
- **A `carried` layer is one no rule reads** but its own assignment, which
  moves it with what it labels (Sokoban's barrel letters). The compiler
  refuses any other read, so the checker holds it at 0 and a claim cannot
  rest on it.
- **What never changes is a layer too**: Pegs' holes and Inertia's walls are
  values no move assigns. `play` shares such a layer rather than copying it,
  and the checker's universe holds every board as well as every position on
  it.
- **A relation the board deals** (`space.relations: { flips: dealt }`, Flip's
  patterns) is a set of cells for each cell, read `flips(c)`, and a field of
  `Dealt`.
- **A board that is not a rectangle is its cells** (`space.cells: <size>`),
  and the compiler refuses the grid's geometry on it. What a cell neighbors
  is a table the board deals (`space.tables`, a function of cells, faces and
  numbers to a cell or a face, read `dest(s, r)`; `-1` where there is none),
  built by the game's own code once a board. `space.faces: <size>` is a
  second sort, which a layer `over: faces` is a value of (Cube's paint); an
  element of one sort where the other is read is refused.
- **With `play:`, a board of cells is a list board**: inside, a strip as long
  as the size `space.cells` names and one high, the params writing no width
  or height. The length is fixed where the size's least and most are one,
  and a menu's board then names its settings alone (`l1de`); otherwise a
  number setting gives it, written first and bare (`10`). Its painter lays
  the list out, the grid's painters as one row, and it is never turned on
  its side. Exemplar: the
  [`seating`](../src/engine/testing/fixtures/seating/seating.description.yaml)
  fixture.
- **`space.tiles` lays a list board out as a tiling**
  (`engine/position/tiling.ts`): a grid of squares or a patch of triangles,
  the one a regular solid's faces tile, the solid named by a choice setting
  that gives a size and is written by codes (`by`). Its two sides are sizes
  no rule reads and no setting gives (`w`, `h`), and the tiles, listed in
  upstream cube.c's order, are the list, whose size's range bounds their
  count. The params write the choice's code first, then `wxh` (`c4x4`; a
  bare `4x4` is the default's), and a menu's board is written so; its name
  always says the choice, and the sides only where they are not its menu
  board's. A grid of squares turns on its side and a patch of triangles
  never does, so the turn is the board's, not the game's. Exemplar: the
  [`paving`](../src/engine/testing/fixtures/paving/paving.description.yaml)
  fixture.
- **A solid rolls over its tiling by `deal.rolls`**
  ([`rolls.ts`](../src/engine/position/rolls.ts), the solids in
  [`solids.ts`](../src/engine/position/solids.ts)): it names the three
  tables a roll reads, where a roll across a side lands (`lands`, `of:
  [cell, num]`, the side 0 to 3 left, right, up, down), which face's paint
  each face then carries (`carries`) and the face down (`down`). They are
  read off the solid's geometry for each board the params name, at load as
  at the deal, so no ID writes them and a description says the solid once,
  by the choice `space.tiles` reads. With `space.faces`, the solid gives
  that size its faces' count. Upstream cube.c's ID writes a layer of bits in
  capitals (`bits` with `upper`), the token's tile on a list board as its
  index (`at`), and the faces as nothing (`blank` of a layer over faces).
  Exemplar: the
  [`tumbling`](../src/engine/testing/fixtures/tumbling/tumbling.description.yaml)
  fixture; the game is Cube.
- **A definition that reads itself is its least fixed point**: the least set
  of cells its last parameter makes it true of, computed once at the top of
  the function that reads it (Pegs' `arrive`, Inertia's `rests`), or, with
  earlier parameters, once for each value of them as it is first read (Same
  Game's group, `joined(s, c)`). Every self read passes the earlier
  parameters through unchanged. The compiler refuses a self read under
  `not`, on either side of `iff` or `=`, on the left of `implies`, in a
  `forall`'s `where`, inside an aggregate, or through another definition.
  Only a planning game's rules may state one.
- **A layer `over: board` is one value** (Same Game's score), read by
  its name alone and set by an assignment with no `for`.
- **A layer or an ID's number that is gone is still read**
  (`unusedLayers`, an `unusedNumber` last in the `id`, `unusedLetters` in the
  params): a player holds saves and links that have it. Exemplar: Flood,
  which had a limit of moves.
- **A layer of `domain: integers` holds any safe integer** (Numgame's
  numbers, Untangle's points), in a `Float64Array`. A term that reads one is
  exact: a double while it is a safe integer and a `bigint` past that, so
  `===` and `<` compare as they are; a value past a safe integer assigned to
  the layer throws. A move binder `x in integers`, last of its binders, is
  checked and played but never listed by `moves`.
- **`views: [name]`** compiles definitions the game reads beside the rules
  into the module's `views()`, each giving the cells it holds of for values
  of its other parameters (Same Game's group, Netslide's powered tiles).
- **A claim whose last conjunct is `exists x in S: P` names its cells**:
  `witnesses(id, p)` gives every `x` the rest holds of, which the banner
  outlines. State a claim that way when a player should see where it holds.
- **A lost position has no moves**: `moves` is empty and `legal` false on
  one, so the game is undone, not played on.
- **A move's geometry**: `on_grid(x, y)` (`cell(x, y)` is unchecked);
  `ray(c, n)`, the cells from `c`'s neighbor `n` on, in that direction, to
  the edge, so a run until stopped is the first square of a ray where it
  halts; `adj8(c)`, clockwise from up.
- **A layer is an `Int32Array`.** A game whose state keeps a layer in
  another array copies it on each call, so it keeps the layer as the
  description's.
- **A planner may keep its own fast move** where the compiled one is too
  slow, with the measurement and a test holding it to the compiled one:
  `slide-planner`'s in-place slide is 1.6× the compiled slide's speed on a
  4×4 board and 4.4× on a 5×5 (2026-11-01), and its pruning is built on a
  slide's line (`planners/slides.test.ts`, "the planner's own slide"). Pegs'
  searches keep a packed jump table: a proof of loss fed the
  compiled jumps took 2.6× as long (2026-11-01; kept in `position/planners/finishes.ts`).
  `pushes` and `gathers` keep theirs, Sokoban's and Cube's searches moved,
  at 5× to 58× and 15× to 40× the compiled move's speed (2026-11-01), held
  by their `agrees` at every hint and by `pushes.test.ts` and
  `gathers.test.ts` on boards of their own. The `journeys` planner needs none: it asks the compiled
  move once a shape and place, and is right only where the other pieces do
  nothing but block, which `journey-search-games.test.ts` checks of every
  game that plans by it. A copy
  a hint narrates from, as Inertia's slide path, is held to the compiled
  move the same way. Same Game's groups and removal (18× to 42×) is kept so
  (2026-11-01; `clears.test.ts` "leaves the board the compiled move does"),
  as is a board of points' pass for crossed lines, at 10× to 13× the speed of
  a compiled view (2026-11-01; `points.test.ts` "finds a crossing exactly
  where the compiled finish says there is one"). `folds` needs none: it plays the compiled moves on each pair of
  values once, at twice the hand-written hint's cost.

## What a dead end says

A claim that holds refuses the hint as having no solution from here, with
nothing marked, unless `hint.undo` gives it words: then the hint says them,
outlining the cells the claim's last conjunct names (an `exists` of one
binder, as `claimWitnesses` reads it), and closes on "Undo.". Check & save
refuses with the same words. Write them for any claim whose cells a player
can see: Pegs' cut-off pegs, Inertia's stranded gems, Sokoban's stuck
barrels. A reference may say `{outline name: one | several}`, the second of
more than one cell, since a claim may name several. Each game's cases pin
its words and cells (`undo` in a position).

A planner that searches every line proves a board lost with no claim
(`folds`, Numgame's): `hint.lost` gives the words it says then, literal,
closed on "Undo.". A game whose planner proves nothing is refused on load
where it states them.

## Checking a dead-end claim sound

A dead-end claim is consumed as `NoSolutionProof.noSolution`: the dead-end banner
and the hint's refusal rest on it, and a generator that deals only boards
that can finish rests on it being complete as well. So each is checked by
[`research/technique-check/dead-end-check.ts`](../research/technique-check/dead-end-check.ts),
by search, on every small board: every size in the description's ranges
whose positions number at most `CHECKED_POSITIONS`
(`src/describe/soundness.ts`), with each set of its variations on.

- **The universe is every position the layers allow**: an arranged layer's
  arrangements, a token's cells, times every filling of the others, less
  each cell whose values break a layer's `on`; a carried layer is held at 0.
  A move whose result leaves it fails the check, as does a `permute` claim
  found false. A layer of five values reaches 2×3 boards and no further
  under the cap (Inertia's), so a claim over many kinds of square is checked
  small.
- **A description that reads what the board deals is checked on boards the
  game deals**: `research/technique-check/boards/<game>.ts` lists them, each
  with its `Dealt`, built by the game's own code (Cube's small arenas). The
  checker refuses such a description without the file.
- **An open layer is searched over its window** (`checked`, a set of
  values; the `tinting` fixture's count of presses, to one past its limit). A
  move out of the
  window ends that line, and the results count the positions with one, so
  a claim is refuted only by a line inside the window. The checker refuses
  a claim over an open layer with no window as beyond it.
- **A game that states no claim is passed by**, Numgame and Untangle among
  them: what proves their boards lost is a search no formula states.
- **It walks the moves backward from the finished positions**, so it
  assumes nothing of the moves, and a claim is sound where it holds of no
  position that can finish. A claim that never holds on a board checked is
  not recorded.
- **It runs the compiled module**, compiled afresh so a planted claim runs
  the same way, which is what the app runs.
- **The results say what each claim misses**: how many positions that
  cannot finish no claim holds of. Twiddle's invariants miss many; Sixteen's
  and Fifteen's parity miss none, which their generators rely on.
- **A board where nothing moves checks nothing** (a block wider than the
  board) and is listed apart.
- **Each claim has a planted defect beside it**, under `deadEnds` in the
  description's `<name>.plants.yaml`, that must come out unsound.

The verdict is recorded in `src/describe/soundness.json` under a fingerprint
of the claim and every part of the rules the search reads, and the gate
fails on a compiled claim with none.

## What a candidate inherits

A new game in a family, the games whose descriptions say they produce the
same thing (`produces`), costs what its family's ladders do not already
give it. [`research/technique-check/inherit.ts`](../research/technique-check/inherit.ts)
computes that from the candidate's description, its rules stated and its
techniques not yet: each technique of each library its family places and of
each other game of its family is

- **not in its words** where the compiler cannot build it from the
  candidate's description: it reads a clue kind, partition or term the
  candidate does not have, which the line names. A term the source defines
  and the candidate does not travels with the technique; one both define is
  read as the candidate's.
- **sound**, **unsound** with the board that shows it, or **undecided**,
  checked against the candidate's rules as § "Checking a technique sound"
  checks a game's own, on the same boards and in the same time, but with no
  planted defect and on every order.

Beside the table, each clue kind, partition and unit of the candidate is
marked by whether some technique found sound reads it: a rule none reads is
one the port writes techniques for. Run it by hand:

```sh
CANDIDATE=<game> [FROM=<game or library>,...] npx vitest run -c research/technique-check/vitest.config.ts inherit
```

It writes `results-inherit-<game>.txt`. **What it does not see**:

- **A technique for two rules together.** A rule an inherited technique
  reads is marked read, though the port may still need a technique for its
  interplay with another: tried on Solo (2026-11-10), every technique the
  report named was one the port has, but Solo's `intersect`, a box against a
  line, reads two units the Latin library reads one at a time.
- **A technique stated in other words.** A source whose clue means the same
  as the candidate's under another name, or the same deduction over other
  units, comes out not in its words; Solo's `digitSet` is the library's
  `fish` with rows and columns swapped.
- **Where a technique belongs.** That a technique is sound says nothing of
  its tier, or of whether the ladder should run it. And a technique that
  reads only the grid is in every grid game's words: Group's read the
  answer as a multiplication table, and come out unsound in Solo, rightly.

## Judging a family moved onto its description

A change that moves a family of hand-written games onto their
descriptions records, for each game it moves (a flip), the figures below,
and judges the family by them before it is archived. They replace "each
game needs fewer new capabilities than the one before", which counted how
different each game was more than how well the engine served it, and which
two pilots failed while their families went on (the owner, 2026-11-22).

1. **The game's lines go, and what replaces them is better organized.**
   The hand-written TypeScript a flip removes under `src/games/`, against
   what `src/engine/` and `src/describe/` gain net, tests and JSON
   excluded, is recorded with no threshold: the code need not get much
   shorter (the owner, 2026-12-10, retiring a bar of twice). What is
   judged is where the lines went: each in the module of its concern, a
   piece another game can take up rather than one game's code moved, and
   what an earlier flip built reused (3). A flip that adds more than it
   removes names the concepts its additions are.
2. **Every capability is a concept, never a game.** Each key or engine
   capability a flip adds could be adopted by another game, whether or not
   one does yet (`docs/doctrine.md`): one user is fine, a name or a shape
   only one game could want is not. A flip lists what it added, each with
   the concept it serves.
3. **What earlier flips built is used.** A flip's gap list marks each need
   met by what is already built or new. Reported, with no threshold: the
   share met should rise along a family, and where it does not, the
   family's next order is the question.
4. **The cost is counted, and nothing a player feels is left.** The walk
   and the deal against the change's baseline, by `npm run compare-cost`,
   and each flip against the commit before it with `--quick`
   (`docs/method.md` § "Compare a cost in instructions, not in time"). A
   rise outside the spread is explained by the steps and tries beside it
   or by the code. A deal or a walk that takes more than 100 ms of CPU
   time (the least of several runs, on a bundle of the tree as the
   command bundles it, never under vitest) on a menu board where the
   baseline's did not is fixed before the family is archived, in the
   engine. `compare-cost --quick --times 12` takes those times, each menu
   board's deals and the walks of a few boards; a deal it marks unsettled,
   whose median's interval crosses the bar, is timed on 100 seeds before it
   is judged, since a deal that retries for a rare board spreads widely.
   Profile a deal over the bar before naming its cost: the answer's sampler
   and the order of the hide weigh as much as the compiled ladder.
5. **The hint does no less a step.** Steps on the same boards, both trees.
   Fewer is explained, as a firing that settles several squares at once;
   more means each hint does less than before, and the engine is fixed so
   it does not.
6. **A game born from its description costs little.** The first game of a
   family's kind written new, with no hand-written game before it, records
   its description's lines and what the engine gained for it. That is the
   figure the initiative is for, and it is recorded the first time.

A game is played in the browser by `npm run play-smoke -- <game>`
([`testing.md`](./testing.md) § "A game played in the browser").

## What this builds on

The works the language and its engine take from, kept here so that a design
builds on them and anything written about the approach cites them. The
reading, with each work's limits and the corrections to what was first said
of it, is
[`prior-art.md`](../research/puzzle-language/prior-art.md).
A design that takes from a work adds it here, with what was taken.

| Work | What is taken from it |
| --- | --- |
| Butler, Torlak and Popović, FDG 2017 (Nonograms) | A technique as a program in a typed condition-action language, checked sound by an SMT solver: § "Checking a technique sound". Their synthesis recovered 9 of 14 documented strategies, in one genre |
| Espasa, Gent, Hoffmann, Jefferson and Lynch, 2021 (Demystify) | A step explained by a minimal unsatisfiable subset of named rules and facts, for any constraint model. Not taken as the hint: its steps are not techniques a player learns, and its authors call loop and connectivity explanations poor. A candidate tool for finding the rules a missing technique combines |
| Bogaerts, Gamba and Guns, 2021 | A step as the facts used, the constraints used and the facts derived, with a cost: a firing's premises and conclusion (§ "A firing's reason is built from its binding") |
| cspuz and cspuz_rs (semiexp); Ludii (Browne, Piette and others) | The space kept apart from the rules, so one game's rules run on any tiling; connectivity and the single loop as named primitives, not encodings |
| PuzzleScript (Lavelle, 2013) | Moves as rewrite rules over positions: § "A planning game's position and moves" |
| Browne, CIG 2013; Lantz, Isaksen, Jaffe, Nealen and Togelius, 2017 | A technique as a derived constraint that saves a level of lookahead, and depth as the steps of a strategy ladder: the ladder and its tiers |
| Pelánek, 2014; HoDoKu's rating | A tier as a set of techniques is a partial account of difficulty, and the order of techniques changes both the grade and the technique a hint names (§ "A statement's order is behavior") |
| AC-3 (Mackworth, 1977); semi-naive Datalog evaluation | Running again only what a changed fact can reach: `CellMarks.visit` (§ "What a technique compiles to") |
