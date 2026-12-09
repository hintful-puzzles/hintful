## Next

2.4b: the rest of Pegs' hint. 2.4a built `finishes` and the line (design.md
§ "Pegs' finish built"); what is left is the facts a step says and the jump
marks, each on the fixture beside the hand-written `hint.ts` it must say the
same as: a rival jump that cuts a peg off now or after any reply (`trap`,
`trapSoon`: a dead-end claim's witnesses on the board the rival leaves, the
engine's packed `frozen` checked against the compiled claim, as `agrees` checks
the jump); a package (a run of three or six jumps whose only net effect is
to empty a row, a column or a block of two by three); the rival judging
(`judgeRivals` over `JumpBoard`'s `judge`, verdicts `only`, `onlyThese`,
`alsoThese`, `anyJump`); stranded pegs (`joins`, `leavesAlone`, from a
definition `alone`); and the jump marks, an arrow on each jump an outline
names, stripes across a jump's three squares, left by 2.2: a mark sort `jump`
that is a move of the game, drawn from the carry gesture's `from` and `to`.
Verify as 2.4 says. `target: col` waits for Ballsort (4.x).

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
- [ ] 2.4b The hint's traps, packages, rival judging and strandings as facts
      (decision 3), and the jump marks. Verify: the fixture's steps against
      the hand-written game's on the same boards, rung for rung.
- [ ] 2.5 Pegs flipped, its tests as data, its spec delta, `npm run flip --
      pegs` and `npm run play-smoke -- pegs`.

## 3. The change so far

- [ ] 3.1 Record Pegs' lines, what it used and its cost in design.md, and
      read Ballsort's gap list again against the engine it left. Verify: each
      gap is marked met or new at that commit.

## 4. Ballsort

- [ ] 4.1 Draft Ballsort, and measure the compiled pour against
      `solver.ts`'s (decision 4). Verify: as 1.1.
- [ ] 4.2 Its settings and the ID: tubes written bottom up, split by commas.
- [ ] 4.3 `draw` of tubes that fill from the bottom, rows reflowed to the
      width, the run picked up rising out of its tube, the pour in flight.
      Verify: as 2.2.
- [ ] 4.4 The deal: a shuffle kept where the search sorts it. Verify: every
      menu board's deal is sorted by the planner, and timed on 100 seeds.
- [ ] 4.5 The planner that searches every reachable position (decision 4),
      and the steps' effects as facts. Verify: as 2.4.
- [ ] 4.6 Ballsort flipped. Verify: as 2.5, for Ballsort.

## 5. Judged

- [ ] 5.1 Judge the two by `docs/descriptions.md` § "Judging a family moved
      onto its description" in design.md, say why no new game was born or
      which was, and record what they showed in `describe-the-whole-catalog`'s
      gaps.md. Verify: `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on as
  `describe-the-whole-catalog`'s `## Next` says.
