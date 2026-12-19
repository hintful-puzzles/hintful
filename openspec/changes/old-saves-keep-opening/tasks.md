## Next

Task 1.1. Nothing waits on the owner. Land it before
`fill-modes-own-their-board` starts changing moves.

## 1. Saves

- [ ] 1.1 Re-check proposal.md against `save.ts`, `midend-save.ts` and the
      save guard.
- [ ] 1.2 A script writes one save per registered game: a dealt board with a
      few real moves from the game's own input (the round-trip guard's driver
      already makes them), notes and a restart included where the game has
      them.
- [ ] 1.3 Commit the saves as fixtures; the guard opens each and compares the
      position with the one recorded beside it. Plant a renamed move field and
      see the guard fail.

## 2. Upgrade

- [ ] 2.1 A per-move-kind upgrade step in the envelope's load path, run on each
      move before replay; with none registered it changes nothing.
- [ ] 2.2 Plant a move-shape change with its upgrade, and see the guard pass.

## 3. Close

- [ ] 3.1 `docs/testing.md`: where the saves live, how a new game's is written,
      and that a fixture save is never rewritten to make the guard pass.
