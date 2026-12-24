## Next

1.2 (design.md § "How a player paints" is settled).

## 1. The engine, on a fixture first

- [x] 1.1 Count the pieces a walk has at once, and settle how a player paints
- [ ] 1.2 A deduction board of dealt lines: its space, its pairs at a peg, its ID
      segment. Whether `through` works on lines that cross
- [ ] 1.3 The built-in for an order with no circle, compiled and read by the
      soundness check
- [ ] 1.4 The dealer: convex bands, crowded, no narrow angles, one answer. Its
      counter checked against the prototype's
- [ ] 1.5 The mode: drawing, pointer, touch, keyboard, hint marks, Check & Save
- [ ] 1.6 The deltas of `described-fill-game` and `description-formulas`

## 2. The game

- [ ] 2.1 The description, and the inheritance report on it
- [ ] 2.2 The techniques, proved and planted: a peg's only pairing by shape, then by
      order. A third tier only if a technique is found for it
- [ ] 2.3 The deal rate a tier and a size at a time, then the menu
- [ ] 2.4 The hint's words and marks, and `cases.yaml`
- [ ] 2.5 Bands told apart without color
- [ ] 2.6 Help page, the rest of the spec, icons, first save
- [ ] 2.7 Played in the app by pointer, touch and keyboard, light and dark; the
      hint's words read against the board by a subagent
- [ ] 2.8 `npm run game -- rubberbands` and `npm run test:hint-sweeps` green, pushed

## 3. Acceptance

- [ ] 3.1 The owner plays it. Archive on their word
