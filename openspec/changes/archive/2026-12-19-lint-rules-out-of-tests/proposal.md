## Why

Many of our rules about the shape of our own source are written as vitest
files. A test of that kind reads `.ts` files as text, through an
`import.meta.glob` with `?raw`, or walks them with the TypeScript compiler API,
and then asserts on their syntax. Examples:

- `src/no-module-mocks.test.ts` bans `vi.mock`.
- `src/guards/cursor-vocabulary.test.ts` holds one spelling of the keyboard
  cursor.
- `src/guards/coord-conversion.test.ts` stops a pixel-to-cell conversion from
  being derived again.
- `src/guards/retry-bound.test.ts` bounds a loop that draws randomness.
- `src/describe/hint-retired-phrases.test.ts`, `src/dialog-dismissal.test.ts`
  and `src/guards/contract-surface.test.ts`.

Counts on 2026-12-15, taken with `git grep -l` over `*.test.ts`:

| What the test file does | Files |
| --- | --- |
| Uses a `?raw` glob | 37 |
| Imports `typescript` | 26 |
| Imports `src/engine/testing/syntax.ts` | 25 |
| Any of the three | 40 (18 under `src/guards/`, 8 at `src/`, 5 in `src/describe/`, the rest scattered) |

Writing these rules as tests costs in three ways:

- **They are not seen in the editor.** A rule is broken while writing, and the
  break shows up only when the gate runs.
- **The gate needs machinery to run them first.**
  - `scripts/checks/source-scans.ts` derives which files are scans, using
    `reach.ts`'s import walk.
  - `scripts/gate.sh` runs them as a vitest pass of their own and checks that
    the two passes partition the suite.
  - Three `build-pipeline` requirements state this machinery.
- **Not every one of the 40 is a lint rule.**
  - Some read source to check data: `help-coverage` compares the catalog with
    the descriptions, and `spellings` compiles two statements and compares the
    analyses. Those are behavioral, and they stay tests.
  - Biome's `noExcessiveCognitiveComplexity` is set to 130, against Biome's
    default of 15. The linter we have is barely used, while the rules we write
    live elsewhere.

## What Changes

- **Classify each of the 40 files** as one of:
  - **lint**: a pattern over one file's syntax;
  - **cross-file lint**: a rule about the tree that is still about syntax, such
    as one spelling across all files;
  - **behavioral**: it builds, compiles or deals something.
- **lint rules become Biome GritQL plugins** in `biome.json`'s `plugins`, so
  the editor's Biome extension shows them as you type. This is subject to the
  pinned Biome version (2.4.12) supporting what each rule needs; design.md says
  what to check.
- **Cross-file lint rules become one node runner**, `scripts/checks/source-rules.ts`,
  in the gate's fast prefix. The rules are declared in a table, and the runner
  reports per rule what it read.
- **Behavioral files stay tests** and run in the main pass.
- **The scan pass goes**: its vitest pass, `source-scans.ts`, the partition
  check, and the three requirements that state them.
- **Every moved rule is seen failing** on a planted defect before its test file
  is deleted.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: the source-scan pass and its derivation are removed, and a
  rule about the shape of our own source is a lint rule.

## Impact

`biome.json` and a new `lint/` directory of `.grit` files (or wherever Biome
resolves plugins), `scripts/checks/source-rules.ts`, `scripts/gate.sh`,
`scripts/checks/source-scans.ts`, `vitest.config.ts` (`GATE_TEST_PASS`),
`src/engine/testing/syntax.ts` if nothing is left to use it, the 40 test files,
and `docs/testing.md`. No player-visible change.
