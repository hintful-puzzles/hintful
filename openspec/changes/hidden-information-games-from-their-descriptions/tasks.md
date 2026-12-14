## Next

2.3g. First check that CI and Gate are green on main.

## 1. Design

- [x] 1.1 The gap list and order against `fb85ee884`, in design.md
      (§ "The gap list (1.1)", § "Decisions" 1 to 5).

## 2. The games

Each its own commit, in design.md § "Decisions" 1's order: each capability
on a fixture first, with a plant for `npm run probe`, its schema text and
its guide; then the flip with its description's `play:`, `id:` and `deal:`,
cases, spec deltas, `npm run flip`, `play-smoke`,
`compare-cost --quick --times 12` (an unsettled board on 100 seeds),
`test:hint-sweeps`, and the guides updated for what it added. Each flip
reads its gap entry again against its tree. Subtasks are added as each game
starts.

- [x] 2.1 Blackbox born, its subtasks:
  - [x] 2.1a An answer held in the desc, which `status`, mistakes and Solve
        read (S1, S2).
  - [x] 2.1b A probe move that reveals clues, undone by undo (S3), at a rim
        slot (Blackbox 1): `clues.<kind>.probed`, fixture `sounding`.
  - [x] 2.1c The explicit check, its evidence and count, row and column
        marks (Blackbox 2-4, S5): `play.check`, on fixture `sounding`.
  - [x] 2.1d The deal and the ID's refusals (Blackbox 5): `sample.pinned`
        and `probe-answer.ts`, on fixture `sounding`. Densest custom boards
        count about 3x slower than by hand: 2.1f's `compare-cost` judges it.
  - [x] 2.1e The hint: a probe, the search fallbacks and the check (S4,
        Blackbox 6): `probe-hint.ts` and `probed.says`, on fixture `sounding`.
  - [x] 2.1f The status line, the range setting, the params (Blackbox 7, 8):
        `params/range.ts`, `sizeLetters` and `{#v}` in `play.status`, on
        fixture `sounding`. A game of one tier names no difficulty.
  - [x] 2.1g The flip. Its differences are in design.md § "What each flip
        changed for a player".
- [x] 2.2 Mines born, its subtasks (numbers are design.md § "Mines"):
  - [x] 2.2a A probe on a cell that floods and wins with every safe square
        open, and the death it can be, counted (Mines 1, 2, 4 but the flash):
        `probed.opens` and `floods`, fixture `digging`.
  - [x] 2.2b The chord and its preview (Mines 3): `probed.chords`, on fixture
        `digging`; `FillBoard.dead` is every square died on.
  - [x] 2.2c The answer dealt at the first probe, the desc before it and the
        superseding desc after (Mines 5): `held: bitmap`, `first-deal.ts`, on
        fixture `digging`.
  - [x] 2.2d A deal that mends the answer until the ladder finishes it
        (Mines 6): `deal/mend-held.ts`, on fixture `digging`. On Mines' own
        techniques it costs what `minegen` does on every preset (2026-12-14).
  - [x] 2.2e The hint of a dug board (Mines 7) and its load check:
        `dig-hint.ts`, `probed.dug`, on fixture `digging`.
  - [x] 2.2e2 Mines' words (Mines 8): `says:` on all five techniques, read on
        60 16x16 boards of a temporary born copy (2026-12-14); `steps:` and
        `hint.ts` still say the hand-written hint until 2.2g.
  - [x] 2.2f The status line, params, art and death flash (Mines 4, 9 to
        11), on fixture `digging`, read on a temporary born Mines (2026-12-14).
  - [x] 2.2g The flip; differences in design.md § "What each flip changed".
        `select-tests.ts` checks itself on `wordguess` until 2.4.
