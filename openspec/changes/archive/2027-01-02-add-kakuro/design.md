## Context

The description is `src/games/kakuro/kakuro.description.yaml`, begun from the
screen's candidate, which goes when the game lands.

## Before you start (1.1)

- **A game of its own.** Crossing shares the look of its walls and runs and none
  of its techniques: a list of numbers says what a Crossing run holds, a sum
  here. Killer Solo shares sums and has its rows, columns and blocks besides.
- Not from upstream, so no author's notes to triage. No board is decided at the
  first click, and nothing is an editor's.

## Dealing it (1.2), 2026-12-31

- **Digits drawn at random never made a board**, and mended against the ladder
  they do, to 11x11. The mend redraws a digit where the ladder stops
  (`src/engine/fill/deal/redrawn.ts`), as Nurikabe's turns a square; the walk is
  one module (`mend-walk.ts`). By the engine, twelve deals of twelve at 5x5, 6x6,
  8x8 and 10x10 at both tiers: 10x10 in 0.2 s at the median, 2.8 s at worst.
- **It counts the digits left, not the squares open**: 7x7 dealt twice as fast.
- **More walls and shorter runs mend sooner.** At a quarter walls 9x9 took
  17,000 solves, at 35% 1,200 to 2,200. The deal asks for 35%, runs of at most six.
- **Biasing the digits to telling sums first** gained little, so it is not done.

## The board

- **A run's number stands on the wall before it**, where a printed Kakuro has
  it, so the first row and column are all walls and a size counts them. A wall
  may hold two numbers, across and down, drawn by `play.heads` (`fill/heads/extra.ts`).
- **The walls keep a half turn**, past that first row and column, always: a
  printed board's do, and it costs the deal nothing measured.

## The ladder

- **`sum.sets` reads a run** (Easy): the kind Killer Solo places on a cage takes
  any squares and a total. The screen counted only techniques already placed on
  a cage, and so found none that reads a sum of a run.
- **`fill.support` reads it whole** (Normal), Keen's on a cage: the ways to fill
  the run from its squares' own notes. Easy finished none of 40 boards mended
  for it at 7x7 and 9x9, so the two tiers stand apart by themselves.
- **A set reuses no digit the run holds.** Read without that, Easy's ladder stopped
  on 411 of 4,133 half-filled boards whose digits were all right, and with it on
  none of 6,958 (2027-01-01): a digit more must never leave the hint less to say.
- **The hint pencils in only as needed**: 0.88x to 0.98x the steps of filling every
  mark first, at every size measured.
- **A cold reader** found the sets step false where the squares' marks were part of
  its reason. It says so now, in an arm of its own (`noted`), and the last open
  square of a run has one too.
