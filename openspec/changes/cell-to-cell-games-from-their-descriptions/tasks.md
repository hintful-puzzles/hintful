## Next

1.1: Pegs is drafted in design.md § "Pegs drafted" (schema and game code read;
the compiler read for names only) and Ballsort's likewise. Remaining: read
the compiler's `compile-position-play.ts` and `-deal.ts` for the *met* items
and mark each, then tick 1.1. Two gaps the drafts found, not in the proposal:
a per-choice bound on a size (both games), and sizes computed from settings
(Ballsort).

## 1. The shared gesture

- [ ] 1.1 Draft Pegs and Ballsort's `play`, `draw`, `deal` and `hint` keys
      in design.md, and run both drafts through the schema. Verify: every
      gap is marked met or new, and each draft parses.
- [ ] 1.2 The gesture that carries a source to a target (design.md
      decision 1): the pointer's drag, the tap then the tap, and the cursor's
      pick up and put down, on a fixture of its own. Verify: its tests
      press, drag and key each way, and a plant for `npm run probe`.

## 2. Pegs

Each capability lands on a fixture of its own, with a plant for
`npm run probe`, its schema text and the guide a porter would look it up in.

- [ ] 2.1 Its settings and the ID: a board's shape as the squares that
      hold no hole. Verify: Pegs' fixture descs and params strings read and
      written back unchanged.
- [ ] 2.2 `draw` of discs, the drag's peg under the pointer, the held peg
      of the keyboard. Verify: the render tests, and the board beside the
      hand-written game in both schemes.
- [ ] 2.3 The deal: Cross and Octagon by shape, Random by jumps played
      backward. Verify: every dealt board is finished by the planner, on
      every menu board.
- [ ] 2.4 The hint: the finish search by name, its traps, packages and
      strandings as facts (decision 3). Verify: the fixture's hint, asked
      again after each move, finishes its boards, and its steps against the
      hand-written game's on the same boards.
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
