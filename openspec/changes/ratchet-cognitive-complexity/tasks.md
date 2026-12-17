## Next

Task 2.5: the length ratchet, from 100 toward 80 (2026-12-17: 81
functions over 80, none over 100; tests outside the rule), then the
parameter cap from 18 toward 6 (104 over 6 on 2026-12-16). Split to 80 or
under the first time. A closure factory splits as a context record built
once and module functions taking it; arguments past six go in a record.
Complexity stops at 40 by the owner's word, with new code held to 25 by
`scripts/checks/new-complexity.ts` (design.md); a split's parts obey it.
Lint at the next value, split from the top, lower `maxLines` to the new
highest. Checking a split, against a HEAD worktree: `src/describe/`, the
`src/generated/` diff; a deal, each `gatePresets` preset's `newDesc` over
many seeds, hashed; input or render, `interpretMove` results and hashed
`RecordingDrawing` ops by `repaintDifferential`, plain and seeking a
mistake, then Solve, undo and redo; a hint, each whole `HintStep`. Plant
a change to see the check move. `positionHint` and `fillGame` are left
to their changes (design.md). A batch splits well as forks over
disjoint directories, each in a detached worktree in the scratchpad,
returning a patch. Run `node scripts/feedback-probe.mjs
--verify` before committing.

## 1. The two new rules

- [x] 1.1 Re-measure with `npm run metrics`. Add both rules to
      `biome.json` at the current maxima, and confirm each fires one above
      its maximum.
- [x] 1.2 Update `build-pipeline` (this change's delta) and
      `docs/testing.md` § "Metrics and instruments" with the ratchet rule.

## 2. The steps

- [x] 2.1 Split or suppress every function above 100; set the ceiling to 100.
- [x] 2.2 The same at 80.
- [x] 2.3 The same at 60.
- [x] 2.4 The same at 40. Re-measure what is left above 25. If it is mostly
      inherent shapes, bring the target to the owner before going on.
- [x] 2.6 `hint-deixis.test.ts` failed at HEAD: seven RELATIONAL phrases
      excused no row. `markRoles` now counts a step's marks from its words.
- [x] 2.7 Stop complexity at 40; hold new code to 25 (`new-complexity.ts`).
- [ ] 2.5 Length and parameter caps reach 80 and 6.
- [x] 2.8 Hold new code to 40 lines and edited code to its own length:
      extend `new-complexity.ts` to length.

## 3. Close

- [ ] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [ ] 3.2 Archive.
