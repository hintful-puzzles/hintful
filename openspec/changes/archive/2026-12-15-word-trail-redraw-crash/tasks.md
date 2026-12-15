## Next

Done; archive with the last commit.

## 1. Reproduce

- [x] 1.1 A test that deals Word Trail's default board, breaks a clue of its
      second board kind, and redraws; see it fail with the `reading '1'`
      TypeError at `live-errors.ts`. (The case in `wordtrail.cases.yaml`
      breaks `lengths`, which is the kind that crashes: it failed with
      `reading '0'` at `live-errors.ts:153` before the fix.)

## 2. Fix in the engine

- [x] 2.1 One placement per clue kind in `render/setup.ts`; a kind with
      none throws when the game is built.
- [x] 2.2 `errorWords` reads the placement; a board kind not beneath the
      board is drawn by its cells.
- [x] 2.3 Lower `maxAllowedComplexity` in `biome.json` if the new maximum
      allows. (It does not: three functions sit at 130.)

## 3. Verify

- [x] 3.1 The test passes; the fill games' render scenarios are unchanged.
- [x] 3.2 Run the app on Word Trail: break a trail and a length, and see each
      drawn in error with the board still repainting. (A trail cannot be
      broken by play; both lengths were, and the board repainted.)
