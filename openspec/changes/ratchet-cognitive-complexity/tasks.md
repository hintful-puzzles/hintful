## Next

Task 1.1: re-measure the distribution, and add `noExcessiveLinesPerFunction`
and `useMaxParams` at the tree's current maxima. Each step lowers all
three caps in one commit. `call()`, `fillGame`, `positionHint` and the
midend belong to other changes of `clean-after-the-restructuring` (see
design.md). Open question: none.

## 1. The two new rules

- [ ] 1.1 Re-measure with `npm run metrics`. Add both rules to
      `biome.json` at the current maxima, and confirm each fires one above
      its maximum.
- [ ] 1.2 Update `build-pipeline` (this change's delta) and
      `docs/testing.md` § "Metrics and instruments" with the ratchet rule.

## 2. The steps

- [ ] 2.1 Split or suppress every function above 100; set the ceiling to 100.
- [ ] 2.2 The same at 80.
- [ ] 2.3 The same at 60.
- [ ] 2.4 The same at 40. Re-measure what is left above 25. If it is mostly
      inherent shapes, bring the target to the owner before going on.
- [ ] 2.5 The same at 25. Length and parameter caps reach 120 and 6.

## 3. Close

- [ ] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [ ] 3.2 Archive.
