## Next

Nothing: archived with its commit.

## 1. The double

- [x] 1.1 Sort the casts of `midend.test.ts` and `midend-unchanged-move.test.ts`
      by what each wants: another `Ui`, another state, or the midend's private
      `drawState` (8 sites). Only the first two are the double's.
- [x] 1.2 Write it so that leaving out `atHand` for a `Ui` with a cursor does
      not compile. See that fail.
- [x] 1.3 Move the tests onto it. The literal games of
      `midend-prefs.test.ts`, `desc-supersede.test.ts` and
      `custom-params.test.ts` go through it too, where that is shorter.

## 2. The guards

- [x] 2.1 `select-or-drag`, `hint-gesture`, `note-taking-cell-render` and
      `pencil-mode-key` read the mode from `atHand` where they only read it.

## 3. Close

- [x] 3.1 The same tests run as before, by count, and a planted defect in the
      midend's cursor still fails them.
      Every test of the files touched has the name it had. With the cursor
      taken from the midend, "finds a cursor that the key just taken hid"
      fails; with the mode misreported, the mode case of `pencil-mode-key`
      fails in every game that has one.

## What it came to

- `fakeGameWithUi` asks for `newUi` and `atHand`, and `blankGame` for all that
  a double's own types decide. Leaving `atHand` out of either does not compile.
- The `as unknown as` of `midend.test.ts` and `midend-unchanged-move.test.ts`
  are all gone, the eight reads of `drawState` among them: `m["drawState"]` is
  checked, and needs no cast.
- The casts had hidden a reference section with no `group`, and moves of a
  shape the double does not have.
- Three guards derived the note-taking games by the same two `Ui` fields. That
  is `noteTakingCellGames` in `enrollment.ts` now, over `takesNotes`.
- No production code changed, so there was nothing to look at in the app, and
  the cast ceilings, which count production alone, stay as they are.
