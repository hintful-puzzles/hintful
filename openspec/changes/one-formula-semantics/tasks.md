## Next

Task 1.1: write the `Builtin` interface and move one family (counting)
into the table, with the compiled samples' diff empty. Then the other
families. The `cuts`/`per`/`reaches` question is settled: all three are
used (proposal.md). Open question: none.

## 1. The table

- [ ] 1.1 Write `Builtin`, and move the counting family. Samples' diff empty.
- [ ] 1.2 Move the remaining families, one commit each. `call()` and `walk`
      are gone. Lower the complexity ceiling (`ratchet-cognitive-complexity`).
- [ ] 1.3 Move `evaluate.ts` to `src/describe/`. Its switch becomes table lookups.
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
