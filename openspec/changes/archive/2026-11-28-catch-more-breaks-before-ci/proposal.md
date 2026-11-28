## Why

The owner asked on 2026-11-28 whether the tests are still split well between
the commit, the push and CI, with iteration speed as the measure. A review
that day found no failed run among the 387 finished CI runs of the latest 400,
and 53 among Gate's 393. It grouped those 53 into 42 breaks, and 12 of them
came after the commit hook's change on 2026-11-24. `help-coverage` on
a0964cc32 made 13. (The run counts were checked twice, the grouping once.)

- **A failed source scan hides the rest of its shard.** The shard stops
  before its main pass, so a second failure there is found only by the next
  run, about 7 minutes later.
- **The commit's ceiling leaves out checks that then fail in CI.**
  `module-layering` was left out of 134 of 136 commit attempts, and import
  cycles caused 5 breaks. `help-coverage` was selected and left out on
  a0964cc32, which added a member to `Game`.

## What Changes

- **A shard of CI's suite runs its main pass after a failed scan**, and then
  fails. The commit hook, the push hook and a whole local gate still stop at
  the scans. The owner approved this on 2026-11-28.
- **A commit that changes code in `src/engine/contract/game.ts` always runs
  the tests that import the list of `Game`'s optional members.** Measured
  beside the next one, and approved by the owner on 2026-11-28.
- **The module layering and import-cycle rules are a step of the gate's fast
  checks**, and no longer a test. Every commit but a documentation-only one
  runs them, for about 4 s of CPU. The owner approved this the same day, given
  a replay of past commits with the source scans taken first (`design.md`).
- **The order and the ceiling of a hook's tests do not change.** Taking the
  scans first would leave out the guard that fails most often in the hook.

The three stages stay. A higher ceiling, a wider exemption, the whole plan at
the push, and moving checks to CI were rejected: each costs more waiting than
it saves.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-pipeline`: what a failed source scan stops, in a shard of CI's suite,
  and which files run in a hook whatever they cost.
- `repo-layout`: the layering check is a step of the fast checks, reads the
  compiled descriptions, and tries every rule on planted trees.

## Impact

- `scripts/gate.sh`, `scripts/checks/select-tests.ts` (its `--verify` checks
  the rule), `scripts/checks/test-cost.ts`, `scripts/checks/module-layering.ts`
  in place of its test, and `docs/testing.md` § "What runs when".
- Nothing a player sees. A commit that changes code spends about 4 s more CPU
  (2 to 3 s of waiting), and one that adds to `Game` up to 7 s more. A shard
  with a failed scan runs for longer before it fails.
