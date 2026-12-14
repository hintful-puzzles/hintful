## Next

2.1g: the flip.

The probed rim (2.1b), the check (2.1c) and the hint's rings on a slot and
on the button (2.1e) have been seen only as rendered fixture frames: the flip
looks at them in the app, in both schemes, held and by keyboard. The flip
writes Black Box's `probed.says` and its `ray`'s `says:` from today's `steps:`
words.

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

- [ ] 2.1 Blackbox born.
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
  - [ ] 2.1g The flip.
- [ ] 2.2 Mines born.
- [ ] 2.3 Guess born, the `code` skeleton retired with it.
- [ ] 2.4 Wordguess born.

## 3. Judged

- [ ] 3.1 The family judged (design.md § "The figures (3.1)"), against a
      worktree of the baseline; `test:hint-sweeps` and the gate pass; the
      route's task 1.7 taken up.
