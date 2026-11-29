## Next

1.2, the two drafts, before any engine code. Nothing waits on the owner. Once archived, take up
`one-model-for-moving-pieces`, a draft built on this board.

## 1. The shape of a born planning game

- [x] 1.1 What `engine/fill/` lends: its params settings alone (design.md
      decision 5).
- [ ] 1.2 Write Flip's and Fifteen's whole descriptions as drafts in
      design.md: gestures, painters, deal, planner, how a step is picked,
      ID and menu. Done when every item in both gap lists has a key, and
      each key is explained without naming a game.

## 2. The board

- [ ] 2.1 Move the params settings to `engine/game-id/settings/` and split
      `FillParams` (decision 5). Done when nothing there imports from
      `engine/fill/`, types included, and the fill games' tests pass with no
      snapshot changed.
- [ ] 2.2 `engine/position/`: the state, the move and Solve's line, status,
      count and callouts, on a small description of the tests' own. Done
      when tests show an illegal saved move refused and a line played a
      move at a time, each seen to fail on a planted defect.
- [ ] 2.3 The planning description's `catalog:` and `play:`, and `bornFiles`
      choosing `positionGame` by kind. Done when the test description
      builds a game that loads, and a gesture that leaves a binder unbound
      is refused with the move and the binder named. Update
      `docs/descriptions.md`.

## 3. Flip

- [ ] 3.1 The tap gesture, the painters and the change of piece, and the
      bitmap segment, each tested on a description of its own. Update the
      rendering and input guides.
- [ ] 3.2 The deal from the finished board with its two relation sources,
      and the GF(2) planner, its presses held to the compiled move by a
      test. Update the solver and search-hint guides.
- [ ] 3.3 Flip flipped. Done when `npm run flip -- flip` has nothing left,
      its old descs load and are written back unchanged, `compare-cost
      --quick` is recorded, `npm run play-smoke -- flip` passes, and the
      app has been played in both rulesets: pointer, touch, keyboard, a
      hint to the finish, Solve, undo, light and dark.

## 4. Fifteen

- [ ] 4.1 The press that gives one binder, arrows at a `once` cell,
      animation by piece, and marks on a piece, each tested on a
      description of its own. Update the input and rendering guides.
- [ ] 4.2 The arrangement deal, the list segment, the weighed count and the
      planner that brings pieces home. Update the guides. Done when every
      menu board dealt on 100 seeds is finished by the planner's line.
- [ ] 4.3 Fifteen flipped, checked as 3.3 is, with a slide of several tiles
      seen to animate, and design.md decision 2's Solve count recorded.

## 5. Judged

- [ ] 5.1 Record both flips against `docs/descriptions.md` § "Judging a
      family moved onto its description", and update the planning order in
      `describe-the-whole-catalog` with what they showed.
- [ ] 5.2 `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on to
  `one-model-for-moving-pieces`.
