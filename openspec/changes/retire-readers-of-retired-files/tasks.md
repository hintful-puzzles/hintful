## Next

Task 1.1. Re-run the census first (design.md § "The census").

## 1. The catalog

- [ ] 1.1 `describe` writes `src/generated/catalog.ts`, every entry in id
      order, and no per-game `<id>.catalog.ts`
- [ ] 1.2 The app's catalog and the Vite config read that one module;
      `catalog-data.ts`'s path regex and `catalogFile` go
- [ ] 1.3 Chrome: the home screen, the switcher's search and a puzzle page
      list the same games in the same order

## 2. Hand-written games' readers

- [ ] 2.1 The registry loads born games alone and leaves `src/games/`; a
      `.ts` under `src/games/` is refused, and `game-lines` retires
- [ ] 2.2 Each zero-match glob, path builder and selector in the census goes
      or points at what exists; each guard whose population was empty
      retires or gains a real one
- [ ] 2.3 The comments citing missing files cite what exists, or go

## 3. Specs and guides

- [ ] 3.1 The deltas under `specs/` hold what the code now does
- [ ] 3.2 `build-pipeline` (the registry-glob and hook-narrowing scenarios)
      and `engine-hints` (the hint-text scenario) get deltas too
- [ ] 3.3 The guides that describe the catalog or a game's own files
      (`src/puzzle/README.md`, `docs/new-game.md`, `docs/engine-catalog.md`)

## 4. Keeping it so

- [ ] 4.1 A fast check that every literal glob matches a file, seen to fail
      on a planted pattern (design.md § "Keeping it so")
