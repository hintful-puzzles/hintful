## Next

Task 7: tasks 1 to 6 are archived. Then archive this route and write
`next-games`' tasks.

## 1. Contracts

- [x] 1.1 `mode-contracts-ask-only-what-is-used` archived

## 2. Saves

- [x] 2.1 `old-saves-keep-opening` archived

## 3. Fill modes

- [x] 3.1 `fill-modes-own-their-board` archived

## 4. Built-ins

- [x] 4.1 `builtins-declare-their-classes` archived

## 5. Guards

- [x] 5.1 `guard-exemptions-live-with-the-game` archived

## 6. The route for a new game

- [x] 6.1 `one-route-for-a-new-game` archived

## 7. In passing (each read from code 2026-12-19; re-check first)

- [ ] 7.1 `Game.input`, `validateParams`, `callouts` and `animLength` are
      supplied by all 67 games: make them required, delete the fallbacks that
      never run (`midend-hints.ts` `rulesCallouts`) and the false doc on
      `Game.callouts`.
- [ ] 7.2 `src/puzzle/worker/engine-surface.ts` restates 51 of `EngineCore`'s
      methods by hand: derive it with `Pick` of the board-free and board-bound
      subsets.
- [ ] 7.3 Undoing a joined drag runs `step()` once per entry
      (`midend.ts` undo/redo), so only the last link animates and N status
      changes are sent.
- [ ] 7.4 `fill/deal/sightlines.ts` `uniqueFilling` walks every combination
      with no cap: bound it, or show the sizes that reach it are bounded.
- [ ] 7.5 A provenance comment at each inlined definition's expansion in
      generated code (Path's techniques are 4,000 to 7,000-line functions with
      none inside).
- [ ] 7.6 `old-saves.test.ts` compares no mark a mode keeps for spans (limits)
      or a tiling (corner and pair notes): record them for a save that holds
      one, without rewriting a committed position.
- [ ] 7.7 No game has a test file, so `slow.ts`'s `collectingGame` finds no
      game and a hook narrowed to a game deals its `tiers` cases at CI's one
      board: hand `deepBudget` the game's id (`absent-tiers.ts`), and retire
      what still reads a game's own files (`test-cost.ts`'s `reportGames` and
      per-game budget, `docs/testing.md` § "Narrowing a game's own sweep").
