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

The owner chose on 2026-11-28 to build the second, and to simulate taking
scans first within the ceiling before choosing about the first. That adds no
CPU time, but leaves out up to 24.3 s of other tests.

## The member-list rule

`select-tests.ts` prints a `keep` line for each test of a commit's plan that
imports `OPTIONAL_GAME_MEMBERS`, when `game.ts` changed in more than comments.
`fitPlan` runs those outside the ceiling and prints no such line, so
`gate.sh` does not read one. The selector finds them because it already parses
imports with TypeScript; `test-cost.ts` also runs in a CI job that installs
nothing. `--verify` requires both guards known today, so a renamed list fails
the gate. Checked 2026-11-28:

- On a0964cc32's own plan (rebuilt), the fit ran one of the two guards before
  and both after, for 6 s more CPU. That plan has the 391 files its hook
  reported.
- With the list's name changed in the rule, `--verify` failed.
- With a new member staged, the selector kept both guards, and
  `help-coverage` failed on that member.

## Replaying past commits

The hooks' logs name only the test files that failed, so a replay from them
had nothing to push out and reported that nothing would be lost. Each
commit's plan is rebuilt instead, with its own selector, from its staged
change in a worktree.

Run 2026-11-28 on the 115 commits that touched `src`, `scripts`,
`vite-plugins` or `help` from the 24 November hook change to 22:30 on the
28th. The 16 plans with a hook's log to compare have exactly the size it
reports. Each was priced from one copy of the cost record, with today's
prices and the 90 s ceiling:

| | `module-layering` runs | CPU a commit, mean | file runs pushed out |
| --- | --- | --- | --- |
| cheapest first (now) | 2 of 107 | | |
| scans first | 107 of 107 | +0.5 s | 705 |
| scans exempt | 107 of 107 | +30.7 s | none |

- **Scans first catches the 5 import-cycle breaks and none of the other 8.**
  It pushes `capability-surface` out of 69 commits. That guard is the one that
  most often failed in a commit hook: 9 of the 29 times a test file did, in
  147 logs. Whether those 9 runs would have lost it was not replayed. It
  pushes `asset-integrity`, which broke in CI once, out of 93.
- **The 30.7 s replaces the 24.3 s above**: today's prices, and every scan
  selected rather than the five ever left out.
- **Which guards are pushed out depends on prices near the cutoff**, and a
  hook run rewrites those. With every price moved by up to 15%, 20 times,
  `capability-surface` left 1 to 98 commits (median 62) and `asset-integrity`
  59 to 95; `module-layering` was gained in 105 each time.
- **One break disagrees with the replay**: at today's prices `asset-integrity`
  runs on 7fc51e40c, and it failed in CI. Today's price is not that day's, so
  the replay is not a record of what any one commit ran. Files kept differ
  from the hooks' logs by 3.5 at the median and 8 at most.

**Making `module-layering` cheaper does not do it.** The first file left out
costs 4.0 s at the median (3.0 at least) and it costs 6.2 s. In plain Node,
parsing its 1,052 modules (16 MB) takes 1.9 to 2.0 s of CPU, and its walk for
`import()` 0.3 s. `preProcessFile` would save about 1.2 s. The rest was not
split up; loading the text through Vitest is the likely part.

**Chosen: make its rules a Node check in the gate's fast prefix**, leaving the
ceiling and its order alone. That pushes nothing out and needs no exemption by
name. The owner approved it on 2026-11-28, if nothing worse than a delay under
10 s was foreseen.

## The layering check as a step

- **It reads the disk.** `src/generated/` is not committed, and the test's
  glob read it. A list of tracked files would have dropped 177 modules.
- **It runs after the documentation-only exit**, beside the selector's own
  checks, so such a commit needs no second rule to skip it. CI's checks part,
  `npm run fast-checks` and a push of code all reach it there. The deploy job
  stops before it, and never ran the test either.
- **Each rule carries the trees it refuses and passes**, and every run tries
  them all by the code that reads the real tree. The test never ran its cycle
  search on a cycle.
- **What is lost:** the rules no longer run under `npx vitest run`, only in
  the gate, in `npm run fast-checks` or by their own command.

Checked 2026-11-28, before the test was deleted:

- **It reads what the test read**: 1,540 files and 10,273 imports, with equal
  hashes over every file, specifier and kind.
- **10 violations planted in the real tree**, at least one a rule and one in
  an uncommitted generated module: the test and the check refused all 10.
- **The 6 commits whose CI run failed on `module-layering`** (5 breaks): the
  check, run on each one's own source, names a cycle in all 6.
- **Blinded twice**, it failed on its own planted trees: with `../` left
  unresolved, and with the cycle search reporting nothing.
- **Its cost: 3.6 to 4.7 s of CPU and 2.0 to 3.1 s of waiting**, over three
  runs. The 2 s estimated above parsed 1,052 modules; two of the rules read
  the test files as well.
