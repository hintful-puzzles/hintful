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

## The engine's dealer, 2026-12-31

`screen-deal.ts` compiles the description with its techniques taken out, draws
by its `deal.sample` and counts by the engine's search, which then has only the
rules' violations to go by. Twenty boards a size, 12 seconds a game:

| Game | Board | One answer as drawn | With its regions mended |
| --- | --- | --- | --- |
| Fourfold | 4x4, 5x5 | 6, 0 | 4, 8 |
| Norinori | 4x4, 5x5 | 5, 8 | 10, 11 |
| Star Battle | 4x4, 5x5 | 15, 3 | 17, 16 |
| Bypass | 3x3, 4x4, 5x5 | 11, 2, 5 | |
| Range | 3x3, 4x4, 5x5 | 20, 20, 20 | |
| Kakurasu | 3x3, 4x4, 5x5 | 19, 19, 19 | |

- **A share as drawn is no verdict on regions.** They are the clue, and the
  deal moves squares between them until they settle the board, so the screen
  does too, asking the search for a second answer where the deal asks the
  techniques.
- **Nor is a share of none where the deal chooses its clues.** Rectangles,
  Sheepfold and Guess, which deal well, showed 0 of 20 at 4x4. What the report
  says of such a deal is still open (tasks 3.3).
- **Bypass by z3 is asked with a clue in every gap**, and by the dealer in about
  half, since a gap with none is part of the puzzle: the two shares differ.
- **Some deals need their techniques** (Unruly's build, Palisade's mend), or
  name them in `play` (Net, Ascent). A game the dealer draws no board of goes
  to z3, and the report says why. Net is needed for 4.1.
- With clues hidden, the control, none of the games above had one answer.
- **A game is screened in a process of its own**, so one that outgrows its heap
  is reported and the rest go on: seen with a heap of 180 MB, where Bypass by z3
  ran out and Kakurasu beside it finished.

## The family's techniques, 2026-12-31

`screen-ladder.ts` puts the family's techniques into the candidate's words and
runs them on the drawn boards that have one answer:

| Game | Finished | Alone |
| --- | --- | --- |
| Salad | 60 of 60 | `latin.hiddenSingle` 60, `latin.fish` 60 |
| Star Battle | 11 of 51 | none |
| Norinori | 3 of 34 | none |
| Fourfold | 0 of 18 | none |
| Range | 0 of 60 | none |
| Bypass | 0 of 18 | none |

- **A technique is refuted on boards of known answer, not proved**: asked at
  part-filled positions, it is dropped where it loses the answer. A proof is
  `inherit`'s, at up to ten minutes a technique. Group's laws were refused on
  Salad so, and no technique of their own was refused on Fourfold, Range, Norinori or
  Star Battle, which these finished 20 of 21, 24 of 24, 20 of 24 and 23 of 24.
- **A low share is not a fault.** It says that the game needs ideas of its own,
  which Fourfold and Bypass did. A share near all by one technique says shallow.
- A technique that runs on placing (`boats.touch`, `lightup.shine`) is not run,
  and the report names it.

## Nurikabe from its rules alone, 2026-12-31

`candidates/nurikabe.description.yaml` states the rules, with no deal and no
play, and the screen takes it. By z3, 45 seconds: one answer on 4 of 10 boards
at 3x3 and 2 of 4 at 4x4, too few to judge it by.

- **The control was wrong here.** With no number shown a Nurikabe board has no
  answer, and "no second answer" was counted as one. It now asks too whether the
  board still allows the answer drawn.
- **It needs a sampler to go further**: z3 draws few boards, and the family's
  techniques are tried on the engine's boards alone.

## Decisions

- **Deduction games first.** A planning game needs no single answer, and
  December's review found that no planner had a second user (the archived
  `next-games`, design.md). Planning games stay chosen one at a time.
- **The engine's own dealer is asked first, and z3 where it draws nothing**: it
  is faster by far and reaches loops and dealt regions.
