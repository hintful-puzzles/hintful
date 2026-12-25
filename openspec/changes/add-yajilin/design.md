## Context

The prototype is `research/shade-and-loop/` (2026-12-25): a solver, a dealer and
`measure.ts`. It uses nothing of the engine but the random numbers. What is said below
of the engine's code was read or inferred on 2026-12-25: re-check it.

## What it can share

- **Tracks' `play.squares`**: a square marked as holding a line or none, beside lines
  on the edges, with its pointer and its drag. `none` is a mark there; here it is half
  the answer, and no two may touch.
- **Pearl's loop**: lines drawn by a drag through squares, one loop, and the dealer of
  a loop grown at random (`deal.sample.loop`).

## What the engine lacks

- A loop that leaves lone squares: every square off it is a clue or is shaded, with no
  two shaded side by side.
- A clue of a number and an arrow, counting the squares off the line that way, and a
  painter for it.
- Techniques that go from squares to edges and back: a square with one way out, or none,
  is shaded; the squares beside a shaded one are on the loop; a count that is met or
  needs every open square; two ends that would close a loop too soon.
- A deal whose clues are chosen among the squares off the loop. Making a clue a shaded
  square changes what the other clues count, so it is not `deal.hide`, which only takes
  a clue away.

## The prototype, what it says

**It deals.** 200 boards at each size and tier, on one busy machine, in ms: the median,
the 95th of 100 and the most.

| Tier | 6x6 | 8x8 | 10x10 |
| --- | --- | --- | --- |
| 0: a square's own ways, the counts, no loop closed early | 2, 4, 9 | 9, 31, 95 | 30, 95, 192 |
| 1: and an area with two ways in | 4, 14, 37 | 35, 98, 172 | 150, 478, 1114 |
| 2: and a what-if of at most 12 marks | 24, 61, 123 | 322, 752, 1146 | 1280, 3229, 5589 |

- **One answer.** The solver assumes no unique answer, so a board it finishes has one.
  On 180 boards at 6x6 a search sharing no rule with it found the dealt answer and no
  other. The larger sizes rest on the solver alone.
- **The loop first.** Clues say only which squares are shaded, so two loops round the
  same gaps can't be told apart (JoshMermel/yajilin, `docs/generator.md`, MIT). The
  loop is annealed until about 27% of the squares are off it and few of those side by
  side, then until the tier's rules draw it alone with every square known. Before that
  step a 6x6 took a median of 454 loops; with it, one.
- **Then the clues.** Each gap starts shaded or a clue, and is changed while the solver
  gets further. Every clue the board can do without is then shaded.
- **Clues left**, the median: 6, 11 and 17 at tiers 0 and 1, by size; 5, 9 and 15 at tier
  2. About a third to a half of those at tiers 0 and 1 count 0, a tenth to a quarter at
  tier 2. Boards made by hand hold about 10% clues at 10x10 (a count of one public
  collection), so ours are richer.
- **One square never cuts the loop's area in two**, since a loop can't pass it twice. The
  rule worth having is of two ways in: the loop takes both. It was needed on 28, 67 and
  98 of 200 boards at tier 1, by size, so a tier that means its rung is dealt by
  refusing the rest.

## Decisions

- **The answer is the loop**, a value on each edge. A shaded square is one the loop does
  not enter that holds no clue: a mark of the player's on a square, as Tracks' `none`
  is, drawn as shading and not as a cross. A board is then done by its loop alone, and
  no second answer has to agree with the first.
- **Tap to shade, drag to draw**, with no mode to switch: what JoshMermel/yajilin does,
  and near what Tracks does. To be tried on a phone.
- **The menu starts from tiers 0 and 1**, 6x6 to 10x10.

## Open, for whoever builds it

- Tier 2 is a what-if of a dozen marks, which is no sentence. Which named deductions
  cover it is not measured. Try first: shading this square leaves one beside it with one
  way out; shading it leaves a clue too few squares. The rest is a tier dropped, or a
  chain walked as `docs/hints-search.md` has it.
- Whether the engine's ladder, compiled, deals tier 1 at 10x10 as fast: the prototype
  asks for the blocks again for each open square and edge.
- Fewer clues of 0 at the easy tiers. Turning a clue afterwards is all that was tried.

## Risks

- Two kinds of mark on a phone: shading and drawing must not be taken for each other.
