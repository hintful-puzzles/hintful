## Next

4.1: waits on the owner, who plays it. design.md § "For the owner" has the questions.

## 1. Prototype, before anything is built

- [x] 1.1 Look for prior art in dealing it, and credit what is taken
- [x] 1.2 Deal boards at 6×6, 8×8 and 10×10, 200 a size, regions grown round pieces:
      how many have one answer, and how long a deal takes
- [x] 1.3 How many finish by techniques that try nothing, and what is left where they do
      not
- [x] 1.4 Nothing to ask the owner: the answer is a clear yes
- [x] 1.5 Remove `research/four-in-each/` once the engine deals the game, and credit
      sen-ltd/lits in the dealer, `CREDITS.md` and About

## 2. The engine, on a fixture first

- [x] 2.1 Tetrominoes laid with a region grown round each, their places and shapes in a
      formula, on the `quartering` fixture, with their spec deltas
- [x] 2.2 A part's piece drawn as one body (`play.pieces`)

## 3. The game

- [x] 3.1 The description: rules, ID, params, and the menu from measured deal times
- [x] 3.2 The hint: squares every way left covers, or none does, and never a trial
- [x] 3.3 Its name and art, the help page, spec, icons and first save
- [x] 3.4 Played in the app by pointer, touch and keyboard, light and dark; the
      hint's words read against the board by a subagent
- [x] 3.5 `npm run game -- fourfold` and `npm run test:hint-sweeps` green, pushed

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
