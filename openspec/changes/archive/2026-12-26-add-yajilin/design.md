## Context

The game is built: Bypass, `src/games/bypass/`, on what the engine gained for it
(the `skirting` fixture). The prototype (`research/shade-and-loop/`, 2026-12-25) is
removed; git history has it at e7724c6bb.

## For the owner

1. The name and the art: Bypass, a loop that goes round the shaded squares.
2. A click goes round shaded, on the loop, empty, and a drag draws, with no mode.
   Comfortable on a phone? A tap never draws a line, wherever in a square it lands.
3. A square on the loop is filled yellow, as a clear square of the other shading games
   is, marked or drawn through. Too much of it on a finished board?
4. The board is solved once the loop is drawn, with nothing shaded. Should the squares
   left be shaded for the player then?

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

## Built, what was measured

Deals through the engine's ladder, 100 a board (60 at 8x10 and 10x10), 2026-12-25, ms:

| Board | Easy | Normal | Tricky | Clues left |
| --- | --- | --- | --- | --- |
| 6x6 | 13, at most 81 | 13, 36 | | 5 to 6 |
| 6x8 | 23, 53 | 23, 54 | | 7 |
| 8x8 | 41, 94 | 44, 97 | 178, 1300 | 9 to 10 |
| 8x10 | 75, 138 | 97, 209 | 266, 1583 | 12 to 13 |
| 10x10 | | 164, 471 | 412, 2582 | 14 to 15 |

- **Three tiers, not two.** The deduction one square ahead, untried in the prototype,
  is needed on most boards of 8x8 up, so it is Normal's, and the area with two ways in is
  Tricky's. The what-if of a dozen marks is dropped.
- **A thinning walk** takes the clues from 19 to 16 at 10x10 Easy and those of 0 from 9
  to 4, for about 100 ms.
- **Every technique is proved sound** on the checker's boards, each planted defect caught.
  A deal is of one answer because the ladder assumes no unique one.

## Decisions

- **The answer is the loop**, a value on each edge. A shaded square is one the loop does
  not enter that holds no clue: a mark of the player's on a square, as Tracks' `none`
  is, drawn as shading and not as a cross. A board is then done by its loop alone, and
  no second answer has to agree with the first.
- **Tap to shade, drag to draw**, with no mode to switch: what JoshMermel/yajilin does,
  and near what Tracks does. To be tried on a phone.
- **A click is the square's and a drag the loop's.** An edge is crossed by a right click
  close to it alone, the rarer mark. A right drag repeats the right click on a square,
  so it fills a run of them yellow; it crossed edges until the owner played it (2026-12-26:
  "I want right-drag to shade yellow rather than add multiple crosses").
- **One clue kind, its number and arrow in one value**, and not a kind a direction: the
  techniques read them alike.

## Risks

- Two kinds of mark on a phone: shading and drawing must not be taken for each other.
