## Next

4.2, not begun. Fifteen's draft is in design.md (§ "The drafts"); read
decisions 3, 7 to 12 and 17 to 19 first, and § "What each new key means". Its
board of tiles is tested on the `shunting` fixture, which has no deal or
planner yet. Flip is the game to copy: `flip.description.yaml`, and
`flip.cases.yaml` for its tests. Edit files with Edit and Write alone: a
script run from the shell gets round the mutation guard.
Before deleting a game's code, record its hint on fixed boards, marks
included (`stepMarks(...).of` takes `CELL`, not a string), and compare the
born game with that. In the browser, "Show solution" is Solve and "Auto-solve
for me" plays the hints. Close the finish dialog before an undo. Nothing
waits on the owner.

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
- [x] 3.3 Flip flipped, its `flip` spec delta with it: compared with the
      hand-written game on the same boards, its cost counted, and played
      (design.md § "What each flip showed").

## 4. Fifteen

- [x] 4.1 `arrows`, `weighs`, `list`, and `tiles` with its animation and
      its marks on a piece, tested on the `shunting` fixture; a planted
      defect in each failed there (decisions 17 to 19).
- [ ] 4.2 `arrange`, a `say` that marks `tiles`' sort (decision 19), and the
      `homing` planner with its corner searched (decision 11). Update the
      guides. Done when every menu board
      dealt on 100 seeds is finished by the planner's line, and its steps
      are compared with the table's on the same boards.
- [ ] 4.3 Fifteen flipped, checked as 3.3 is, with a slide of several tiles
      seen to animate, its claim checked again (decision 10), design.md
      decision 2's Solve count recorded, and the `fifteen` spec's delta
      (its move and its Solve both change). `target-verb.test.ts` holds
      acting arrows to a press (decision 17).

## 5. Judged

- [ ] 5.1 Record both flips against `docs/descriptions.md` § "Judging a
      family moved onto its description", and update the planning order in
      `describe-the-whole-catalog` with what they showed.
- [ ] 5.2 `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on to
  `one-model-for-moving-pieces`.
