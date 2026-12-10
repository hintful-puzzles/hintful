## Next

1.1: the gap list, per game, against the engine at that commit.

## 1. The gap lists

- [ ] 1.1 Read Numgame's, Cube's and Untangle's TypeScript and descriptions
      against `engine/position/`, and `describe-the-whole-catalog/gaps.md`
      § "Moving pieces" (its sub-family 5, and what each family before
      showed). Write each game's met and new list in design.md, decide the
      order and whether the change splits, say for each planner whether it is
      moved or replaced, and draft each game's `play`, `draw`, `deal` and
      `hint` keys through the schema. Verify: every gap is marked met or new,
      and each draft parses.

## 2. The first game

Tasks are added from 1.1's list, each capability on a fixture of its own
with a plant for `npm run probe`, its schema text and its guide.

## 3. The second game

As § 2.

## 4. The third game

As § 2, unless 1.1 splits it off.

## 5. Judged

- [ ] 5.1 Judge the games (lines removed and added, what each used, the walk
      and the deal against the hand-written), recorded in design.md; a new
      game born only if 1.1 says one is cheap. Verify:
      `npm run test:hint-sweeps`, then the gate, pass.
