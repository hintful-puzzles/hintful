## Next

Take `test-support-diet`, the last of stage 6 (design.md § "The order"). Check
CI on `main` first: it is the first run of the gate without a scan pass.
This change is done when every task below is checked; the session that checks 7.1 halts and debriefs the owner.

## 1. Bugs

- [x] 1.1 `word-trail-redraw-crash` archived
- [x] 1.2 `autosave-flushes-on-page-close` archived

## 2. Hygiene and instruments

- [x] 2.1 `tidy-after-the-restructuring` archived (fc8bb0069)
- [x] 2.2 `checks-catch-stale-references` archived
- [x] 2.3 `capability-fan-in` archived
- [x] 2.4 `ratchet-cognitive-complexity` archived

## 3. The engine's structure

- [x] 3.1 `game-contract-as-capability-objects` archived
- [x] 3.2 `fill-modes-as-records` archived
- [x] 3.3 `one-primitive-per-idea` archived
- [x] 3.4 `engine-state-has-an-owner` archived (112623d38)

## 4. The descriptions

- [x] 4.1 `one-formula-semantics` archived
- [x] 4.2 `descriptions-in-typescript` archived, not taken
- [x] 4.3 `descriptions-are-debuggable` archived

## 5. The app shell

- [x] 5.1 `app-game-session` archived
- [x] 5.2 `app-shell-one-way` archived

## 6. The tests

- [x] 6.1 `lint-rules-out-of-tests` archived
- [ ] 6.2 `test-support-diet` archived

## 7. The debrief

- [ ] 7.1 Debrief the owner (design.md § "The order", 7) and open the
      discussion of `process-layer-weight`; this change is archived after it.
      With the fan-in report go the next-games list and the question of one
      engine-plugin slot in place of one-game description keys (both in
      `capability-fan-in`'s archived design.md)
