## Next

3.7, the owner's ask after playing (design.md § "A finished string goes away"). First check
that CI and Gate are green on main for d2849cacc.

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
- [x] 3.6 A finished string's beads are seen gathered into its square (the owner's ask on
      their first play, 2026-12-26), and a dropped run goes from where it was let go
- [ ] 3.7 A finished string goes away with its beads and frees none: the moves, the finish
      and `stuck`; the hint's search, its steps and words; the gathering, after which the
      string and square are gone; help, spec deltas and the menu's sizes, measured again;
      the dead-end claims checked again; filmed and played; the owner told the cost to a
      game in progress

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
