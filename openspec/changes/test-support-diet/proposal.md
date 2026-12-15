## Why

`src/engine/testing/` holds about 10.8k lines of test support behind 494 test
files. Most of it pays its way: the dealt-board cache and the behavioral probes
are what make cross-game guards possible over 67 games. The 2026-12-15 review
found four places where it is heavier than its job. All figures below are from
2026-12-15.

**A hand-written YAML validator.**
- `parseGameCases` in `src/engine/testing/game-cases.ts` (lines 325–840 of a
  1,349-line file) checks all 67 `*.cases.yaml` files key by key.
- Descriptions are already validated against a JSON Schema with `ajv`
  (`src/describe/load.ts`), and their types are generated from that schema
  (`src/describe/schema-types.ts`).
- The cases files get neither: no editor completion, and a second validator
  to maintain.

**About 870 KB of draw snapshots that no one reads.**

| Snapshot | Size |
| --- | --- |
| `src/engine/position/__snapshots__/tubes-draw.test.ts.snap` | 470 KB, about 30k lines |
| `discs-draw.test.ts.snap` | 285 KB |
| `cards-draw.test.ts.snap` | 114 KB |

- Their own headers say why they exist: each frame was "held op for op to the
  hand-written" Ball Sort, Pegs or Numgame until that game's code was deleted.
- That parity job is done. What is left is a pin. Any change to the drawing
  rewrites tens of thousands of lines, and a reviewer re-baselines them with
  `vitest -u` unread.
- The `testing` spec requires such a snapshot: "A render test pairs a snapshot
  with targeted assertions".
- The guard snapshots are a different case:
  - `capability-surface` (67 KB) was built as the migration's net for silent
    capability loss.
  - `note-taking-cell-render` (61 KB) records repaint frames.
  - `params-stability` (41 KB) keeps a promise to players.

**Helpers redefined per file.**
- A local `dealt` is defined in 62 test files, and a local `play` in 23.
- `src/engine/testing/dealt.ts` already exists.
- Some local definitions differ in shape. The count is from
  `git grep -lE '^(async )?function dealt\(|const dealt = '`.

**Production code importing test support.**
- `src/describe/lint.ts`, which the description compiler runs, imports
  `src/engine/testing/hint-reference.ts`.
- `src/puzzle/mark-collisions.ts`, `neighbor-contrast.ts` and
  `scheme-palettes.ts` import `src/engine/testing/` too.

**Test docstrings that tell history** ("Twice that failed…", "first recorded
op for op equal to…"). Under `AGENTS.md` § "Code", a comment says what the
code cannot.

## What Changes

- A JSON Schema for `*.cases.yaml`, next to the description schema.
  - Each cases file names it in a `yaml-language-server` line.
  - `parseGameCases` validates with `ajv` and maps each error back to its YAML
    line, so failures still name `file:line`.
  - The types come from the schema, as the description's do.
- The three position draw snapshots are replaced by targeted assertions on
  what each frame must show, plus one small golden frame per capability and
  scheme.
- The guard snapshots are judged one by one:
  - `params-stability` stays, because it is a compatibility promise.
  - `capability-surface` and `note-taking-cell-render` are kept, shrunk or
    replaced, each with its reason recorded in design.md.
- The `testing` requirement on render snapshots is restated: targeted
  assertions carry the guarantee, and a whole-record snapshot is small.
- Local `dealt` and `play` helpers fold into `src/engine/testing/`, where their
  shapes agree.
- What production code takes from `testing/` moves to a production module, or
  the importing check moves to a dev-only place.
- History is trimmed from test docstrings.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `testing`: a render test's guarantee is in targeted assertions, and a
  whole-record snapshot is kept small.

## Impact

Affected files:
- `src/engine/testing/game-cases.ts`
- a new `cases.schema.json`
- the 67 `*.cases.yaml` headers
- `src/engine/position/{tubes,discs,cards}-draw.test.ts` and their snapshots
- three guard tests
- test files with local helpers
- `src/describe/lint.ts`
- `src/puzzle/{mark-collisions,neighbor-contrast,scheme-palettes}.ts`
- `docs/testing.md`

No player-visible change.
