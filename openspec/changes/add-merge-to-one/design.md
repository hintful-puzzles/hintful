## Context

The rules are from pages about the game (<https://www.askdavetaylor.com/how-to-play-the-linkedin-game-sumbreak-and-win>,
<https://sumbreakanswer.com/how-to-play>); none of LinkedIn's own was found. Nothing of it
is copied: not its name, its growing and fusing colored circles, its words or a daily
board.

## Measured, 2026-12-25

By a throwaway solver, on boards dealt full by splitting one number again and again.
"One way" ignores the order of the merges and which way the last one goes:

| | 3x3 | 4x4 | 5x5 |
| --- | ---: | ---: | ---: |
| Merges that end in a dead end | 50% | 60% | 64% |
| Merging at random finishes | 0.6% | 0 of 80,000 | 0 of 100,000 |
| Positions searched, median | 11 | 27 to 39 | 59 to 80 |
| Deals with one way | 16% | 6% | 2% |

- **Merging the smallest numbers first never loses a way out**, checked against a full
  search. So a board is solved in under a millisecond.
- **The smallest numbers give reasons.** At 84% to 91% of steps a smallest number has only
  one equal neighbor, so they must merge. What is left is on which of the two squares.
  The other then fails at sight in 61% to 72%, by cutting the board in two or leaving a
  smallest number with no partner; it needs looking ahead in 3% to 18%, 3 to 7 positions
  at the median; and both do in 5% to 15%.

## The prototype

Built 2026-12-25 in `research/merge-to-one/`, and private to the owner at
<https://claude.ai/artifact/SgSQpdcZ82oe8HSLJk8tgm>. `node research/merge-to-one/build.ts
<out.html>` writes the page, and `npm run scratch -- research/merge-to-one/measure.ts`
checks the solver, measures the deals and picks the twenty boards.

- **The solver holds**: it agrees with one that tries every merge in every order on 2,402
  positions of 3x3, 1,922 of them dead.
- **A board of one way is quick to deal**: 0.3 ms at 3x3, 1.3 ms at 4x4, 7.4 ms at 5x5, on
  a desktop, checks included.
- **Looking ahead grows with size**: 63% of 3x3 boards need it at one step or none,
  and 78% of 5x5 boards at more than five. Where it is needed, 3 to 5 merges at the median must
  be tried to see the wrong choice fail. This deal weights nothing toward easy boards.
- **The hint has a reason at every step of the twenty boards**, its weakest being "every way
  on gets stuck, though not at once". The game's hint owes that one a shown line of merges.

### The owner's word

"Proceed to Merge" (2026-12-27), after the prototype. They were asked two things and
answered neither apart, so the recommendations stand:

1. Whether "smallest first, with its only partner" leaves too little to think about: it is
   to be built. Mind it in the deal and the tiers.
2. Whether a merge that loses the board is told at once: no, only when Hint or Check & Save
   is asked, as Ball Sort does.

## Decisions

- **Deal boards of one way**, a cheap filter at 1 deal in 6 to 1 in 42. A loose board has
  nothing to work out.
- **Difficulty is how often the square needs looking ahead**, then size.

## What it can share

Pegs: a carry from square to square, a loss that is for good, and dealing backward
(`deal.shapes`, which only Pegs names, would be widened).

## What the engine lacks

- A deal that splits values.
- A planner for this merge, smallest first, that says which reason it has.
- Numbers drawn as pieces on such a board.

## Risks

- **"Smallest first, and its only partner" may become routine**, with only the square left
  to think about. The owner should play a prototype before the rest is built.
- Undo again and again after a dead end seen late. The hint and Check & Save must say at
  once that a board can no longer be finished, as Ball Sort's do.

## Later, if it is liked

Boards with holes or of odd shapes. Wild squares that add or double, which break the
smallest-first argument and were not measured.
