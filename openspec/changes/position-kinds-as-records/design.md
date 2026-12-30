## Order

Starts first: all their dispatch is in `game.ts` and no other axis reads them.
Then drawings, then gestures, then the `Ui`'s slots. The compiler's split can go
in at any point.

## The records (a sketch from what each branch did, 2026-12-31)

- **A start**: makes the position, and where it makes them the board's dealt
  part and the solution; the room it needs, or none; its tiers, or none. A tree
  dealt by `times` also chooses the finish (`grownFinish`), which needs a hook.
- **A drawing**: its look, text, size, preferred tile, callout cell, where the
  middle of a cell is, where its targets lie, how a hint speaks of it.
- **A gesture**: its input, how a hint's step is played, the board's inset,
  whether the second button is kept, and what the drawing shows of it.

`TapGesture` and `BlockGesture` both have `move`, so a registry selects by `tap`
and `block`. A lookup erases its type once, as the planners' does.

## Where one axis reads another

The 22 games use 18 pairs of gesture and drawing, so a table of pairs is wrong.
A record is handed the facts it needs, never the other axis's union.

- Kept, as facts: what a drag, a pick or a put shows on the board; tiles with
  turning blocks; a deal judged by a planner.
- Accidental, and to go: `borderOf(gesture)` deciding the inset, input reading
  `draw.cells.mover`, input reading `ropes`, `sticks` and `cards` for geometry,
  and `hint.ts` refusing a slide by asking for `network`.
- `sorterOf` names two planners and calls a board sortable under any other.
  Make "can it be sorted" a planner's to offer, and throw where it is missing.

## Casts

`position/` has 40 `as unknown as`. By the review's sort, 26 build a move or a
position from computed names, so two constructors would hold them. Take these
where a file is open anyway.
