## Outcome: not taken (owner, 2026-12-18)

A description stays YAML. The owner saw Mines and Loopy, asked for the rest,
and after 102 of 170 were converted asked whether the YAML should go. Their
decision: keep YAML as the source, with better errors instead, which is
`descriptions-are-debuggable`. Commit `27152f668` is the last with the
TypeScript modules, the builders and the converter; `6f4569b6a` reverts them.
No spec delta was applied.

### What the conversion found

- **It read worse.** Formulas became nested builder calls, and a sentence's
  slots became `${...}` holding more calls. Files ran 1.2 to 1.6 times the
  YAML's lines (Mines, Loopy, Mosaic, Spokes).
- **The types checked less than § "Why" hoped.** Many names have a sort only
  the compiler knows, so they were written `name<never>`, which checks
  nothing, and the builders' types had to be loosened to let them through.
  The compiler's own sort checks stayed the real ones.
- **Every comment was lost.** The converter read the YAML through a parser
  that drops them, and nothing noticed: the guard compared trees and
  compiled modules. A future rewrite of the sources must compare comments.
- **One name means several things in a description.** A size, a definition
  and a clue kind may share a name, a step's term may shadow a definition,
  and a layer of the position may take a built-in's name. YAML tells them
  apart by where they stand, so an error message should say which it means.
- **What TypeScript alone would have given** is go-to-definition and rename
  inside a description. Positions, every error in one run and provenance do
  not need it.
- **For an authoring platform**, loading YAML runs none of its author's code,
  and a TypeScript description has to be run to be read.
- **The exact guard earned its place.** An equal tree and a byte-identical
  compiled module caught a builder silently dropping a third argument.

### What stayed

The compiler takes formula trees and narration trees, and the loader parses
them (tasks 1.2 and 1.3).

---

What follows is the design as it stood when the change was stopped.

## Context

This change belongs to the route `clean-after-the-restructuring`, stage 4, and
comes after `one-formula-semantics`. That change puts each built-in in one
table with its sort signature and its three readings. This change gives each
entry a fourth column, its builder, so a built-in is still declared once.

Other changes on the route that touch the same code:

- `ratchet-cognitive-complexity` splits `compileGame` into passes. The
  provenance comments are emitted from those passes.
- `lint-rules-out-of-tests` moves the source rules into Biome plugins and a
  node runner. Its GritQL plugins cannot see types, so this change's lint
  does not go there (§ "The lint").
- `capability-fan-in` counts the use of description keys. It reads them
  from the loaded description, not from the schema, so it survives this
  change.

## Goals / Non-Goals

**Goals:**

- A description is one TypeScript module that builds one tree, in one
  language, which the editor, the typecheck and `npm run refs` all see.
- A description stays declarative, and a check holds that.
- Every failure leads to a description's line in one step.
- The tree has the properties `vision-authoring-platform` needs, each of
  them also useful now.

**Non-Goals:**

- Removing the generated code. The CSP forbids `eval`, and the solvers need
  compiled speed.
- Changing what a description means. The migration's guard is an equal tree
  and a byte-identical compiled module.
- Moving `*.cases.yaml` and `*.plants.yaml` (§ "Decisions").

## Decisions

**The tree is the language, and the TypeScript is how it is written (owner,
2026-12-15).** A paper presents the language's abstract syntax and its
meaning, in a notation that the printer writes from the tree. The builders
are where an author, or their agent, writes the tree. Ludii's description
language is the precedent: a grammar generated from the constructors of the
classes that implement it (Browne, "A Class Grammar for General Games",
2016). The code that adopts this credits it, as do `CREDITS.md` and About's
credits.

**Where it lives.** `src/language/` is a leaf: it imports nothing from
`src/`. A description imports only it. The compiler and the research tools
import it and the descriptions. `module-layering.ts` gains both rules.

**The surface, as sketched with the owner on 2026-12-15:**

