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
- [x] 2.5 Length and parameter caps reach 80 and 6.
- [x] 2.8 Hold new code to 40 lines and edited code to its own length:
      extend `new-complexity.ts` to length.

## 3. Close

- [x] 3.1 `npm run test:hint-sweeps` after the last split in hint or deal code.
- [x] 3.2 Archive.
