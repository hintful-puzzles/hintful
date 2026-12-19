## Next

Done: archive it.

## 1. What the skeletons hold

- [x] 1.1 List everything that reads `src/skeleton/` or `scripts/new-game*`,
      and what of the engine only the skeletons' tests run.
- [x] 1.2 Cover that by a fixture, or show it covered: what survives is run by
      the games through the cross-game guards, and each rung's reach is held by
      a game's hint pins. What only the skeletons called was deleted (the edge
      hint helpers, the ladder census and its load window, `edgeMistakes`,
      `cluesWhere`, and task 2.2's two).

## 2. Retire

- [x] 2.1 Delete `src/skeleton/`, `scripts/new-game.sh`,
      `scripts/new-game-register.ts` and their readers.
- [x] 2.2 Delete `solvableAtExactlyTier` (`fill/deal/accept.ts` refuses with
      its own stages and checks) and `entryMistakes`.
- [x] 2.3 Replace the requirements whose scenarios start from a skeleton
      (removed and added: a MODIFIED block may not drop a scenario).

## 3. Guides

- [x] 3.1 One route in `docs/new-game.md`; no guide walks a hand-written
      game's files.
