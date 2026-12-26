## Next

Section 3a, by design.md § "The owner's review, 2026-12-26". The owner has not said whether
tapping a picked shape should turn it: it is built so, and they judge it by playing (3a.6).
Section 4 starts on
their word that the game is worth more rulesets.

## 1. Prototype

- [x] 1.1 On dealt letter boards, count the places each step rules out and by what, and
      how many boards finish by steps about squares and edges
- [x] 1.2 Settle the techniques of two tiers, and what the player marks. Where the
      answer is not a clear yes, show the owner what was measured and stop there

## 2. The engine, on a fixture first

- [x] 2.1 The places a piece can lie, and a region's shape, compiled and checked sound
- [x] 2.2 The sampler
- [x] 2.3 The rest design.md still names, with the spec deltas. Remove `skip_specs`

## 3. The first version: like shapes apart, with letters

- [x] 3.1 The description, the menu from measured deal times, 5x5 to 10x10
- [x] 3.2 The hint, one small deduction a step
- [x] 3.3 A key to the twelve shapes and their letters; a finished piece in a color
- [x] 3.4 Help, spec, icons, first save, credits
- [x] 3.5 Played in the app by pointer, touch and keyboard, light and dark; the hint's
      words read against the board by a subagent
- [x] 3.6 `npm run game -- pentominoes` and `npm run test:hint-sweeps` green, pushed
- [x] 3.7 The owner plays it (2026-12-26: design.md § "The owner's review")

## 3a. Played with the shapes, from the owner's review

- [x] 3a.1 The owner settles the modifier: none. The hint no longer says that two like
      letters side by side are one region
- [ ] 3a.2 The shapes as picture keys always in view, and the board at full width on a
      phone; `play.shapes`' reference aid goes
- [ ] 3a.3 A shape's letter penciled on squares, by tap, drag and keyboard
- [ ] 3a.4 A shape dragged from its key and laid, turned and mirrored, with a keyboard way
- [ ] 3a.5 Five penciled squares of the letter's shape close into a piece
- [ ] 3a.7 The compiler refuses `value(x)` compared to a number outside the answer's domain:
      `value(e) = 0` for an edge not marked compiled, was never true (it reads as `none`; write
      `not known(e)`), and cost this change a wrong measurement
- [ ] 3a.6 Help, spec deltas; played in the app at phone and desktop sizes; the owner
      plays it again

## 4. More rulesets and settings, each played before the next

- [ ] 4.1 Each once
- [ ] 4.2 Marks on a border: alike, and not alike
- [ ] 4.3 One of each symbol
- [ ] 4.4 Walls counted, a choice of shapes, and walls given: those the owner wants
- [ ] 4.5 Archive on the owner's word
