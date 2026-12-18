> **Not taken** (owner, 2026-12-18): design.md § "Outcome". Its successor is
> `descriptions-are-debuggable`.

## Why

The architecture review of 2026-12-15 (route: `clean-after-the-restructuring`)
found that a game is easy to write but hard to debug. A description is written
in three languages, and no tool sees across them:

- **YAML for the structure.** It is validated against
  `src/describe/description.schema.json` (7,702 lines), and the types the
  compiler reads are generated from that schema by `schema-types.ts`.
- **The formula notation in strings**, such as
  `"count(d in adj8(at) where value(d) = 1) = v"`, parsed by `expr.ts`.
- **A narration notation in strings**, such as
  `"{outline c: the {shown c: outlined}} has no mine around it"`, parsed by
  the compiler.

A name inside a formula or a sentence is text. Go-to-definition, rename and
`npm run refs` cannot follow it, and a typo in it is found by the compiler, not
the editor.

The review's other figures, measured 2026-12-15 (they came from
`descriptions-are-debuggable`, which this change absorbs):

- 38,374 lines in 170 `*.description.yaml` files compile to 243,045 lines
  under `src/generated/` (re-measured 2026-12-18), with no comment naming the YAML line a block came from.
- A schema error keeps only the deepest error, as a JSON pointer. A formula
  error gives an offset within its string. The compiler's errors give no
  position.
- `src/describe/load.ts` rewrites a description before compiling it
  (`withKinds`, `withGivens`, `withBreaks`, `withPhrases`), and the rewritten
  form cannot be seen.
- One run of `npm run describe` stops at the first description that fails.

**The owner's decision (2026-12-15).** A description becomes a TypeScript
module that builds one tree with the language's builders, formulas and
narration included. Half TypeScript and half notation is rejected. This
supersedes the owner's direction of 2026-10-29, "JSON or YAML with a strong
schema"
(`archive/2026-10-29-investigate-a-language-for-puzzle-games/language.md`
§ "The notation is for exploration"). It also settles the question that
direction left open: formulas are a tree.

A description stays declarative. `docs/doctrine.md` § "Where the engine is
heading: a game is its description" says the language "does not grow into a
programming language", and a lint holds that.

The change also gives the tree the properties that keep
`vision-authoring-platform` open. Each is useful now as well (that change's
design.md § "Decisions").

## What Changes

- **A language module, `src/language/`.** It holds the tree's types (the
  whole description, the formulas as `Expr`, the narration) and the builders
  that make them. It imports nothing else from the tree, and a description
  imports only it.
- **`<id>.description.ts`**: imports, then one `export default game({...})`.
  - A formula is built by calls, for example
    `adj8(c).count((d) => value(d).eq(1))`. Each lambda is called once, at
    build time, with a symbolic argument, so the result is a tree that the
    compiler, the evaluator and the z3 checker all read.
  - Named definitions stay named, as `define({...})`.
  - Kinds of rule (`count.both` and the others) become functions of the
    language library. The loader's rewrites go.
  - Narration becomes tagged templates whose references are real
    expressions.
- **A lint keeps a description declarative.** It is type-aware. It allows
  only imports, constants bound to the language's expressions or to
  expression-bodied lambdas, and one default export. It forbids any
  JavaScript operator, conditional or control flow applied to a language
  value, since `i !== o` would quietly fold to `true` at build time.
- **Every error has a position, and a run reports all of them.** The
  typecheck reports shape and sort errors. Each builder call records its
  call site, so a compile error names `file:line:col`, and one run gathers
  every description's errors.
- **Generated code names its source.** Each block's comment names the line
  of the description and prints the formula in the notation. A printer
  writes the notation from the tree, and
  `npm run describe -- --expanded <game>` prints a description with its kinds
  expanded.
- **The tree is plain data.**
  - It holds no function, and it carries the language's version.
  - Every description compiles the same after a JSON round trip.
  - The compiler and the printer import nothing that runs only under Node.
  - Generated code escapes any text it takes from the tree.
- **Removed**: the `*.description.yaml` files, `description.schema.json`,
  the generated schema types, the loader and its rewrites, and the formula
  parser once nothing reads the notation. Also the `ajv` and
  `json-schema-to-typescript` dependencies, if nothing else uses them.
- **Migration with an exact guard.** A one-off converter writes each
  description as TypeScript. For every description, the tree the TypeScript
  builds must equal the tree the YAML loads after its rewrites, and every
  compiled module must be byte-identical. The converter is deleted
  afterwards.
- **Unchanged**:
  - `*.cases.yaml` and `*.plants.yaml` (design.md says why).
  - The code generation: the page's CSP forbids `eval`, and an interpreter
    is too slow for the solvers.
  - Everything a player sees or holds.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: the requirements on what a description is and what
  `npm run describe` generates and reports are modified. Added: errors with
  their positions, a compiled module's provenance, and the tree as plain
  data.
- `described-fill-game`: the description's shape is stated once, as the
  language module's types.
- Game specs and `help-pages` that name `<id>.description.yaml` are
  re-pointed when the files are renamed.

## Impact

- New: `src/language/`. Rewritten: `src/describe/` (the loader and the parser
  go; the compiler reads trees). Converted: every description under
  `src/games/`, `src/engine/testing/fixtures/`, `src/engine/solve/` and
  `src/skeleton/`.
- `scripts/describe.ts`, `vite-plugins/describe.ts`, `research/` (which
  imports descriptions instead of loading them), `module-layering`, and the
  lint.
- `docs/descriptions.md`, `docs/new-game.md`, `docs/help-pages.md`,
  `docs/doctrine.md`, and every guide that names a description file.
- `descriptions-are-debuggable` is deleted unstarted: this change holds what
  remains of it.

No player-visible behavior changes.
