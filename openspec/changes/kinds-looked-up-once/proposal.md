## Why

Route: `types-carry-the-rest`, step 3.

Four tables in `src/engine/position/` hold a description's kinds by their key,
and each looks one up and then casts it (2026-12-31): `STARTS` (`starts.ts`) and
`GESTURES` (`gestures/registry.ts`) through `unknown`, `DRAWINGS`
(`drawings/registry.ts`) and `PLANNERS` (`planners/registry.ts`) to a kind of
`never`. `src/engine/fill/` has its modes in a list asked in turn, which needs
no cast since `claims` became a type guard.

## What Changes

- One way to hold kinds by key and look one up, typed so that the entry found is
  the one for the value it is given. If a cast is needed at all, there is one.
- The four tables use it, or take the list of guards that `fill` has, whichever
  reads better.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none)

## Impact

`src/engine/position/`, and `src/engine/contract/` if the helper is shared.
