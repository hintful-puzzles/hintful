## Next

2.7: flip Inertia. The fixture `gliding` is its description in all but the help text, the `catalog`, the tiers and presets; read `inertia.description.yaml` against it, and its drafts in design.md § "Inertia" (the `deal.sample` there is `deal.sprinkle`).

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
- [ ] 2.7 Flip Inertia: delete its TypeScript, `npm run flip -- inertia`,
      `npm run play-smoke -- inertia`, tick on the gate.

## 3. The second game: Sokoban

- [ ] 3.1 `id.table`: a letter for each tuple of layers; every desc loads as
      the same board.
- [ ] 3.2 The token's travel as a route of a stated step move (extends 2.2).
- [ ] 3.3 The key that steps and pushes (`otherwise`, a token as the source),
      and the run gesture `drag`/`along`/`count` with its preview.
- [ ] 3.4 The planner `pushes`; read solver.ts against the cost lesson
      before moving a line (design.md § "What the cost will be"). Raise to
      the owner if its lines would be moved and not removed.
- [ ] 3.5 `deal.unplay` from the generator's 260 lines.
- [ ] 3.6 Flip Sokoban, as 2.7.

## 4. Judged

- [ ] 4.1 Judge the two (lines removed and added, what each used, the walk
      and the deal against the hand-written), recorded in design.md; no game
      born unless 1.1 says one is cheap. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.
