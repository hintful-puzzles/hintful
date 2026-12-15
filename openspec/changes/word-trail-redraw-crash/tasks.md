## Next

Task 1.1: rebuild the reproducer as a failing test. No open questions.

## 1. Reproduce

- [ ] 1.1 A test that deals Word Trail's default board, breaks a clue of its
      second board kind, and redraws; see it fail with the `reading '1'`
      TypeError at `live-errors.ts`.

## 2. Fix in the engine

- [ ] 2.1 One placement per clue kind in `render/setup.ts`; a kind with
      none throws when the game is built.
- [ ] 2.2 `errorWords` reads the placement; a board kind not beneath the
      board is drawn by its cells.
- [ ] 2.3 Lower `maxAllowedComplexity` in `biome.json` if the new maximum
      allows.

## 3. Verify

- [ ] 3.1 The test passes; the fill games' render scenarios are unchanged.
- [ ] 3.2 Run the app on Word Trail: break a trail and a length, and see each
      drawn in error with the board still repainting.
