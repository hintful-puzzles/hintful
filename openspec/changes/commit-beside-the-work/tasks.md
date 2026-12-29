## Next

The investigation is done, and `design.md` holds it with a recommendation to build.
Waiting for the owner's word on two things: whether to build it, and whether the
worktree may live in an ignored directory of this repository. Then 2.1.

## 1. Investigate

- [x] 1.1 Time each part of a commit to shared code: gate, sweeps, push
- [x] 1.2 Commit from a worktree by hand, with the hooks shown to have run, and move
      the main tree onto it with later edits to the same files in place
- [x] 1.3 Try the failures: a refused gate, a second commit waiting, a `HEAD` that
      moved, an interrupted run
- [x] 1.4 Measure what a gate beside a working session costs both
- [ ] 1.5 Answer the questions in `design.md`, and take the recommendation to the
      owner

## 2. Build, if it is worth it

- [ ] 2.1 Write the command, with a test of each failure tried, a fix that meets a
      later edit on the same lines, and a second commit that waits
- [ ] 2.2 Ignore the worktree in `.gitignore` (and a linked `node_modules`) and in the
      dev server's watcher, and see a running dev server stay quiet through a send
- [ ] 2.3 Say in `docs/testing.md` § "What runs when" how a commit is made with it
