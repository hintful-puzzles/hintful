## Next

Task 2.4: the branches that still split born from hand-written games, listed
under it. Every game is born (all 67 descriptions state `catalog:`) and no
`.ts` sits under `src/games/`, so each is dead or vacuous; re-check each line
before deleting. Then 3.4, and archive.

## 1. The catalog

- [x] 1.1 `describe` writes `src/generated/catalog.ts`, every entry in id
      order, and no per-game `<id>.catalog.ts`
- [x] 1.2 The app's catalog and the Vite config read that one module;
      `catalog-data.ts`'s path regex and `catalogFile` go
- [x] 1.3 Chrome: the home screen, the switcher's search and a puzzle page
      list the same games in the same order

## 2. Hand-written games' readers

- [x] 2.1 The registry loads born games alone and leaves `src/games/`; a
      `.ts` under `src/games/` is refused, and `game-lines` retires
- [x] 2.2 Each zero-match glob, path builder and selector in the census goes
      or points at what exists; each guard whose population was empty
      retires or gains a real one
- [x] 2.3 The comments citing missing files cite what exists, or go
- [ ] 2.4 Dead and vacuous born/hand-written branches (census 2026-12-20):
      `select-tests.ts` (`ownTextReaders`' `gameOf(test)`, `own`/`mine`/
      `throughMine`, `snapshotGuards`, `gameTestFiles`' filter, the
      `" src/games/"` and `born.includes` assertions, the header's split);
      `reach.ts`'s `bornGames()` (now `gameIds()`);
      `catalog-families.test.ts:100` (`!born.has`); `born-games.ts`'s
      `born === undefined` returns and "is born and" wording;
      `born-game-cases.test.ts`'s `GAME_TEST_FILES`; `contract-surface.test.ts`'s
      `src/games/` skip; `color-collide`/`color-inventory`'s `indexNames`;
      `deal-profile.test.ts`'s `DESCRIBED`; `plan-continuity.ts:127`'s
      `grid`; `variations.test.ts:66` comment; and the history comments in
      `fill/candidates.ts:4`, `fill/notes.ts:6`, `cost-walk.ts:51`,
      `position/game.ts:5`, `fill/game.ts:6` (cite `bornFiles`, now
      `gameModule`), `engine-source.ts:10`, `hint-em-dash.test.ts:63`,
      `untiered-load.test.ts:58`

## 3. Specs and guides

- [x] 3.1 The deltas under `specs/` hold what the code now does
- [x] 3.2 `build-pipeline` (the registry-glob and hook-narrowing scenarios)
      and `engine-hints` (the hint-text scenario) get deltas too
- [x] 3.3 The guides that describe the catalog or a game's own files
      (`src/puzzle/README.md`, `docs/new-game.md`, `docs/engine-catalog.md`)
- [ ] 3.4 Re-read every delta against the code before archiving

## 4. Keeping it so

- [x] 4.1 A fast check that every literal glob matches a file, seen to fail
      on a planted pattern: `glob-matches`, and `cited-paths` (the owner's ask)
