## Why

Pegs and Ballsort are the two games of the moving pieces' *a cell to another*
kind: a move binds a source and a target, played by a drag or by a tap then a
tap. Their rules, dead-end claims and hint words are described and compiled
already, and the rest of each is its own code (3,707 lines of TypeScript
beside the descriptions), against `docs/doctrine.md` § "Where the engine is
heading: a game is its description". `describe-the-whole-catalog` takes them
next (its task 1.5): the position board has the tap, the hold and the slide,
and a planner by name, but no gesture that carries one cell to another, which
is the one thing both games need first.

## What Changes

- **Pegs and Ballsort become their descriptions alone**, each in its own
  commit, the game that proves the shared part first. Their directories keep
  no TypeScript.
- **The position board gains what they need, each as a concept** (design.md
  § "The gap lists"): a gesture that takes a source and a target, by a drag,
  by a tap then a tap, and by the keyboard; a drag that carries the piece
  under the pointer; a draw of discs on a board that has holes and no
  squares; a draw of columns that fill from the bottom, with a pour that
  flies; a deal that plays the moves backward from a finished board, and a
  deal of a shuffle kept where a search sorts it; and the planner that
  searches every reachable position for a shortest line.
- **BREAKING**: saves of the two games break, as the owner allows for a game
  moved onto its description. Game IDs still load as the same boards.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: the gesture that carries a cell to another, and what
  the board draws and deals for it. A flip that changes what a game's own
  spec says adds that game's delta with it (`pegs`, `ballsort`).

## Impact

`src/engine/position/`, `src/engine/input/`, `src/engine/hint/`,
`src/describe/` and its schema, the two games' directories, specs and help,
and the guides for what each flip adds.
