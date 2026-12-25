## Context

The prototype is `research/four-in-each/` (2026-12-26), and says a clear yes. What is
said of the engine's code was read or inferred on 2026-12-25: re-check it.

## What it can share

- **Norinori's deal** (`src/engine/fill/grow.ts`, `generate/mend-division.ts`): the
  answer first, then regions grown round it and mended until the board finishes at the
  tier.
- **Pentominoes' places** (`solve/describe-runtime/pentominoes.ts`): each place a piece
  can lie is an element, with its shape, squares and rim, and a formula reads them.
- **Range's and Singles' joined squares**, for the shaded squares in one piece.

## What the engine lacks

Read 2026-12-26.

- A sampler of four-square pieces, no two of one shape side by side, all joined and with
  no 2×2.
- Places of pieces of four squares: the pentominoes' own, taken over any size of piece,
  and not a second copy of them.
- A partition grown round each piece. `grow.ts` finds the pieces by which squares join,
  and here they all join into one, so the sampler has to hand on which piece each is of.
- Laying the undecided part of a board again. `mendDivision` moves squares between
  regions and holds the answer still.

## The prototype, what it says

**It deals, and most of a board needs nothing tried.** 200 boards at each size and tier,
each refused where the tier below finishes it, several runs at once on a busy machine, in
ms: the median, the 95th of 100 and the most.

| Rung, with those before it | 6x6 | 8x8 | 10x10 |
| --- | --- | --- | --- |
| 0 `places`: the places left in one region all cover a square, or none does | 16, 55, 88 | 70, 264, 404 | 182, 632, 835 |
| 1 `joined`: a square without which the shaded squares can't all join | 94, 396, 670 | 271, 1002, 1703 | 944, 2839, 7134 |
| 2 `ahead`: a square that, shaded, leaves a region beside it no place | 94, 506, 795 | 305, 1145, 2084 | 606, 2151, 6105 |
| 3 `beside`: a place that leaves a neighbor none, or cuts the shaded apart, is out | 123, 564, 1274 | 418, 1567, 3382 | 735, 2797, 4494 |

- **One answer.** The solver assumes no unique answer, so a board it finishes has one.
  On all 800 boards at 6x6 a search sharing no rule with it found the dealt answer and no
  other. It can say no: one clear square moved to another region let in a second answer on
  516 of them. The larger sizes rest on the solver alone.
- **The places need no mark.** The solver keeps no place it has ruled out: each step reads
  them again off the squares. A step looks at one or two at the median, the easiest step
  taken first, and at most 4 on 95 of 100. The hardest step of a board looks at 2 at rung
  0 and 3 to 5 above it, at the median. A few boards have a step of 8 to 16, which a tier
  should refuse by a limit in the technique.
- **A place is out**, read off the squares alone, where it leaves a shaded square of its
  region uncovered, covers a clear one, closes a 2x2, lies by a finished piece of its
  shape, or has only clear squares round it.
- **The harder rungs are needed seldom**: a board of rung 1 or 2 uses its own rung for one
  square at the median, and one of rung 3 for one or two. `beside` rules out one place a
  step, and two at the most seen.
- **The pieces first**, as densely as they go, all joined: 6, 10 and 16 regions by size,
  1 to 3 of them of four squares only.
- **Then the regions**, each square given where it adds the fewest places, and clear
  squares moved while the solver gets further. sen-ltd/lits (MIT) does the same.
- **What does not mend is laid again in part.** The regions wholly decided are kept and
  the rest dealt afresh, up to 12 times. This is what makes it quick: a 10x10 at rung 0
  took a median of 3.3 s without it and 0.13 s with it. Mending for longer, or from looser
  layings, was slower.

## Decisions

- **Three tiers**: Easy is `places`; Normal adds `joined` and `ahead`; Tricky adds
  `beside`, ruling out one place a step. To be settled by what the engine's ladder deals.
- **The hint names squares, never a list of places**: "however this region's four lie,
  they cover the ringed square", with the region striped and what closes it outlined.
- **Laying a part again is the engine's**, a step of `deal.grow` any game that grows
  regions round its answer could take. Try it on Norinori's larger boards, whose deals
  are slow too.

## Risks

- The compiled formulas are slower than this solver, which is written by hand. Measure a
  deal through the ladder before writing the rest of the game.
- It may feel like Norinori with a longer rule. Only play says, so it is the owner's.
