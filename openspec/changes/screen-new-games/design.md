## Context

`research/technique-check/screen.test.ts` is the first part: `SCREEN=<game>`
draws boards from the rules with z3, a cell at a time at random, shows every
clue there is room for, and asks for a second answer
(`drawBoard` and `onlyAnswer` in `describe-check.ts`).

## The first run, 2026-12-31

Twenty boards a size asked for, 60 seconds a game:

| Game | Board | One answer |
| --- | --- | --- |
| Range | 3x3, 4x4, 5x5 | 17 of 17, 6 of 6, 5 of 5 |
| Unruly | 4x4 | 20 of 20 |
| Fourfold | 3x3 | 0 of 3, on a board too small for the game |
| Fourfold | 4x4 | none drawn in time |
| Bypass | | the process ran out of memory |

- **z3 is enough where clues sit on cells**, and slow: about a second a board
  at 3x3 for Range and seven at 5x5.
- **It is not where the board deals regions or the answer is a loop.** Regions
  are unknowns there, every connected one of them. Fourfold and Bypass are two
  of the games the screen must get right, so it needs a second way to draw and
  count for them.

## The control

Each board drawn is asked again with every clue hidden, and is to have many
answers. On 2026-12-31, 45 seconds a game, none had one: 0 of 60 Kakurasu
boards at 3x3 to 5x5, 0 of 8 of Range, 0 of 20 of Unruly at 4x4. With their
clues 57, 8 and 20 of them did.

## Decisions

- **Deduction games first.** A planning game needs no single answer, and
  December's review found that no planner had a second user (the archived
  `next-games`, design.md). Planning games stay chosen one at a time.
- **The second way is the engine's own dealer, to be tried first**: a
  description's `deal.sample` already draws a loop, walls and scattered cells
  quickly, and only the count of answers is then left to a search.
