## Next

3.1: the owner plays it. What they find is fixed on top, and the change is archived on
their word. `docs/descriptions.md` holds what a board of lines teaches a later game.

## 1. The engine, on a fixture first

- [x] 1.1 Count the pieces a walk has at once, and settle how a player paints
- [x] 1.2 A deduction board of dealt lines: its space, its pairs at a peg, its ID
      segment. Whether `through` works on lines that cross
- [x] 1.3 The built-in for an order with no circle, compiled and read by the
      soundness check
- [x] 1.4 The dealer: convex bands, crowded, no narrow angles, one answer. The boards
      it deals held to one by a counter that reads no technique (`banding.test.ts`)
- [x] 1.5 The mode: drawing, pointer, touch, keyboard, hint marks, Check & Save
- [x] 1.6 The deltas of `described-fill-game` and `description-formulas`

## 2. The game

- [x] 2.1 The description, and the inheritance report on it
- [x] 2.2 The techniques, proved and planted: the last two lines at a peg, a line's
      only partner by shape, then by order. No third tier: none was found
- [x] 2.3 The deal rate a tier and a size at a time, then the menu
- [x] 2.4 The hint's words and marks, and `cases.yaml`
- [x] 2.5 Bands told apart without color
- [x] 2.6 Help page, the rest of the spec, icons, first save
- [x] 2.7 Played in the app by pointer, touch and keyboard, light and dark; the
      hint's words read against the board by a subagent
- [x] 2.8 `npm run game -- rubberbands` and `npm run test:hint-sweeps` green, pushed

## 3. Acceptance

- [x] 3.0 From the first play: pieces pale until their band closes, and a line
      selected before its color is chosen, by an engine mechanic any game can take
- [ ] 3.1 The owner plays it. Archive on their word
