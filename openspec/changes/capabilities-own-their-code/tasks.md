## Next

Task 6, the two small items, then archive this. No open questions.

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
- [ ] 6.2 `src/describe/capabilities.ts` sees `play.draw` and `play.gestures`
      as one key each, so no guard requires a fixture for each kind. Count each
      kind, and see the guard fail with one fixture's kind taken away.
