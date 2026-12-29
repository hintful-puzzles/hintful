## What is known (2026-12-29)

- **A fresh worktree has no hooks.** `core.hooksPath` is `.husky/_`, which
  `npm install` generates and git ignores, so a commit from a new worktree runs no
  gate and says nothing. One reached `main` that way on 2026-12-24. The tool has to
  prove that the gate ran, not assume it.
- **A worktree also lacks the other ignored files**: `node_modules` and
  `src/generated`.
- **The gate refuses a staged file that differs in the working tree**, so the main
  tree cannot be edited past what is staged even where nothing is running. A worktree
  holds exactly the commit, which is also a truer test than the main tree gives.
- **The machine is the limit, not only the lock.** With five checks started at once
  the load average was near 80 on this machine, and two of them ran out their time
  limits. A gate beside a session that is running its own tests slows both.

## Questions to answer

1. **Does the main tree need stash, fast-forward and pop?** Perhaps not. Its files
   are already the commit plus the later edits, so `git reset <commit>`, which moves
   the branch and leaves files alone, should leave just the later edits as changes.
   It rewrites no file under an editor or a dev server, and has no pop to conflict. It
   holds only where the commit's parent is the main tree's `HEAD`: check that first.
2. **What if the gate refuses it?** The fix is made in the main tree, over later
   edits. Can the fix alone be staged, or does the commit take the later edits too?
3. **What if a second commit is ready before the first has passed?** Queue it, or
   build it on the first and drop both where the first fails.
4. **How is `node_modules` had cheaply?** A link, or a copy-on-write clone. One
   worktree kept and reused would save the setup, and vite's and vitest's caches.
5. **Where does the worktree live?** Agents write nothing outside this repository,
   so either an ignored directory in it, which every whole-tree scan must then skip,
   or a place the owner names.
6. **Is it faster in the end?** Measure a session's edits with a gate running beside
   them against one that waits, on this machine.
7. **Is a watching subagent needed?** A background task already wakes the session
   when it ends. A subagent earns its cost only if it also does something about a
   failure.

Also worth weighing: whether the hint sweeps, the longest wait measured, could run
after the push's own gate has started rather than before it.
