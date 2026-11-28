## Decisions

- **Only a shard goes on past a failed scan.** A person waits for a hook, so
  it stops at the first pass that fails. A shard is waited on by nobody, and
  starting it again costs a commit, a push and a whole run. The exception
  keys on `$shard`, which `gate.sh` sets from `GATE_CI_PART`.
- **The shard remembers the scans' verdict and fails on it at the end**, in
  the same place as the main pass's. It says which pass failed. Like any
  failed shard, it then writes no costs.

## To measure, for the owner's decision

Both ways of catching more at the commit are measured the same way: CPU
seconds from the cost record (`test-cost.ts`) and never wall time, since the
machine is always busy. Each is given:

- what it adds to a commit, and how many commits it adds that to;
- which of the 13 breaks it would have caught, each checked against the
  commit that broke;
- how it finds its files. A hand-kept list of guards is not allowed, so the
  second needs a derivation, or it is not offered.

Measured 2026-11-28, from this machine's cost record (CPU seconds), the
deferred list, and the failed files in Gate's logs since 2026-11-24. The logs
hold 13 failed runs, two of them one break; a0964cc32 makes 13 breaks.

- **Scans exempt from the ceiling:** up to 24.3 s a commit attempt, for the
  five of the 18 scans that a commit ever left out. Catches 5 of 13, each
  `module-layering` (6.2 s). No break was one of the other four scans'.
- **The member-list guards, when `game.ts` changes:** 4.6 to 7.3 s, on 3 of
  the 115 commits that touched `src` or `scripts`. Catches 2 of 13, both
  `help-coverage` (7ca7df7ab and a0964cc32), each on a commit that changed
  `game.ts`. That its hook left it out is confirmed for a0964cc32 alone. The
  files are the tests that import `OPTIONAL_GAME_MEMBERS`, now `help-coverage`
  and `capability-surface`, so nothing is listed by hand.

Recommended to the owner: build the second, and before the first simulate
taking scans first within the ceiling. That adds no CPU time, but leaves out
up to 24.3 s of other tests, so which ones is to be read from past commits.
