## Next

Task 2.2, at 96: `guards/placement-brings.test.ts:67`, `solve/latin.ts:163`,
`line-drawing.ts:553`, `tiling-render.ts:329`, then the list from
`npm run metrics`. Checking a split: in `src/describe/`, diff
`src/generated/` against HEAD's; a generator, a parity test of the old copy
(`git show HEAD:`) against the new over many seeds; an input or a renderer,
a trace of `interpretMove` results or of hashed `RecordingDrawing` ops over
every game, run here and in a scratchpad worktree of HEAD, and compared.
Plant a change to see the trace move. `compile-expr.ts` `walk` and `call()`,
research `describe-check.ts` `call()` and `fillGame` are suppressed for
their changes; `positionHint` (89) gets the same when a cap reaches it,
never a split (design.md). A split moves `feedback-probe-cases.mjs`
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
- [ ] 2.2 The same at 80.
- [ ] 2.3 The same at 60.
- [ ] 2.4 The same at 40. Re-measure what is left above 25. If it is mostly
      inherent shapes, bring the target to the owner before going on.
- [ ] 2.5 The same at 25. Length and parameter caps reach 120 and 6.

## 3. Close

- [ ] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [ ] 3.2 Archive.
