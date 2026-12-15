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
- **The flush lives on the debounced function** (`fn.flush()`), so
  `app-game-session` can keep it when it replaces the decorator.
- **The complexity ratchet:** no function shrinks here. A change that
  shrinks one lowers `maxAllowedComplexity` in `biome.json`
  (`ratchet-cognitive-complexity`).

## Risks / Trade-offs

- [A save written when the page is hidden for a moment, such as a tab
  switch] → the same write the debounce would have made 250 ms later; no new
  record and no new cost.
