## Next

Task 2.1, the differential check. The built-ins are all in the table
(`src/describe/builtins*.ts`), the generated modules unchanged by the move,
and `describe-check.ts`'s `builtinTerm` is exhaustive over `BuiltinName`
(design.md § "Decisions", 2026-12-18). Then 1.5, then the spec. Open
question: none.

## 1. The table

- [x] 1.1 Write `Builtin`, and move the numbers (`abs`, `bits`, `range`). Samples' diff empty.
- [x] 1.2 Move the remaining families. `call()`'s switch is gone.
- [x] 1.3 Delete the third reading: `evaluate.ts`, `space.ts`, the pilot's loader.
- [x] 1.4 Make `describe-check.ts`'s switch exhaustive over the table's names.
- [ ] 1.5 Split `bindingLoops`'s `walk` (`compile-expr.ts`) by binder kind: it
      is a form, not a built-in, so the table did not take it. Remove its
      `biome-ignore`s and lower the gate's ceiling.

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
