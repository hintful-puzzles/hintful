## Next

Task 1.2: move the next family into `src/describe/builtins.ts`. Moved so
far: `abs`, `bits`, `range` (the numbers), and the space's lookups
(`row`, `col`, `peers`, `adj4`, `adj8`, `units_of`, `corners`, `sight`,
`opposite`, `x`, `y`). `times` is not in the table yet: the checker reads it
from the description's `repeat`, so its entry needs the description in the
`z3` reading. `describe-check.ts` reads the table through `z3Host`. The
`cuts`/`per`/`reaches` question is settled: all three are used
(proposal.md). The table has two readings and no evaluator (design.md
§ "Decisions", 2026-12-18). Open question: none.

## 1. The table

- [x] 1.1 Write `Builtin`, and move the numbers (`abs`, `bits`, `range`). Samples' diff empty.
- [ ] 1.2 Move the remaining families, one commit each. `call()` and `walk`
      are gone. Lower the complexity ceiling (`ratchet-cognitive-complexity`).
- [x] 1.3 Delete the third reading: `evaluate.ts`, `space.ts`, the pilot's loader.
- [ ] 1.4 Make `describe-check.ts` read the z3 column. Keep the refused list
      in the table.

## 2. The readings agree

- [ ] 2.1 Write the differential check (compiled vs the checker on a concrete board,
      design.md § "Decisions") over every
      description. Report the positions looked at.
- [ ] 2.2 Plant a departure in one built-in's code reading, and see it fail.
- [ ] 2.3 Fix any disagreement found, and run its soundness verdict again.

## 3. The spec

- [ ] 3.1 Write `description-formulas` in full from `language.md` § "Expressions"
      and `expr.ts`. Re-point `docs/descriptions.md` and the code comments.
- [ ] 3.2 Archive.
