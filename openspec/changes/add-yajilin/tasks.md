## Next

2.1: the engine, on a fixture. The prototype says yes (design.md § "The prototype, what
it says"), so the game is built without asking. Start from design.md § "Decisions".

## 1. Prototype, before anything is built

- [x] 1.1 Look for prior art in dealing it, and credit what is taken
- [x] 1.2 Deal boards of one answer at 6×6, 8×8 and 10×10, 200 a size: how many
      draws a board takes, and how long
- [x] 1.3 Which techniques finish them, by tier, and how many clues stay
- [x] 1.4 Nothing to ask the owner: the answer is a clear yes
- [ ] 1.5 Remove `research/shade-and-loop/` once the engine deals the game, and credit
      JoshMermel/yajilin in the dealer, `CREDITS.md` and About

## 2. The engine, on a fixture first

- [ ] 2.1 Each capability design.md § "What the engine lacks" still names, compiled,
      on a fixture, with its spec delta. Remove `skip_specs`

## 3. The game

- [ ] 3.1 The description: rules, ID, params, and the menu from measured deal times
- [ ] 3.2 The hint: from squares to edges and back, one deduction a step
- [ ] 3.3 Its name and art, the help page, spec, icons and first save
- [ ] 3.4 Played in the app by pointer, touch and keyboard, light and dark; the
      hint's words read against the board by a subagent
- [ ] 3.5 `npm run game -- <id>` and `npm run test:hint-sweeps` green, pushed

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
