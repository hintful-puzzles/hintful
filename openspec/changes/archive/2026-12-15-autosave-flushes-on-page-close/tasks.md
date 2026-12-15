## Next

Done; archive.

## 1. Flush

- [x] 1.1 `debounce` in `src/utils/timing.ts` returns a function with
      `flush()`; a unit test covers pending and nothing-pending.
- [x] 1.2 The puzzle screen flushes the autosave on `visibilitychange` to
      `hidden` and on `pagehide`, and removes the listeners when
      disconnected.

## 2. Verify

- [x] 2.1 In Chrome (playwright-cli): make a first move, hide the page at
      once, reload; the move is restored and the home screen badges the
      puzzle in progress.
