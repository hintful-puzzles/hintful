## Why

The gate reads the working tree, so nothing may be edited while a commit or a push
runs. A change to shared code goes through the commit's gate, the hint sweeps and
the push's gate, and the session waits for all three. On 2026-12-29 the sweeps took
about 7 minutes and the push 2 to 3, after the commit's own gate, twice in one
playtest with the owner, whose next requests waited behind them.

The owner's idea: a tool that moves what is to be committed onto a worktree, where
the commit is gated while work goes on in the main tree over the same files, and
that brings the main tree onto the commit once it has passed.

## What Changes

- `npm run beside -- commit` takes what is staged to a worktree of its own, commits it
  there through the same hook, and moves the main tree's branch onto the commit once it
  has passed. What was edited since is left as uncommitted changes.
- `npm run beside -- carry` brings a fix made there back under the later edits.
- `npm run beside -- push` walks the hint sweeps and pushes from there.
- The session keeps editing, and hears how a run ended from its background task.

No check is dropped or made narrower: this changes where the gate runs, not what it
runs.

## Impact

- `scripts/`, `.husky/`, `scripts/gate.sh` if it assumes the main tree, and
  `docs/testing.md` § "What runs when".
- No player sees any of it.
