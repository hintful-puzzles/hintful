## Next

Task 1.1. Nothing waits on the owner: the retirement is decided (proposal.md).

## 1. What the skeletons hold

- [ ] 1.1 List everything that reads `src/skeleton/` or `scripts/new-game*`
      (`git grep -n -i skeleton`, minding the unrelated loading skeleton and
      help-page skeleton), and what of the engine only the skeletons' tests
      run.
- [ ] 1.2 Cover that by a fixture, or show it covered.

## 2. Retire

- [ ] 2.1 Delete `src/skeleton/`, `scripts/new-game.sh`,
      `scripts/new-game-register.ts` and their readers.
- [ ] 2.2 Fold `solvableAtExactlyTier` into `fill/deal/accept.ts`, or delete
      it; delete `entryMistakes` if nothing reads it.
- [ ] 2.3 Rewrite the scenarios in `described-ladder` ("A new game starts with
      the skeleton's plants") and `build-pipeline` ("A game replaces the
      skeleton's techniques") as MODIFIED deltas.

## 3. Guides

- [ ] 3.1 `docs/new-game.md`: one route, the kind table pointing at the
      description section and exemplars; `docs/hints.md` and
      `docs/solver-and-generator.md` lose their per-file steps for a
      hand-written game.
