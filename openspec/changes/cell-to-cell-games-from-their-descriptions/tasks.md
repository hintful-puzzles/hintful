## Next

5.2, the planner's cost (design.md § "The two judged"); then archive.

## 1. The shared gesture

- [x] 1.1 Draft Pegs and Ballsort's `play`, `draw`, `deal` and `hint` keys
      in design.md, and run both drafts through the schema. Verify: every
      gap is marked met or new, and each draft parses.
- [x] 1.2 The gesture that carries a source to a target (design.md
      decision 1), on its own fixture, with a plant for `npm run probe`.

## 2. Pegs

Each capability lands on a fixture of its own, with a plant for
`npm run probe`, its schema text and the guide a porter would look it up in.

- [x] 2.1 Its settings and the ID: a board's shape as the squares that
      hold no hole. Verify: Pegs' fixture descs and params strings read and
      written back unchanged.
- [x] 2.2 `draw` of discs, the drag's peg under the pointer, the held peg
      of the keyboard. Verify: the render tests, and the board beside the
      hand-written game in both schemes.
- [x] 2.3 The deal: Cross and Octagon by shape, Random by jumps played
      backward. Verify: every dealt board is finished by the planner, on
      every menu board.
- [x] 2.4a The finish search by name on the fixture: its line, Solve, the
      steps `last` and `plain`. Verify: its first jump is the hand-written
      search's on every menu board, and the hint finishes each dealt board.
- [x] 2.4b The hint's traps, packages, rival judging and strandings as facts
      (decision 3), and the jump marks. Verify: the fixture's steps against
      the hand-written game's on the same boards, rung for rung.
- [x] 2.5 Pegs flipped, its tests as data, its spec delta, `npm run flip --
      pegs` and `npm run play-smoke -- pegs`.

## 3. The change so far

- [x] 3.1 Record Pegs' lines, what it used and its cost in design.md, and
      read Ballsort's gap list again against the engine it left. Verify: each
      gap is marked met or new at that commit.

## 4. Ballsort

- [x] 4.1 Draft Ballsort, and measure the compiled pour against
      `solver.ts`'s (decision 4). Verify: as 1.1.
- [x] 4.2 Its settings and the ID: tubes written bottom up, split by commas.
- [x] 4.3 `draw` of tubes that fill from the bottom, rows reflowed to the
      width, the run picked up rising out of its tube, the pour in flight.
      Verify: as 2.2.
- [x] 4.4 The deal: balls shuffled into tubes, and the per-spare bounds.
      Verify: two-spare menu boards sorted by the old search on 100 seeds;
      the planner's gate is 4.5's.
- [x] 4.5 The planner that searches every reachable position (decision 4),
      and the steps' effects as facts. Verify: as 2.4.
- [x] 4.6 Ballsort flipped. Verify: as 2.5, for Ballsort.

## 5. Judged

- [x] 5.1 Judge the two (design.md § "The two judged"; no game was born).
      Verify: `npm run test:hint-sweeps`, then the gate, pass.

- [ ] 5.2 The planner's cost (5.1, figure 4): `reaches`' sweep makes
      the 9h4e2 deal go over 100 ms in some deals and the 10h5e2 deal 1.6
      times dearer (229 / 371 ms), and every Ball Sort hint 1.8 times. Measure
      where it goes (`compare-cost`'s instructions, `--predictable`), fix it
      in the engine, and take the figures again. Verify: 9h4e2's deals under
      100 ms in 12 of 12; the walk no more than 1.3 times the hand-written.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
