## Next

4.1: the owner plays it. What they are asked is in design.md § "For the owner".

## 1. Prototype

- [x] 1.1 On dealt boards of one free string, walk the shortest way out and give each move
      a reason design.md names: how many moves get none, and what those have in common

## 2. The engine, on a fixture first

- [x] 2.1 A run of mixed colors picked up at any bead, held, drawn and dropped
- [x] 2.2 Tubes of a color, their symbol, and their deal
- [x] 2.3 The spec deltas. Remove `skip_specs`

## 3. The game

- [x] 3.1 The description, the menu by free strings, then colors, then beads a string
- [x] 3.2 The hint, and Check & Save refusing a board that can no longer be solved
- [x] 3.3 Its name and art, help, spec, icons, first save
- [x] 3.4 Played in the app by pointer, touch and keyboard, light and dark; the hint's
      words read against the board by a subagent
- [x] 3.5 `npm run game -- beadwork` and `npm run test:hint-sweeps` green, pushed

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
