## Context

This is one of the changes on the route `clean-after-the-restructuring`.

- **Owner of the complexity limit.** `ratchet-cognitive-complexity` owns Biome's
  `noExcessiveCognitiveComplexity` limit, so this change leaves it alone.
- **The route's ratchet rule.** A change that shrinks a function lowers
  `maxAllowedComplexity` in `biome.json` to the new maximum, in the same commit.

## Goals / Non-Goals

**Goals**
- A rule about the shape of our own source is reported where it is written: in
  the editor, through Biome.
- The gate loses the scan pass and its partition machinery.

**Non-Goals**
- Changing what any rule enforces. Each moved rule fails on the same defects as
  before.
- Moving behavioral guards. A test that deals, compiles or draws stays a test.

## Decisions

### What Biome can carry

Biome 2.x accepts linter plugins written in GritQL. `biome.json` lists `.grit`
files under `plugins`, and a plugin reports with `register_diagnostic`.

Probed 2026-12-18 with `no-module-mocks`. The pin is now 2.6.11: 2.4.12 takes a
plugin only as a path, so it could not scope a rule to test files or to game
sources.

- A plugin entry takes `includes` globs, `!` negation included.
- `// biome-ignore lint/plugin/<file name>: reason` suppresses one plugin.
- A plugin sees one file, and GritQL reads neither the path nor an import's
  resolution. A rule that needs either goes to the runner.
- A code snippet misses a call with type arguments (`vi.hoisted<T>()`); a node
  pattern, `JsCallExpression(callee = `vi.$method`)`, matches it. Plant every
  spelling the old test listed.
- 2.6 also formats and lints YAML, Markdown and SVG by default. `biome.json`
  excludes them: those files have their own checks, and taking them on is a
  separate decision.

### What counts as each kind

| Kind | The test | Example | Goes to |
| --- | --- | --- | --- |
| lint | Its assertion can be stated per file, as a syntax pattern with no outside data | `vi.mock`, a `Math.random` loop without a bound | a `.grit` plugin |
| cross-file lint | It needs a set across files or a resolved import, but no execution | one cursor vocabulary; a capability with no consumer | `scripts/checks/source-rules.ts` |
| behavioral | It imports engine code and runs it | `spellings` | stays a test |

### Where each file goes

Classified 2026-12-18, by part where a file holds two kinds. "Behavioral" also
covers a test that reads data (help pages, descriptions, schema) or reads
source only to derive the population it then deals: it asserts no syntax.

`src/games/` holds almost no hand-written source, and Biome skips the
gitignored `src/generated/`, so a per-file rule that reads compiled modules
goes to the runner.

| File (under `src/`), or the part of it | Kind | Goes to |
| --- | --- | --- |
| `no-module-mocks` | lint | done |
| `guards/note-vocabulary` | lint | done, `one-notes-spelling.grit` |
| `test-selection` | lint | done, `no-fs-in-tests.grit`, `literal-glob.grit` |
| `engine/midend/completion-status`, the scan | lint | done, `no-game-completion-words.grit` |
| `guards/cursor-vocabulary`, the retired spellings | lint | done, `one-cursor-spelling.grit` |
| `engine/color/palette-source`, combinators and `HINT_RING` | lint | done, `no-game-color-mixing.grit`, `no-game-hint-ring.grit` |
| `engine/game-id/decimal`, the restatements | per file, reads compiled modules | runner |
| `guards/coord-conversion` | per file, reads compiled modules, ledger | runner |
| `guards/tier-constants` | per file, compares two captures | runner (GritQL cannot) |
| `dialog-dismissal` | per tag within a template, ledger | runner |
| `guards/compiled-ladder` | cross-file (import-bound cast) | runner |
| `guards/retry-bound` | cross-file; its planted cases become the check's own | runner |
| `guards/params-refusal` | cross-file (follows constants and calls) | runner |
| `engine/contract/desc-error`, the sentences | cross-file | runner; the verdict tests stay |
| `color-scheme-default` | cross-file | runner |
| `guards/emittable-keys`, "no game privately restates" | cross-file | runner; the key tests need the registry and stay |
| `asset-integrity`, URL references and control characters | cross-file | runner; icons and canonical URLs stay |
| `gate-scope`, the skipped roots' readers | cross-file | runner if it can take the whole file, else stays |
| `engine/color/palette-source`, the rest; `palette-departures` | type checker or color values | stays a test |
| `engine/contract/hint-refusal` | reads compiled words through the engine | behavioral |
| `guards/contract-surface`, `mistake-overlay-coverage`, `untiered-load`, `ladder-skip`, `ladder-continuity`, `stale-reads`, `play-out`, `variations`, `capability-fixtures`, `help-coverage` | the population comes from the registry or compiled modules | behavioral |
| `describe/compile`, `compile-position`, `errors`, `plants`, `spellings`, `hint-retired-phrases` | compiles, or reads wording | behavioral |
| `help-command-links`, `project-identity`, `skeleton/registrable`, `engine/testing/syntax`, `vite-plugins/glob-cache` | runs the code, or reads data | behavioral |

`guards/contract-surface`, `project-identity` (the Sentry assertions) and
`mistake-overlay-coverage` still assert some syntax beside what they run. The
spec delta's "A test SHALL NOT read source as text to assert its syntax" has to
allow for that, or those parts move: settle it in 3.3.

### The runner

`source-rules.ts` keeps a table, `{ id, reads, check }`.
- It prints, per rule, how many files and matches it read.
- It is floored the way `guide-paths.mjs` is: below the floor the reading is
  broken, not the tree clean.
- It runs in the gate's fast prefix, ahead of the documentation-only shortcut.

One runner keeps the cost of a new rule at one table entry.

### Seen failing before deleted

For each moved rule:
1. Plant the defect its test caught.
2. See the new rule report it, in the editor or the runner.
3. Remove the plant.
4. Delete the test file.

Commits batch by rule kind.

### `syntax.ts`

`src/engine/testing/syntax.ts` is deleted if no behavioral test still uses it.
Otherwise it stays, with only the helpers still used.

## Risks / Trade-offs

**Rules move to a less familiar language.** GritQL is less familiar than a
TypeScript test.
- Mitigation: each `.grit` file opens with a comment stating the rule and its
  reason.
- `docs/testing.md` gets a section on where a rule about source shape goes.

**CI must still fail on a plugin rule.** `biome ci .` already runs in the gate,
so a plugin rule fails CI the same way.
- To confirm, plant a defect and see `npm run gate` fail locally.
