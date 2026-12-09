## Next

1.1: the gap list, per game, against the engine at that commit.

## 1. The gap lists

- [ ] 1.1 Read Inertia's and Sokoban's TypeScript and descriptions against
      `engine/position/`, and `describe-the-whole-catalog/gaps.md`
      § "Moving pieces" (its sub-family 4, and what Slide and Thrums
      showed). Write each game's met and new list in design.md, decide the
      order (which game proves the shared part), and draft each game's
      `play`, `draw`, `deal` and `hint` keys through the schema. Verify: every
      gap is marked met or new, and each draft parses.

## 2. The first game

Tasks are added from 1.1's list, each capability on a fixture of its own
with a plant for `npm run probe`, its schema text and its guide.

## 3. The second game

As § 2.

## 4. Judged

- [ ] 4.1 Judge the two (lines removed and added, what each used, the walk
      and the deal against the hand-written), recorded in design.md; no game
      born unless 1.1 says one is cheap. Verify: `npm run test:hint-sweeps`,
      then the gate, pass.