```ts
const mine = (d: Cell) => value(d).eq(1);
need: (c) => count.at(c).minus(adj8(c).count(mine)),
inside: (o) => within(o, 2).where((i) => all(
  i.ne(o), count.at(i).ne(none),
  unopened(i).size.gt(0), unopened(i).subsetOf(unopened(o)),
  unopened(i).size.lt(unopened(o).size),
)),
look: say`${outline(c, say`the ${shown(c, "outlined")}`)} already touches ${outline(found, "its mine (outlined)")}`,
```

- Operators are methods (`.eq`, `.lt`, `.minus`), and `and` and `or` are
  `all` and `any`. This costs the infix form and its precedence, which the
  printed notation keeps.
- A lambda is called once, at build time, with a symbolic variable. Its
  binder takes the parameter's name, read from the function's source. The
  lint keeps every parameter a plain identifier, so that reading is exact,
  and the compiled code keeps today's names (`v_c`).
- A group of binders (`k in clues(count), a = at(k) where …`) builds the same
  flat binder list the compiler reads today.
- The exact API is task 1's. It is settled on Mines and Loopy (Loopy has the
  largest description) and shown to the owner before the bulk conversion,
  since the owner asked for this change by name.

**Several binders are a chain over one object (2026-12-18).**

```ts
from({ o: cells })
  .where(({ o }) => adj8(o).size.gt(0))
  .in(({ o }) => ({ i: within(o, 2) }))
  .let(({ i }) => ({ r: adj8(i).count((d) => known(d)) }))
  .some(({ o, i, r }) => r.ge(0).implies(i.in(adj8(o))))
```

The keys name the binders, so each variable's sort is inferred and a rename
follows it. Nested lambdas, one a binder, were not taken: a technique has up
to a dozen binders. One binder stays the short form, `S.count((d) => P)`,
`.where`, `.every`, `.some`.

**Names a description declares resolve in `game()`** (`language/game.ts`): a
use of a definition, a size or a clue kind is a node with no name until
`game()` reads the key the declaration is under, so no name is written twice.
`game()` returns a copy of every formula, so the tree shares no node, and
refuses one left unnamed. Every other free name is a plain `name(...)`: of
the names the descriptions refer to (2026-12-18), most that are not one of
those three are the engine's to supply, such as a hint planner's facts. A clue
kind's own statement reads `its.at` and `its.v`.

**A slot is a function of its term and words**, `outline(c, "its mine")`, not
a second tag, so that a mark's bare slot (`ring()`) and one with two forms
(`ring("this square", "each one")`) are the same call. A reference holds its
term, and `game()` says it by the key of the `terms` entry that is that term,
or by its own name. The builders for `{a x}` and `{fit: …}` are `article` and
`firstFit`, the plain words being a variable's name and a test's.

**A built-in is declared once.** The table (`describe/builtins.ts`) holds
each entry's arity and `compile`, which checks its own sorts; it states no
sort signature (re-derived 2026-12-18, against what this design first
said). So the builders are typed by hand in `src/language/`, which imports
nothing, and the compiler's table is keyed to satisfy their names: a builder
with no entry, or an entry with no builder, does not typecheck. The sort
checks in `compile` stay the runtime check, since a tree read as data, or
made with a cast, passes no builder.

**Definitions keep their names.** `define({ open: …, need: … })` takes each
name from its key, and a use of it is a call node, as today. A plain helper
such as `mine` above is a macro that expands where it is used. The
difference matters to the narration and to the language's vocabulary.

**Kinds of rule are library functions.** `count.both({...})` is a function in
`src/language/` that returns techniques. Go-to-definition opens it, and
`withKinds` goes. The other loader rewrites become builders or go, each
recorded here as it is done.

