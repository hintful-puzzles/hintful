## Next

Task 1.1, once `app-game-session` is archived. No open questions.

## 1. One way each

- [ ] 1.1 `AppDialog` base and `showDialog()`; the seven pass-throughs and
      three mounting routes go.
- [ ] 1.2 `utils/file-io.ts` (`downloadBlob`, `pickFile`); the five copies
      use it.
- [ ] 1.3 Services move to `src/services/`; `utils` imports only `utils`,
      enforced by a lint rule.
- [ ] 1.4 `CommandId` union keys `commandMap`.
- [ ] 1.5 One Lit decorator import path.

## 2. Worker and build

- [ ] 2.1 `src/puzzle/main/` and `src/puzzle/worker/`, the worker's tsconfig
      without DOM, checked by the gate.
- [ ] 2.2 `extra-pages.ts` in three modules; headers in their own module;
      `dist/_headers` unchanged.

## 3. Accessibility

- [ ] 3.1 The board's role and name; see it in the accessibility tree.

## 4. Verify

- [ ] 4.1 Lower `maxAllowedComplexity` if the new maximum allows.
- [ ] 4.2 In Chrome: open each dialog, export and import a save, use a
      command by key and by menu.
