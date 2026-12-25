## Context

The rules are the owner's own answers, as a player of the game, and a page that says the
same (<https://playgama.com/game/sort-streak>). Yukon solitaire is the nearest relative: a
card moves with everything on it, and only the cards that meet must match.

## Decisions

- **No new strings arrive.** In Sort Streak a done pot is followed by a loaded string the
  player has not seen. A hint must not rest on what the player cannot see. A queue in
  plain view may be a later setting.
- **Nothing of Sort Streak is copied**: not its name, flowers, pots, bell, shelf, "IQ" bar
  or levels.
- **It is a game of its own and not a ruleset of Ball Sort**: what moves, where it lands
  and where a color ends all differ.

## Measured, 2026-12-25

By a throwaway solver, on beads dealt at random with the colored strings full. "Joins at
random" is a player who always makes a move that puts like beads together where there is
one, and any move where there is none, for 300 moves:

| Colors | Beads a string | Free strings | Can be solved | Shortest, median | Positions searched, most | Joins at random, does not finish |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 4 | 1 | 40 of 40 | 9 | 21 | 28% |
| 4 | 4 | 1 | 40 of 40 | 14 | 120 | 49% |
| 5 | 4 | 1 | 40 of 40 | 18 | 181 | 65% |
| 5 | 5 | 1 | 40 of 40 | 22 | 454 | 72% |
| 6 | 6 | 1 | 16 of 16 | 32 | 2,569 | 90% |
| 6 | 6 | 2 | 16 of 16 | 33 | 2,618 | 2% |

- **One free string is the puzzle; two are practice.** So difficulty can be how many
  strings are free, then how many colors.
- **Every board dealt could be solved**, so the deal is a shuffle and a check.
- **The search is small**, because it has a bound that is nearly exact: the count of beads
  whose neighbor above, or string at the top, is of another color. A move mends at most one
  such place, and the shortest way out was one move more at the median.
- Few single moves on the way were fatal, 1% to 4% with one free string. Boards are lost a
  little at a time, so the hint should say early what a move costs.

## The hint

That bound is a reason a person can hold: each move should bring a bead to its own color.
What needs saying is why this one first. To be tried: the run it frees, the string it
empties, that the only free string would be filled by a run that cannot leave it, and that
a color's own string must be cleared before it can be finished.

## What it can share

Ball Sort's tubes: their drawing, their layout, the pick-up and the drop, its search's
judging of dead ends (`deal.tubes`, which only Ball Sort names).

## What the engine lacks

- A run of several colors held, flown and dragged: `tubes-draw.ts` was read as taking one
  color.
- Picking up at any bead and not the top alone, by pointer and by keys.
- A tube with a color of its own, shown with that color's symbol.
- A deal of full tubes of which each has a color.

## Risks

- A finger must hit one bead of a string of six on a phone.
- The board is long: 32 moves at 6 colors of 6. The menu should begin at 3 or 4 colors.
