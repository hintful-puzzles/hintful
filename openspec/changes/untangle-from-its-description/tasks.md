## Next

2.5: the planner `untangles`. A board of points has Solve and `hasNoSolution`
from the engine already (`game.ts`), so the planner gives neither. The layout
modules are the library `engine/points/`. A hand-written game that imports
from `engine/position/` is read as playing on that board (`enrollment.ts`)
and fails the sweeps, so what it still imports of 2.5 stays out of there.

## 1. The gap list

- [x] 1.1 The gap list, the order and the drafts, which parse (design.md
      § "The gap list (1.1, 2026-12-14)" to § "The drafts").

## 2. The capabilities and the flip

Each capability is on a fixture of its own with a plant for `npm run probe`,
its schema text and its guide (design.md § "Decisions" 4).

- [x] 2.1 The points board, played: `draw: points`, gesture `point` with its
      preferences, `id` segments `joins` and `circle`; fixture `webbing`.
      Spot and crossing marks are drawn there, unmarked by a step until 2.5.
- [x] 2.2 The planar graph dealt: `deal.graph`, its `aux` the scattered
      layout. Verify: planar by construction, never dealt finished.
- [x] 2.4 Layouts and Solve: `planar.ts` and `solution.ts` moved, Solve a
      `line` of `place`, `hasNoSolution`.
- [ ] 2.5 The planner `untangles` (search, endgame, landing moved), its facts
      and `say` (clause terms, `relation: planned`), the snap preference
      passed to `plan`, keep-track, the hint's drag.
- [ ] 2.6 The flip: delete its TypeScript, `npm run flip -- untangle`,
      `npm run play-smoke -- untangle`, look at it in the app (drag, keys,
      hints, dark mode, a solve to the end), every difference listed, the help
      page and the guides updated.

## 3. Judged

- [ ] 3.1 Judge the flip (lines removed and added, what it used, the walk and
      the deal against the hand-written), recorded in design.md. Verify:
      `npm run test:hint-sweeps`, then the gate, pass.
