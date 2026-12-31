## Next

Done. No open questions.

## 1. The line values

- [x] 1.1 List every reader of `play.primary` and `play.secondary`, and say which
      boards reach it without one. A reader that is right to take none keeps it.
      (2026-12-31, over the 193 compiled modules: the two come together or not
      at all, and every board of the modes buttons, shaping, pieces, hubs,
      tiling and trace has both, on the edges or on the cells. So no reader of
      lines or walls is reached without them. The readers left asking are those
      that compare a value with one of the two, which nothing equals where it
      is absent, and the right button's on a board probed by rows.)
- [x] 1.2 The reading is made once, and the readers take it: `twoValued`
      (`play.ts`), the render setup's `edges` in place of its `onEdges`, and
      `throughNumbers` (`numbered.ts`) for a clue kind with its line's value.

## 2. Close

- [x] 2.1 The ceilings in `cast-ceilings.ts` stay: the sites were `need`, throws
      and defaults of 0, and none was a cast
- [x] 2.2 A game of each kind touched played with `npm run play-smoke`: Path, Rectangles,
      Tracks, Word Trail, Spokes, Pentominoes, Fourfold, Bypass, Galaxies and
      Loopy, each hinted to its end
- [x] 2.3 Ticked in the route's `tasks.md`, and archived
