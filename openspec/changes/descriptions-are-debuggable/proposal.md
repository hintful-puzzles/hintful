## Why

The architecture review of 2026-12-15 (route: `clean-after-the-restructuring`)
found that a game is now hard to debug, though easy to write. When a game
misbehaves, the developer goes from its YAML through the loader's
rewrites, the compiler, the generated module, the runtime and the engine.
Little on that way points back to the line of YAML that caused what they
see.

Measured 2026-12-15:

- **Size.** 23,424 lines of `*.description.yaml` compile to 243,036 lines
  under `src/generated/`. `path.description.yaml` (518 lines) becomes
  `path.compiled.ts`, which is 18,300 lines, 326 of them longer than 160
  characters.
- **Generated names.** These are good where they come from the
  description. A technique compiles to a function named by its id
  (`forced`), and a binder keeps its name (`v_c`, `v_t`). Everything else
  is a counter: `_h42`, `_a38`, `G22:`.
- **Comments in the generated code.** Each technique's comment states only
  its growth ("Its dearest read grows with the board as n"). Nothing names
  the formula a block compiles, or the YAML file and line it came from.
- **Loader rewrites are invisible.** `src/describe/load.ts` rewrites the
  file in memory before compiling: `withKinds`, `withGivens`, `withBreaks`
  and `withPhrases`. A technique placed as a kind of rule, or a break moved
  into `define`, cannot be seen as the compiler sees it.
- **Errors have no position.**
  - A schema error keeps only the deepest error, as a JSON pointer
    (`load.ts` `valid`: `x.yaml: /techniques/0/conclude must be string`).
  - A formula `SyntaxError` gives an offset within the formula string.
  - The 1,084 `throw new CompileError` sites give a logical prefix
    (`play gestures X: no move Y`) and no YAML line.
- **One error per run.** `scripts/describe.ts` loads every file in one
  `map` (line 44). The first file that fails to load stops the run, and
  the first compile error in a file is the only one reported. Only
  `lint.ts` gathers all its findings.
- **`CompileError` has no home of its own.** It is declared in
  `compile-sorts.ts:202`, the module for formula sorts.

## What Changes

- **Errors carry their position.** The loader parses with
  `YAML.parseDocument` and keeps a map from each node's path to its range.
  Every `DescriptionError` and `CompileError` carries the path it is
  about. The describe script prints `file:line:col` for it, and adds the
  column within the formula for a formula error.
- **A run reports every description's errors.** Each file is loaded and
  compiled on its own, and within a file each technique is compiled on its
  own. A failure is gathered, not thrown past the others, and the run
  fails at the end with all of them.
- **Generated code names its source.** Before each technique, each clause
  of `violations`, and each `define`, the generated code carries a comment
  with the description file and line and the formula's text, as the YAML
  states it.
- **`npm run describe -- --expanded <game>`** prints the description as
  the compiler receives it, after the loader's rewrites, as YAML.
- **`CompileError` and `DescriptionError` move to
  `src/describe/errors.ts`**, with the position they carry.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: two added requirements. A description error names its
  file, line and column, and every error of a run is reported. A compiled
  module names the description line of each block.

## Impact

- `src/describe/load.ts`, `compile*.ts`, the new `errors.ts`, and
  `scripts/describe.ts`.
- `vite-plugins/describe.ts`, which prints the same errors in the dev
  server.
- The committed compiled samples (`build-pipeline` "A compiler change shows
  in a diff") are written again with the comments.
- `docs/descriptions.md`, which gets a section on reading a failure.

No player-visible behavior changes. The generated modules grow by their
comments, and size is not a constraint (AGENTS.md "Code").
