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

Settled by walking shortest lines, 2026-12-25. Nearly every move of one puts a bead in
place; the few that do not hang a run on an empty string. So what a step says is why this
move comes now: it finishes or clears a string, or it readies the next move.

- The bound of design.md § "Measured" is one short whenever no move mends anything, which
  is every dealt board of one free string. Counting that move too took the search from
  thousands of positions to tens or hundreds taken up, 20 ms at the median and 0.4 s at
  the worst for 40 to 48 beads by the compiled moves.
- A lost board reaches almost nothing: its proof lists 2 to 6 positions at the median. So
  every other move can be judged, and the hint says when each of them loses.
- A run may hold several colors, so a sentence that names a color names one bead's: the
  run's first, the one uncovered, or the one the next move takes.

## What it shares, and what the engine gained

It is Ball Sort's `tubes` with one key more, `hangs`, which names the definition of each
string's color. The drawing of strings, picking up at any bead, the ID read from the top
and the planner `mends` are the engine's, tested on the `hanging` fixture.

## For the owner

Built as proposed, with these choices of ours:

- **The name, Beadwork.** String Sort and Bead Sort find it in the catalog's search.
- **The menu** begins at 3 colors of 4 and goes to 8 of 6 with one free string, then two
  boards with two free strings as practice.
- **Any bead is picked up**, with somewhere to go or not (the owner, 2026-12-26: one that
  stayed down read as a fault). Ball Sort's tubes and Pegs' pegs the same: the engine reads
  what a carry takes off its move's source alone.
- **A finished string's beads run up it into their square**, one after another (the owner,
  2026-12-26, liking the game and asking that they not vanish at once). They shrank in place
  before, on the eased clock every move has, whose later parts pass unseen: a move of several
  parts takes the plain clock (`render/easing.ts`' `uneased`).

## A finished string goes away

The owner, 2026-12-26, after playing: "a collected string should not always clear out, as it
makes things too easy". In the game they have in mind a finished string goes entirely, a
hidden mixed one comes in its place, and a second free string comes only when no more are
left; "I'm not sure we need all this complexity, but we just shouldn't make it too easy".

**Decided: a finished string goes away with its beads, square and all, and leaves no free
one.** The free strings are the ones dealt, all game long. Measured by a throwaway script, 60
random deals a size with one free string; the plain player takes at random any move that
puts a bead in place, four games on each of 25 boards:

| Colors x beads | Frees a string (now): wins | Goes away: wins | Goes away: solvable |
| --- | ---: | ---: | ---: |
| 3x4 | 82% | 82% | 60 of 60 |
| 4x4 | 47% | 39% | 60 |
| 6x4 | 21% | 7% | 56, 4 not settled |
| 6x5 | 16% | 10% | 56, 4 not settled |
| 6x6 | 8% | 4% | 57, 3 not settled |
| 8x6 | 1% | 1% | 46, 14 not settled |

**New strings coming in was tried and left out.** With three waiting, and their colors mixed
through the board, 0 to 12 of 60 deals were solved with one free string, most of the rest
settled neither way in 40,000 positions, so a deal could not be promised to finish. Hidden,
they would also make a dead end something neither the player nor Check & save can see. It
could come back as a ruleset with the waiting strings in view, if the owner wants a longer
game.

**Measured again by the compiled game, 2026-12-26**, the search given its full 400,000
positions: all 60 deals of each menu size up to 5x5, and of 6x4, were solved, and all 40 of
each larger one on the menu, 0.3 s at the most (8 colors of 6). So what the table calls
not settled was solvable, no deal is thrown away, and the menu stays as it was. The plain
player wins 49 of 60 at 3x4, 30 at 4x4, 14 at 5x4 and 7 at 6x4, 1 of 40 at 6x6, none at 8x6,
and every board of two free strings. A few lost positions take 1 to 3 s to prove lost.

**A string gone keeps its place empty**, so nothing the player has learned the place of
moves. The win's highlight passes over the empty places too: on the one free string left it
would hardly be seen.

**The cost**: a game in progress that has hung beads on a finished string cannot replay those
moves. IDs name the same deals. Say so to the owner when it is pushed.

## Risks

- A finger must hit one bead of a string of six on a phone.
- The board is long: 32 moves at 6 colors of 6. The menu should begin at 3 or 4 colors.
