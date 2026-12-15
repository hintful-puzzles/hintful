## Next

Every task is done; the change is archived with its commit. No open questions.

## 1. Dependencies

- [x] 1.1 Remove `@vite-pwa/assets-generator` and `@lit/reactive-element`
      (import `PropertyValues` from `lit`).
- [x] 1.2 Replace the three Material icons with Lucide ones; remove
      `@material-design-icons/svg`; check the help pages and the install
      button in the running app, light and dark.
- [x] 1.3 Move `workbox-*` to `dependencies`, or record why not in design.md.

## 2. Tracked output

- [x] 2.1 Delete `metrics/mutation/report.json`; classify each other
      `metrics/` file by its reader, untrack those with none.
- [x] 2.2 Gitignore `research/**/results-*.txt` and `/scratchpad/`; untrack
      the results files.

## 3. Code

- [x] 3.1 One `clamp(value, min, max)` in `src/utils/math.ts`; rewrite its
      callers, reading the diff for argument order.
- [x] 3.2 `checkStatus`'s sentences from the description (Blackbox, the
      `sounding` fixture); the Blackbox cases still pass.
- [x] 3.3 Delete comments that narrate removed code (the proposal's examples,
      then a search for "No `", "before `", "used to", "was removed").
- [x] 3.4 Resolve each `TODO` this change owns (design.md, Non-Goals).

## 4. Scripts

- [x] 4.1 Delete each script no live path reaches.
- [x] 4.2 Convert the `.mjs` scripts to `.ts` where mechanical; run each
      converted check, and plant a defect in one.
