## Next

5.2, then the archive. Nothing waits on the owner.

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
- [x] 4.2 `arrange`, a `say` that marks tiles, and `homing`, tested on
      `shunting`, where a planted defect in each failed. `homing`'s line is
      the table's on 100 boards of each menu size (decisions 19 to 21).
- [x] 4.3 Fifteen flipped, its spec delta with it, compared, counted and
      played (design.md § "What each flip showed"). `target-verb.test.ts`
      holds acting arrows to a press; a planted defect failed there.

## 5. Judged

- [x] 5.1 Record both flips against `docs/descriptions.md` § "Judging a
      family moved onto its description", and update the planning order in
      `describe-the-whole-catalog` with what they showed.
- [ ] 5.2 `npm run test:hint-sweeps`, then the gate, pass.

## Workflow follow-up

- Archive with the last commit, and hand on to
  `one-model-for-moving-pieces`.
