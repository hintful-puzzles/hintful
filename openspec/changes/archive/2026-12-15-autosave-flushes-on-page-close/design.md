## Context

Filed 2026-12-15 by the architecture review; one of the changes the route
`clean-after-the-restructuring` orders, second after
`word-trail-redraw-crash`. `@debounced` has one user,
`handlePuzzleGameStateChange` (`git grep -n '@debounced' src`).

## Goals / Non-Goals

**Goals:** a move made before the page is hidden is in the autosave.

**Non-Goals:** restructuring how the autosave is triggered. That is
`app-game-session`, which turns it into a signal effect and keeps this
flush.

## Decisions

- **Flush on `visibilitychange` to `hidden` and on `pagehide`.** On mobile,
  `pagehide` and `beforeunload` are not reliably fired when the OS discards a
  backgrounded app; becoming hidden is. Flushing twice is harmless: the
  second finds nothing pending.
- **The write is started, not awaited.** A hidden page may be frozen before
  an IndexedDB transaction commits; starting it at once is the most a page
  can do. Dexie commits a single `put` in one transaction.
- **The autosave is written before the settings writes.** The handler wrote
  the last game ID and last-played time first, each a read and a `put`, so a
  first move's autosave started two round trips after the flush.
- **The flush lives on the debounced function** (`fn.flush()`), so
  `app-game-session` can keep it when it replaces the handler.
- **`@debounced` is gone; the handler is a `debounce(...)` field.** A method
  decorator cannot add `flush` to the method's type, and the decorator had
  one user. `flush()` returns the call's result, so the screen's tests await
  the real handler instead of sleeping past the debounce or writing the
  settings key themselves.
- **The complexity ratchet:** no function shrinks here. A change that
  shrinks one lowers `maxAllowedComplexity` in `biome.json`
  (`ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [A reload or a closed tab within the debounce window still loses the
  move] → the save's bytes come from the worker (`Puzzle.saveGame`), and a
  document being unloaded gets no reply, so the flush starts nothing it can
  finish. Seen in Chrome 2026-12-15: a move then an immediate reload came
  back one move short, while a move then the page hidden was restored. A
  hidden page lives on, so the mobile case this change is for holds.
  Closing it needs the bytes on the main thread when the page goes, which is
  `app-game-session`'s task 1.4.

- [A save written when the page is hidden for a moment, such as a tab
  switch] → the same write the debounce would have made 250 ms later; no new
  record and no new cost.
