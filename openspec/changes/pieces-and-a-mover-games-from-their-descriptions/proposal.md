## Why

Inertia and Sokoban are the moving pieces' *a mover with walls* kind: one
mover, played by direction keys or a walk, that runs until blocked (Inertia)
or pushes (Sokoban). Their rules and hint words are described and compiled
already, and the rest of each is its own code (about 4,800 lines of
TypeScript beside the descriptions, at filing), against `docs/doctrine.md`
§ "Where the engine is heading: a game is its description".
`describe-the-whole-catalog` takes them next (its task 1.5), the cell to
another being archived. Slide, the third of the kind, already is its
description alone; what it left met is a hold gesture, a full search, and
losses counted in the `Ui`.

## What Changes

- **Inertia and Sokoban become their descriptions alone**, each in its own
  commit, the game that proves the shared part first (design.md § "The
  order"). Their directories keep no TypeScript.
- **The position board gains what they need, each as a concept**, found by
  the gap list that is task 1.1: run until blocked, a push, a walk then a
  push as one gesture, a loss counted and shown, and a two-ended push search.
- **BREAKING**: saves of the two games break, as the owner allows for a game
  moved onto its description. Game IDs still load as the same boards.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `described-position`: a mover that runs or pushes, and what the board
  draws, deals and plans for it. A flip adds its game's delta with it
  (`inertia`, `sokoban`).

## Impact

`src/engine/position/`, `src/engine/input/`, `src/engine/hint/`,
`src/describe/` and its schema, the two games' directories, specs and help,
and the guides for what each flip adds.
