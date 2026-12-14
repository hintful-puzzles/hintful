## Next

2.2g: the Mines flip.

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
- [ ] 2.2 Mines born, its subtasks (numbers are design.md § "Mines"):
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
  - [ ] 2.2g The flip. Its differences, so far: a flood and a count of none
        are the fill board's drawing, and too many flags breaks the total rule
        live. A bare `m<hex>` ID is the layout it names, where the hand-written
        game dealt another at the first click; a layout ID's refusals are the
        engine's words. A chord acts on the square the button is let go on, so a press
        on one number released on another chords the second, and a number of
        none chords too. The hint's later leg reads "…and this square must be
        safe, for the 3's mine is in the striped square", a region's sentence
        no longer repeats its count, and "all 0 of the 1's mines" is "none".
        The flip drops `steps:` but `firstClick` (moved to `probed.dug`), and
        the phrases only they say. From 2.2f: the status line reads
        "Marked: N / M · … · DEAD! · Deaths: N", the count marked staying when
        dead or won; the loss blink replaces the three-step flash; the cursor
        is the fill board's; numbers do not gray when done; a typed brief ID
        holds a width and height of 3 or more.
        Its `mines.description.yaml` gains `catalog:`, `sizes.mines.max`, on `probed` `does`, `opens: 2`,
        `floods: 0`, `trap: mine`, `chords` and `dug`; `play:` with values
        1 `flag` and 2 `open`, primary 2, secondary and blank 1; the `mines`
        setting (`gives: size`, letter `n`, `onePer: 10`, `default: 10`,
        `spare: 9`, `percent: area`, `fraction: true`, `unsaid: never`);
        `id: [{held: bitmap, count: mines}]`; `unusedLetters: {a: tier, "X#":
        size, "Y#": size}`; boards 9x9n10, 9x9n35, 16x16n40, 16x16n99,
        16x30n99, 16x30n170, a board's width first.
- [ ] 2.3 Guess born, the `code` skeleton retired with it.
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
