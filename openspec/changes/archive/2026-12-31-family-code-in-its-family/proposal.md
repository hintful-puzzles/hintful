## Why

Route: `capabilities-own-their-code`, step 4.

The shared layers beneath the two families hold a good deal of one family's
own code, written when many games called it. Measured 2026-12-31:

- **`hint/`**: of its 30 modules, 18 (7,070 lines) serve only fill and 5
  (1,430) only `position`, by a reviewer's trace of what imports each.
  `candidate-hint.ts`, `candidate-walk.ts` and `candidate-plan.ts` import the
  type `FillMove` upward, from `fill/notes.ts`.
- **`describedFiringHint`** has one caller that ships, `fill/hint.ts`, which
  never supplies 4 of its 40 options (`plan`, `highlights`, `termKinds`,
  `journey`; counted with the type checker) and passes an empty `say`.
- **`describedEdgeHint`** has one caller, `fill/spans/hint.ts`. A reviewer found
  9 of its 22 options never supplied, by name and not by the compiler.
- Eleven type-only imports go up a layer. `generate/` reads `GridSpace` from
  `solve/`, though a space is the board's vocabulary.

## What Changes

- The options no caller supplies go, with the branches behind them.
- A module in one family's vocabulary moves into that family; one that speaks
  only the engine's stays below, with one user or many
  (`docs/engine-catalog.md` § "Sharing a helper").
- Types that sit too high move down.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-ladder`: a technique's sentence has no words a game supplies.
- `engine-hints`: the length lint's wording follows.
- `engine-candidate-hints`: a plan is given its reach, with no default.
- `engine-notes`: a hint is given each cell's full note set, with no encoding.

## Impact

`src/engine/hint/`, `src/engine/mechanics/`, `src/engine/solve/`,
`src/engine/fill/`, `src/engine/position/`, their tests, and
`docs/engine-catalog.md`.
