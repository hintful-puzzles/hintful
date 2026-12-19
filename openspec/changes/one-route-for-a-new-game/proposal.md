## Why

Route: `ready-the-engine-for-next-games`, at any point.

All 67 games are their description alone (`src/games` holds one `.ts` file,
the registry; 2026-12-19), and doctrine says a new game of a kind the engine
carries is written so (`docs/doctrine.md`, "A game not yet moved is not a
second way"). Yet the route for a new game still starts with hand-written
TypeScript:

- `docs/new-game.md` step 3 scaffolds with `scripts/new-game.sh` from
  `src/skeleton/` (2,304 non-test lines), and its kind table sends "cells
  marked by state" and "edges and loops" games to the `grid` and `edges`
  skeletons. The Slitherlink variant in `next-games` is such a game.
- `docs/hints.md` and `docs/solver-and-generator.md` § "What every game does"
  walk through a game's own `solver.ts`, `generator.ts` and `hint.ts`;
  `solver-and-generator.md` says a hand-written game "copies `signpost/`",
  which is three YAML files now.
- Two engine exports are used only by the skeletons and tests:
  `solvableAtExactlyTier` (`engine/contract/difficulty.ts`) and `entryMistakes`
  (`engine/hint/entry-mistakes.ts`). `engine/fill/deal/accept.ts` keeps its own
  statement of the rule the first one states.

**Decision (owner, 2026-12-19): the skeletons and `scripts/new-game.sh` are
retired**, since they are not needed. A kind of game the engine cannot carry
gains an engine capability and a fixture, never game code.

## What Changes

- **BREAKING (for contributors, not players)**: `src/skeleton/`,
  `scripts/new-game.sh` and `scripts/new-game-register.ts` are deleted, with
  what reads them (`help-coverage.test.ts`'s skeleton pages,
  `unused-exports.mjs`'s skeleton entry, `soundness.ts`'s skeleton case).
- `docs/new-game.md`, `docs/hints.md` and `docs/solver-and-generator.md` give
  one route: write the description, compile, run the first verdict. Their
  per-file steps for a hand-written game go.
- `solvableAtExactlyTier` folds into `accept.ts`, or goes; `entryMistakes` goes
  if nothing else reads it.
- What the skeletons' tests covered of the engine is covered by a fixture
  under `src/engine/testing/fixtures/`, or shown covered already.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `repo-layout`: the scaffolding requirement is removed.
- `described-ladder` and `build-pipeline`: the scenarios that start from a
  skeleton are rewritten for a game written as a description (deltas written
  with the work).

## Impact

`src/skeleton/`, `scripts/new-game*.{sh,ts}`, the guards and checks named
above, `src/engine/contract/difficulty.ts`, `src/engine/hint/entry-mistakes.ts`,
`src/engine/fill/deal/accept.ts`, and three guides.
