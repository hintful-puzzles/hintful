## Context

`research/technique-check/candidates/nurikabe.description.yaml` states the rules, a
play and a deal, and the engine deals from it. It moves to
`src/games/nurikabe/` and the candidate goes.

## What the screen found, 2026-12-31

Twenty boards a size, islands grown at random and a number on each:

- **One answer on 7, 7 and 5 at 3x3 to 5x5, and 1, 2 and 0 at 6x6 to 8x8.** A deal
  that throws boards away will not reach a playable size: it needs a mend, such
  as moving a number within its island or a square between island and sea where a
  second answer differs. Fourfold's and Norinori's mend regions so
  (`engine/generate/mend-division.ts`); ask first what a mend for both would be.
- **Four inherited techniques move something and finish nothing**:
  `fourfold.square`, `norinori.partner`, `norinori.alone`, `range.capped`. They were
  not proved sound here, only never wrong on 19 boards.
- **`range.cut` and `range.reach` are refused as stated.** Keeping one group
  joined is the sea's rule too, so look at what they read before writing anew.

## Before you start, answered 2026-12-31

- **A game of its own.** It shares Range's joined ground and Fourfold's 2×2 rule,
  and keeps neither's ladder: Range's numbers count a line of sight and
  Fourfold's regions are given. So no modifier, ruleset or setting of either.
- **Nothing inherited from an author**: it was never in the collection it began
  from, so there are no known faults to triage.
- **None of the interface risks**: the board is settled when dealt, there are no
  editor letters, and no printing is promised.

## The deal's mend

**It is the engine's**: the sample `clumps` (`fill/deal/clumps.ts`), for any game whose answer is groups of
one value in a ground of another that stays joined. A mend of a grown partition
(`mend-division.ts`) moves a square between regions that are given, and here
the groups are the answer, so the two share their rules and not their moves.

A prototype outside the tree, with plain deductions as its judge, measured on
square boards on 2026-12-31:

| Boards | Finished as drawn | Mended | Median, longest |
| --- | --- | --- | --- |
| 7x7 | 0 of 82 | 30 of 30 | 9 ms, 86 ms |
| 10x10 | 0 of 68 | 15 of 15 | 90 ms, 0.7 s |
| 12x12 | 0 of 41 | 10 of 10 | 0.3 s, 2.6 s |
| 15x15 | 0 of 104 | 6 of 6 | 11 s, 39 s |

Each had at most three islands in ten of one square, and none larger than the
board is wide (8 at 10x10).

- **The draw** starts from all sea and breaks a 2×2 of it at a time, at a square
  that leaves the sea joined and its island no larger than the most. Eight times
  in ten it takes one that grows an island, where there is one. Scattering squares
  instead leaves a 2×2 on nearly every large board.
- **The mend** takes a square the deductions left open and, evenly, either turns
  it or a neighbor, or moves the number of an island at or beside it to another of
  its squares. A move that breaks a rule is refused. One that leaves more squares
  open is taken back, but one in eight may leave up to three more. After four
  times the width in moves without a new best, it draws again.
- **Both moves are needed.** At 10x10 with the same islands, turning alone took
  214 ms a board and both 90 ms; moving numbers alone did not deal 15 boards in
  110 s.
- **Hold down the islands of one square.** Uncapped, they were over half of all
  islands, and such a board is little but ones. A cap of three in ten costs 90 ms
  at 10x10 and one of two in ten 750 ms, so three.
- **Built, and measured on the `clumping` fixture**, whose six techniques are what
  this game's ladder starts from: every seed tried dealt, in a median of 16 ms at 5x5
  and 138 ms at 7x7 at its upper tier, and 0.7 s at 7x7 at its lower. 10x10 takes
  2 s, up to 6.7 s, where the prototype took 90 ms with more techniques and a solver
  written for it. So look at 10x10 again once the ladder is the game's own.
- **`range.cut` does not carry** because it takes every square not ruled out to be of
  the group. The sea's reading is `cut_cells` over the squares known to be sea.
