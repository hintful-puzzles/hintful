## Next

3.1: the game itself, from the `doubling` fixture, which has its rules, claims, deal and a
bare hint. design.md § "The engine's parts" says what they measured. Settle its name, its
tiers at each size, and the hint's words, above all for `ahead`.

## 1. Prototype

- [x] 1.1 A playable page of twenty boards of one way, 3x3 to 5x5, for the owner
- [x] 1.2 The owner says whether to build it: yes, 2026-12-27
- [ ] 1.3 Remove `research/merge-to-one/` once the game has taken what it needs

## 2. The engine, on a fixture first

- [x] 2.1 The deal that splits values, and the filter for one way
- [x] 2.2 The planner and its reasons, and numbers drawn as pieces
- [x] 2.3 The spec deltas. Remove `skip_specs`

## 3. The game

- [ ] 3.1 The description and the menu
- [ ] 3.2 The hint: who must merge, then on which square and why
- [ ] 3.3 Its name and art, help, spec, icons, first save
- [ ] 3.4 Played in the app by pointer, touch and keyboard, light and dark; the hint's
      words read against the board by a subagent
- [ ] 3.5 `npm run game -- <id>` and `npm run test:hint-sweeps` green, pushed

## 4. Acceptance

- [ ] 4.1 The owner plays it. Archive on their word
