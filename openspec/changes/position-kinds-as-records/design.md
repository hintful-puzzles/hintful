## Order

Starts first: all their dispatch is in `game.ts` and no other axis reads them.
Then drawings, then gestures, then the `Ui`'s slots. The compiler's split can go
in at any point.

## The records (a sketch from what each branch did, 2026-12-31)

- **A start** (done, `start.ts`): makes the position, what it adds to the
  board's dealt part, and what Solve reads; the room it needs, its tiers and
  the finish it makes, each or none. It is written on positions of any layers,
  so the type of a game's own is lost once.
- **A drawing** (done, `drawings/drawing.ts`): its look, text, size, preferred
  tile, callout cell, where the middle of a cell is, where its targets lie, how
  a hint speaks of it. It is made once for a game, of `DrawnGame`, whose
  `ShownGesture` half is what the gesture records are to give.
- **A gesture** (done, `gestures/gesture.ts`): its input, how a hint's step is played, the board's inset,
  whether the second button is kept, and what the drawing shows of it.

`TapGesture` and `BlockGesture` both have `move`, so a registry selects by `tap`
and `block`. A lookup erases its type once, as the planners' does.

## Where one axis reads another

The 22 games use 18 pairs of gesture and drawing, so a table of pairs is wrong.
A record is handed the facts it needs, never the other axis's union.

- Kept, as facts: what a drag, a pick or a put shows on the board; tiles with
  turning blocks; a deal judged by a planner.
- None is left that is accidental. `kindsAsked` in `module-layering.ts` keeps it so.

## Casts

`position/` has 40 `as unknown as`. By the review's sort, 26 build a move or a
position from computed names, so two constructors would hold them. Take these
where a file is open anyway.
