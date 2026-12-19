## The sort (tables read 2026-12-19)

**Data about the game: moves to `cases.yaml`.**

- `REFUSED`: a game ID with no solution is an `ids` case with
  `refused: DESC_NO_SOLUTION`, which most of these games already hold and
  `born-game-cases.test.ts` already runs. The guard asks only that each game
  proving unsolvability has one.
- `WIDE_BY_NATURE`: boards. A `params` case says `wide: true`, its reason a
  comment beside it.

**A fact the engine already says: read off it.**

- `DECLARED`'s number on a piece: ink and the light number color are one
  number on every fill board, by the palette's construction, so the guard
  takes it from each fill module. The `numbering` and `matching` fixtures
  still declare it, which is what fails if it stops colliding.

**A tolerance, or a fact no game says that one guard reads: stays.**

- `LET_THROUGH`: a board that loads for want of a proof.
- `LONG_NARRATIONS`: sentences past the limit, each with a board.
- `SEARCH_REACH`: where a search gives up, and what covers it.
- `JUDGES`: the guard's own vacuity floors, not an exemption.
- `UNEVEN_FRAME`: a list or panel drawn on one side. No one member of the
  compiled module says all five.
- `NARRATES_MOVES`: not the set of planner games, since Cube, Sokoban, Slide,
  Twiddle and Same Game are planners held to the necessity voice.
- `UNJUDGED`, `UNBREAKABLE`: facts of a game that one guard reads.
- `UNREACHED`: the engine's board reads a ringed square for every game, and no
  member says a hint never rings one. "Answered on the edges" is not it:
  Bridges, Loopy, Net and Spokes are too, and are held to painting that mark.
- The rest of `DECLARED`: look-alikes judged one by one, or slots of one
  shared drawing that no member of a game names.
