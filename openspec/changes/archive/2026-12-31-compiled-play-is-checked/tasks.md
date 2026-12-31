## Next

Nothing is left. There are no open questions.

## 1. The emitted play is the engine's

- [x] 1.1 Emit `satisfies FillPlay`, and the position family's equivalent, on
      a module's `play`. Mend what it finds.
      It found `shape` (Boats, the tallying fixture) and `sort` in the discs
      and tiling draws of six planning descriptions: the compiler reads them
      and the engine does not, so they are no longer emitted.
- [x] 1.2 Rename `FillPlay.carry` and its readers, and see the typecheck fail.
      Do the same for one key of a planning game.

## 2. A mode states its keys

- [x] 2.1 Re-measure which keys each mode ignores, keyboard input included,
      which the review did not run.
      The modes drawn by themselves ignore 41 to 49 of the 69 keys the
      compiler can emit. `mode-keys.test.ts` holds the measurement: each key
      a mode takes changes a board that states it.
- [x] 2.2 State each mode's keys, and refuse the rest by name. Cover the
      tiling-only options (`ruledOut`, `autoFollow`, `autoRuleOut`) on a board
      of no tiling.
      Turning ignored `values`, `primary` and `secondary`, which Net and two
      fixtures stated. The lines are gone from all three.
- [x] 2.3 Delete the lists it replaces, and whatever of the schema's `oneOf`
      repeats it. `cell-only.ts` stays: it is by where the answer
      sits, not by mode.
- [x] 2.4 Plant `buttonOrder` in Net's description and see it refused.

## 3. Close

- [x] 3.1 Every shipped description compiles to the same module, but for the
      `satisfies`.
      Compared 2026-12-31 over every generated module: the import and the
      `satisfies`, the unread keys of 1.1 and 2.2, and the source line numbers
      of the three descriptions shortened.
- [x] 3.2 `docs/descriptions.md` says how a mode states its keys.
