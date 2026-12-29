## Next

The command is written and its trials pass. Next is 2.2's look at a running dev server,
then 2.4.

## 1. Investigate

- [x] 1.1 Time each part of a commit to shared code: gate, sweeps, push
- [x] 1.2 Commit from a worktree by hand, with the hooks shown to have run, and move
      the main tree onto it with later edits to the same files in place
- [x] 1.3 Try the failures: a refused gate, a second commit waiting, a `HEAD` that
      moved, an interrupted run
- [x] 1.4 Measure what a gate beside a working session costs both
- [x] 1.5 Answer the questions in `design.md`, and take the recommendation to the
      owner, who said to build it, with the worktree in `/scratchpad/`

## 2. Build

- [x] 2.1 Write the command, with a test of each failure tried, a fix that meets a
      later edit on the same lines, and a second commit that waits
- [ ] 2.2 Ignore the worktree in `.gitignore` (and a linked `node_modules`) and in the
      dev server's watcher, and see a running dev server stay quiet through a send
- [x] 2.3 Say in `docs/testing.md` § "What runs when" how a commit is made with it
- [ ] 2.4 Commit and push this change with the command itself
