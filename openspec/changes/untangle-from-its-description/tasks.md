## Next

2.6, the flip. The hint is written and held in the `webbing` fixture's
description: copy its `phrases`, `steps`, `hint` and `play.hintMarks` over the
game's. The search is `engine/points/untangle.ts`; the hand-written `hint.ts`
only says its facts, and goes with the flip.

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
- [x] 2.5 The planner `untangles` (search, endgame, landing moved), its facts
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
