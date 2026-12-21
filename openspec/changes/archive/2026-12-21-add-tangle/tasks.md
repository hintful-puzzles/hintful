## Next

Task 3.5: the owner's word on the look and the play. Tangle is pushed and
playable; nothing else is open. Archive once the owner accepts it, as they
asked for it by name.

## 1. Curved pieces

- [x] 1.1 Sticks geometry on polylines: crossing, distance to a press,
      `shownAt`, the trace; a stick is the one-segment case, and Mikado's
      cases, pins and saves pass unchanged.
- [x] 1.2 A rope as a curve through control points, sampled to a polyline;
      the id segment for ropes, and the refusal of a pile whose dots do not
      settle every crossing's order.
- [x] 1.3 The drawing: crossings that show no order, dots in their rope's
      place in the stack. Settled: thin rimless strings, each color running
      into a crossing from its own sides (design.md § "Crossings show no order; dots do").
- [x] 1.4 A capability fixture under `src/engine/testing/fixtures/` for
      1.1-1.3, with waits on.

## 2. The rope deal

- [x] 2.1 Route ropes between pairs of dots, put dots on ropes to settle the
      order, refuse ropes along each other and a dot on a crossing.
- [x] 2.2 Measure the deal rate, the cover graph's depth and how long a
      chain of dots settles an order, by size; choose the size menu
      (design.md § "The rope deal" has the measures: menu 8 to 100).

## 3. Tangle

- [x] 3.1 `src/games/tangle/`: description, plants, cases; first verdict.
- [x] 3.2 The hint names the dot that orders two ropes.
- [x] 3.3 Help page, the game's spec, icons, first save.
- [x] 3.4 Play it in Chrome with mouse, touch and keyboard, and ask for a
      hint at each stage; each hint read against the board (2026-12-20).
- [x] 3.5 The owner's word on the look and the play (2026-12-21), then archive.
- [x] 3.6 The owner's first word (2026-12-21): up to 100 ropes, and strings
      with no rim or gray joint; Mikado's limit raised, to 500.
