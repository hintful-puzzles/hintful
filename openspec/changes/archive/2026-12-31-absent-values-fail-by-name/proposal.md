## Why

Route: `types-carry-what-is-known`, step 6.

A cast that only takes off `null` or `undefined` is a `!` that no lint sees, and
production has 269 of them (2026-12-31) beside 16 that are written `!`. Where
the belief is wrong, the `undefined` goes on, and the error a player reports is
in another file.

- 83 are in `src/engine/fill/`, 58 in `src/engine/position/`, about 80 in
  `src/describe/`.
- Many ask a `Map` for a key just put in it, or take from a stack just found not
  to be empty.
- Some are a mode reading its own key off a `play` typed as if it might be
  missing: `play.claims as ClueKind` in `claims/drag.ts`,
  `module.probed?.opens as number` in `game-hooks.ts`.

## What Changes

- Where the type can know, it does: a mode or a feature is built with its own
  key present, since its claim on the board is that key.
- Where only the code can know, a small function returns the value or throws
  saying what was missing.
- Where the loop can be written so that the question does not come up, it is.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/`, `src/describe/`, `docs/engine-catalog.md`.
