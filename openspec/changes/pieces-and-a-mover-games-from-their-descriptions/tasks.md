## Next

3.6, the flip of Sokoban, as 2.7 was Inertia's: delete its TypeScript (and
`sokoban-planner.test.ts`, which holds the description to it), give the
description its `catalog`, help, legend and `bounds`, `npm run flip --
sokoban`, `npm run play-smoke -- sokoban`, and a drag and a key by hand in
Chrome. With it: `keepTrack` across a walk, the stuck barrel outlined when
the hint refuses (§ "Built in 3.4"), and bounds that refuse a board with no
line of three inside the wall (§ "Built in 3.5": 4 by 4 deals an empty
level). § "Built in 2.7" to § "Built in 3.5" hold the costs for § 4.1.

## 1. The gap lists

- [x] 1.1 The gap lists, per game, with the order and the drafts: design.md
      § "The gap lists". Every gap is marked met or new; new keys parse when
      their task adds them to the schema.

## 2. The first game: Inertia

Each capability on a fixture of its own with a plant for `npm run probe`,
its schema text and its guide (design.md § "Inertia").

- [x] 2.1 `draw.cells` (a painter for each value of a layer) and
      `draw.mover` (a token, `lost`), the aim arrow on the token.
- [x] 2.2 A token's travel: the animation read off two positions, a ray,
      cells leaving as the token passes (shared with § 3.2).
- [x] 2.3 The gesture `aim`: keys, the octant of a click, press-drag-release
      on the token, the hint's drag derived from it.
- [x] 2.4 `id` writing a once layer's cell as its own letter in the stream (`values`' `mark`; a desc starts the ball on a stop square,
      so a test that rests it elsewhere moves it in the state).
- [x] 2.5 The planner `tours` (hint and Solve), judged against the
      hand-written route on the menu boards (steps, cost): design.md
      § "Built in 2.5".
- [x] 2.6 `deal.sprinkle` (the key is `sprinkle`: `deal.sample` is a fill
      game's already) and a `define` beside `rests` for the squares a gem
      may lie on; the deal's cost: design.md § "Built in 2.6".
- [x] 2.7 Flip Inertia: delete its TypeScript, `npm run flip -- inertia`,
      `npm run play-smoke -- inertia`, tick on the gate.

## 3. The second game: Sokoban

- [x] 3.1 `id.table`: a letter for each tuple of layers; every desc loads as
      the same board.
- [x] 3.2 The token's travel as a route of a stated step move (extends 2.2).
- [x] 3.2a `cells` of layers in order (Sokoban's ground, target and barrel,
      with their painters), and a pushed piece drawn sliding ahead of the
      token from the step at which it reaches it (design.md § "Built in 3.2").
- [x] 3.3 The key that steps and pushes (`otherwise`, a token as the source),
      and the run gesture `drag`/`along`/`count` with its preview.
- [x] 3.4 The planner `pushes`: `solver.ts` moved into the engine, reading
      the layers the description names, as the owner chose (design.md
      § "Read in 3.4", § "Built in 3.4").
- [x] 3.4a The marks its steps draw on cells: a push's ring, stripes and
      arrow, an outlined barrel or target (design.md § "Built in 3.4a").
- [x] 3.5 `deal.unplay` from the generator's 260 lines (design.md
      § "Built in 3.5").
- [ ] 3.6 Flip Sokoban, as 2.7. With it: a step kept across a walk
      (`keepTrack`), the stuck barrel outlined when the hint refuses
      (design.md § "Built in 3.4"), and bounds with a line of three inside
      the wall (§ "Built in 3.5").

## 4. Judged

- [ ] 4.1 Judge the two (lines removed and added, what each used, the walk
      and the deal against the hand-written), recorded in design.md; no game
      born unless 1.1 says one is cheap. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.
