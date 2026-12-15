## Why

The app shell has several ways to do the same thing, and `src/utils` mixes
leaf helpers with services. Measured 2026-12-15:

- **Three ways to show a dialog:** `dynamicContent.addItem` (in
  `src/screens/puzzle-screen.ts`), `document.body.appendChild` (alert, crash
  and toast), and `createElement` inside a component (`type-menu.ts`). Seven
  components repeat the same `get open`/`set open` pass-through to
  `wa-dialog` (`git grep -l 'get open()' src`).
- **Two copies of each file operation.** Downloading a blob through a
  temporary anchor is written in `settings-dialog.ts:533`,
  `puzzle-screen.ts:969` and `src/puzzle/icon-capture.ts:47`. A hidden file
  input is built in `settings-dialog.ts:539` and `puzzle-screen.ts:924`.
- **`src/utils` holds services.** `pwa.ts` (478 lines) imports
  `store/settings`. `errors.ts` imports `dialogs/crash-dialog`. `sentry.ts`,
  `report-consent.ts` and `precache-plan.ts` are app services too. There are
  three `clamp`s with two argument orders (`utils/math.ts`,
  `engine/fill/tiling-geometry.ts`, `engine/mechanics/border-grid.ts`); this
  change keeps the app's one. The engine's two go in
  `tidy-after-the-restructuring`.
- **Worker and main thread share one folder and one `lib`.**
  `src/puzzle/worker.ts:1` says "TODO: use separate tsconfig.json for
  worker.ts (without DOM)". `drawing.ts`, `worker-adapter.ts` and the
  palette modules run in the worker beside main-thread components.
- **Commands are plain strings.** `commandMap` (`puzzle-screen.ts:710`) is
  keyed by `string`, and a `data-command` value is split on `:`. A missing
  handler is caught only by a dev-time throw.
- **The board canvas has no accessible name.** It is created in
  `src/puzzle/components/view.ts` (`createCanvas`) with no role or label, and
  its focusable wrapper has no label either.
- **Build-side concentration.** `vite-plugins/extra-pages.ts` is 925 lines,
  most of it one roughly 580-line closure. `vite.config.ts` is 696 lines,
  mostly the CSP and security headers.
- **Lit decorators come from two paths:** `lit/decorators.js` in 32 imports
  and `lit/decorators/query.js` in 14.

## What Changes

- One `AppDialog` base (or mixin) holding the `open` pass-through and the
  show/hide lifecycle, and one `showDialog()` helper every caller uses.
- `src/utils/file-io.ts` with `downloadBlob` and `pickFile`; the five copies
  use them.
- `src/utils` keeps leaf helpers only; the services move to `src/services/`
  (`pwa`, `errors`, `sentry`, `report-consent`, `precache-plan`).
- `src/puzzle/` splits into `main/` and `worker/`, the worker with its own
  tsconfig whose `lib` has no DOM, so a DOM use in the worker is a type
  error.
- A `CommandId` union derived from `command-list.ts` keys `commandMap`, so a
  missing or misspelled command is a type error.
- The board gets an accessible role and a name: the game and its status
  line.
- `extra-pages.ts` splits into a renderer, a dev middleware and a build
  emitter; the security headers move to their own module.
- One decorator import path.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `app-shell`: the board has an accessible name.

## Impact

`src/dialogs/*`, `src/components/*`, `src/screens/*`, `src/puzzle/*`,
`src/utils/*`, `vite-plugins/extra-pages.ts`, `vite.config.ts`,
`tsconfig*.json`. No save, game ID, preference key or shared link changes;
the CSP and headers served must stay byte-identical (compare `dist/_headers`
before and after).
