## Next

Done. No open questions.

## 1. The readers

- [x] 1.1 List the casts of the family with the check of `needless-casts-go`,
      and sort them by the shape they claim.
- [x] 1.2 Write the readers beside `Clues`: both are in `src/engine/fill/clues.ts`,
      which every caller imports them from.
- [x] 1.3 Decide by measurement whether they may run in a redraw or a deal's
      inner loop. They may: `compare-cost --quick` against HEAD on Solo, Light
      Up, Wordguess and Crossing moved the instructions of a hint walk by at
      most 0.5%, and of a deal by no more upward.

## 2. The callers

- [x] 2.1 Move the callers. In one commit and not one a directory, since the
      types moved to `clues.ts` with them.
- [x] 2.2 The rows' double cast is one reader's (`rowRecords`).
- [x] 2.3 A deal's sizes need no cast to be `Clues`, and neither does what the
      params give (`Given`, which is gone).

## 3. Close

- [x] 3.1 Lower the ceilings: 83 to 58 through `unknown`, 524 to 399 narrowing.
      Two boards of up to six small menu entries of every game (760 boards,
      79 games) were dealt, drawn, hinted, pressed at and saved the same here
      and at HEAD.
- [x] 3.2 Play a game with a partition (Solo), one with lists (Pattern), one
      with records (Boats) and one probed by rows (Wordguess).
