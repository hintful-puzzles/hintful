# Proposal

## Why

The owner asked by name (2026-12-20) for Tangle: pairs of dots joined by
ropes that cross over and under each other, where a rope comes off only once
nothing lies on top of it. Mikado is the same rule at its simplest, with
straight sticks in place of ropes, and is to be built first. It gives the
engine what Tangle needs without curves. Those pieces are a wait-for mark
and a chain pull that work off the grid, a points board that can be tapped,
and a deal that scatters pieces in a stacking order. Tangle then adds only
curves.

The owner's request lifts `next-games`' block for these two games alone;
that change's three games stay blocked.

## What Changes

- A new game, **Mikado**. Sticks lie scattered in a pile, and a stick is
  picked up by tapping it. It comes off if no stick that crosses it lies
  above it; otherwise it snags, and the board is lost until Undo. That is
  Thrums' snag. A player can mark that one stick waits for another, as in
  Thrums, and a pick takes the marked chain with it. The hint follows the
  marks to a free stick, as Thrums' does.
- **The engine's wait marks stop assuming a grid of paths.** A piece is any
  place of a list board. The engine finds what blocks a piece from a
  definition in the description, not from `deal.lay`'s way out. The marks,
  their mistake check, the chain pull, the snag and the `follows` planner
  read pieces and blockers through that definition. Thrums keeps its
  behavior.
- **A points board draws segments and can be tapped.** It gains a drawing of
  straight pieces, painted bottom to top, each with a halo in the background
  color so that the stick on top can be read at every crossing, and each in
  a color of its own. It also gains a tap that picks the topmost piece under
  the pointer, and the drag and long-press of wait marks.
- **A deal that scatters straight pieces** at random, with a random stacking
  order. It refuses a pile a player could not read: an end lying on another
  stick, sticks that overlap along their length, or a crossing too near an
  end.

## Capabilities

### New Capabilities

- `mikado`: the game's rules, params, description, generation, controls,
  hint, status bar and look.

### Modified Capabilities

- `described-position`: wait marks on any list board, a segments board that
  is tapped, and the scatter deal.

## Impact

`src/games/mikado/`, `src/engine/position/` (waits, wait input, points
drawing and input, a new deal), `src/describe/` (the compiler's checks on
`play.waits` and `follows`), the schema, a capability fixture under
`src/engine/testing/fixtures/`, the help page and the icons. Thrums' tests
pin the refactor of waits.
