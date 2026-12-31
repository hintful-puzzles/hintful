## Next

Task 1.1. No open questions.

## 1. The double

- [ ] 1.1 Sort the casts of `midend.test.ts` and `midend-unchanged-move.test.ts`
      by what each wants: another `Ui`, another state, or the midend's private
      `drawState` (8 sites). Only the first two are the double's.
- [ ] 1.2 Write it so that leaving out `atHand` for a `Ui` with a cursor does
      not compile. See that fail.
- [ ] 1.3 Move the tests onto it. The literal games of
      `midend-prefs.test.ts`, `desc-supersede.test.ts` and
      `custom-params.test.ts` go through it too, where that is shorter.

## 2. The guards

- [ ] 2.1 `select-or-drag`, `hint-gesture`, `note-taking-cell-render` and
      `pencil-mode-key` read the mode from `atHand` where they only read it.

## 3. Close

- [ ] 3.1 The same tests run as before, by count, and a planted defect in the
      midend's cursor still fails them.
