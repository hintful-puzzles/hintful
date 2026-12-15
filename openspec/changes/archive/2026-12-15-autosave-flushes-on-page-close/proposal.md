## Why

The last move before a player leaves the app can be lost (read 2026-12-15,
not yet seen in a browser). The autosave is written by
`handlePuzzleGameStateChange` in `src/screens/puzzle-screen.ts:1347`, which
is wrapped in `@debounced(250)` (`src/utils/timing.ts`). The debounce has no
flush, and nothing listens for `pagehide`, or for `visibilitychange` to
`hidden`, to write a pending save. The only `visibilitychange` listeners
pause the timer (`src/puzzle/components/context.ts:55`) and repaint
(`src/puzzle/components/view.ts:193`). A move made within 250 ms of
switching away from an installed app, which a mobile OS may then kill, never
reaches IndexedDB. On reopening, the autosave is one move behind, and for a
first move there is no autosave at all, so the board reopens untouched.

This change is small and ships early, ahead of `app-game-session`, which
restructures the same code.

## What Changes

- The debounce helper gains `flush()`, which runs a pending call at once.
- The puzzle screen flushes the pending autosave when the page is hidden
  (`visibilitychange` to `hidden`, the event the Page Lifecycle guidance
  says is the last reliable one on mobile) and on `pagehide`.
- A unit test for `flush`, and a browser check: a move, then the tab hidden
  at once, then a reload, shows the move.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `app-shell`: reopening restores every move made before the page was
  hidden.

## Impact

`src/utils/timing.ts`, `src/screens/puzzle-screen.ts`. The autosave's format
and keys are unchanged.
