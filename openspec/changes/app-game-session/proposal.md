## Why

The puzzle screen holds the game session's policy. The policy is reached
through the render lifecycle, and settings are kept in two models. Measured
2026-12-15:

- **`src/screens/puzzle-screen.ts` is 1,458 lines.** It renders, routes
  commands, manages focus, runs dialogs, imports and exports files, and owns
  the resume and autosave policy. `handlePuzzleLoaded` (line 1137, about 150
  lines) holds the whole resume order (URL id, then autosave, then last game
  ID, then a new deal), with toasts and alerts mixed in.
  `handlePuzzleGameStateChange` (line 1347) decides the autosave,
  last-played and last-game-ID writes. The screen reaches the live puzzle
  through `this.shadowRoot?.querySelector("puzzle-context")` six times.
- **The autosave runs through four mechanisms.** The `Puzzle`'s state is
  signals. `puzzle-context` copies them into Lit properties in an `async
  willUpdate` (`src/puzzle/components/context.ts:89`). Its `updated()`
  fires a `puzzle-game-state-change` DOM event. The screen catches that in a
  `@debounced(250)` handler, which saves. One `effect()` on the signals
  would do.
- **There are 12 `async` Lit lifecycle overrides** (`willUpdate`,
  `updated`, `connectedCallback`, `disconnectedCallback`) across `context.ts`,
  `view.ts`, `view-interactive.ts`, `config.ts`, `type-menu.ts`,
  `end-notification.ts` and `saved-game-list.ts`. Lit does not await them,
  so code after an `await` runs outside the update it appears to belong to.
  `context.ts:89` awaits the puzzle's unload and load, then mirrors
  properties from whichever puzzle is current by then.
- **There are two settings models.** Common settings are a reactive
  `SignalMap` written back by an `effect` (`src/store/settings.ts:115`).
  Per-puzzle settings are a non-reactive async get/set API (`getParams`,
  `getPuzzlePreferences`, …). One-off paths sit beside them:
  - a `localStorage` mirror of the color scheme (`settings.ts:228`, TODO);
  - a `pageshow` reload in place of multi-tab sync (`:152`, TODO);
  - `clearPuzzleSettings` and `clearAllSettings`, whose TODOs say the live
    puzzle is not told (`:530`, `:536`).
  `PuzzleSettings.customPresets` (`src/store/db.ts:51`) is declared, and
  nothing reads or writes it. `liveQuerySignal` (`src/utils/signals.ts`)
  already gives Dexie rows as signals, for the saved-games store.

## What Changes

- A plain, non-Lit `GameSession` class owns the session: choosing params,
  resume-or-deal, autosave, last-played and last-game-ID writes. It is
  testable without the DOM. The screen renders and dispatches only.
- The autosave is an `effect` on the `Puzzle`'s signals inside the session,
  debounced, keeping the page-hidden flush that
  `autosave-flushes-on-page-close` adds. The `puzzle-game-state-change`
  event and the property mirroring in `context.ts` go, where nothing else
  reads them.
- Per-puzzle settings become reactive through `liveQuerySignal`, so a clear
  or a change in another tab reaches the open puzzle. The `pageshow` reload
  and the TODO'd paths go. The dead `customPresets` field is deleted.
- No `async` Lit lifecycle override remains; asynchronous work moves to the
  session or to a task the component awaits explicitly.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

(none: the resume order, the autosave and the settings keys a player holds
are unchanged; see design.md for the one fix that may add a delta)

## Impact

`src/screens/puzzle-screen.ts`, `src/puzzle/components/*`, `src/store/*`,
`src/utils/timing.ts`. Stored settings records and their keys are unchanged:
`customPresets` was never written, so deleting its type changes no stored
data.
