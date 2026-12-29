## What was tried (2026-12-29)

In a throwaway clone with a local bare repository as its remote, so that no trial
reached `main` or GitHub. The commit replayed was `56fb47f56` (22 files, the engine
and one game).

The steps that worked, `<wt>` being the worktree:

1. In the main tree, `git write-tree` names what is staged and `git rev-parse HEAD`
   its parent. Neither changes a file.
2. In `<wt>`, `git checkout --detach <parent>`, `git read-tree --reset -u <tree>`,
   then `git commit` through the ordinary hook.
3. Check that the new commit has that tree and that parent.
4. In the main tree, `git update-ref refs/heads/main <new> <parent>`.

What each trial showed:

- **Later edits survive.** With the same file edited again, another file staged and a
  third untracked while the gate ran, step 4 left all three as they were, down to the
  modification time. The later staged file stayed staged and went into the next
  commit. `git reset <commit>` would have unstaged it.
- **A `HEAD` that moved is refused** by step 4 itself, which names both commits.
- **A refused gate** leaves the main tree alone. The fix was made in `<wt>`, which
  holds exactly the commit, and its `git diff` applied to the main tree twice:
  `git apply --cached` for the index, `git apply` for the file with its later edits.
  The fix was then staged alone, and the retry passed and landed.
- **An interrupted run** moves no branch and leaves no lock, and step 2 clears its
  files. But ending `git` leaves its hook running with no parent, so the tool must
  run the commit in a process group of its own and end the group.
- **The push and the sweeps run from `<wt>` too.** The sweeps need an upstream, so
  `<wt>` is on a branch of its own that tracks `origin/main`.

## What it costs

| Run, from the worktree | Wall time | Load average |
| --- | --- | --- |
| Commit's gate, the session's tests beside it | 242 s | 15 to 25 |
| Hint sweeps, every game, push and a second commit beside them | 866 s | up to 90 |
| Push, the sweeps beside it | 238 s | about 45 |
| Second commit's gate, partly beside the sweeps | 451 s | 50 to 90 |

| The session's own command | Beside the gate | With no gate of ours |
| --- | --- | --- |
| `npx vitest run src/engine/fill/lamps` | 7.8 s, 7.5 s | 5.8 s, 5.4 s |
| `npm run typecheck` | 22.5 s | 20.2 s |

Other projects were working on the machine throughout, at a load that was not the
same for the two columns, so these are one afternoon's figures and not a ratio to
rely on. Each run is slower beside the others. What the session gets back is the
whole of the wait: it is blocked for the seconds of steps 1 and 4.

## Answers

1. **No stash, reset or pop.** `git update-ref` with the expected parent.
2. **The fix is made in the worktree** and carried back as a patch. Where a later edit
   touches the same lines, `git apply` changes nothing and says so, and the session
   merges that place by hand. As built, a text file is left with
   conflict marks instead.
3. **One commit in flight.** A second request waits for the first to land and stops if
   it failed, since its tree holds the first's changes. Staging it meanwhile was
   tried and is safe.
4. **A link to the main tree's `node_modules`.** A copy-on-write copy took 35 s and
   42 s. The gate, the tests and the build passed through a link, and it shares the
   test-cost record and the list of tests a commit left to the push. `.gitignore`
   says `node_modules/`, which does not match a link, so the pattern loses its slash.
   A dependency change must not be made while a gate runs.
5. **An ignored directory in the repository, kept and reused.** Under the ignored
   `/scratchpad/`, neither vitest's file list nor `biome ci .` in the main tree saw
   it. The dev server's watcher would, so it is ignored there as
   `.deal-compare` is in `vite-plugins/describe.ts`. A running server saw nothing
   of a commit made there, and did see a file touched in the main tree.
6. **Faster for the session, not for the commit.** See the tables.
7. **No subagent.** The background task that runs the command wakes the session.

**The sweeps and the push can run together**, and did. The push then deploys before
the sweeps have a verdict, so a sweep's failure is found after it is live. Kept in
order, the wait costs the session nothing, so the order stays.

## What was built

`scripts/beside.ts`, and `scripts/checks/beside-trial.ts`, which plays its failures in a
throwaway repository. Two things differ from what the trials by hand suggested:

- **Sending and landing are one verb.** Landing touches no file, so there is no moment
  for the session to choose, and a second verb is one to forget.
- **The hook writes down the tree the gate passed**, and only that tree is landed. A hook
  that exists can still run no gate, so its presence is checked but not relied on.
