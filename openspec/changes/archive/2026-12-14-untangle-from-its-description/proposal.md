## Why

Untangle is the last moving-pieces game written by hand (4,187 lines of
TypeScript beside its description at filing). `free-form-games-from-their-descriptions`
split it off at its task 1.1: it shares only the list board with Numgame and
Cube, and needs as much new again as both together (that change's design.md
§ "The order, and the split"). `describe-the-whole-catalog` task 1.5 ends
with it.

## What Changes

- **Untangle becomes its description alone**; its directory keeps no
  TypeScript.
- **The position board gains what it needs, each as a concept**: points at
  coordinates the position holds, drawn with lines between them; a drag that
  places a point anywhere, with a cursor over points; preferences a planning
  game declares; marks and facts at coordinates; a relation written as a list
  of pairs and dealt as a planar graph; the planner `untangles`, moved.
- **BREAKING**: saves of Untangle break, as the owner allows for a game moved
  onto its description. Game IDs still load as the same boards.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: a position game of points at coordinates, and what
  the board draws, deals and plans for it; the flip adds `untangle`'s delta.

## Impact

`src/engine/position/`, `src/engine/input/`, `src/engine/hint/`,
`src/describe/` and its schema, `src/games/untangle/`, its spec and help, and
the guides for what the flip adds.
