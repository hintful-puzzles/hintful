## Next

Task 6.1, whose measured design is under it, then archive this. No open questions.

## 1. The compiler's output is checked

- [x] 1.1 `compiled-play-is-checked` archived

## 2. The position family

- [x] 2.1 `position-kinds-as-records` archived

## 3. The fill family

- [x] 3.1 `fill-features-as-records` archived

## 4. The shared layers

- [x] 4.1 `family-code-in-its-family` archived

## 5. Params and menus

- [x] 5.1 `one-params-and-menu` archived

## 6. In passing (read from code 2026-12-31; re-check first)

- [ ] 6.1 The midend reads `state.pencil`, `ui.pencilMode` and `ui.cursor`
      through casts (`midend.ts`, `midend-input.ts`, `key-labels.ts`). Have
      both builders supply a reading of the notes and of the cursor on `Game`,
      and remove the casts and `input.notesWithoutMode`. `takesNotes`'s
      comment argues against a declaration a game could forget: a builder's
      required member answers it, so rewrite the comment.

      Measured 2026-12-31 on a board of each of the 79 games: a boolean
      `ui.pencilMode` alone says who gets the Marks key. 16 games have it with
      a `pencil` array and 3 without; the one array with no mode is Subsets',
      which is all `notesWithoutMode` says. So: one required member of `Game`,
      typed by each builder from its own board and `Ui`, that reads the notes
      written (`null` for none), whether the mode is on (`null` for no mode)
      and the cursor (`null` in the 6 planning games with none). The Marks key
      is a mode that is not `null`; the array still says who needs a keypad.
      Keep a guard that a game with an array and no mode is named with its
      reason, since that is the shape that once left Rome and Map with no key.

      It restates two requirements, `engine-notes` "Whether a game takes
      notes is derived from what the game is" and `engine-input` "A game offers a
      keypad exactly when touch play needs one to type", so this change gains
      their deltas and loses `skip_specs`. Readers besides the midend:
      `input-parity`, `old-saves`, `pencil-mode-key`,
      `pencil-indicator-placement`, `mark-all` and `help-coverage` under
      `src/guards/`, the `capability-surface` snapshot,
      `engine/fill/holding.test.ts`, and the literal games of the midend's
      tests, `custom-params.test.ts` and `fake-game.ts`. Guides:
      `docs/input.md`, `docs/engine-catalog.md`.
- [x] 6.2 `src/describe/capabilities.ts` sees `play.draw` and `play.gestures`
      as one key each, so no guard requires a fixture for each kind. Count each
      kind, and see the guard fail with one fixture's kind taken away.
