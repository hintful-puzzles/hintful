## Next

2.3 is replayed (`design.md` § "Replaying past commits") and waits for the
owner. Open: move `module-layering`'s rules to a Node check in the fast
prefix, as recommended, or leave the hook as it is? Taking scans first is
not recommended: it pushes out the guard that catches most in the hook.

1.1 was checked by running `gate.sh` with its two vitest passes faked (an
`npx` ahead of the real one). Shard 1/4 ran both passes and exited 1 with the
scans failing, the main pass failing, and both. A whole run with the scans
failing stopped there. A shard where neither fails is left to CI, since a
faked one would record faked costs.

## 1. A shard reports every failure

- [x] 1.1 A shard of CI's suite runs its main pass after a failed scan and
      then fails; every other run still stops. `docs/testing.md` says so.

## 2. Catch more at the commit

- [x] 2.1 Measure both ways (`design.md` § "To measure") and show the owner,
      who chose the member-list rule and a replay of the other.
- [x] 2.2 The member-list rule, its spec delta and guide, checked with a
      planted member and a planted rename (`design.md`).
- [ ] 2.3 Replay past commits with scans first within the ceiling: what it
      catches, what it leaves out instead, and whether any of that caught a
      break. Done when the owner has chosen, and the choice is built or
      recorded here.
