## Why

The architecture review of 2026-12-15 (route: `clean-after-the-restructuring`)
found the cognitive-complexity ceiling in `biome.json` at 130, against
Biome's default of 15. It was set at 150 on 2026-08-01 and lowered once, to
130 on 2026-09-12, and has not moved since. A ceiling that only stops the
worst function does not hold the tree's shape. The functions just under it
show this: they sit at the ceiling, not spread below it.

Measured 2026-12-15 with Biome 2.4.12, over the tracked non-test `.ts`
files of `src/`, `scripts/` and `vite-plugins/`:

| Cognitive complexity | Functions |
| --- | --- |
| over 25 | 374 |
| over 40 | 173 |
| over 60 | 81 |
| over 80 | 46 |
| over 100 | 24 |
| over 120 | 15 |

The top of the list:

- **At 130:** `engine/position/path-draw.ts:232`,
  `engine/hint/described-firing-hint.ts:611` (`stepsAt`, nested in
  `describedFiringHint`), and `describe/fill/play.ts:310`.
- **At 129:** `engine/generate/divvy.ts:61`,
  `describe/compile-technique.ts:630`, and `describe/compile-expr.ts:754`
  (the `walk` closure).
- **At 128:** `describe/compile-expr.ts:2902`, which is `call()`.

By directory, `engine/fill` holds 129 of the 374, `engine/position` 49, and
`engine/solve`, `engine/hint` and `engine/testing` about 20 each.

Function length and parameter count are not held at all:

- 169 functions run over 100 lines, 59 over 200 and 13 over 400; the
  longest Biome counts is 857 lines (`noExcessiveLinesPerFunction`).
- 98 functions take more than 6 parameters, and one takes 18
  (`describe/compile-position-hint.ts:768`) (`useMaxParams`).

## What Changes

- **The ceiling descends in steps to 25:** 130 → 100 → 80 → 60 → 40 → 25.
  Each step is one commit that lowers `maxAllowedComplexity` to the step's
  value, once every function above it has been split or carries an
  inherent-shape suppression.
- **The ratchet rule binds every change in the route.** A commit that
  lowers the highest score in the tree lowers the ceiling to that score
  in the same commit. No commit raises the ceiling.
- **The two Biome rules it lacks are added as ratchets**, each starting at
  the tree's current maximum and stepping down with the ceiling:
  `noExcessiveLinesPerFunction` (target 80 lines, new code 40) and `useMaxParams`
  (target 6).
- **The functions above the next step are split in an order**
  (design.md). The ones that another change of the route restructures are
  left to that change.
- **No list of offenders is committed.** The ceiling in `biome.json` is the
  progress figure. `npm run metrics` lists the offenders on demand, and a
  committed list would be a census that goes stale.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `build-pipeline`: the complexity ceiling requirement states the target
  and the ratchet, and the two new rules.

## Impact

- `biome.json`.
- Functions across `src/engine/`, `src/describe/`, `scripts/` and
  `vite-plugins/`.
- `docs/testing.md` § "Metrics and instruments" (the ratchet paragraph).

No player-visible behavior changes.
