## 1. The session

- [x] 1.1 `GameSession` with the resume order, deal, autosave (an effect,
      with the page-hidden flush), last-played and last-game-ID writes.
- [x] 1.2 Tests of the resume order at the session, one per branch of the
      app-shell requirement.
- [x] 1.3 The screen uses the session; the six `querySelector`s, the
      `puzzle-game-state-change` event and the mirroring go where unused.
- [x] 1.4 The autosave survives a reload or a closed tab made inside the
      debounce window: the worker sends the save after each change, and the
      write commits its own transaction.

## 2. Settings

- [x] 2.1 Per-puzzle settings as signals via `liveQuerySignal`; the
      `pageshow` reload goes.
- [x] 2.2 Settle the clear question; delete `customPresets` and any unused
      clear path.

## 3. Lifecycle

- [x] 3.1 No `async` Lit lifecycle override remains
      (`git grep -nE 'override async (willUpdate|updated|connectedCallback|disconnectedCallback)' src`).
- [x] 3.2 Lower `maxAllowedComplexity` if the new maximum allows: it does not,
      functions outside this change still score the limit.

## 4. Verify

- [x] 4.1 In Chrome: open, move, reload, switch puzzles, open from a URL ID,
      and play in two tabs; each restores as the requirement says.
