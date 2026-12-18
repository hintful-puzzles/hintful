## Context

Filed 2026-12-15 by the architecture review; one of the changes the route
`clean-after-the-restructuring` orders, after `app-game-session`, which
empties the screen of its session policy first. Each item below is
independent; commit them separately.

## Goals / Non-Goals

**Goals:** one way to show a dialog, to save or pick a file, and to name a
command; `utils` as leaves; the worker typed without the DOM; an accessible
board.

**Non-Goals:** any visual change to the chrome (`docs/work-management.md`
§ "What the owner accepts": a new visual direction is the owner's);
changing what the CSP allows.

## Decisions

- **As built (2026-12-18):** the helper is `mountDialog()`
  (`src/dialogs/mount-dialog.ts`), and a caller then calls `show()`; what
  each opening starts from is the dialog's `prepare()`. The end notification
  keeps its own `open`: it is a native `<dialog>` with its own animation.
  Alerts and toasts make a new element each time and keep their own
  functions.

- **Dialogs: a base class over a helper alone.** The seven pass-throughs
  are state on the element, so a base (or a mixin, if a dialog already
  extends something else) removes them; `showDialog()` removes the three
  mounting routes. Dialogs that `dynamicContent` mounts keep its lifetime.
- **`src/services/`** for modules that hold state or import a store or a
  dialog. `src/utils/` imports no part of the app: only `utils/`, the
  engine's leaves and stylesheets, which is a `noRestrictedImports` override
  in `biome.json`.
- **Worker split by entry point.** What `worker.ts` reaches goes under
  `src/puzzle/worker/`, with `tsconfig.worker.json` (`lib: ["ES2023",
  "WebWorker"]`) in the gate's `typescript-projects` check. A module both
  sides need stays outside both and imports neither. `components/` stays
  where it is, being main-thread already; the color analysis modules and
  `game-lists.ts`, which only checks and the build read, stay outside both.
- **The board's name.** `role="application"` is wrong for a canvas played
  by pointer and keys that the app already handles; use `role="img"` on the
  canvas with `aria-label` naming the game, and point `aria-describedby` at
  the status line, which already has `role="status"`. Check with a screen
  reader in Chrome (the accessibility tree in playwright-cli's snapshot).
- **The complexity ratchet:** `extraPages()` and the screen's methods
  shrink here. Lower `maxAllowedComplexity` in `biome.json` to the new
  maximum (owned by `ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [A moved module changes the service worker's precache list] → the build
  emits the same assets; the precache allowlist is checked by the build.
- [Headers drift while moving] → `dist/_headers` diffed before and after.
