## Context

`Game.statusParts` returns a game's own parts, and `midend/status-line.ts` joins
them after the moves. The count of clues left is already the engine's, joined in
`src/engine/fill/game-hooks.ts`.

## Decisions

- **The rule decides, not a list.** Which games count is derived from what each
  game is where that can be done, so a new game gets its count unasked.
- **Settle first why the clue games lack the count.** Find what turns it on in
  `game-hooks.ts` and why Range, Light Up, Slant and Towers are outside it. It
  may be deliberate for one of them.
- **A count tells nothing the board hides.** It counts what the player placed
  against what is known at the start, and never says whether a piece is right.

- **A clue is counted by what its meaning says**: its number equals something
  counted or added up, and it sits at a square, a point, a slot or a line. Range
  and Light Up were outside the old count because `play.plain` left them out, as
  numbers with no block to draw done; Slant and Towers because only a number on a
  square was ever counted. None was left out for a reason about the count.
- **A clue is met** where its meaning holds of the values the answer check reads,
  and no undecided one was read to say so. A board that may be left open reads an
  open square as blank, so a 0 may be met from the start.
- **A game names its pieces and states the formula of those left**
  (`play.toPlace`), which the engine evaluates. What is known at the start is a
  different thing in each game (trees, a fleet, a set), so it is stated.
- **A reference aid does not stand in for the count.** Dominosa has one, and the
  owner named it for a count.
- **A solved board counts nothing.** Bricks could say a clue was left beside
  `COMPLETED!`, where a square was left open.
- **The compiler holds a game to the rule**: a board that may be left open and
  counts nothing does not compile without `play.uncounted`.

## The games, sorted

- **Pieces**: Boats, Dominosa, Fourfold, Galaxies, Magnets (tiles, since how many
  are magnets is not known), Norinori, Pentominoes, Rectangles, Star Battle,
  Tents, Wordtrail; and Separate, which the proposal's list left out because it
  says its letters.
- **Clues**: ABCD, Bypass, Kakurasu, Light Up, Pattern, Range, Slant, Towers,
  Tracks, Undead.
- **Nothing, the player fills the board**: Adjacent, Ascent, Clusters, Crossing,
  Filling, Group, Keen, Lamps, Map, Mathrax, Path, Rome, Salad, Seismic,
  Signpost, Solo, Subsets, Unequal, Unruly.
- **Nothing, how many is not known**: Singles.
