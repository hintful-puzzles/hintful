## Next

All tasks done; archive with the last commit.

## 1. The midend

- [x] 1.1 `HintSession`: hint display, check and callout state, and their
      methods; `Midend` delegates.
- [x] 1.2 `InputSession`: press, gesture and cursor state, gesture replay.
- [x] 1.3 `npm run test:hint-sweeps`; run the app with a hint shown, a move,
      an undo and a check.

## 2. The solver runtime's scratch

- [x] 2.1 Measure the two cache patterns on the hint walk and a deal by
      instruction count; record the choice in design.md.
- [x] 2.2 Move the module-level scratch in `links.ts`, `reach.ts`,
      `clues.ts`, `lines.ts` and `space.ts` to its owner; the rest after.
- [x] 2.3 Re-measure; no regression above the noise.

## 3. The scoped globals

- [x] 3.1 `retry-limit.ts`: keep with its reason written, or thread it.
- [x] 3.2 `deal-census.ts`: out of `contract/` if only tests read it.

## 4. Close

- [x] 4.1 `docs/engine-catalog.md` names the new modules; lower
      `maxAllowedComplexity` in `biome.json` to the new maximum.
