## Next

Nothing: done.

## 1. The move

- [x] 1.1 The reader, in a leaf module that inputs and planners may both
      import, with `cellOf`'s copies gone. It is asked in searches: count what
      the check costs on the widest planner before keeping it there.
      `named-move.ts`'s `binderOf`. On nine Pairdown boards, whose merges ask
      it most inside their search, a hint of each took 3.7 ms of CPU against
      3.6 at HEAD, three runs alternating (2026-12-31), so it stays.
- [x] 1.2 The maker. Its one cast is the family's, with its reason.
      `namedMove`, beside it.

## 2. The position

- [x] 2.1 A position with a layer replaced, for the deals and planners that
      spread one and cast. No helper: a spread needs no cast once the deals are
      written on `Layers`, as they now are. `mapLayers` replaces every layer.

## 3. Close

- [x] 3.1 A source rule or the ceiling of `needless-casts-go` refuses
      another copy; see it fail. The ceilings, lowered from 58 to 34 unknown,
      399 to 370 narrowing and 278 to 272 absence. A copied reader and a
      copied maker, planted, were refused.
- [x] 3.2 Every planning game's hint walks as before. Play one that slides, one
      that carries and one whose keys make the move. All 22 planning games'
      hint-walk dumps are the same as HEAD's, one board a preset. Sixteen,
      Pegs and Sokoban played in Chrome by arrow, drag, two taps and keys.
