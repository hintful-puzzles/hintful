## Next

Task 1.2: move the next family into `src/describe/builtins.ts`. Moved so
far: `abs`, `bits`, `range` (the numbers), and the space's lookups
(`row`, `col`, `peers`, `adj4`, `adj8`, `units_of`, `corners`, `sight`,
`opposite`, `x`, `y`), whose evaluator reading is the space's own
(`ofSpace`). `times` is not in the table
yet: the evaluator reads it from the space's library, and the checker from
the description's `repeat`, so its entry needs `Ctx` in both readings.
`evaluate.ts` and `space.ts` already sit in `src/describe/`, and
`describe-check.ts` reads the table through `z3Host`. The `cuts`/`per`/`reaches` question is settled: all three are
used (proposal.md). Open question: none.

## 1. The table

- [x] 1.1 Write `Builtin`, and move the numbers (`abs`, `bits`, `range`). Samples' diff empty.
- [ ] 1.2 Move the remaining families, one commit each. `call()` and `walk`
      are gone. Lower the complexity ceiling (`ratchet-cognitive-complexity`).
- [ ] 1.3 `evaluate.ts` is moved to `src/describe/`. Its remaining switch becomes table lookups.
- [ ] 1.4 Make `describe-check.ts` read the z3 column. Keep the refused list
      in the table.

## 2. The readings agree

- [ ] 2.1 Write the differential check (compiled vs evaluator) over every
      description. Report the positions looked at.
- [ ] 2.2 Plant a departure in one built-in's code reading, and see it fail.
- [ ] 2.3 Add the z3 leg as a research guard, one board per built-in.
- [ ] 2.4 Fix any disagreement found, and run its soundness verdict again.

## 3. The spec

- [ ] 3.1 Write `description-formulas` in full from `language.md` § "Expressions"
      and `expr.ts`. Re-point `docs/descriptions.md` and the code comments.
- [ ] 3.2 Archive.
