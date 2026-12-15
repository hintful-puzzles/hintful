## Next

Task 2.3, at 64: `guards/input-parity.test.ts:431` and `position/game.ts:882`
(64), `fill/sequence-words.ts:608` and `fill/sequence-input.ts:433` (63), then
the list from `npm run metrics`. Checking a split: in `src/describe/`, diff
`src/generated/` against HEAD's; a generator, every `gatePresets` preset's
`newDesc` over many seeds, hashed, here and in a scratchpad worktree of HEAD;
an input or a renderer, a trace of `interpretMove` results and hashed
`RecordingDrawing` ops over every game, driven by `repaintDifferential`
(once plain and once seeking a mistake, or a mistake's paint goes unseen),
then Solve, undo and redo for the win flash, compared the same way. Net's
trace differs run to run: its jumble key draws from entropy by design. A
palette, every game's `getColorPalette` on two backgrounds. Plant a change to see the check move;
where nothing moves, add the test (as for the sequence board's drag reach).
`compile-expr.ts` `walk` and `call()`, research `describe-check.ts`
`call()`, `fillGame` and `positionHint` are suppressed for their changes,
never split (design.md). A split moves `feedback-probe-cases.mjs`
anchors: run `node scripts/feedback-probe.mjs --verify` before committing.
`describedFiringHint` grew to 630 lines from its inner steps; lift them
out when the length cap reaches it. Open question: none.

## 1. The two new rules

- [x] 1.1 Re-measure with `npm run metrics`. Add both rules to
      `biome.json` at the current maxima, and confirm each fires one above
      its maximum.
- [x] 1.2 Update `build-pipeline` (this change's delta) and
      `docs/testing.md` § "Metrics and instruments" with the ratchet rule.

## 2. The steps

- [x] 2.1 Split or suppress every function above 100; set the ceiling to 100.
- [x] 2.2 The same at 80.
- [ ] 2.3 The same at 60. (At 64, 2026-12-15.)
- [ ] 2.4 The same at 40. Re-measure what is left above 25. If it is mostly
      inherent shapes, bring the target to the owner before going on.
- [ ] 2.5 The same at 25. Length and parameter caps reach 120 and 6.

## 3. Close

- [ ] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [ ] 3.2 Archive.
