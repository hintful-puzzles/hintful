## Next

Task 1.1. Waits for the owner's word on the design (asked 2026-12-19).

## 1. The connector

- [ ] 1.1 Outlines (disc, rect, stroke) and the point a line leaves each
- [ ] 1.2 `connect(dr, ts, from, to, color)` in `path-arrow.ts`, returning the
      segment it drew, and nothing where the outlines overlap
- [ ] 1.3 Tests: each pair of outline kinds, and the overlap

## 2. Callers

- [ ] 2.1 Sequence and edge-value: their discs as outlines
- [ ] 2.2 Thrums: the knot to the thread's stroke; `crosses` reads the segment
- [ ] 2.3 The hint's move arrows in `cells-draw.ts` and `discs-draw.ts`
- [ ] 2.4 Retire `drawPathArrow`'s `inset` and `drawMoveArrow`'s offsets

## 3. Check

- [ ] 3.1 Chrome: Ascent, Wordtrail, Thrums, an edge-value game, a hint
      arrow in a cells game and a discs game
- [ ] 3.2 `docs/` guide for drawing names the connector
