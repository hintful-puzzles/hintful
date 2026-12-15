## Next

Task 1.1: give the debounce a flush. No open questions.

## 1. Flush

- [ ] 1.1 `debounce` in `src/utils/timing.ts` returns a function with
      `flush()`; a unit test covers pending and nothing-pending.
- [ ] 1.2 The puzzle screen flushes the autosave on `visibilitychange` to
      `hidden` and on `pagehide`, and removes the listeners when
      disconnected.

## 2. Verify

- [ ] 2.1 In Chrome (playwright-cli): make a first move, hide the page at
      once, reload; the move is restored and the home screen badges the
      puzzle in progress.
