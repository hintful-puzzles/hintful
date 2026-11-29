## Next

3.3, not begun. Flip's draft is in design.md (§ "The drafts"); read
decisions 7, 8 and 13 to 16 first. `positionGame`
(`engine/position/game.ts`) is the whole game, so Flip can be registered.
The `toggling` fixture uses each key Flip's draft does. Two differences
from Flip's own code to look at: its solver counts a square that flips
nothing as a free press, so an old ID with one may now be said to have one
answer (decision 15), and its params are compared as its tests read them.
Drawing and text were the same as Flip's own on its menu boards (90 frames,
none with a hint, so 3.3 looks at its marks). Nothing waits on the owner.

## 1. The shape of a born planning game

- [x] 1.1 What `engine/fill/` lends: its params settings alone (design.md
      decision 5).
- [x] 1.2 Both games' drafts, each key explained and each gap given a key
      (design.md decisions 7 to 11 and § "The drafts").

## 2. The board

- [x] 2.1 The params settings are `engine/game-id/settings/`, on `BoardParams`
      and `SettingDeal`; `FillParams` adds the tally (decision 5).
- [x] 2.2 `engine/position/board.ts`, tested on the `stepping` fixture. A
      dropped `legal` and a line played from its start each failed there.
- [x] 2.3 The planning description's `catalog:`, `play:` and `id:` (`bits`
      of a layer, from 3.1), and `bornFiles` choosing `positionGame`; a
      gesture that leaves a binder unbound is refused (decisions 9 and 12).
- [x] 2.4 The finished position read off `finish` (decision 7), and
      `hint.say` (decision 8), run on the `toggling` fixture. Each refusal
      has a test, seen to fail with its check dropped.

## 3. Flip

- [x] 3.1 The tap gesture, `pair`, `diagram` with its text format, and
      `bits` of a relation, tested on the `toggling` and `stepping`
      fixtures; a planted defect in each failed there.
- [x] 3.2 `gives: ruleset` and the menu by ruleset, `deal.relations` and
      `scramble`, and the `toggles` planner, its presses held to the
      compiled move by a test (decisions 13 to 16).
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