- [ ] 2.3 Guess born, the `code` skeleton retired with it. Its subtasks
      (numbers are design.md § "Guess", the carrier § "Decisions" 6):
  - [x] 2.3a A probed row (S1, S2, Guess 2, 3): `probed.row`, on fixture
        `guessing`, which takes typing in its squares and draws no row until
        2.3c and 2.3d.
  - [x] 2.3b The answer row (`writesRows`, on fixture `guessing`): no reveal,
        Mark-all or walk-of-notes hint, and no typing outside notes until
        2.3c. 2.3f reads `walk-steps.ts` again for a walk on full notes.
  - [x] 2.3c The working row (Guess 4, 6, 8), on `guessing`: `row-input.ts`
        and `render/rows.ts`, plain numerals. `code-rows.ts` moves into the
        fill engine at 2.4. Blank squares are not sent yet (2.3e).
  - [x] 2.3d The drawing (Guess 5, 7): rows with pegs, pictured pieces,
        note blocks, the lost board's answer and the text copy.
  - [x] 2.3e Params, IDs and refusals (Guess 1, 10), on `guessing`: a number
        setting `w`, `anyOrder`, `offLetter`, `play.boardNames`,
        `probed.blank`, `least: w` and `times`.
  - [x] 2.3f The hint on a row board (`row-hint.ts`, `row-choose.ts`); its
        ringed notes and striped row are not yet seen in a browser.
  - [ ] 2.3g The flip. Guess states `play.erase: D`, `numbers.zero`,
        `pictures.labeled` and `pegs`, and its grid's sides are `w` and `h`
        (`h` of one value). From 2.3e: its width is bounded by `times` alone,
        so first check that nothing compiled holds a set of cells in 32 bits
        (the description's `npegs` max of 30 refuses IDs that load today). The
        Custom dialog's "Allow duplicates" becomes "No duplicates"; a custom
        board is named "4x10, 6 colors" with blanks a word after, not "+
        blank". Differences 2.3d found, for design.md
        § "What each flip changed": the answer row is square cells in place of
        slots a row and a half tall in a dark well (six colors in two columns
        of three); the row being written is squares, with no bar beside it; a
        colors' keypad has a Clear key; the text copy is gained. From 2.3f: the hint reads
        the player's notes for its strikes as every notes board's does, where
        the hand-written one reasoned from the scores alone; a strike says
        "the struck magentas must go" by color name; a board that is over has
        no hint. Guess states each technique's `says`, `probed.suggests`,
        `tallies` and `words.cell: slot`, and its callouts mark `"{k}"`: read
        whether a callout's record mark is drawn on a row. Look at
        the hint's ringed notes and striped row in the app. Time a press on
        Super beside the hand-written one: the engine's took 1.1 s on the
        fixture (2026-12-14), and 2.7 s on 20 places of 10 colors, which
        refuses after two rows.
- [ ] 2.4 Wordguess born.

## 3. Judged

- [ ] 3.1 The family judged (design.md § "The figures (3.1)"), against a
      worktree of the baseline; `test:hint-sweeps` and the gate pass; the
      route's task 1.7 taken up.
- [ ] 3.2 Before 3.1 judges cost: Black Box's deal is about 60% more
      instructions than the hand-written one's for about the same tries
      (`compare-cost --quick`, 2026-12-14, 40072 to 41105), so each try of
      the probed count is dearer. On `w8h10m4M10`, 18 of 100 deals pass
      100 ms against 8, the slowest 676 ms against 440; every other menu
      board deals in a few ms. Profile the count's search and fix it in the
      engine.
- [ ] 3.3 Before 3.1 judges cost: Mines' hint walk of a `16x30n99` board takes
      407 ms against the hand-written game's 58, and a press up to 300 ms
      (`compare-cost --quick --times 12`, 2026-12-14), though it is about
      two thirds fewer instructions on the small boards. The engine's planner
      (`continuingFiring`) asks every rung of the tier where no firing
      continues, and `regions` is a third of the walk. `asked: last` on it
      halves the walk at the same steps on eight boards, but then its `more`
      and `same` forms turned up on none of 260 large boards, so it changes
      what the hint teaches. Cheapen the read in the compiler first; what is
      left after `regions` is `region`, `premiseOf`, the collector and
      `meetMarked`.