**A kind's placement (2026-12-18).** `count.both({ as, tier, group, with,
says })`: `group` is binders, and `with` and `says` are functions of what they
bind, so a parameter may read them. A game's `kindWords` is a function
returning an object that each placement spreads into its `with`, so the
language has no key for it. A built technique holds its `plant` as a tree,
since the language has no printer to write the notation with.

**What the converter settled (2026-12-18, on Mines and Loopy).**

- A hand-written technique is `rule({ id, tier, for: group }, (vars) => …)`,
  so its conclusion and words read the group's variables as terms.
- Words that read a term by name are `told(terms, (names) => …)`: each name
  is a term of its term's sort (`"number"` and `"flag"` in a step's `terms`),
  so a formula and a sentence both use it and no name is written twice.
- A phrase (`phrases`) is a constant sentence, or a function of the terms it
  names. A kind's `kindWords.group` is a constant function.
- A constant whose name a binder, a parameter or a built-in takes is named
  apart (`sizeOf`, `countClue`, `allCells`).
- The builder of a size is `parameter`, so that no binder named `size` takes
  its name. A reference to a mark is `marked("cell")`. A clue kind's constant
  is its key and `Clue`. A phrase's parameters have the sort its slots read
  them as (`Bool`, `Num`, otherwise `Ref`).
- A ring name that is a number is written as one (`ring(1, …)`, `has(2, …)`).
- A sentence's lines are indented under the line it opens on, which `say`
  reads as single spaces; a help template's lines are its own.
- A string the schema does not mark `parsed` stays a string though it holds
  slots (`probed.dug.dead`), and converts so.

### What the rest of the conversion waits on

`python3 scripts/record-description-sorts.py` records the compiler's sorts and
converts every description, listing those it could not (2026-12-18: 68 of
170). Run `npm run typecheck` and `describe/converted.test.ts` after it, and
commit only files that pass both. What the others wait on, from that list:

- **Kinds.** `count`, `loop`, `one.cell`, `peer.placed`, `sum.last`,
  `sum.sets` and `area` are built in `language/kinds.ts`. The rest of
  `describe/kinds.ts` needs builders, and the converter their `TAKES` and
  `BINDS` entries.
- **Loader rewrites** still to build: `library()` (the Latin library).
  `given: [value]` and `breaks` are `language/rewrites.ts`.
- **The converter:** a YAML anchor on a map; a parameter that states binders
  (`… where …`); `@` in `ways.*`'s `fits`; a definition parameter no call gave
  a sort; a `restMove`; `lines`/`more` naming no definition.
- **Reading badly:** files run about 1.5 times their YAML's lines, much of it a
  formula repeated between a kind's `marks`, `terms` and `when`; and `when`
  inside `say` inside `when` reads worse than `{if …: … | …}`. A name the
  compiler gives no one sort is written `name<never>("x")`, in a sentence too.
  The compiled modules must stay byte-identical.

**What the builders decided while converting (2026-12-18).**

- A definition's body is read by `game()`, so it may read itself, or a clue
  kind that reads it. A clue kind that reads itself is stated as a function of
  itself.
- A term of no known sort (`never`) stands wherever a term is wanted; the
  compiler checks it.
- A lambda's unread parameter is written with a leading underscore, which
  names no part of the binder.
- The tree a builder gives may differ from the loader's in one way, which the
  guard sets aside: a sum of its own member with and without its term.

**The lint.** A description file holds:

- imports from `src/language/` only;
- `const` bindings whose value is a language expression or an
  expression-bodied lambda, or an object of these that a placement spreads;
- one `export default game(...)`.

On a value of a language type, it fails any JavaScript operator (`===`, `<`,
`+`, `&&`, `!`), conditional, template literal without a language tag, or
statement. These all evaluate at build time. The typecheck already refuses
arithmetic on objects, but it accepts comparisons, `&&` and `?:`, which fold
to a constant without a sound. The rule needs the types, so it runs from a
TypeScript program: the program `npm run typecheck` builds, through a
language service plugin or a check that shares it. Task 4 measures what that
costs the gate. Each forbidden form is planted and seen to fail.

**Positions.**

- Shape and sort errors are the typecheck's, with its positions, all of
  them in one run.
- Each builder call records its call site (a stack frame, mapped through the
  module's source map) in a side map keyed by node identity. The tree stays
  clean data, and the JSON form drops the map.
- A `CompileError` carries its node, and the describe script prints the
  node's `file:line:col`.
- A run compiles each description, and each technique within it, on its
  own. It gathers the errors and fails at the end with all of them. A
  description with an error writes no module, and its old module is
  removed.
- `CompileError` moves to `src/describe/errors.ts`.

**The printer.** It writes a tree in the notation, with the notation's
precedence, so it parenthesizes only where precedence needs it. It produces
the provenance comments, `--expanded`, and a paper's figures. While the
parser lives, a round-trip check (parse what the printer wrote, and get the
same tree) holds the two together. The parser goes when nothing reads the
notation: a test that states a formula uses the builders.

**Narration and help.** A sentence is a tagged template, `say`, whose
references are the expressions they name. Plural forms and numerals are
builders (`plural(n, "square", "squares")`, `numeral(n)`). Help prose is a
template literal, and `{{controls}}` becomes a reference to a language
constant.

**The tree is plain data (`vision-authoring-platform`).**

- Its nodes are plain objects and arrays, with no function and no class
  instance.
- The root carries `language`, the version of the language module.
- A check compiles every description from `JSON.parse(JSON.stringify(tree))`
  and requires the same module.
- The compiler and the printer import nothing that runs only under Node,
  which `module-layering.ts` checks.
- Generated code carries a tree's text only through one escaping function,
  for comments and for strings. A planted name holding `*/`, a backtick and
  `${` compiles safely. A backtick or `*/` in a comment has ended a block
  here before.

**Cases and plants stay YAML.** Tools write them: `hint-scan` rewrites a
cases file's pins and keeps its comments through YAML's document model. They
are test data, not the game. `test-support-diet` withdraws its cases schema,
since that is the layer this change removes for descriptions.

**The migration.**

1. The compiler takes `Expr` trees where it took formula strings, and the
   loader parses. Compiled modules are byte-identical. The same for the
   clauses, which the compiled modules hold as the printer writes them.
2. `src/language/`: the types, the builders, `game()`, `define()`, `say`,
   the kinds.
3. The converter (YAML through the loader to TypeScript, kept until step 5),
   and the equality guard: for each description, the TypeScript's tree deep
   equals the loaded YAML's, and the compiled module is byte-identical.
   Mines and Loopy first, shown to the owner.
4. Every description, a family at a time: the Latin library, the fixtures,
   the skeletons, then the games.
5. Delete the YAML, the schema, the generated types, the loader and the
   converter. Point `scripts/describe.ts`, the dev server plugin and
   `research/` at the modules.
6. The lint, positions and gathered errors, provenance, `--expanded`, the
   plain-data properties.
7. The guides and specs.

## Risks / Trade-offs

- **Byte-identity may be the wrong bar somewhere.** A builder may build a
  tree that is better than the loader's but not equal to it, such as a
  binder the rewrite renamed. Such a case is recorded here, and its diff is
  read by its shape (`docs/method.md`), never accepted unread.
- **Reading a parameter name from a function's source** is unusual. It is
  exact under the lint's plain-identifier rule, and it runs only where a
  description is evaluated, never in the minified bundle. The alternative,
  writing each name twice, invites the two to drift.
- **The typecheck's cost.** About 170 description modules with deep generic
  builder types. Task 2 measures `npm run typecheck` before and after on
  Mines and Loopy. If it grows badly, the builder types are simplified
  before the bulk conversion.
- **The host-operator trap is silent by nature.** The lint is the only thing
  that catches it, so every form it forbids is planted and seen to fail
  before any description is converted.
- **Guides are large.** `docs/descriptions.md` is about 3.5k lines written
  around YAML keys. It is rewritten by its sections. A detail found stale is
  deleted, not carried across.
