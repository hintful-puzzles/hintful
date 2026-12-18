## Why

A game is easy to write and hard to debug. When one misbehaves, the developer
goes from its YAML through the loader's rewrites, the compiler, the generated
module, the runtime and the engine, and little on that way points back to the
line of YAML that caused what they see.

A rewrite of the descriptions in TypeScript was tried for this and not taken
(owner, 2026-12-18; `archive/2026-12-18-descriptions-in-typescript`
design.md § "Outcome"). A description stays YAML, and the faults are fixed
where they are. The route is `clean-after-the-restructuring`, stage 4.

As of 2026-12-18:

- **Size.** 170 descriptions, 38,374 lines, compile to 243,057 lines under
  `src/generated/`.
- **Comments in the generated code.** A technique's comment states only its
  growth. Nothing names the formula a block compiles, or the file and line it
  came from.
- **Loader rewrites are invisible.** `describe/load.ts` rewrites a description
  in memory before compiling it (`withKinds`, `withGivens`, `withBreaks`,
  `withPhrases`), and the result cannot be seen.
- **Errors have no line.** A schema error keeps only the deepest error, as a
  JSON pointer. A formula error adds the pointer and the parser's message. A
  `CompileError` names a technique or a key at best.
- **One error per run.** `scripts/describe.ts` loads every file in one `map`,
  so the first that fails to load stops the run, and compiling stops at a
  file's first error.

## What Changes

- **Errors carry `file:line:col`**, with the column inside the formula for a
  formula error.
- **A run reports every description's errors**, and within a description every
  technique's.
- **Generated code names its source**: before each technique, rule and
  definition, a comment with the file, the line and the formula as written.
- **`npm run describe -- --expanded <game>`** prints a description as the
  compiler receives it, after the loader's rewrites.
- **`CompileError` and `DescriptionError` move to `describe/errors.ts`**, with
  the position they carry.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: two added requirements, on a description error's position
  and on a compiled module's provenance.

## Impact

`src/describe/`, `scripts/describe.ts`, `vite-plugins/describe.ts`, the
committed compiled samples and `docs/descriptions.md`. No player-visible
behavior changes.
