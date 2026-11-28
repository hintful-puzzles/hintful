## Next

2.1 is measured (`design.md`) and waits for the owner's answer. Neither of its
two ways is built before they have chosen. Open: build the member-list rule?
Simulate taking scans first within the ceiling, instead of exempting them?

1.1 was checked by running `gate.sh` with its two vitest passes faked (an
`npx` ahead of the real one). Shard 1/4 ran both passes and exited 1 with the
scans failing, the main pass failing, and both. A whole run with the scans
failing stopped there. A shard where neither fails is left to CI, since a
faked one would record faked costs.

## 1. A shard reports every failure

- [x] 1.1 A shard of CI's suite runs its main pass after a failed scan and
      then fails; every other run still stops. `docs/testing.md` says so.

## 2. Catch more at the commit

- [ ] 2.1 Measure both ways (`design.md` § "To measure") and show the owner.
      Done when the figures are in `design.md` and the owner has answered.
- [ ] 2.2 Build what the owner chose, with its spec delta and guide, or
      record here that nothing was chosen. Verify with a planted break that
      the commit's plan now runs.
