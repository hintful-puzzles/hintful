## Next

Task 1.4, then 1.6. Capabilities are named by their path (`mistakes.find`);
`OPTIONAL_GAME_MEMBERS` derives them from `game.ts`, so a new group is added
to its `MEMBER_GROUPS`. The guides still name the old members bare
(`findMistakes`): task 1.7 sweeps them once. This change goes before
`fill-modes-as-records` and `engine-state-has-an-owner` (design.md). Open
question: none.

## 1. Group the contract

- [x] 1.1 Re-measure. List each optional member's builders and consumers.
- [x] 1.2 `deal`: the tiers / `finishesByDeduction` union, and
      `supersededDesc` and `timerHolds`. Delete the registration throw.
- [x] 1.3 `mistakes`: `{ find, clear }` / `noSolution`. Delete the two throws.
- [ ] 1.4 `hint.play`: `{ gesture }` / `{ targets, verbs }`. Delete the two throws.
- [x] 1.5 `search`: `revealOne` wherever a search tier exists. Delete the throw.
- [ ] 1.6 `input`: `requestKeys`, `keyStatus`, `keysActAt`,
      `notesWithoutMode`, `ignoresSecondaryButton`.
- [ ] 1.7 Update `docs/mechanics.md` and the consumer check's ledger.

## 2. The hint layer

- [ ] 2.1 Delete `CandidateMoveAdapter`, `typeKeyedCandidateMoves` and the
      dialect comments. Make `fill/notes.ts` and `candidate-walk.ts` direct.
- [ ] 2.2 Drop the move generic where one type reaches it, and count the
      casts left.
- [ ] 2.3 One `AnyGame` in `engine/testing/`, without `any`.

## 3. Contract at the bottom

- [ ] 3.1 Move the named types into `contract`. Untangle `hint-words.ts` and `rules.ts`.
- [ ] 3.2 Add the `module-layering.ts` rule with planted trees, and see it fail.

## 4. Close

- [ ] 4.1 `npm run test:hint-sweeps`. Archive.
