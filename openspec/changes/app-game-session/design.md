## Context

Filed 2026-12-15 by the architecture review; one of the changes the route
`clean-after-the-restructuring` orders. It follows
`autosave-flushes-on-page-close`, whose flush it keeps, and goes before
`app-shell-one-way`, which edits the same screen. The resume order is
normative in `openspec/specs/app-shell/spec.md` ("A puzzle page reopens on
the board it was last showing", "The last dealt board is remembered in the
settings, not as an autosave").

## Goals / Non-Goals

**Goals:** one owner for the session's policy, testable without a browser;
one reactive model for settings; no lifecycle code that runs after its
update.

**Non-Goals:** changing the resume order, the autosave's format or the
settings keys; the dialog and file-I/O work (`app-shell-one-way`).

## Decisions

- **`GameSession` is a plain class beside `Puzzle`**, constructed by the
  screen with the puzzle id and the stores, and disposed on disconnect. It
  exposes signals the screen renders (loading, the alert or toast to show)
  rather than calling UI itself. Toasts and alerts stay in the screen.
- **The resume order is tested at the session**, with an in-memory Dexie
  (`fake-indexeddb` if already a dependency; otherwise a store interface
  the test fills), covering each branch of the requirement's order.
- **Settings: one model.** Common and per-puzzle settings are both read as
  signals: `SignalMap` for common, and `liveQuerySignal` for a puzzle's
  record. Writes stay async. The color scheme's `localStorage` mirror stays
  only if `color-scheme-init.ts` needs it before Dexie opens (it does today,
  to avoid a flash); then its TODO is replaced by that reason.
- **The live puzzle hears a clear.** Today `clearAllSettings` may leave the
  open puzzle on its old preferences until a reload (TODO at
  `settings.ts:536`). Check this in the app first. If it is so, the fix is
  player-visible: add an `app-shell` delta saying a cleared setting takes
  effect on the open puzzle, and remove `skip_specs` from `.openspec.yaml`.
  `clearPuzzleSettings` has no caller outside `settings.ts`
  (`git grep -n clearPuzzleSettings src`); delete it if it is still unused.
- **The complexity ratchet:** `handlePuzzleLoaded` and the screen's other
  long methods shrink here. Lower `maxAllowedComplexity` in `biome.json` to
  the new maximum (owned by `ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [The effect fires more often than the DOM event did] → it is debounced
  as before, and it reads only the signals the save needs.
- [Removing the async overrides changes load order] → the browser checks in
  tasks.md cover opening, switching puzzles and reloading.
