## Why

The restructuring removed most of the games' hand-written code, and two checks
did not see what it left stale.

**Guides cite identifiers that no longer exist.** `scripts/checks/guide-paths.mjs`
resolves a guide's cited *file*, never a cited *name*. On 2026-12-15, 729
distinct backticked camelCase names appear in `docs/*.md`. 22 of them occur
nowhere in `src/`, `scripts/`, `vite-plugins/` or `research/`. Two of those are
`tsconfig.json` compiler options, so about 20 are stale:

| Guide | Stale names |
| --- | --- |
| `solver-and-generator.md` | `forcingPass` (cited as "Exemplar of a Search … in Undead's solver"), `islandTarget` |
| `engine-catalog.md` | `commonSpan`, `filledBy`, `isCommon`, `narrowCommon`, `regionForest` |
| `hints.md` | `borderStepEdge`, `givenClue`, `neverTouch`, `noteStrike` |
| `hints-candidates.md` | `markRuleOuts` |
| `hints-marks.md` | `legalDotsFor` |
| `input.md` | `fillChangesAnything` |
| `mechanics.md` | `takeNumber` |
| `rendering.md` | `trackOrder`, `turnedGrid` |
| `descriptions.md` | `arrowPath`, `whyNot` |
| `testing.md` | `dragType` |

The query that produced this is `design.md` § "The measure". `git log -S` ties
those sampled to the commits in which a game was "born from its description".
So the guides teach code that the reader cannot find.

**Exports that only tests use count as used.** `scripts/checks/unused-exports.mjs`
counts a test file's import as a use. Engine code that no production path
reaches therefore survives. The review found examples: `nakedSingle`,
`findRegionDuplicate` and `adaptiveMarkAllMove` (`src/engine/hint/candidate-hint.ts`),
`parseWireDesc` (`src/engine/mechanics/wires.ts`) and `encodeRegionWalls`
(`src/engine/game-id/wall-runs.ts`). The reviewer's heuristic put the total at
about 45, some of which are genuine test hooks.

## What Changes

- `guide-paths.mjs` (or a sibling check in the gate's fast prefix) also
  resolves every backticked identifier-shaped name in `docs/`, `README.md` and
  `AGENTS.md` against the tracked tree. A name that is an example, or that
  belongs to a third-party tool, is in a ledger with its reason. The ledger is
  asserted exactly equal to what does not resolve, and the check is floored on
  what it read.
- The stale names are fixed by the README's rule: a stale detail is deleted,
  and a stale rule, decision or reason is corrected to name what carries it
  now.
- `unused-exports.mjs` also reports an export whose every importer is a test
  file. Real test hooks are kept in a ledger with their reasons, asserted equal
  like the existing one. The production-dead exports are deleted, together with
  the tests that only exercised them, or are moved into `src/engine/testing/`
  where they are test support.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `repo-layout`: a name a guide cites resolves in the tree.
- `build-pipeline`: the unused-export check counts only a non-test importer as
  a use.

## Impact

`scripts/checks/guide-paths.mjs` (or a new sibling) and `scripts/gate.sh`'s
fast prefix, `scripts/checks/unused-exports.mjs`, the guides under `docs/`,
and the engine modules whose test-only exports go. No player-visible change.
