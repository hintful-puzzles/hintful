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

To be investigated first; nothing is decided. The shape to try:

- One command takes what is staged to a worktree of its own, and commits, sweeps and
  pushes from there, through the same hooks.
- The session keeps editing the main tree. It hears how the run ended, from a
  background task or a subagent that watches it.
- Once it has passed, the main tree's branch moves onto the new commit, and what was
  edited since is left as uncommitted changes.

No check is dropped or made narrower: this changes where the gate runs, not what it
runs.

## Impact

- `scripts/`, `.husky/`, `scripts/gate.sh` if it assumes the main tree, and
  `docs/testing.md` § "What runs when".
- No player sees any of it.
