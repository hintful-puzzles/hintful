## Next

1.1. Nothing is built. Read on 2026-12-24, to re-check: nine of Sheepfold's
sixteen techniques share an id with one of Loopy's; Loopy's marks are corners and
pairs, with a planner of their own (`play.reasoning`), and Sheepfold's is a cell's
side, with the ladder's own hint; a description may state one mark that narrows
the answer (`edgeMarkOf`), and this board needs two; Sheepfold has four tilings
and three tiers, and its deal keeps one kind of clue a cell.

## 1. Design

- [ ] 1.1 In a `design.md`: how the corner, pair and side marks live on one
      board; which planner speaks; whether plain Loopy gets side marks; what a
      press near a cell's middle does where the modifier is off; which tilings
      and tiers the modifier is offered on
- [ ] 1.2 Ask the owner only if plain Loopy's controls would change

## 2. The game

- [ ] 2.1 The engine takes the marks together, on a fixture; Loopy's walks,
      saves and IDs unmoved
- [ ] 2.2 The modifier in Loopy's description, its techniques proved with their
      plants caught on the joined ladder, its deal measured by tiling and tier
- [ ] 2.3 The hint's words and marks, pins, help, aliases, a line of the menu
- [ ] 2.4 `src/games/sheepfold/`, its icons and save fixture deleted, and what
      names it (`git grep -il sheepfold`)
- [ ] 2.5 Played in the app; `npm run test:hint-sweeps`; pushed
- [ ] 2.6 `add-sheepfold` ended: its two engine deltas moved here, its game's
      spec dropped

## 3. Acceptance

- [ ] 3.1 The owner plays it. `add-sheepfold`'s open question goes with it:
      whether an animal turning red before the loop closes reads as arbitrary.
      Archive on their word
