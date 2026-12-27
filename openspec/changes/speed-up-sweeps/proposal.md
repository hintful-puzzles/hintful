## Why

The owner (2026-12-27), waiting on Pair Down's checks: "Is it really just the machine load?
Because I think these things should be faster." It was not: most of a run is loading and
listing the collection, not testing it.

## What Changes

- What a run of the cross-game guards spends before its first assertion is measured by part,
  and cut.
- The hint sweeps (`npm run test:hint-sweeps`) and a game's verdict (`npm run game`) are each
  held to a time a session can wait for, on a quiet machine.

## Impact

`vitest.config.ts`, the guards' shared helpers, `scripts/game.ts`, `scripts/hint-sweeps.ts`,
`docs/testing.md`. No test
is dropped without what it would catch being named.
