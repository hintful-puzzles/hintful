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

Built 2026-12-25 in `research/merge-to-one/`, removed with the game's first commit, and
private to the owner at <https://claude.ai/artifact/SgSQpdcZ82oe8HSLJk8tgm>.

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

## The engine's parts

Built 2026-12-27 on the `doubling` fixture: `deal.split`, `hint.planner.merges` and
`numbered` discs. The planner plays the compiled move, which was as fast as the
prototype's own copy. Measured on boards of one way, no number past 512, "ahead" the
merges on the hint's own line that must be looked ahead for:

| | 3x3 | 4x4 | 5x5 | 6x6 |
| --- | ---: | ---: | ---: | ---: |
| Deals a board | 4 | 7 | 33 | 304 |
| Time a board | 0.2 ms | 1.3 ms | 10 ms | 0.1 s |
| Boards measured | 200 | 200 | 100 | 25 |
| Ahead, median | 1 | 4 | 8 | 16 |
| Ahead, range | 0 to 4 | 0 to 8 | 3 to 15 | 11 to 22 |

- **A tier is one count at every size** (`ahead`), so a tier that suits 4x4 is rare at
  5x5: 4 boards of 100 there have 4 or fewer, the median of 4x4. The menu picks a tier a size.
- **The wrong square fails soon where it needs looking ahead**: after 1 more merge at the
  median, 2 at 5x5, 15 at most. At 81% of such steps on 4x4 and 63% on 5x5 every other
  merge on the way fails at sight, so arrows and "then" can say the whole of it.
  The rest must not claim that the arrows are the only way on.
- **The fixture's claim `cut` names the numbers not joined to the first in reading
  order**, which may be the larger part. The game's names the smaller side.

## The game

Named Pair Down (`pairdown`), 2026-12-27.

- **A tier is how often one must look ahead, and how far**: 2 times by one merge, 4 by two,
  7 by three, and more. The count alone called a board Easy that took four merges to see
  (the owner's playtest).
- **One merge on is drawn, and more only said** (the owner, 2026-12-27). Up to three were
  drawn as numbered arrows in a8ec44629. No other game draws a line that loses, chains lost
  their numbers in every game on 2026-10-26, and the arrows showed one way where the
  sentence says all. The one merge drawn is one that
  cannot be avoided and loses either way round, since an arrow picked as a step of the
  search stranded the same number after the right merge too in about 38% of those drawn (a
  cold reader found it). Of looks ahead that leaves unexplained none at Easy, about 40% at
  Normal and half or more at Hard.
- **Dealt boards keep one way to finish** (the owner, 2026-12-27).
- **Every board up to 2x6 and 3x4 was graded**, each way it can be turned, since the
  planner's choice reads the board in order: that shows the tiers they lack. The menu
  leaves out a tier whose deal takes over 0.5 s, and keeps to 12 lines.
- **A color a number**, the owner's suggestion of 2026-12-27: finding equals on a board of
  one color was the slow part.
- **A merge is said by its way** ("merge them to the right", the owner's words): "this 1"
  and "the ringed 1" read as the same thing when both are 1s.
- **A number is stuck once only larger ones are beside it**, not just the smallest number
  on the board, since numbers only grow. A cold reader saw it where the hint drew needless
  arrows. With the merges a dead end comes without left out, boards of 5x5 that need more
  than three merges looked ahead went from about 37% to 13%.
- **Where both have other equals** (3% of steps) the hint says they must merge and not
  why, and the help says what that means.

## Risks

- **"Smallest first, and its only partner" may become routine**, with only the square left
  to think about. The owner should play a prototype before the rest is built.
- Undo again and again after a dead end seen late. The hint and Check & Save must say at
  once that a board can no longer be finished, as Ball Sort's do.

## Later, if it is liked

Boards with holes or of odd shapes. Wild squares that add or double, which break the
smallest-first argument and were not measured.
