## Next

Task 1.1, once `autosave-flushes-on-page-close` is archived. Open: whether
clearing all settings leaves the open puzzle stale (design.md, "The live
puzzle hears a clear"); check in the app.

## 1. The session

- [ ] 1.1 `GameSession` with the resume order, deal, autosave (an effect,
      with the page-hidden flush), last-played and last-game-ID writes.
- [ ] 1.2 Tests of the resume order at the session, one per branch of the
      app-shell requirement.
- [ ] 1.3 The screen uses the session; the six `querySelector`s, the
      `puzzle-game-state-change` event and the mirroring go where unused.
- [ ] 1.4 The autosave survives a reload or a closed tab made inside the
      debounce window. The flush cannot do it now: the save's bytes come
      from the worker, and an unloading page gets no reply
      (`archive/2026-12-15-autosave-flushes-on-page-close/design.md`,
      Risks). Have the worker
      send the save with each `game-state-change`, so the bytes are on the
      main thread and the flush's `put` starts at once. Measured 2026-12-15
      on large solved boards: 3 to 24 µs and 0.5 to 5 KB a save (Loopy
      20x20 the largest). The timer is not in a move's notification, so
      decide whether the save sent with a move may carry a stale elapsed
      time, or `timer-change` refreshes it.

## 2. Settings

- [ ] 2.1 Per-puzzle settings as signals via `liveQuerySignal`; the
      `pageshow` reload goes.
- [ ] 2.2 Settle the clear question; delete `customPresets` and any unused
      clear path.

## 3. Lifecycle

- [ ] 3.1 No `async` Lit lifecycle override remains
      (`git grep -nE 'override async (willUpdate|updated|connectedCallback|disconnectedCallback)' src`).
- [ ] 3.2 Lower `maxAllowedComplexity` if the new maximum allows.

## 4. Verify

- [ ] 4.1 In Chrome: open, move, reload, switch puzzles, open from a URL ID,
      and play in two tabs; each restores as the requirement says.
