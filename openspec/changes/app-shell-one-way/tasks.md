## Next

Task 3.2. `app-game-session` is archived (2026-12-18): the screen reaches the
puzzle through `this.puzzle`, and `GameSession` owns what is written down.
No open questions.

## 1. One way each

- [x] 1.1 `AppDialog` base and `mountDialog()`; the six `wa-dialog`
      pass-throughs and the hand mounting go (design § Decisions).
- [x] 1.2 `utils/file-io.ts` (`downloadBlob`, `pickFile`); the five copies
      use it.
- [x] 1.3 Services move to `src/services/`; `utils` imports only `utils`,
      enforced by a lint rule.
- [x] 1.4 `CommandId` union keys `commandMap`.
- [x] 1.5 One Lit decorator import path.
- [x] 1.6 `command-link.ts` finds the command registry by walking to the
      screen; give it the registry as a context, with 1.4.

## 2. Worker and build

- [x] 2.1 `src/puzzle/main/` and `src/puzzle/worker/`, the worker's tsconfig
      without DOM, checked by the gate.
- [x] 2.2 `extra-pages.ts` in three modules; headers in their own module;
      `dist/_headers` unchanged.

## 3. Accessibility

- [x] 3.1 The board's role and name; see it in the accessibility tree.
- [ ] 3.2 The history menu's moves by keyboard: arrows skip from the button
      to "Save checkpoint" (found 2026-12-15), because `wa-dropdown` moves
      only among its own children and the moves sit in `#list`, the wrapper
      that draws the timeline (`history.ts`). Draw the line per item, or give
      the list its own roving focus; check by arrow keys in Chrome.

## 4. Verify

- [ ] 4.1 Lower `maxAllowedComplexity` if the new maximum allows.
- [ ] 4.2 In Chrome: open each dialog, export and import a save, use a
      command by key and by menu.
