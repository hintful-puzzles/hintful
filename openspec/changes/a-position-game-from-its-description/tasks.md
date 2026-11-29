## Next

2.1, the params settings' move, not begun: decision 5 says which modules
move and how `settings.ts` splits. Then 2.2. Both drafts are in design.md
(§ "The drafts"); read decisions 7 to 11 before 2.2. Nothing
waits on the owner. Once archived, take up
`one-model-for-moving-pieces`, a draft built on this board.

## 1. The shape of a born planning game

- [x] 1.1 What `engine/fill/` lends: its params settings alone (design.md
      decision 5).
- [x] 1.2 Both games' drafts, each key explained and each gap given a key
      (design.md decisions 7 to 11 and § "The drafts").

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
      (decision 9) is refused with the move and the binder named. Update
      `docs/descriptions.md`.
- [ ] 2.4 The finished position read off `finish` (decision 7), and
      `hint.say` (decision 8). Done when the compiler refuses, each in a
      test: a `finish` of another shape where the finished board is read; a
      `say` whose formula reads a name that is not the position's, the
      move's or a fact; one whose ring, marks or terms are not its step's;
      and a list whose last entry has a `when`. Update
      `docs/descriptions.md`.

## 3. Flip

- [ ] 3.1 The tap gesture, `pair`, `diagram` with its text format, and
      `bits`, each tested on a description of its own. Update the rendering
      and input guides.
- [ ] 3.2 `gives: ruleset` and the menu by ruleset, `deal.relations` and
      `scramble`, and the `toggles` planner, its presses held to the
      compiled move by a test. Update the solver and search-hint guides.
- [ ] 3.3 Flip flipped. Done when `npm run flip -- flip` has nothing left,
      its old descs load and are written back unchanged, the params in its
      tests read as they do now, `compare-cost --quick` is recorded,
      `npm run play-smoke -- flip` passes, and the app has been played in
      both rulesets: pointer, touch, keyboard, a hint to the finish, Solve,
      undo, light and dark. The `flip` spec's delta goes in with it.

## 4. Fifteen

- [ ] 4.1 A binder the position gives, `arrows`, `counts`, and `tiles` with
      its animation and its marks on a piece, each tested on a description
      of its own. Update the input and rendering guides.
- [ ] 4.2 `arrange`, `list`, and the `homing` planner with its corner
      searched (decision 11). Update the guides. Done when every menu board
      dealt on 100 seeds is finished by the planner's line, and its steps
      are compared with the table's on the same boards.
- [ ] 4.3 Fifteen flipped, checked as 3.3 is, with a slide of several tiles
      seen to animate, its claim checked again (decision 10), design.md
      decision 2's Solve count recorded, and the `fifteen` spec's delta
      (its move and its Solve both change).

## 5. Judged

- [ ] 5.1 Record both flips against `docs/descriptions.md` § "Judging a
      family moved onto its description", and update the planning order in
      `describe-the-whole-catalog` with what they showed.
- [ ] 5.2 `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on to
  `one-model-for-moving-pieces`.
