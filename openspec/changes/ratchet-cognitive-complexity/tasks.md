## Next

Waiting on the owner: no cap goes below 40 without their word (2026-12-16).
Their question: whether to go on, and to what. At 40, 377 functions are
above 25 (167 at 26–30, 121 at 31–35, 89 at 36–40); every split so far named
a part, and the parts land in 26–40, so the count above 25 has not fallen.
Checking a split, against a HEAD worktree: `src/describe/`, the
`src/generated/` diff; a deal, each `gatePresets` preset's `newDesc` over
many seeds, hashed; input or render, `interpretMove` results and hashed
`RecordingDrawing` ops by `repaintDifferential` (plain and seeking a
mistake), then Solve, undo and redo (Net's trace draws from entropy); a hint,
each whole `HintStep` over the presets' boards. Plant a change to see the
check move. `walk`, `call()`, `fillGame` and `positionHint` are suppressed
for their changes (design.md). Run `node scripts/feedback-probe.mjs
--verify` before committing a split.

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
- [ ] 2.5 The same at 25. Length and parameter caps reach 120 and 6.

## 3. Close

- [ ] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [ ] 3.2 Archive.
