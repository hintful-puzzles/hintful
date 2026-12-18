## Next

Done.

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
- [x] 3.2 The history menu's moves, its checkpoint and its delete by
      keyboard.

## 4. Verify

- [x] 4.1 `maxAllowedComplexity` stays 40: functions elsewhere reach it.
- [x] 4.2 In Chrome: open each dialog, export and import a save, use a
      command by key and by menu.
