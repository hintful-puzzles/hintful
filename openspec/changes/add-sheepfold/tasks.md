## Next

Nothing here. The owner chose (2026-12-24) to make Sheepfold a modifier of Loopy:
`sheepfold-into-loopy` takes over this change's engine deltas and its open
question (design.md § "Risks"), and ends it.

## 1. The engine

- [x] 1.1 `way_out(f)` and `joined_faces(f, E)`, compiled and checked
- [x] 1.2 A narrowing mark on a tiling's faces
- [x] 1.3 `play.faces`: state, pointer, keys, drawing, hint, Check & Save
- [x] 1.4 `play.pictures`, and the sheep and wolf painters
- [x] 1.5 `deal.oneKind` with `pick: any`
- [x] 1.6 The `penning` fixture and its tests; Loopy's saves and walks unmoved

## 2. The game

- [x] 2.1 The description, its ID and its Easy ladder
- [x] 2.2 Normal and Tricky, sixteen techniques proved and planted, the menu
- [x] 2.3 The hint's words and marks, and `cases.yaml`
- [x] 2.4 Help page, spec delta, icons, first save
- [x] 2.5 Played in the app; the hint's words read against the board by a
      subagent
- [x] 2.6 `npm run game -- sheepfold` green, `npm run test:hint-sweeps`,
      committed and pushed, 2.1 of `next-games` checked

## 3. Acceptance

- [ ] 3.1 Ended by `sheepfold-into-loopy` 2.6, not archived on its own
