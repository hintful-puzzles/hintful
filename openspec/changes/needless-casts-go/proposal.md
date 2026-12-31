## Why

Route: `types-carry-what-is-known`, step 1.

A cast that says what the compiler knows is not harmless: it goes on compiling
when the type under it changes, so it hides the next defect. Measured
2026-12-31, not counting `src/generated/`:

- 151 in production and 118 in tests are assignable both ways. Removing them
  all in memory gave 61 errors in 21 files, so about 200 can go. `src/engine/fill/`
  has 94 of the production ones, many `as ClueKind`, which is `string`.
- An optional chain on what is never absent reads as a doubt nobody has.
  `game.input?.`, `game.hint?.`, `game.menu?.` and `game.paramConfig?.` are on
  required members of `Game`. 399 went in memory with no error, 100 of them in
  production.

## What Changes

- A check counts the casts of each kind in production, and refuses more than a
  ceiling it states. The ceilings only fall.
- The needless casts go, save those the compiler asks for.
- The optional chains on a value that cannot be absent go.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`scripts/checks/`, `scripts/gate.sh`, `docs/testing.md`, and about 100 files of
`src/`, a line or two each.
